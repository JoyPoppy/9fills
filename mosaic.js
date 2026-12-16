// 모자이크 퍼즐 핵심: 맵 생성 · 논리 풀이 · 해답 개수 세기 (브라우저와 Node 공용)
// 규칙: 숫자 = 그 칸을 포함한 3×3(가장자리는 잘림) 안에서 칠해진 칸의 수.

export const UNKNOWN = 0, FILL = 1, EMPTY = 2;

// 5×5 그림. '#' = 칠한 칸. 풀고 나면 이름과 색이 드러난다.
// 숫자를 전부 보여줬을 때 답이 하나인 그림만 넣는다(tools/test.mjs 가 확인).
// easy: '겹쳐 보기' 없이 기본 추론만으로도 풀리는 그림 → 첫 판에 쓴다.
export const PICTURES = [
  { name: '나무', color: '#3f9a5c', easy: true, rows: ['..#..', '.###.', '#####', '..#..', '..#..'] },
  { name: '하트', color: '#e0533d', rows: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
  { name: '웃는 얼굴', color: '#e8a33d', rows: ['.#.#.', '.#.#.', '.....', '#...#', '.###.'] },
  { name: '별', color: '#d9a520', easy: true, rows: ['..#..', '.###.', '#####', '.###.', '#...#'] },
  { name: '고양이', color: '#8a6bd1', rows: ['#...#', '#####', '#.#.#', '#####', '.###.'] },
  { name: '우산', color: '#3d86e0', easy: true, rows: ['.###.', '#####', '..#..', '..#..', '.##..'] },
  { name: '집', color: '#c4703a', rows: ['..#..', '.###.', '#####', '.#.#.', '.###.'] },
  { name: '오리', color: '#e0b43d', easy: true, rows: ['.##..', '###..', '.####', '.###.', '.....'] },
  { name: '음표', color: '#2f7d6d', easy: true, rows: ['..##.', '..#.#', '..#..', '###..', '##...'] },
  { name: 'ㅎ', color: '#d14d7a', rows: ['..#..', '#####', '.###.', '.#.#.', '.###.'] },
  // 6×6
  { name: '버섯', color: '#d6402b', rows: ['.####.', '######', '#.##.#', '######', '..##..', '.####.'] },
  { name: '로봇', color: '#5b7a99', rows: ['######', '#.##.#', '######', '.####.', '#.##.#', '.#..#.'] },
  { name: '하트', color: '#e0533d', rows: ['.#..#.', '######', '######', '######', '.####.', '..##..'] },
  { name: '고양이', color: '#8a6bd1', rows: ['#....#', '##..##', '######', '#.##.#', '######', '.####.'] },
  { name: '컵', color: '#8b5a3c', easy: true, rows: ['.#.#..', '#.#...', '####..', '######', '####.#', '######'] },
  { name: '외계인', color: '#3f9a5c', rows: ['..##..', '.####.', '##..##', '######', '.#..#.', '#....#'] },
  { name: '집', color: '#c4703a', rows: ['..##..', '.####.', '######', '.#..#.', '.#..#.', '.####.'] },
  { name: '나무', color: '#3f9a5c', easy: true, rows: ['..##..', '.####.', '######', '.####.', '######', '..##..'] },
  { name: '왕관', color: '#d9a520', rows: ['......', '#.##.#', '######', '#.##.#', '######', '......'] },
  { name: '오리', color: '#e0b43d', easy: true, rows: ['.##...', '###...', '.#####', '.####.', '..##..', '......'] },
  // 7×7
  { name: '하트', color: '#e0533d', rows: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'] },
  { name: '버섯', color: '#d6402b', rows: ['..###..', '.#####.', '##.#.##', '#######', '..###..', '..###..', '.#####.'] },
  { name: '집', color: '#c4703a', rows: ['...#...', '..###..', '.#####.', '#######', '.##.##.', '.##.##.', '.#####.'] },
  { name: '로켓', color: '#3d86e0', rows: ['...#...', '..###..', '..#.#..', '..###..', '..###..', '.#####.', '.#.#.#.'] },
  { name: '사과', color: '#d6402b', rows: ['....#..', '...#...', '.##.##.', '#######', '#######', '.#####.', '..#.#..'] },
  { name: '눈사람', color: '#5aa9e6', easy: true, rows: ['..###..', '..#.#..', '..###..', '.#####.', '#######', '#######', '.#####.'] },
  { name: '물고기', color: '#2f9fb3', rows: ['.......', '..###.#', '.######', '##.####', '.######', '..###.#', '.......'] },
  { name: '고양이', color: '#8a6bd1', easy: true, rows: ['#.....#', '##...##', '#######', '##.#.##', '#######', '.#####.', '..###..'] },
  { name: '우산', color: '#3d86e0', rows: ['..###..', '.#####.', '#######', '...#...', '...#...', '.#.#...', '..#....'] },
  { name: '나무', color: '#3f9a5c', easy: true, rows: ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...#...'] },
  { name: '별', color: '#d9a520', rows: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '##...##'] },
  { name: '트로피', color: '#e8a33d', easy: true, rows: ['#######', '#.###.#', '.#####.', '..###..', '...#...', '..###..', '.#####.'] },
  { name: '왕관', color: '#e0b43d', rows: ['.......', '#..#..#', '##.#.##', '#######', '#.#.#.#', '#######', '.......'] },
  { name: '음표', color: '#2f7d6d', easy: true, rows: ['...###.', '...#..#', '...#...', '...#...', '.###...', '####...', '.##....'] },
  { name: '달', color: '#c9a227', easy: true, rows: ['..####.', '.##....', '##.....', '##.....', '##.....', '.##....', '..####.'] },
  { name: '물방울', color: '#5aa9e6', easy: true, rows: ['...#...', '..###..', '.#####.', '#######', '#######', '.#####.', '..###..'] },
  // 8×8
  { name: '고양이', color: '#8a6bd1', rows: ['#......#', '##....##', '########', '#.####.#', '########', '###..###', '.######.', '..####..'] },
  { name: '나무', color: '#3f9a5c', easy: true, rows: ['...##...', '..####..', '.######.', '########', '.######.', '########', '...##...', '...##...'] },
  { name: '하트', color: '#e0533d', rows: ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...', '........'] },
  { name: '버섯', color: '#d6402b', easy: true, rows: ['..####..', '.######.', '##.##.##', '########', '..####..', '..####..', '..####..', '........'] },
  { name: '집', color: '#c4703a', rows: ['...##...', '..####..', '.######.', '########', '.#....#.', '.#.##.#.', '.#.##.#.', '.######.'] },
  { name: '로켓', color: '#3d86e0', rows: ['...##...', '..####..', '..####..', '..#..#..', '..####..', '.######.', '##.##.##', '#..##..#'] },
  { name: '우산', color: '#3d86e0', rows: ['..####..', '.######.', '########', '#.#..#.#', '...#....', '...#....', '...#....', '.##.....'] },
  { name: '물고기', color: '#2f9fb3', easy: true, rows: ['........', '..####.#', '.#######', '##.#####', '.#######', '..####.#', '........', '........'] },
  { name: '별', color: '#d9a520', rows: ['...##...', '...##...', '########', '.######.', '..####..', '.######.', '.##..##.', '##....##'] },
  { name: '커피', color: '#8b5a3c', easy: true, rows: ['.#..#...', '..#..#..', '.#..#...', '........', '######..', '#######.', '######.#', '.####...'] },
  // 10×10
  { name: '하트', color: '#e0533d', easy: true, rows: ['.###..###.', '##########', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....', '..........'] },
  { name: '커피', color: '#8b5a3c', easy: true, rows: ['..#..#....', '...#..#...', '..#..#....', '..........', '.#######..', '.#########', '.#######.#', '.#########', '..######..', '.########.'] },
  { name: '로켓', color: '#3d86e0', easy: true, rows: ['....##....', '...####...', '...####...', '..##..##..', '..##..##..', '..######..', '..######..', '.########.', '##.####.##', '#...##...#'] },
  { name: '집', color: '#c4703a', rows: ['....##....', '...####...', '..######..', '.########.', '##########', '.########.', '.##.##.##.', '.########.', '.###..###.', '.###..###.'] },
  { name: '고양이', color: '#8a6bd1', easy: true, rows: ['#........#', '##......##', '###....###', '##########', '#..####..#', '##########', '####..####', '.########.', '..######..', '...####...'] },
  { name: '나무', color: '#3f9a5c', easy: true, rows: ['....##....', '...####...', '..######..', '...####...', '.########.', '..######..', '##########', '....##....', '....##....', '...####...'] },
  { name: '우산', color: '#d14d7a', rows: ['...####...', '.########.', '##########', '#.##..##.#', '....##....', '....##....', '....##....', '....##....', '.#..##....', '..###.....'] },
  { name: '별', color: '#d9a520', easy: true, rows: ['....##....', '....##....', '...####...', '##########', '.########.', '..######..', '..######..', '.###..###.', '.##....##.', '##......##'] },
  { name: '버섯', color: '#d6402b', easy: true, rows: ['...####...', '.########.', '###.######', '##########', '.########.', '...####...', '...####...', '...####...', '..######..', '..........'] },
  { name: '사과', color: '#c9302c', easy: true, rows: ['......#...', '.....#....', '.###.####.', '##########', '##########', '##########', '##########', '.########.', '..######..', '...##.##..'] },
  { name: '로봇', color: '#5b7a99', rows: ['....##....', '....##....', '.########.', '.#..##..#.', '.########.', '.#.####.#.', '.########.', '...####...', '##########', '#..####..#'] },
  { name: '왕관', color: '#e0b43d', rows: ['..........', '#...##...#', '##..##..##', '###.##.###', '##########', '#.##..##.#', '##########', '##########', '..........', '..........'] },
  { name: '자동차', color: '#3d86e0', easy: true, rows: ['..........', '..#####...', '.##.#.##..', '##########', '##########', '##########', '.##....##.', '.##....##.', '..........', '..........'] },
  { name: '해', color: '#e8a33d', rows: ['#...##...#', '.#..##..#.', '..######..', '.########.', '##########', '##########', '.########.', '..######..', '.#..##..#.', '#...##...#'] },
  { name: '달', color: '#c9a227', easy: true, rows: ['...#####..', '..##......', '.##.......', '##........', '##........', '##........', '##........', '.##.......', '..##......', '...#####..'] },
  { name: '토끼', color: '#e08aa8', easy: true, rows: ['.##....##.', '.##....##.', '.##....##.', '.########.', '##########', '##.####.##', '##########', '####..####', '.########.', '..######..'] },
  { name: 'UFO', color: '#2f9fb3', rows: ['..........', '....##....', '...####...', '..######..', '##########', '#.#.##.#.#', '##########', '..#....#..', '.#......#.', '..........'] },
  { name: '아이스크림', color: '#e07a9c', easy: true, rows: ['...####...', '..######..', '.########.', '##########', '##########', '..######..', '...####...', '...####...', '....##....', '....##....'] },
  { name: '거북이', color: '#2f7d6d', easy: true, rows: ['....##....', '...####...', '.#.####.#.', '..######..', '.########.', '.########.', '..######..', '.#.####.#.', '....##....', '..........'] },
];

export const pictureSize = pic => pic.rows[0].length;

export function pictureGrid(pic) {
  return pic.rows.join('').split('').map(ch => (ch === '#' ? 1 : 0));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 칸마다 자기 포함 3×3 이웃 목록 (크기별로 한 번만 만든다)
const nbCache = new Map(), nearCache = new Map();
// 숫자 칸 i 가 '다 찼으면'(둘레에 칠한 칸 수 = 숫자) 아직 안 정한 둘레 칸들, 아니면 []. 플레이어가 칠한 것만 보고 정하므로 정답을 알려 주지 않는다
export function sweepCells(i, clues, nb, state) {
  if (clues[i] == null) return [];
  let f = 0;
  const open = [];
  for (const j of nb[i]) if (state[j] === FILL) f++; else if (state[j] === UNKNOWN) open.push(j);
  return f === clues[i] ? open.sort((a, b) => a - b) : [];
}
// 다 찬 숫자 전부의 남은 둘레(폰 '빈칸 자동'). 빈칸이 늘어도 다른 숫자가 새로 차지는 않으니 한 번 훑으면 된다
export function autoEmpties(clues, nb, state) {
  const out = new Set();
  for (let i = 0; i < clues.length; i++) for (const j of sweepCells(i, clues, nb, state)) out.add(j);
  return [...out].sort((a, b) => a - b);
}

export function neighborhoods(w, h) {
  const key = `${w}x${h}`;
  if (!nbCache.has(key)) nbCache.set(key, buildNeighborhoods(w, h));
  return nbCache.get(key);
}
function buildNeighborhoods(w, h) {
  const nb = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const list = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) list.push(ny * w + nx);
        }
      }
      nb.push(list);
    }
  }
  return nb;
}

// 이웃 범위가 겹칠 수 있는 숫자끼리(가로·세로 2칸 이내)
function nearby(w, h) {
  const key = `${w}x${h}`;
  if (!nearCache.has(key)) nearCache.set(key, buildNearby(w, h));
  return nearCache.get(key);
}
function buildNearby(w, h) {
  const near = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const list = [];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((dx || dy) && nx >= 0 && ny >= 0 && nx < w && ny < h) list.push(ny * w + nx);
        }
      }
      near.push(list);
    }
  }
  return near;
}

