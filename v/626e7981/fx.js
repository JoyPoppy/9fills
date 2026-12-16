// 9 Fills 손맛 연출(마이크로 인터랙션).
// 원칙: 게임 상태와 칸의 클래스는 main.js 가 즉시 바꾸고, 여기서는 그 뒤에 따라오는 '보이기만 하는' 효과를 얹는다.
// - 효과는 칸 안에 넣는 별도 층(<i class="fx">)과 transform·opacity 애니메이션(Web Animations)만 쓴다 → 판 배치에 영향 없음.
// - 공통 구조 하나에 재질(테마)마다 '칸 움직임'(motion)과 '효과 층'(layer)·시간·세기를 고른다(MATERIALS).
//   색만 바꾼 같은 애니메이션이 아니라, 재질마다 물성이 다르게: 달빛 차오름, 유리 사선 반사광, 금빛 모서리 반짝,
//   무광 끼워 넣는 딸깍, 종잇장 모서리가 펴짐, 대리석 묵직하게 내려앉음. (2026-12-15 Phase 1 달빛 → Phase 2 나머지)
// - 끝나면 층을 지우고, 판이 바뀌거나 되돌리기·테마 변경 때 clear() 로 남은 효과를 모두 걷는다.
import * as sound from './sound.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// 재질별 값. 시간은 ms.
// motion: 칸 움직임 — press(눌렸다 돌아옴) · snap(눌러 끼우고 살짝 튕김) · drop(위에서 내려앉음) · settle(종이처럼 살짝 눌려 자리잡음)
// press: 가장 눌린 크기 · pressMs: 가장 눌린 순간 · riseMs: 칸 움직임 전체 시간
// layer: 효과 층 — glow(안에서 차올라 번지는 빛) · sheen(은은한 빛) · sweep(사선 반사광) · glint(금빛 반짝 + 따뜻한 윤) · shade(누르는 그늘) · flap(말린 모서리가 펴짐)
// total: 효과 층 시간 · peak: 효과 층 최고 불투명도 · spread: 칸 밖으로 번지는 정도(칸 크기 대비)
// trailMs·trailPeak: 끌어 칠할 때(빛의 잔향은 길고 약하게) · clueMs·clueLift: 숫자 조건 충족 반짝임
export const MATERIALS = {
  base: { label: '기본', motion: 'press', press: 0.95, pressMs: 45, riseMs: 110, layer: 'sheen', total: 210, peak: 0.5, spread: 0, trailMs: 420, trailPeak: 0.32, clueMs: 380, clueLift: 1.12 },
  glow: { label: '달빛', motion: 'press', press: 0.94, pressMs: 50, riseMs: 120, layer: 'glow', total: 240, peak: 0.95, spread: 0.22, trailMs: 640, trailPeak: 0.62, clueMs: 420, clueLift: 1.16 },
  glass: { label: '유리', motion: 'press', press: 0.965, pressMs: 40, riseMs: 130, layer: 'sweep', total: 220, peak: 0.9, spread: 0, trailMs: 260, trailPeak: 0.7, clueMs: 360, clueLift: 1.12 },
  matte: { label: '무광', motion: 'snap', press: 0.92, pressMs: 38, riseMs: 140, layer: 'shade', total: 140, peak: 0.55, spread: 0, trailMs: 140, trailPeak: 0.4, clueMs: 320, clueLift: 1.1 },
  gold: { label: '금빛', motion: 'press', press: 0.955, pressMs: 45, riseMs: 130, layer: 'glint', total: 280, peak: 0.85, spread: 0, trailMs: 320, trailPeak: 0.6, clueMs: 440, clueLift: 1.15 },
  curl: { label: '종잇장', motion: 'settle', press: 0.97, pressMs: 55, riseMs: 170, layer: 'flap', total: 220, peak: 0.95, spread: 0, trailMs: 220, trailPeak: 0.8, clueMs: 380, clueLift: 1.12 },
  marble: { label: '대리석', motion: 'drop', press: 0.985, pressMs: 110, riseMs: 180, layer: 'shade', total: 180, peak: 0.42, spread: 0, trailMs: 180, trailPeak: 0.32, clueMs: 360, clueLift: 1.1 },
};
// 공통 값: 끌 때 칸 사이 시간차, 동시에 남는 잔향 수, 숫자 반짝임 순서 간격·최대 단계
export const params = { dragStagger: 14, trailCap: 14, clueStagger: 20, clueStaggerCap: 6, enabled: true };

