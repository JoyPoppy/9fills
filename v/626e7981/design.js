// 9 Fills 디자인 시안 비교(2026-12-15 사용자 'UI/UX 디자인 고도화 및 비교 시안' + '숫자 타이포그래피').
// 기본은 정식 디자인(OFFICIAL = 시안 2 갤러리, 사용자 선택). ?original 이면 예전 Original, 다른 시안은 ?fxlab 조절판이나 주소 옵션으로.
// 화면 적용은 body 의 클래스(fin-B, hint-C, nf-outfit, ns-G …)와 CSS 변수(--d-*, --num-*)로만 — 퍼즐·저장값은 건드리지 않는다.

export const OPTIONS = {
  fin: { label: '완성 그림', items: { A: 'A Original', B: 'B Colored Glass', C: 'C Stained Glass', D: 'D Crystal Mosaic', E: 'E Ceramic Mosaic', F: 'F Luminous Glass', G: 'G Gallery Glass(제안)' } },
  anim: { label: '완성 애니메이션', items: { A: 'A 대각선 물결', B: 'B 마지막 칸에서 확산', C: 'C 반사광 통과', D: 'D 차분한 공개' } },
  hint: { label: '힌트', items: { A: 'A Original', B: 'B Amber', C: 'C Champagne', D: 'D Spotlight', E: 'E Glass Outline' } },
  dex: { label: '그림 도감', items: { A: 'A Original', B: 'B 컬렉션 진열' } },
  nf: { label: '숫자 폰트', items: { orig: 'Original', nunito: 'Nunito', quicksand: 'Quicksand', dmsans: 'DM Sans', outfit: 'Outfit', manrope: 'Manrope', fredoka: 'Fredoka', jost: 'Jost' } },
  ns: { label: '숫자 재질', items: { A: 'A Flat', B: 'B Engraved', C: 'C Embossed', D: 'D Frosted', E: 'E Ink', F: 'F Metallic', G: 'G Inner Glass' } },
  nscope: { label: '숫자 적용 범위', items: { f: '채색 타일만', all: '전체 타일' } },
  // 숫자 조건 충족 반응: A 지금 방식(빛 고리 + 살짝 떠오름) · B 차분히 가라앉기(고리·떠오름 없이 작아지며 흐려지는 전환만)
  clue: { label: '숫자 충족 반응', items: { A: 'A 빛 고리(기존)', B: 'B 차분히 가라앉기' } },
};
export const NUM_COLORS = { '': '테마 기본', '1b1a18': 'Original #1B1A18', '493b30': 'Espresso #493B30', '68533c': 'Bronze #68533C', '625b50': 'Warm Gray #625B50', '705c47': 'Mocha #705C47' };