export function computeClues(sol, w, h) {
  return neighborhoods(w, h).map(list => list.reduce((s, j) => s + sol[j], 0));
}

// 지금 상태에서 사람이 할 수 있는 추론 한 걸음.
// rule 'fill'  : 남은 칸 수 = 더 칠할 수  → 남은 칸 전부 칠함
// rule 'empty' : 이미 숫자만큼 칠함        → 남은 칸 전부 비움
// rule 'pair'  : 두 숫자의 겹친 부분을 같이 따짐 (rules.pair 일 때만)
// 돌려줌: { rule, clues, cells, value } / { contradiction, clues } / null(더 못 나아감)
export function findStep(state, clues, nb, rules = { pair: false }, near = null) {
  const n = state.length;
  const info = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    if (clues[i] == null) continue;
    let f = 0;
    const u = [];
    for (const j of nb[i]) {
      if (state[j] === FILL) f++;
      else if (state[j] === UNKNOWN) u.push(j);
    }
    const need = clues[i] - f;
    if (need < 0 || need > u.length) return { contradiction: true, clues: [i] };
    info[i] = { need, u };
  }
  for (let i = 0; i < n; i++) {
    const c = info[i];
    if (!c || !c.u.length) continue;
    if (c.need === 0) return { rule: 'empty', clues: [i], cells: c.u, value: EMPTY, need: 0 };
    if (c.need === c.u.length) return { rule: 'fill', clues: [i], cells: c.u, value: FILL, need: c.need };
  }
  if (!rules.pair) return null;
  for (let a = 0; a < n; a++) {
    const A = info[a];
    if (!A || !A.u.length) continue;
    const candidates = near ? near[a] : [...Array(n).keys()];
    for (const b of candidates) {
      if (a === b) continue;
      const B = info[b];
      if (!B || !B.u.length) continue;
      const inB = new Set(B.u);
      const both = A.u.filter(j => inB.has(j));
      if (!both.length) continue;
      const onlyA = A.u.filter(j => !inB.has(j));
      const onlyB = B.u.length - both.length;
      // x = 겹친 부분에서 칠해질 칸 수
      const xmin = Math.max(0, A.need - onlyA.length, B.need - onlyB);
      const xmax = Math.min(A.need, B.need, both.length);
      if (xmin > xmax) return { contradiction: true, clues: [a, b] };
      const why = { need: A.need, xmin, xmax, both };
      if (onlyA.length && A.need - xmax === onlyA.length) return { rule: 'pair', clues: [a, b], cells: onlyA, value: FILL, ...why };
      if (onlyA.length && A.need - xmin === 0) return { rule: 'pair', clues: [a, b], cells: onlyA, value: EMPTY, ...why };
    }
  }
  return null;
}