let name = 'base';
let mat = MATERIALS.base;
const live = new Map(); // 효과가 걸린 칸 → { anims, layer, trail }
const trail = []; // 끌기 잔향 순서(오래된 것부터)
const clueFx = new Set(); // 숫자 반짝임(빛 고리 층 + 숫자 애니메이션)

export function setMaterial(n) {
  name = MATERIALS[n] ? n : 'base';
  mat = MATERIALS[name];
  clear();
}
export const material = () => name;

// 남은 효과를 모두 걷는다(새 판·되돌리기·처음부터·테마 변경)
export function clear() {
  for (const [cell, e] of live) stop(cell, e);
  live.clear();
  trail.length = 0;
  for (const c of clueFx) { for (const a of c.anims) a.cancel(); c.ring.remove(); }
  clueFx.clear();
}
// 지금 남아 있는 효과 수(시험·조절판용)
export const activeCount = () => live.size + clueFx.size;
function stop(cell, e) {
  for (const a of e.anims) a.cancel();
  if (e.layer) e.layer.remove();
}
function finish(cell, e) {
  if (live.get(cell) !== e) return;
  stop(cell, e);
  live.delete(cell);
  const k = trail.indexOf(e);
  if (k >= 0) trail.splice(k, 1);
}
// 애니메이션이 끝나면 정리(취소되면 clear 가 이미 정리함). onfinish 이벤트 대신 finished 약속 — 뒤쪽 탭에서도 확실히.
function done(anim, fn) { anim.finished.then(fn, () => {}); }

// ── 칸 움직임(재질별). 마지막은 언제나 원래 모습(scale 1, 제자리).
function motionFrames(m, soft) {
  const p = soft ? 1 - (1 - m.press) * 0.5 : m.press, at = Math.min(0.9, m.pressMs / m.riseMs);
  const ease = 'cubic-bezier(.3,.7,.4,1)';
  switch (m.motion) {
    case 'snap': // 눌러 끼우고 살짝 튕겨 자리잡음
      return [{ transform: 'scale(1)' }, { transform: `scale(${p})`, offset: at, easing: 'cubic-bezier(.5,0,.7,1)' },
        { transform: `scale(${1 + (1 - p) * 0.25})`, offset: Math.min(0.95, at + 0.4), easing: ease }, { transform: 'scale(1)' }];
    case 'drop': // 살짝 들린 곳에서 무게 있게 내려앉아 한 번 눌림
      return [{ transform: `translateY(-7%) scale(${1 + (1 - p) * 2})`, easing: 'cubic-bezier(.55,0,.85,.35)' },
        { transform: `translateY(0) scale(${p})`, offset: at, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'translateY(0) scale(1)' }];
    case 'settle': // 종이: 아래로 살짝 눌렸다 펴짐(세로로 조금 더)
      return [{ transform: 'scale(1,1)' }, { transform: `scale(${1 - (1 - p) * 0.6},${p})`, offset: at, easing: ease }, { transform: 'scale(1,1)' }];
    default: // press
      return [{ transform: 'scale(1)' }, { transform: `scale(${p})`, offset: at, easing: ease }, { transform: 'scale(1)' }];
  }
}