// 세부 조절(비워 두면 시안 기본값). css: 몸(body)에 넣는 변수와 단위 변환
export const SLIDERS = {
  gap: { label: '완성 타일 간격', min: 0, max: 6, step: 0.5, unit: 'px', group: 'fin' },
  radius: { label: '완성 모서리 둥글기', min: 0, max: 12, step: 0.5, unit: 'px', group: 'fin' },
  sheen: { label: '유리 반사광 강도', min: 0, max: 100, step: 5, unit: '%', css: ['--d-sheen', v => v / 100], group: 'fin' },
  inner: { label: '내부 발광 강도', min: 0, max: 100, step: 5, unit: '%', css: ['--d-inner', v => v / 100], group: 'fin' },
  outer: { label: '외부 발광 강도', min: 0, max: 100, step: 5, unit: '%', css: ['--d-outer', v => v / 100], group: 'fin' },
  depth: { label: '타일 입체감', min: 0, max: 100, step: 5, unit: '%', css: ['--d-depth', v => v / 100], group: 'fin' },
  jitter: { label: '타일별 명도 편차', min: 0, max: 10, step: 0.5, unit: '%', css: ['--d-jitter', v => `${v}%`], group: 'fin' },
  speed: { label: '완성 애니메이션 속도', min: 0.5, max: 2, step: 0.1, unit: '배', group: 'anim' },
  hintk: { label: '힌트 강조 강도', min: 0, max: 100, step: 5, unit: '%', css: ['--d-hint', v => v / 100], group: 'hint' },
  nw: { label: '숫자 굵기', min: 300, max: 800, step: 10, unit: '', css: ['--num-weight', v => v], group: 'num' },
  nsize: { label: '숫자 크기(타일 대비)', min: 30, max: 50, step: 1, unit: '%', css: ['--num-size', v => v / 100], group: 'num' },
  ny: { label: '숫자 수직 위치', min: -8, max: 8, step: 0.5, unit: '%', css: ['--num-y', v => `${v}%`], group: 'num' },
  ndepth: { label: '음각·양각 깊이', min: 0, max: 3, step: 0.25, unit: 'px', css: ['--num-depth', v => `${v}px`], group: 'num' },
  nshadow: { label: '숫자 그림자 강도', min: 0, max: 100, step: 5, unit: '%', css: ['--num-shadow', v => v / 100], group: 'num' },
  nsheen: { label: '숫자 반사광 강도', min: 0, max: 100, step: 5, unit: '%', css: ['--num-sheen', v => v / 100], group: 'num' },
  ndone: { label: '맞춘 숫자 크기', min: 60, max: 100, step: 1, unit: '%', css: ['--num-done', v => v / 100], group: 'num' },
  nfade: { label: '맞춘 숫자 흐림', min: 0, max: 90, step: 5, unit: '%', css: ['--num-fade', v => v / 100], group: 'num' },
};

const DEFAULTS = { fin: 'A', anim: 'A', hint: 'A', dex: 'A', nf: 'orig', ns: 'A', nscope: 'f', nc: '', clue: 'A' };
// Original(시안 작업 전 모양) — 태그 mosaic-design-original. 주소에 ?original 을 붙이면 이걸로 본다.
const ORIGINAL = { ...DEFAULTS, ...Object.fromEntries(Object.keys(SLIDERS).map(k => [k, null])) };
// 정식 디자인(2026-12-15 사용자 선택 '2번이 나은 거 같아' = 추린 시안 2 갤러리). 빈 값은 Original 그대로.
export const OFFICIAL = { fin: 'G', anim: 'C', hint: 'E', dex: 'B', nf: 'manrope', ns: 'A', nscope: 'all', nc: '68533c', clue: 'B', nw: 600, nsize: 38, ndone: 78, nfade: 66 };
let base = { ...ORIGINAL, ...OFFICIAL };
export const design = { ...base };

// 숫자 타이포 시안이 하나라도 켜졌는지(켜졌을 때만 숫자 관련 덮어쓰기 CSS 가 작동 → Original 그대로 보존)
const numOn = () => design.nf !== 'orig' || design.ns !== 'A' || !!design.nc || ['nw', 'nsize', 'ny', 'ndepth', 'nshadow', 'nsheen', 'ndone', 'nfade'].some(k => design[k] != null);