// 숫자 a 와 근처 숫자 b(near[a] 순서) 사이: 두 범위가 겹치는 칸(both), a 에만 속한 칸(onlyA). 크기별로 한 번만.
const pairCache = new Map(), affectCache = new Map();
function pairGeometry(w, h) {
  const key = `${w}x${h}`;
  if (!pairCache.has(key)) {
    const nb = neighborhoods(w, h), near = nearby(w, h);
    pairCache.set(key, nb.map((A, a) => near[a].map(b => {
      const inB = new Set(nb[b]);
      return { b, both: A.filter(j => inB.has(j)), onlyA: A.filter(j => !inB.has(j)) };
    }).filter(p => p.both.length)));
  }
  return pairCache.get(key);
}
// 칸 j 가 바뀌면 겹쳐 보기 결과가 달라질 수 있는 숫자 a: 가로·세로 3칸 이내
function affected(w, h) {
  const key = `${w}x${h}`;
  if (!affectCache.has(key)) {
    const list = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) l.push(ny * w + nx);
      }
      list.push(l);
    }
    affectCache.set(key, list);
  }
  return affectCache.get(key);
}

// 추론만으로 끝까지 풀어 본다. 찍기 없음.
// 기본 추론은 바뀐 칸 둘레 숫자만 다시 보며 몰아서 적용하고, 더 못 나아갈 때만 겹쳐 보기를 한 걸음 쓴다.
// 겹쳐 보기는 '마지막으로 봤을 때 아무것도 안 나왔고 그 뒤로 주변이 안 바뀐' 숫자는 건너뛴다.
// 남은 숫자를 번호 순서대로 보므로, 처음부터 전부 훑는 방식(tools/solve_ref.mjs)과 같은 걸음을 같은 순서로 쓴다.
export function logicSolve(w, h, clues, rules = { pair: false }, start = null) {
  const nb = neighborhoods(w, h);
  const n = w * h;
  const state = start ? start.slice() : new Array(n).fill(UNKNOWN);
  const pg = rules.pair ? pairGeometry(w, h) : null;
  const aff = rules.pair ? affected(w, h) : null;
  const need = new Int16Array(n), unk = new Int16Array(n);
  const isClue = new Uint8Array(n), queued = new Uint8Array(n), dirty = new Uint8Array(n);
  const clueIdx = [], queue = [];
  let unknown = 0, usedPair = false, steps = 0, pairSteps = 0;
  for (let i = 0; i < n; i++) if (state[i] === UNKNOWN) unknown++;
  for (let i = 0; i < n; i++) {
    if (clues[i] == null) continue;
    let f = 0, u = 0;
    for (const j of nb[i]) {
      if (state[j] === FILL) f++;
      else if (state[j] === UNKNOWN) u++;
    }
    isClue[i] = 1; need[i] = clues[i] - f; unk[i] = u;
    clueIdx.push(i); queue.push(i); queued[i] = 1; dirty[i] = 1;
  }
  const set = (j, v) => {
    state[j] = v;
    unknown--;
    for (const i of nb[j]) {
      if (!isClue[i]) continue;
      unk[i]--;
      if (v === FILL) need[i]--;
      if (!queued[i]) { queued[i] = 1; queue.push(i); }
    }
    if (aff) for (const a of aff[j]) dirty[a] = 1;
  };
  const fail = () => ({ ok: false, contradiction: true, state, usedPair, steps, pairSteps });
  for (;;) {
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      queued[i] = 0;
      const nd = need[i], u = unk[i];
      if (nd < 0 || nd > u) return fail();
      if (u && (nd === 0 || nd === u)) {
        const v = nd === 0 ? EMPTY : FILL;
        for (const j of nb[i]) if (state[j] === UNKNOWN) set(j, v);
        steps++;
      }
    }
    queue.length = 0;
    if (!rules.pair || !unknown) break;
    let hit = false;
    for (const a of clueIdx) {
      if (!dirty[a]) continue;
      const ua = unk[a];
      if (ua) for (const p of pg[a]) {
        const b = p.b;
        if (!isClue[b] || !unk[b]) continue;
        let both = 0;
        for (const j of p.both) if (state[j] === UNKNOWN) both++;
        if (!both) continue;
        const onlyA = ua - both, onlyB = unk[b] - both, na = need[a];
        const xmin = Math.max(0, na - onlyA, need[b] - onlyB);
        const xmax = Math.min(na, need[b], both);
        if (xmin > xmax) return fail();
        if (!onlyA) continue;
        const v = na - xmax === onlyA ? FILL : na - xmin === 0 ? EMPTY : 0;
        if (!v) continue;
        for (const j of p.onlyA) if (state[j] === UNKNOWN) set(j, v);
        hit = true;
        break;
      }
      if (hit) break;
      dirty[a] = 0;
    }
    if (!hit) break;
    usedPair = true;
    steps++;
    pairSteps++;
  }
  return { ok: unknown === 0, state, usedPair, steps, pairSteps };
}

