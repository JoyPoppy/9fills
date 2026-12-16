// 9 Fills 효과음: 소리 파일 없이 Web Audio 로 짧게 합성한다. 재질마다 다른 소리, 숫자 조건 충족은 작은 화음.
// 반복해도 피곤하지 않게: 전체 음량을 낮게, 소리는 짧게, 끌어 칠할 때는 간격을 두고(throttle), 동시에 울리는 수를 제한.
// 처음 조작(pointerdown) 때 unlock() 으로 오디오를 깨운다(브라우저 자동 재생 정책).

let ctx = null, master = null, noiseBuf = null;
let enabled = true, voices = 0, lastPaint = 0, lastChord = 0;
const MAX_VOICES = 6;
export const stats = { played: 0, skipped: 0, chords: 0 }; // 시험용

export function setEnabled(on) { enabled = !!on; if (!enabled && ctx) ctx.suspend?.(); else if (enabled && ctx) ctx.resume?.(); }
export const isEnabled = () => enabled;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && enabled) ctx.resume?.();
  return ctx;
}
export function unlock() { if (enabled) ac(); }

function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
// 사인 등 한 음: 짧은 어택 → 지수 감쇠. endFreq 가 있으면 음이 내려간다(묵직함).
function tone(t, freq, dur, gain, type = 'sine', attack = 0.004, endFreq = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}
// 잡음을 거른 짧은 소리(딸깍·사각·쿵의 몸통)
function burst(t, dur, gain, type, freq, q = 0.8) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.02);
}

// 재질별 칠하는 소리(유리 맑게 · 무광 부드러운 딸깍 · 금빛 작은 금속 울림 · 종잇장 사각 · 달빛 몽환 · 대리석 낮고 단단하게)
const PAINT = {
  base: t => tone(t, 880, 0.06, 0.22),
  glass: t => { tone(t, 2093, 0.18, 0.2); tone(t, 3136, 0.1, 0.07); },
  matte: t => { burst(t, 0.03, 0.45, 'lowpass', 1500, 0.7); tone(t, 240, 0.045, 0.12, 'triangle'); },
  gold: t => { tone(t, 1568, 0.26, 0.12, 'triangle'); tone(t, 2637, 0.2, 0.06); tone(t, 4186, 0.09, 0.03); },
  curl: t => burst(t, 0.07, 0.32, 'bandpass', 4200, 1.2),
  glow: t => { tone(t, 659, 0.3, 0.14, 'sine', 0.02); tone(t, 988, 0.24, 0.06, 'sine', 0.03); },
  marble: t => { tone(t, 150, 0.12, 0.45, 'sine', 0.002, 92); burst(t, 0.05, 0.22, 'lowpass', 480, 0.7); },
};
const VOICE_MS = 360;
function voice(fn) {
  if (voices >= MAX_VOICES) { stats.skipped++; return; }
  voices++;
  stats.played++;
  fn(ctx.currentTime + 0.002);
  setTimeout(() => { voices--; }, VOICE_MS);
}

// 칠할 때. 끌어 칠할 때는 70ms 에 한 번만(겹쳐서 시끄럽지 않게), 빈칸 표시는 더 작게.
export function paint(material, { drag = false, soft = false } = {}) {
  if (!enabled || !ac()) return;
  const now = performance.now();
  if (now - lastPaint < (drag ? 70 : 28)) { stats.skipped++; return; }
  lastPaint = now;
  const f = PAINT[material] || PAINT.base;
  if (soft) voice(t => tone(t, 520, 0.04, 0.08, 'triangle'));
  else voice(f);
}

// 숫자 조건 충족: 짧고 기분 좋은 화음(도·미·솔을 살짝 펼쳐서). 한 번에 여러 개면 위 음 하나 더. 너무 잦으면 건너뜀.
export function chord(count = 1) {
  if (!enabled || !ac()) return;
  const now = performance.now();
  if (now - lastChord < 90) return;
  lastChord = now;
  stats.chords++;
  voice(t => {
    const notes = count > 1 ? [1047, 1319, 1568, 2093] : [1047, 1319, 1568];
    notes.forEach((f, k) => tone(t + k * 0.025, f, 0.32, 0.07, 'sine', 0.008));
  });
}