// ── 효과 층(재질별). 층 하나 + 필요하면 안쪽 조각(<b>)을 따로 움직인다.
function makeLayer(cell, m) {
  const layer = document.createElement('i');
  layer.className = `fx fx-light fx-${m.layer} fx-${name}`;
  if (m.spread) layer.style.inset = `${-m.spread * 100}%`;
  if (m.layer === 'sweep' || m.layer === 'glint') layer.appendChild(document.createElement('b'));
  if (m.layer === 'glint') {
    // 금빛 반짝임은 칸마다 다른 모서리에서(같은 판에서 단조롭지 않게)
    const k = Number(cell.dataset.i || 0) % 4;
    layer.dataset.corner = ['tr', 'tl', 'br', 'bl'][k];
  }
  cell.appendChild(layer);
  return layer;
}
function layerAnims(layer, m, { drag, delay, reduce }) {
  const total = drag ? m.trailMs : m.total, peak = drag ? m.trailPeak : m.peak;
  const opt = { duration: reduce ? 160 : total, delay, fill: 'backwards' };
  if (reduce) return [layer.animate([{ opacity: peak * 0.6 }, { opacity: 0 }], opt)];
  const rise = Math.min(0.9, m.riseMs / total), dip = Math.min(rise * 0.9, m.pressMs / total);
  switch (m.layer) {
    case 'sweep': { // 유리: 표면을 가로지르는 사선 반사광
      const band = layer.firstChild;
      return [
        layer.animate([{ opacity: 0 }, { opacity: peak, offset: 0.15 }, { opacity: peak, offset: 0.7 }, { opacity: 0 }], opt),
        band.animate([{ transform: 'translateX(-115%) skewX(-18deg)' }, { transform: 'translateX(115%) skewX(-18deg)' }], { ...opt, easing: 'cubic-bezier(.4,.1,.3,1)' }),
      ];
    }
    case 'glint': { // 금빛: 따뜻한 윤이 돌고 모서리에서 작은 별빛이 반짝
      const star = layer.firstChild;
      return [
        // 곡선은 구간마다(전체에 걸면 가장 밝은 순간이 앞으로 쏠림)
        layer.animate([{ opacity: 0, easing: 'ease-out' }, { opacity: peak, offset: 0.25, easing: 'ease-in' }, { opacity: 0 }], opt),
        star.animate([
          { transform: 'scale(0) rotate(0deg)', opacity: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
          { transform: 'scale(1.1) rotate(45deg)', opacity: 1, offset: 0.38, easing: 'cubic-bezier(.5,0,.75,.5)' },
          { transform: 'scale(0) rotate(100deg)', opacity: 0 },
        ], opt),
      ];
    }
    case 'shade': // 무광·대리석: 누르는 순간 표면이 살짝 그늘짐(무광) / 내려앉는 순간 바닥 그림자(대리석)
      return [layer.animate([{ opacity: 0, easing: 'ease-out' }, { opacity: peak, offset: Math.max(0.05, Math.min(0.85, m.pressMs / total)), easing: 'ease-in-out' }, { opacity: 0 }], opt)];
    case 'flap': // 종잇장: 크게 말려 있던 모서리가 펴지며 원래 작은 말림으로
      return [layer.animate([
        { opacity: peak, transform: 'scale(1.9) rotate(-9deg)' },
        { opacity: peak * 0.8, transform: 'scale(1.15) rotate(-2deg)', offset: 0.6 },
        { opacity: 0, transform: 'scale(1) rotate(0deg)' },
      ], { ...opt, easing: 'cubic-bezier(.2,.7,.25,1)' })];
    default: // glow · sheen: 안에서 차오르는 빛(눌릴 땐 잠깐 어두웠다가 돌아오며 가득 → 가라앉음)
      return [layer.animate([
        { opacity: 0, transform: 'scale(.55)' },
        { opacity: peak * 0.2, transform: 'scale(.7)', offset: dip },
        { opacity: peak, transform: 'scale(1)', offset: rise, easing: drag ? 'cubic-bezier(.25,.6,.3,1)' : 'ease-out' },
        { opacity: 0, transform: 'scale(1.06)' },
      ], opt)];
  }
}

// 칸 하나가 칠해졌을 때. value: 1 칠함, 2 빈칸 표시(가볍게 눌리기만), 0 지움(효과 없음)
// drag: 끌어서 이어 칠한 칸(잔향·소리 간격), delay: 끄는 경로를 따라 차례로
export function paint(cell, { value, drag = false, delay = 0 } = {}) {
  if (!cell) return;
  // 이 칸에 남은 앞 효과는 먼저 걷는다(지웠는데 빛이 남아 칠한 것처럼 보이지 않게)
  const old = live.get(cell);
  if (old) finish(cell, old);
  if (value !== 0) sound.paint(name, { drag, soft: value === 2 });
  if (!params.enabled || value === 0) return;
  const e = { anims: [], layer: null };
  live.set(cell, e);
  const reduce = reduceMotion.matches;
  if (!reduce) e.anims.push(cell.animate(motionFrames(mat, value === 2), { duration: mat.riseMs, delay, easing: 'linear' }));
  if (value === 1) {
    e.layer = makeLayer(cell, mat);
    const anims = layerAnims(e.layer, mat, { drag, delay, reduce });
    e.anims.push(...anims);
    done(anims[0], () => finish(cell, e));
    // 끌기 잔향: 너무 많이 쌓이면 오래된 것부터 빨리 가라앉힌다(화면이 지나치게 밝아지지 않게)
    if (drag) {
      e.trail = true;
      trail.push(e);
      while (trail.length > params.trailCap) {
        const t = trail.shift();
        for (const x of t.anims) x.playbackRate = 4;
      }
    }
  } else {
    const a = e.anims[0];
    if (a) done(a, () => finish(cell, e));
    else live.delete(cell);
  }
}

// 숫자 조건이 새로 충족됐을 때(이미 충족된 숫자는 main.js 가 걸러서 넘기지 않는다).
// cells 는 반응할 순서대로. 순서마다 clueStagger 만큼 늦게, 최대 clueStaggerCap 단계까지만 늦춘다(전체 지연 상한).
// 그 뒤 숫자는 원래대로 작아지고 흐려진다(CSS done) — 여기서는 그 앞에 짧은 빛만.
export function clueDone(cells) {
  if (!cells.length) return;
  sound.chord(cells.length);
  // 디자인 시안 '차분히 가라앉기'(body.clue-B): 빛 고리·떠오름 없이 CSS 전환(작아지며 흐려짐)만
  if (!params.enabled || document.body.classList.contains('clue-B')) return;
  const reduce = reduceMotion.matches;
  // 반짝일 숫자 색: 칠한 칸 위 숫자와 안 칠한 칸 위 숫자는 바탕이 반대라 따로(바탕과 대비되게)
  const cs = getComputedStyle(document.body);
  const hiOpen = cs.getPropertyValue('--fx-clue-hi').trim() || '#d29b1e';
  const hiFill = cs.getPropertyValue('--fx-clue-hi-fill').trim() || hiOpen;
  cells.forEach((cell, k) => {
    const span = cell.querySelector(':scope > span');
    if (!span) return;
    const hi = cell.classList.contains('f') ? hiFill : hiOpen;
    const delay = Math.min(k, params.clueStaggerCap) * params.clueStagger;
    const ring = document.createElement('i');
    ring.className = `fx fx-ring fx-${name}`;
    cell.appendChild(ring);
    const ra = ring.animate(reduce
      ? [{ opacity: 0.7 }, { opacity: 0 }]
      : [
        { opacity: 0, transform: 'scale(.6)' },
        { opacity: 0.9, transform: 'scale(1)', offset: 0.28 },
        { opacity: 0, transform: 'scale(1.25)' },
      ], { duration: mat.clueMs, delay, easing: 'ease-out', fill: 'backwards' });
    const c = { ring, anims: [ra] };
    clueFx.add(c);
    done(ra, () => { ring.remove(); clueFx.delete(c); });
    // 숫자: 잠깐 밝아지고 살짝 떠올랐다가 원래 '맞춘 숫자'(작고 흐린) 모습으로. 마지막 키프레임은 지금 스타일(암묵적 끝).
    if (!reduce) {
      c.anims.push(span.animate([
        { transform: 'scale(1)', color: hi },
        { transform: `scale(${mat.clueLift})`, color: hi, offset: 0.3 },
      ], { duration: mat.clueMs, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }));
    }
  });
}

// ── 완성 연출(Phase 3): 하나의 작품이 완성되는 느낌. 폭죽·흔들림·큰 팝업 없이, 시간표대로 차례차례.
// 1 마지막 칸 반응(paint 가 이미 시작) → 2 숫자가 대각선 순서로 사라짐 → 3 칸이 살짝 커지며 틈이 메워지고 모서리가 각져 한 장으로
// (transform 만 — 레이아웃 그대로) → 4 그림 색이 물결처럼(칠한 칸 위 그림 색 층) → 5 주변 UI가 물러나 감상 상태
// → 6 작품명이 떠오름 → 7 새 그림이면 작은 그림이 도감 버튼으로 날아가 숫자가 오름.
// 시간(ms)은 params.finale 로 조절(?fxlab). 판이 바뀌면 cancelFinale().
params.finale = { nums: 170, join: 420, color: 520, wave: 420, title: 120, dexFly: 950 };
let fin = null;
export function cancelFinale() {
  if (!fin) return;
  for (const t of fin.timers) clearTimeout(t);
  for (const a of fin.anims) a.cancel();
  for (const el of fin.els) el.remove();
  fin = null;
}
// look: 완성 그림 시안(A 원래 — 이어져 단색 / B~G 재질을 살린 색 타일, design.css) · anim: 완성 애니메이션 시안
// (A 대각선 물결 / B 마지막 칸에서 퍼짐 / C 다 같이 바뀐 뒤 하나의 사선 반사광 / D 움직임 적게 차분히) · shape: 완성 뒤 타일 간격·모서리
// speed: 연출 빠르기 배수 · instant: 연출 없이 바로 완성 모습(조절판에서 시안을 바꿀 때)
export function finale({ board, cells, w, color, title = [], fresh = null, lastIndex = -1, look = 'A', anim = 'A', shape = { gap: 0, radius: 0 },
  speed = 1, instant = false, onAdmire = () => {}, onDone = () => {} }) {
  cancelFinale();
  const reduce = reduceMotion.matches;
  const k = 1 / Math.max(0.2, speed);
  const P = Object.fromEntries(Object.entries(params.finale).map(([n, v]) => [n, v * k]));
  const f = (fin = { timers: [], anims: [], els: [] });
  const at = (ms, fn) => (instant ? fn() : f.timers.push(setTimeout(fn, ms)));
  const anim_ = (el, frames, opt) => {
    const a = el.animate(frames, { fill: 'both', ...opt, ...(instant ? { delay: 0, duration: 1 } : {}) });
    if (instant) a.finish();
    f.anims.push(a);
    return a;
  };
  const n = cells.length, h = Math.round(n / w);
  const diag = i => (i % w) + Math.floor(i / w), maxD = (w - 1) + (h - 1);
  const lx = lastIndex >= 0 ? lastIndex % w : 0, ly = lastIndex >= 0 ? Math.floor(lastIndex / w) : 0;
  const dist = i => Math.hypot((i % w) - lx, Math.floor(i / w) - ly);
  const maxDist = Math.max(1, ...cells.map((c, i) => dist(i)));
  const calm = anim === 'D';
  // 2) 숫자: 대각선(B 는 마지막 칸에서 거리) 순서로 흐려지며 작아짐 · D 는 다 같이 천천히
  cells.forEach((c, i) => {
    const sp = c.querySelector(':scope > span');
    if (!sp) return;
    const order = anim === 'B' ? dist(i) / maxDist * maxD : diag(i);
    anim_(sp, [{ opacity: getComputedStyle(sp).opacity }, { opacity: 0, transform: reduce || calm ? 'none' : 'scale(.72)' }],
      { duration: (calm ? 700 : 320) * k, delay: calm ? P.nums : P.nums + order * 6 * k, easing: calm ? 'ease-in-out' : 'ease-in' });
  });
  // 3) 타일 모양: 완성 뒤 보이는 간격(shape.gap)이 되도록 칸을 키우고(transform 만), 모서리는 shape.radius 로
  const r0 = cells[0].getBoundingClientRect();
  const gapNow = parseFloat(getComputedStyle(board).columnGap) || 0;
  const s = shape.gap == null || !r0.width ? 1 : (r0.width + gapNow - shape.gap + (look === 'A' ? 0.5 : 0)) / r0.width;
  at(P.join, () => board.classList.add('joined'));
  if ((s !== 1 || shape.radius != null) && !reduce) {
    cells.forEach((c, i) => {
      const from = { transform: 'scale(1)', borderRadius: getComputedStyle(c).borderRadius };
      const to = { transform: `scale(${s})` };
      if (shape.radius != null) to.borderRadius = `${shape.radius}px`;
      anim_(c, [from, to], { duration: (calm ? 700 : 460) * k, delay: calm ? P.join : P.join + diag(i) * 3 * k, easing: 'cubic-bezier(.4,0,.2,1)' });
    });
  }
  // 4) 그림 색: 칠한 칸 위 '그림 색 층'(A 는 단색, B~G 는 재질을 살린 색 타일 — design.css 의 .pic-*)
  const filled = new Set();
  cells.forEach((c, i) => { if (c.classList.contains('f')) filled.add(i); });
  const step = maxD ? Math.min(30 * k, P.wave / maxD) : 0;
  let last = 0;
  const durC = (anim === 'C' ? 520 : calm ? 900 : 380) * k;
  cells.forEach((c, i) => {
    if (!filled.has(i)) return;
    const o = document.createElement('i');
    const x = i % w, y = Math.floor(i / w);
    if (look === 'A') { o.className = 'fx-pic'; o.style.background = color; }
    else {
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx < 0 || ny < 0 || nx >= w || ny >= h || !filled.has(ny * w + nx); });
      o.className = `fx-pic glasspx pic-${look}${edge ? ' pic-edge' : ''}`;
      o.style.setProperty('--pic', color);
      o.style.setProperty('--j', ((((i * 2654435761) >>> 0) % 200) / 100 - 1).toFixed(2));
      o.style.setProperty('--px', (w > 1 ? x / (w - 1) : 0).toFixed(3));
      o.style.setProperty('--py', (h > 1 ? y / (h - 1) : 0).toFixed(3));
      o.style.setProperty('--pp', ((w > 1 ? x / (w - 1) : 0) / 2 + (h > 1 ? y / (h - 1) : 0) / 2).toFixed(3));
    }
    c.appendChild(o);
    f.els.push(o);
    const d = anim === 'B' ? P.color * 0.7 + dist(i) / maxDist * P.wave : anim === 'C' || calm ? P.color : P.color + diag(i) * step;
    last = Math.max(last, d);
    anim_(o, [{ opacity: 0 }, { opacity: 1 }], { duration: reduce ? 250 : durC, delay: reduce ? 0 : d, easing: calm ? 'ease-in-out' : 'ease-out' });
  });
  // B: 마지막 칸에서 부드러운 빛이 번지며 시작
  if (anim === 'B' && lastIndex >= 0 && !reduce && !instant) {
    const bl = document.createElement('i');
    bl.className = 'fx-bloom';
    bl.style.setProperty('--pic', color);
    cells[lastIndex].appendChild(bl);
    f.els.push(bl);
    anim_(bl, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 0.85, transform: 'scale(1.4)', offset: 0.25 }, { opacity: 0, transform: 'scale(3)' }],
      { duration: 900 * k, delay: P.color * 0.45, easing: 'ease-out' });
  }
  const colorEnd = (reduce ? 250 : last + durC);
  // C: 다 바뀐 뒤, 작품 전체를 하나의 사선 반사광이 천천히 지나감(칸마다 같은 광원 — design.css .sweeping)
  if (anim === 'C' && look !== 'A' && !reduce && !instant) {
    at(colorEnd - 80, () => {
      board.style.setProperty('--wn', String(2 * Math.max(1, Math.max(w, h) - 1))); // 대각선 한 칸 = --pp 1/(2(n-1))
      board.classList.add('sweeping');
      const sw = board.animate([{ '--sweep': -0.25 }, { '--sweep': 1.25 }], { duration: 1300 * k, easing: 'cubic-bezier(.45,.05,.4,1)' });
      f.anims.push(sw);
      done(sw, () => board.classList.remove('sweeping'));
    });
  }
  // 5) 감상 상태
  at(Math.max(0, colorEnd - 120), () => onAdmire());
  // 6) 작품명
  const tdur = (calm ? 800 : 520) * k, tgap = (calm ? 220 : 150) * k;
  title.forEach((el, i) => anim_(el, [{ opacity: 0, transform: reduce || calm ? 'none' : 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
    { duration: tdur, delay: colorEnd - 200 * k + P.title + i * tgap, easing: 'cubic-bezier(.2,.7,.3,1)' }));
  const titleEnd = colorEnd - 200 * k + P.title + title.length * tgap + 400 * k;
  // 7) 도감 등록: 새 그림이면 작은 그림이 도감 버튼으로(D·즉시는 날리지 않고 숫자만 오르며 버튼이 살짝 부풂)
  let end = instant ? 0 : titleEnd;
  if (fresh && fresh.target) {
    const t0 = instant ? 0 : titleEnd - 150 * k;
    // 그사이 다른 화면으로 나갔으면(판이 안 보이면) 날리지 않고 숫자만 올린다
    at(t0, () => {
      if (instant || calm || !board.offsetParent) { fresh.onArrive(); if (!instant && board.offsetParent) pulse(fresh.target); }
      else flyToDex(f, board, fresh, reduce);
    });
    if (!instant) end = t0 + (calm ? 0 : P.dexFly) + 200 * k;
  }
  at(end, () => onDone());
}
function flyToDex(f, board, { solution, w, color, target, onArrive }, reduce) {
  if (reduce) { onArrive(); return; }
  const px = Math.max(2, Math.floor(54 / w)), size = px * w;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = color;
  solution.forEach((v, i) => { if (v) ctx.fillRect((i % w) * px, Math.floor(i / w) * px, px, px); });
  cv.className = 'fx-thumb';
  const b = board.getBoundingClientRect(), t = target.getBoundingClientRect();
  const x0 = b.left + b.width / 2 - size / 2, y0 = b.top + b.height / 2 - size / 2;
  cv.style.left = `${x0}px`;
  cv.style.top = `${y0}px`;
  document.body.appendChild(cv);
  f.els.push(cv);
  const dx = t.left + t.width / 2 - (x0 + size / 2), dy = t.top + t.height / 2 - (y0 + size / 2);
  const a = cv.animate([
    { opacity: 0, transform: 'translate(0,0) scale(.6)', easing: 'cubic-bezier(.2,.7,.3,1)' },
    { opacity: 1, transform: 'translate(0,-12px) scale(1.15)', offset: 0.28, easing: 'cubic-bezier(.5,0,.3,1)' },
    { opacity: 1, transform: `translate(${dx}px,${dy}px) scale(.3)`, offset: 0.9 },
    { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.2)` },
  ], { duration: params.finale.dexFly, fill: 'both' });
  f.anims.push(a);
  done(a, () => { cv.remove(); onArrive(); pulse(target); });
}
// 버튼이 살짝 부풀었다 돌아옴(도감 숫자가 오를 때)
export function pulse(el) {
  if (!el || reduceMotion.matches) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 460, easing: 'cubic-bezier(.3,.7,.4,1)' });
}

// 시험용 조절판(?fxlab): 일반 화면엔 안 나온다. 값을 바꾸면 바로 다음 칠하기부터 적용. 지금 테마의 재질 값을 바꾼다.
export function mountLab(onChange = () => {}, onReplay = null, host = null) {
  const box = host || document.createElement('div');
  if (!host) box.className = 'fxlab';
  const fields = [
    ['press', '눌림 크기', 0.85, 1, 0.005], ['pressMs', '눌림 시점(ms)', 20, 160, 5], ['riseMs', '칸 움직임(ms)', 60, 300, 10],
    ['total', '효과 시간(ms)', 100, 600, 10], ['peak', '효과 세기', 0, 1, 0.05], ['spread', '빛 번짐', 0, 0.5, 0.02],
    ['trailMs', '끌기 효과 시간(ms)', 100, 1400, 20], ['trailPeak', '끌기 효과 세기', 0, 1, 0.05], ['clueMs', '숫자 반짝(ms)', 150, 900, 10], ['clueLift', '숫자 떠오름', 1, 1.4, 0.01],
  ];
  const common = [['dragStagger', '끌기 시간차(ms)', 0, 40, 1], ['trailCap', '잔향 최대 수', 2, 40, 1], ['clueStagger', '숫자 순서 간격(ms)', 0, 60, 1], ['clueStaggerCap', '숫자 순서 최대 단계', 0, 12, 1]];
  const render = () => {
    const m = MATERIALS[name];
    box.innerHTML = `<b>연출 조절 · ${m.label}(${name}) · ${m.motion}/${m.layer}</b><label class="row"><input type="checkbox" ${params.enabled ? 'checked' : ''} data-k="enabled"> 연출 켜기</label>`
      + fields.map(([k, t, a, b, s]) => `<label>${t} <output>${m[k]}</output><input type="range" min="${a}" max="${b}" step="${s}" value="${m[k]}" data-m="${k}"></label>`).join('')
      + common.map(([k, t, a, b, s]) => `<label>${t} <output>${params[k]}</output><input type="range" min="${a}" max="${b}" step="${s}" value="${params[k]}" data-p="${k}"></label>`).join('')
      + '<b style="margin-top:8px">완성 연출(ms)</b>'
      + [['nums', '숫자 사라짐 시작', 0, 800, 10], ['join', '칸 이어짐 시작', 0, 1200, 10], ['color', '그림 색 시작', 0, 1500, 10], ['wave', '색 물결 전체 길이', 0, 1200, 10], ['title', '작품명 늦춤', -400, 800, 10], ['dexFly', '도감으로 날아가기', 300, 2000, 10]]
        .map(([k, t, a, b, st]) => `<label>${t} <output>${params.finale[k]}</output><input type="range" min="${a}" max="${b}" step="${st}" value="${params.finale[k]}" data-f="${k}"></label>`).join('')
      + '<button type="button" data-copy>값 복사</button>' + (onReplay ? ' <button type="button" data-replay>완성 연출 다시 보기</button>' : '');
  };
  box.addEventListener('input', ev => {
    const t = ev.target, m = MATERIALS[name];
    if (t.dataset.k === 'enabled') params.enabled = t.checked;
    else if (t.dataset.m) { m[t.dataset.m] = Number(t.value); t.previousElementSibling.textContent = t.value; }
    else if (t.dataset.p) { params[t.dataset.p] = Number(t.value); t.previousElementSibling.textContent = t.value; }
    else if (t.dataset.f) { params.finale[t.dataset.f] = Number(t.value); t.previousElementSibling.textContent = t.value; }
    onChange();
  });
  box.addEventListener('click', ev => {
    if (ev.target.hasAttribute('data-replay')) { onReplay(); return; }
    if (!ev.target.hasAttribute('data-copy')) return;
    const text = JSON.stringify({ [name]: MATERIALS[name], params });
    navigator.clipboard?.writeText(text).catch(() => {});
    console.log('[fxlab]', text);
  });
  render();
  if (!host) document.body.appendChild(box);
  return { refresh: render };
}