// 찍기까지 다 해서 답이 몇 개인지 센다(limit 개에서 멈춤). 검증용.
export function countSolutions(w, h, clues, limit = 2, maxNodes = 5e6) {
  const n = w * h, nb = neighborhoods(w, h);
  const watch = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) if (clues[i] != null) for (const j of nb[i]) watch[j].push(i);
  const filled = new Array(n).fill(0);
  const remain = nb.map(l => l.length);
  let count = 0, nodes = 0;
  function rec(k) {
    if (++nodes > maxNodes) { count = -1; return; }
    if (k === n) { count++; return; }
    for (const v of [0, 1]) {
      for (const c of watch[k]) { filled[c] += v; remain[c]--; }
      let ok = true;
      for (const c of watch[k]) {
        if (filled[c] > clues[c] || filled[c] + remain[c] < clues[c]) { ok = false; break; }
      }
      if (ok) rec(k + 1);
      for (const c of watch[k]) { filled[c] -= v; remain[c]++; }
      if (count >= limit || count < 0) return;
    }
  }
  rec(0);
  return count;
}

// 난이도(크기와 상관없이 같은 기준)
// easy   : 기본 추론만으로 풀리는 판 + 최소로 줄인 뒤 지운 숫자 중 EASY_RESTORE 만큼 되돌려 넉넉하게
// normal : 겹쳐 보기 허용, 숫자 최소
// hard   : 겹쳐 보기 허용, 숫자 최소 + 겹쳐 보기가 hardMinPairSteps 번 이상 꼭 필요한 판
export const EASY_RESTORE = 0.25;
// 칸 수 × 0.27 ≈ 7×7~12×12 Normal 판의 겹쳐 보기 횟수 상위 20~25% 지점(tools/test.mjs 통계로 맞춤)
export const HARD_PAIR_RATIO = 0.27;
export function hardMinPairSteps(w, h) {
  return Math.max(2, Math.round(w * h * HARD_PAIR_RATIO));
}
// hard 기준을 못 채우면 다시 줄여 보는 최대 횟수(큰 판은 한 번에 오래 걸려서 묶어 둔다)
const HARD_RETRIES = 8;