export function fromParams(params) {
  if (params.has('original')) { base = { ...ORIGINAL }; Object.assign(design, base); }
  for (const k of Object.keys(DEFAULTS)) {
    const v = params.get(k);
    if (v == null) continue;
    if (k === 'nc') design.nc = /^[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
    else if (OPTIONS[k] && OPTIONS[k].items[v]) design[k] = v;
  }
  for (const [k, s] of Object.entries(SLIDERS)) {
    const v = params.get(k);
    if (v != null && v !== '' && !Number.isNaN(Number(v))) design[k] = Math.min(s.max, Math.max(s.min, Number(v)));
  }
}
export function toQuery() {
  const q = new URLSearchParams();
  if (base.fin === ORIGINAL.fin && base.nf === ORIGINAL.nf) q.set('original', '');
  for (const k of Object.keys(DEFAULTS)) if (design[k] !== base[k]) q.set(k, design[k]);
  for (const k of Object.keys(SLIDERS)) if (design[k] != null && design[k] !== base[k]) q.set(k, design[k]);
  return q.toString().replace('original=', 'original');
}
export function reset() {
  Object.assign(design, base);
}

export function apply() {
  const b = document.body;
  for (const c of [...b.classList]) if (/^(fin|anim|hint|dex|nf|ns|nscope|clue)-/.test(c)) b.classList.remove(c);
  for (const k of ['fin', 'anim', 'hint', 'dex', 'nf', 'ns', 'nscope', 'clue']) b.classList.add(`${k}-${design[k]}`);
  b.classList.toggle('numlab', numOn());
  for (const [k, s] of Object.entries(SLIDERS)) {
    if (!s.css) continue;
    if (design[k] == null) b.style.removeProperty(s.css[0]);
    else b.style.setProperty(s.css[0], s.css[1](design[k]));
  }
  if (design.nc) b.style.setProperty('--num-color', `#${design.nc}`);
  else b.style.removeProperty('--num-color');
}

// 완성 시안별 기본 모양(완성 뒤 보이는 타일 간격 px · 모서리 px). null 이면 지금 그대로 둔다.
const FIN_SHAPE = { A: [0, 0], B: [null, null], C: [1.5, 3], D: [null, 6], E: [3, 5], F: [null, null], G: [2, 4] };
export function finShape() {
  const [g, r] = FIN_SHAPE[design.fin] || FIN_SHAPE.A;
  return { gap: design.gap ?? g, radius: design.radius ?? r };
}
export const animSpeed = () => design.speed ?? 1;

// 힌트 문구 속 색 이름(실제 표시 색과 맞게)
export function hintWords() {
  switch (design.hint) {
    // act: 표시할 칸을 부르는 말 · ov: 겹치는 곳을 부르는 말(E 는 칸을 칠하지 않고 테두리만 두르므로 '테두리'로 부른다)
    case 'B': case 'D': return { base: '호박색', other: '파란', baseShort: '호박색', otherShort: '파란', act: '빛나는', ov: '옅은 파란 칸' };
    case 'C': return { base: '금빛', other: '푸른', baseShort: '금빛', otherShort: '푸른', act: '빛나는', ov: '옅은 푸른 칸' };
    case 'E': return { base: '금빛', other: '푸른', baseShort: '금빛', otherShort: '푸른', act: '테두리 친', ov: '푸른 테두리 칸' };
    default: return { base: '빨간', other: '파란', baseShort: '빨간', otherShort: '파란', act: '깜빡이는', ov: '옅은 파란 칸' };
  }
}

// ── 시험 조절판(?fxlab): 퍼즐 고르기 · 시안 고르기 · 세부 조절 · 편의 기능. 일반 화면엔 안 보인다.
export function mountLab(hooks) {
  const box = document.createElement('div');
  box.className = 'dlab';
  const open = document.createElement('button');
  open.className = 'dlab-open';
  open.type = 'button';
  open.textContent = '⚙ 시안';
  // 처음엔 숨겨 두고 '⚙ 시안' 버튼으로 연다(사용자: 테스트 조절판은 기본적으로 숨김)
  box.hidden = true;
  document.body.append(box, open);
  const sel = (k) => `<label>${OPTIONS[k].label}<select data-o="${k}">${Object.entries(OPTIONS[k].items).map(([v, t]) => `<option value="${v}"${design[k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const slider = (k) => {
    const s = SLIDERS[k], v = design[k];
    return `<label>${s.label} <output>${v == null ? '기본' : v + s.unit}</output><input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${v ?? (s.min + s.max) / 2}" data-s="${k}"></label>`;
  };
  const group = g => Object.entries(SLIDERS).filter(([, s]) => s.group === g).map(([k]) => slider(k)).join('');
  const render = () => {
    const pics = hooks.pictures();
    box.innerHTML = `<div class="dlab-head"><b>시안 비교</b><button type="button" data-a="hide">숨기기</button></div>
      <details open><summary>퍼즐</summary>
        <label>크기<select data-p="size">${[5, 6, 7, 8, 10, 12, 15, 20].map(n => `<option${hooks.size() === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>그림<select data-p="pic"><option value="">대칭 무늬</option>${pics.map(p => `<option value="${p}"${hooks.pic() === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
        <div class="dlab-btns"><button type="button" data-a="new">이 판으로</button><button type="button" data-a="near">완성 직전으로</button><button type="button" data-a="win">즉시 완성</button><button type="button" data-a="replay">완성 다시 보기</button><button type="button" data-a="hint">힌트 보기</button><button type="button" data-a="pair">겹쳐 보기 힌트</button></div>
      </details>
      <details open><summary>완성</summary>${sel('fin')}${sel('anim')}${group('fin')}${group('anim')}</details>
      <details><summary>힌트</summary>${sel('hint')}${group('hint')}</details>
      <details><summary>숫자 충족 반응</summary>${sel('clue')}</details>
      <details><summary>그림 도감</summary>${sel('dex')}<div class="dlab-btns"><button type="button" data-a="dex">도감 열기</button></div></details>
      <details><summary>숫자</summary>${sel('nf')}${sel('ns')}
        <label>숫자 색<select data-c="nc">${Object.entries(NUM_COLORS).map(([v, t]) => `<option value="${v}"${design.nc === v ? ' selected' : ''}>${t}</option>`).join('')}${design.nc && !NUM_COLORS[design.nc] ? `<option value="${design.nc}" selected>#${design.nc}</option>` : ''}</select></label>
        <label>직접 지정 <input type="color" data-c="pick" value="#${design.nc || '1b1a18'}"></label>
        ${sel('nscope')}${group('num')}
        <div class="dlab-btns"><button type="button" data-a="spec">0~9 견본 ${hooks.specimen() ? '숨기기' : '보기'}</button></div></details>
      <details><summary>손맛 연출(재질별 값)</summary><div class="dlab-fx"></div></details>
      <div class="dlab-btns dlab-foot"><button type="button" data-a="reset">기본으로</button><button type="button" data-a="copy">설정 복사</button><button type="button" data-a="share">주소 공유</button></div>
      <p class="dlab-note"></p>`;
    hooks.mountFx(box.querySelector('.dlab-fx'));
  };
  const note = t => { const n = box.querySelector('.dlab-note'); if (n) n.textContent = t; };
  const changed = (what) => { apply(); hooks.changed(what); };
  box.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.p === 'size') { hooks.labSize(Number(t.value)); render(); return; }
    if (t.dataset.p) return;
    if (t.dataset.o) { design[t.dataset.o] = t.value; changed(t.dataset.o); }
    else if (t.dataset.c === 'nc') { design.nc = t.value; changed('num'); }
    else if (t.dataset.c === 'pick') { design.nc = t.value.slice(1).toLowerCase(); changed('num'); render(); }
  });
  box.addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset.s) return;
    const s = SLIDERS[t.dataset.s];
    design[t.dataset.s] = Number(t.value);
    t.previousElementSibling.textContent = t.value + s.unit;
    changed(s.group);
  });
  box.addEventListener('click', async e => {
    const a = e.target.dataset && e.target.dataset.a;
    if (!a) return;
    if (a === 'hide') { box.hidden = true; open.hidden = false; document.body.classList.remove('has-dlab'); return; }
    if (a === 'new') { hooks.newPuzzle(Number(box.querySelector('[data-p=size]').value), box.querySelector('[data-p=pic]').value); return; }
    if (a === 'reset') { reset(); apply(); hooks.changed('all'); render(); note('기본(Original)으로 돌렸어'); return; }
    if (a === 'copy' || a === 'share') {
      const text = a === 'copy' ? JSON.stringify(design) : `${location.origin}${location.pathname}?${toQuery()}`;
      try { await navigator.clipboard.writeText(text); note(a === 'copy' ? '설정을 복사했어' : '주소를 복사했어(조절판 없이 이 시안으로 열림)'); }
      catch { note(text); }
      console.log('[design]', text);
      return;
    }
    hooks.action(a);
    if (a === 'spec') render();
  });
  open.addEventListener('click', () => { box.hidden = false; open.hidden = true; document.body.classList.add('has-dlab'); });
  render();
  return { render };
}
