// 큰 그림 한 판 시험(?whole[=장 번호], 2026-12-15 사용자 "큰 그림을 스크롤·드래그·줌 하면서 한 판으로 해 보고 싶다").
// 칠하기 입력(main.js)은 그대로 두고, 판을 감싸는 창(.zoomwrap)과 칸 크기(--cell)·틈(--gap)만 다룬다.
//  · PC: 휠 = 확대/축소(포인터 자리 기준, 트랙패드 핀치도), 가운데 버튼 끌기·스페이스+끌기 = 화면 옮기기, + − 0 키
//  · 폰: 한 손가락 = 칠하기(그대로), 두 손가락 = 옮기기 + 핀치 확대/축소
//  · 오른쪽 아래 − 전체 + 버튼
// 쓰는 곳: Very Hard(큰 그림 한 판, 정식 — 2026-12-15 사용자 '하드한 플레이를 원하는 사람을 위한 메뉴로') · 시험 주소 ?whole=N

const MAX_CELL = 56, READ_CELL = 26; // 시작 크기: 숫자를 편하게 읽을 수 있는 칸
const gapOf = c => Math.max(1, Math.round(c * 0.1)); // 칸이 작아지면 틈도 좁게(40px → 4px, 12px → 1px)

// onView: 확대·옮기기로 보는 자리가 바뀔 때(진행 저장용)
export function mountWhole(board, { cancelPaint = () => {}, header = null, onView = () => {} } = {}) {
  const box = document.createElement('div');
  box.className = 'zoombox off';
  const wrap = document.createElement('div');
  wrap.className = 'zoomwrap';
  const bar = document.createElement('div');
  bar.className = 'zoombar';
  bar.innerHTML = '<button type="button" data-z="out" aria-label="축소">−</button><button type="button" data-z="fit">전체</button><button type="button" data-z="in" aria-label="확대">+</button>';
  board.before(box);
  box.append(wrap, bar);
  wrap.append(board);

  let on = false, w = 0, cell = READ_CELL;
  // 게임 화면을 위 메뉴 줄 바로 아래부터 화면 맨 아래까지 고정(index.html body.whole-on). 메뉴 줄 높이는 재서 넘긴다
  function layout() {
    const top = header ? Math.ceil(header.getBoundingClientRect().bottom) + 4 : 60;
    document.body.style.setProperty('--top-h', `${top}px`);
  }
  window.addEventListener('resize', () => {
    if (!on) return;
    layout();
    if (cell < minCell()) { cell = minCell(); apply(); } // 창이 커져 '전체'보다 작아졌으면 맞춘다
  });
  const fitCell = () => {
    // 스크롤바가 생겼다 없어져도 같은 값이 나오게 창 바깥 크기(offset)에서 안쪽 여백만 뺀다
    const room = Math.min(wrap.offsetWidth, wrap.offsetHeight) - 24;
    let c = Math.floor(room / w);
    while (c > 4 && c * w + gapOf(c) * (w - 1) > room) c--;
    return Math.max(4, c);
  };
  const minCell = () => Math.min(fitCell(), READ_CELL);
  wrap.addEventListener('scroll', () => { if (on) onView(); }, { passive: true });
  function apply() {
    if (on) onView();
    board.style.setProperty('--cell', `${cell}px`);
    board.style.setProperty('--gap', `${gapOf(cell)}px`);
    board.classList.toggle('tiny', cell < 30);
  }
  // 화면 좌표 (ax, ay) 아래의 판 자리를 그대로 두고 칸 크기만 바꾼다
  function setCell(c, ax, ay) {
    const next = Math.round(Math.min(MAX_CELL, Math.max(minCell(), c)) * 2) / 2;
    if (next === cell) return;
    const r0 = board.getBoundingClientRect(), p0 = cell + gapOf(cell);
    const bx = (ax - r0.left) / p0, by = (ay - r0.top) / p0;
    cell = next;
    apply();
    const r1 = board.getBoundingClientRect(), p1 = cell + gapOf(cell);
    wrap.scrollLeft += r1.left - (ax - bx * p1);
    wrap.scrollTop += r1.top - (ay - by * p1);
  }
  const center = () => { const r = wrap.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function fit() {
    cell = Math.min(MAX_CELL, fitCell());
    apply();
    wrap.scrollTo(0, 0);
  }

  bar.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.z === 'fit') fit();
    else setCell(cell * (b.dataset.z === 'in' ? 1.3 : 1 / 1.3), ...center());
  });
  // 휠 = 확대/축소(사용자: 스크롤로 줌 인/아웃이 자연스러움). 트랙패드 핀치(Ctrl+휠로 온다)도 같이. 옮기기는 가운데 버튼 끌기
  wrap.addEventListener('wheel', e => {
    if (!on) return;
    e.preventDefault();
    // 마우스 휠 한 칸(약 100)은 1.35배까지만, 트랙패드 핀치(작은 값 여러 번)는 부드럽게
    setCell(cell * Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) * 0.006), e.clientX, e.clientY);
  }, { passive: false });

  // 옮기기: 가운데 버튼·스페이스+끌기(마우스), 두 손가락(터치). 판의 칠하기보다 먼저 받아서(capture) 막는다
  let space = false, pan = null;
  const touches = new Map();
  let pinch = null;
  wrap.addEventListener('pointerdown', e => {
    if (!on) return;
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        cancelPaint(); // 첫 손가락이 막 칠하던 것은 되돌린다
        const [[x1, y1], [x2, y2]] = [...touches.values()];
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, r = board.getBoundingClientRect(), p = cell + gapOf(cell);
        pinch = { d0: Math.hypot(x2 - x1, y2 - y1) || 1, c0: cell, bx: (mx - r.left) / p, by: (my - r.top) / p };
      }
      if (touches.size >= 2) { e.stopPropagation(); e.preventDefault(); }
      return;
    }
    if (e.pointerType === 'mouse' && (e.button === 1 || space)) {
      e.stopPropagation();
      e.preventDefault();
      pan = { x: e.clientX, y: e.clientY };
      wrap.classList.add('panning');
    }
  }, { capture: true });
  let frame = 0, lastMove = null;
  window.addEventListener('pointermove', e => {
    if (pan && e.pointerType === 'mouse') {
      wrap.scrollLeft -= e.clientX - pan.x;
      wrap.scrollTop -= e.clientY - pan.y;
      pan = { x: e.clientX, y: e.clientY };
      return;
    }
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (!pinch || touches.size < 2) return;
    lastMove = [...touches.values()];
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!pinch || !lastMove) return;
      const [[x1, y1], [x2, y2]] = lastMove;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      cell = Math.round(Math.min(MAX_CELL, Math.max(minCell(), pinch.c0 * Math.hypot(x2 - x1, y2 - y1) / pinch.d0)) * 2) / 2;
      apply();
      // 두 손가락을 처음 댄 판 자리가 지금 두 손가락 가운데에 오게
      const r = board.getBoundingClientRect(), p = cell + gapOf(cell);
      wrap.scrollLeft += r.left - (mx - pinch.bx * p);
      wrap.scrollTop += r.top - (my - pinch.by * p);
    });
  });
  const lift = e => {
    if (pan && e.pointerType === 'mouse') { pan = null; wrap.classList.remove('panning'); }
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
  };
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  // 가운데 버튼: 브라우저 자동 스크롤(동그라미 표시)·새 탭 열기를 막고 옮기기만
  wrap.addEventListener('mousedown', e => { if (on && e.button === 1) e.preventDefault(); });
  wrap.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });

  window.addEventListener('keydown', e => {
    if (!on || e.target.closest('input, textarea, select')) return;
    if (e.key === ' ') { e.preventDefault(); if (!space) { space = true; wrap.classList.add('grab'); } }
    else if (e.key === '+' || e.key === '=') setCell(cell * 1.3, ...center());
    else if (e.key === '-') setCell(cell / 1.3, ...center());
    else if (e.key === '0') fit();
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') { space = false; wrap.classList.remove('grab'); } });

  return {
    // 큰 판 시작: 판 전체가 숫자를 읽을 만한 크기로 들어가면 전체, 아니면 읽기 좋은 크기로 왼쪽 위부터
    start(size) {
      on = true;
      w = size;
      box.classList.remove('off');
      document.body.classList.add('whole-on');
      layout();
      cell = Math.min(MAX_CELL, Math.max(fitCell(), READ_CELL));
      apply();
      wrap.scrollTo(0, 0);
    },
    // 보통 판: 창 없이 원래대로
    stop() {
      on = false;
      box.classList.add('off');
      document.body.classList.remove('whole-on');
      board.style.removeProperty('--cell');
      board.style.removeProperty('--gap');
    },
    fit,
    // 보던 자리(칸 크기·스크롤) — 진행 저장과 이어 하기에 쓴다
    view() { return on ? { cell, x: Math.round(wrap.scrollLeft), y: Math.round(wrap.scrollTop) } : null; },
    setView(v) {
      if (!on || !v) return;
      cell = Math.min(MAX_CELL, Math.max(minCell(), Number(v.cell) || cell));
      apply();
      wrap.scrollTo(v.x || 0, v.y || 0);
    },
    // 힌트·오류 칸이 창 밖이면 가운데로 데려온다
    reveal(el) {
      if (!on || !el) return;
      const r = el.getBoundingClientRect(), v = wrap.getBoundingClientRect();
      if (r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom) return;
      wrap.scrollBy({ left: r.left + r.width / 2 - (v.left + v.width / 2), top: r.top + r.height / 2 - (v.top + v.height / 2), behavior: 'smooth' });
    },
    get active() { return on; },
  };
}