// 맵 만들기: 정답 그림 → 숫자 전부 계산 → 지워도 추론으로 풀리는 숫자는 지운다.
// symmetric: 무작위 무늬를 좌우 대칭으로(외계인·문양처럼 보여서 완성했을 때 덜 심심하다)
// difficulty 가 없으면 예전처럼 rules 를 그대로 쓴다.
// start: 처음부터 정해 둔 칸이 있는 상태(조각 판). 모든 풀이를 그 상태에서 시작한다.
// noClue: 숫자를 두지 않을 칸(큰 그림 한 판의 잠근 바탕). 그래도 풀리면 처음부터 비워 두고, 안 풀리면 무시한다
export function generate({ w = 5, h = 5, rng = Math.random, picture = null, density = 0.5, symmetric = false, rules = null, difficulty = null, maxTries = 300, start = null, noClue = null } = {}) {
  const solveRules = difficulty ? { pair: difficulty !== 'easy' } : (rules || { pair: true });
  const hardMin = difficulty === 'hard' ? hardMinPairSteps(w, h) : 0;
  const n = w * h;
  let best = null, hardAttempts = 0;
  for (let t = 0; t < maxTries; t++) {
    const sol = picture ? picture.slice() : randomPattern(w, h, rng, density, symmetric);
    const full = computeClues(sol, w, h);
    if (!logicSolve(w, h, full, solveRules, start).ok) {
      if (picture) return null;
      continue;
    }
    const clues = full.slice();
    if (noClue) {
      for (const i of noClue) clues[i] = null;
      if (!logicSolve(w, h, clues, solveRules, start).ok) for (const i of noClue) clues[i] = full[i];
    }
    const removed = [];
    for (const i of shuffle([...Array(n).keys()], rng)) {
      const keep = clues[i];
      clues[i] = null;
      if (logicSolve(w, h, clues, solveRules, start).ok) removed.push(i);
      else clues[i] = keep;
    }
    const r = logicSolve(w, h, clues, solveRules, start);
    const minShown = n - removed.length;
    if (difficulty === 'easy') {
      const back = noClue ? removed.filter(i => !noClue.includes(i)) : removed;
      for (const i of shuffle(back.slice(), rng).slice(0, Math.round(back.length * EASY_RESTORE))) clues[i] = full[i];
    }
    const result = {
      w, h, solution: sol, full, clues,
      shown: clues.filter(c => c != null).length,
      minShown,
      usedPair: r.usedPair,
      pairSteps: r.pairSteps,
      tries: t + 1,
      difficulty: difficulty || undefined,
      start,
    };
    if (difficulty !== 'hard' || r.pairSteps >= hardMin) return result;
    if (!best || r.pairSteps > best.pairSteps) best = result;
    if (++hardAttempts >= HARD_RETRIES) break;
  }
  return best ? { ...best, relaxed: true } : null;
}

// 게임 한 판 만들기(워커와 화면, 오늘의 퍼즐이 같이 쓴다): 같은 w·seed·difficulty·rows 면 어느 기기에서나 같은 판.
// rows: 그림의 rows 문자열 배열(없으면 null). 그림으로 그 난이도 판을 못 만들면 같은 시드 흐름으로 좌우 대칭 무늬.
// piece: { big, bigW, k, index } 이면 큰 그림의 조각 판(w = bigW / k). 숫자만으로 안 풀리면 정해 둔 칸(given)을 더한다.
export function makeMap({ w, seed, difficulty, rows = null, piece = null }) {
  const rng = mulberry32(seed);
  if (piece) {
    const sol = cutPiece(piece.big, piece.bigW, piece.k, piece.index);
    const given = findGivens(sol, w, rng, { pair: difficulty !== 'easy' });
    // lock: 큰 그림 한 판의 바깥 바탕(판 테두리와 이어지고 그림에서 lock 칸 이상 떨어진 칸)을 처음부터 빈칸으로 잠가 판에서 뺀다.
    // 가장자리에 0 만 잔뜩 깔리지 않게 — 그림 둘레(lock-1 칸)와 그림 안쪽의 0 은 남긴다
    const locked = piece.lock ? edgeCells(sol, w, piece.lock) : [];
    for (const j of locked) if (!given.includes(j)) given.push(j);
    const start = new Array(w * w).fill(UNKNOWN);
    for (const j of given) start[j] = sol[j] ? FILL : EMPTY;
    return { ...generate({ w, h: w, rng, picture: sol, difficulty, start, noClue: locked.length ? locked : null }), given, locked };
  }
  const map = rows ? generate({ w, h: w, rng, picture: pictureGrid({ rows }), difficulty }) : null;
  return { ...(map || generate({ w, h: w, rng, symmetric: true, difficulty })), given: [] };
}

// 칠한 칸에서 d 칸 이상 떨어진(가로·세로·대각 모두 d-1 칸 안에 칠한 칸이 없는) 칸들
export function farCells(sol, w, d) {
  const out = [], r = d - 1;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    let near = false;
    for (let yy = Math.max(0, y - r); yy <= Math.min(w - 1, y + r) && !near; yy++) {
      for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) if (sol[yy * w + xx]) { near = true; break; }
    }
    if (!near) out.push(y * w + x);
  }
  return out;
}

// 큰 그림 한 판의 '바깥 바탕': 그림에서 d 칸 이상 떨어진 칸 중 판 테두리와 (그런 칸끼리 상하좌우로) 이어진 것.
// 그림 안에 갇힌 빈 곳과 그림 바로 둘레(d-1 칸 안)는 남는다. d 가 0 이면 없음
export function edgeCells(sol, w, d) {
  if (!d) return [];
  const far = new Set(farCells(sol, w, d)), out = new Set(), stack = [];
  for (const i of far) {
    const x = i % w, y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === w - 1) { out.add(i); stack.push(i); }
  }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i - x) / w;
    for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const j = Y * w + X;
      if (X >= 0 && Y >= 0 && X < w && Y < w && far.has(j) && !out.has(j)) { out.add(j); stack.push(j); }
    }
  }
  return [...out].sort((a, b) => a - b);
}

// 큰 자리 그림: 좌우 대칭 무늬(시드가 같으면 같은 무늬)
export function patternGrid(w, seed) {
  return randomPattern(w, w, mulberry32(seed), 0.5, true);
}

// 큰 그림(bigW×bigW)을 k×k 조각으로 나눴을 때 index번째(가로 먼저) 조각
export function cutPiece(big, bigW, k, index) {
  const p = bigW / k, bx = (index % k) * p, by = Math.floor(index / k) * p;
  const out = [];
  for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) out.push(big[(by + y) * bigW + bx + x]);
  return out;
}

// 숫자를 다 보여 줘도 안 풀리는 조각: 풀이가 멈춘 곳의 모르는 칸을 rng 순서로 하나씩 정답대로 정해 가며 풀릴 때까지.
// 그다음 빼도 풀리는 칸은 다시 뺀다(꼭 필요한 칸만). 숫자만으로 풀리면 [].
export function findGivens(sol, p, rng, rules = { pair: true }) {
  const clues = computeClues(sol, p, p);
  const start = new Array(p * p).fill(UNKNOWN);
  const given = [];
  for (let r = logicSolve(p, p, clues, rules, start); !r.ok; r = logicSolve(p, p, clues, rules, start)) {
    const open = [];
    r.state.forEach((v, i) => { if (v === UNKNOWN) open.push(i); });
    const j = open[Math.floor(rng() * open.length)];
    given.push(j);
    start[j] = sol[j] ? FILL : EMPTY;
  }
  for (const j of given.slice()) {
    const keep = start[j];
    start[j] = UNKNOWN;
    if (logicSolve(p, p, clues, rules, start).ok) given.splice(given.indexOf(j), 1);
    else start[j] = keep;
  }
  return given;
}

function randomPattern(w, h, rng, density, symmetric) {
  const sol = new Array(w * h).fill(0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (symmetric && x >= Math.ceil(w / 2)) sol[y * w + x] = sol[y * w + (w - 1 - x)];
      else sol[y * w + x] = rng() < density ? 1 : 0;
    }
  }
  return sol;
}
