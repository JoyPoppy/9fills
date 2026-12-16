// 9 Fills 화면: 처음 화면(크기 × 난이도 고르기) · 칠하기 · 끌어서 칠하기 · 되돌리기 · 힌트 · 완성 연출
import {
  UNKNOWN, FILL, EMPTY, PICTURES, pictureSize, makeMap, neighborhoods, findStep, sweepCells, autoEmpties, mulberry32, computeClues, shuffle,
} from './mosaic.js';
import { courseSize, hardChapter, migrateCleared, finishPiece, sameGame, packWhole, unpackWhole, veryHardChapter, autoEmptyOn } from './course.js';
import { patternName } from './names.js';
import { dailySpec, shareText } from './daily.js';
import { chapterArt, BIG_PICTURES } from './bigpics.js';
import { PACK, packById, nextId, picOf, courseTotal } from './catalog.js';
import * as fx from './fx.js';
import * as sound from './sound.js';
import * as design from './design.js';
import { mountWhole } from './whole.js';

const NEXT = { [UNKNOWN]: FILL, [FILL]: EMPTY, [EMPTY]: UNKNOWN };
const $ = s => document.querySelector(s);
const boardEl = $('#board'), msgEl = $('#msg'), titleEl = $('#title'), infoEl = $('#info');
const timeEl = $('#time'), modeEl = $('#mode'), nextBtn = $('#next');

const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) : Math.floor(Math.random() * 1e9);
const rng = mulberry32(seed);

// 시험용: 주소에 ?test 를 붙이면 아무것도 저장하지 않는다(예전 ?cleared=N 도 시험으로 본다)
// ?fxlab(시안 비교 조절판)도 시험 모드 — 사용자 저장값·진행에 영향 없게
// ?whole: 큰 그림 한 판 시험(조각으로 나누지 않고 스크롤·확대하며 푼다) — 시험이라 저장 안 함
const WHOLE = params.has('whole');
// ?pieces: 예전 Hard(큰 그림을 조각으로 나눠 풀기) — 비교용이라 저장 안 함
const PIECES = params.has('pieces');
// 조작 방식. 폰·PC 모두 auto 가 기본(2026-12-16 사용자 "오토가 좋다" → "PC도 오토로"). ?touch= 로 바꿔 볼 수 있다(PC 에서 자동 빈칸을 끄려면 ?touch=hold)
//  auto = hold + 숫자만큼 다 칠하면 남은 둘레가 저절로 빈칸
//  hold = 톡 = 칠하기(한 번 더 = 빈칸), 길게 = 빈칸(그대로 끌면 이어서), 다 찬 숫자를 길게 = 남은 둘레를 한 번에 빈칸으로. 자동 빈칸 없음
//  pen  = 아래 버튼으로 도구를 고르고 누르기(예전 방식)
const PHONE = matchMedia('(pointer: coarse)').matches;
const TOUCH_PARAM = ['auto', 'hold', 'pen'].includes(params.get('touch')) ? params.get('touch') : null;
const TOUCH = TOUCH_PARAM || 'auto';
// 지금 판에서 자동 빈칸을 쓰는지 — Easy·튜토리얼은 끔(2026-12-16 사용자, course.js autoEmptyOn)
const autoOn = () => !!cur && autoEmptyOn(cur.difficulty, { tutorial: cur.tutorial, touch: TOUCH_PARAM });
// 한 판의 바깥 바탕 빼기: 판 테두리와 이어지고 그림에서 LOCK 칸 이상 떨어진 바탕은 처음부터 빈칸으로 판에서 뺀다(점 격자 없이 비우고 남은 판에 외곽선).
// 사용자: 큰 그림 가장자리에 0 이 너무 많다 — 안쪽 0 은 살리고 가장자리 0 만. 3 = 그림 둘레 0 한 겹은 남김(기본) · 2 = 바깥 0 전부 · 0 = 빼지 않음
const LOCK = params.has('lock') ? Math.max(0, Math.min(6, Number(params.get('lock')) || 0)) : 3;
const TEST = params.has('test') || params.has('cleared') || params.has('fxlab') || WHOLE || PIECES;
function load(key, fallback) {
  if (TEST) return fallback;
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  if (!TEST) localStorage.setItem(key, JSON.stringify(value));
}

export const DIFFS = { easy: 'Easy', normal: 'Normal', hard: 'Hard', veryhard: 'Very Hard' };
const PLAYABLE = ['easy', 'normal', 'hard', 'veryhard'];
// 크기×난이도별 기록: { "10x10:hard": { n: 푼 판 수, best: 최고 기록(ms) } }
const RECORDS_KEY = 'mosaic.records', DIFF_KEY = 'mosaic.diff', COURSE_KEY = 'mosaic.course', DAILY_KEY = 'mosaic.daily';
// 오늘의 퍼즐 기록: { "20261215": { t: ms, hints } } — 그날 처음 푼 기록만
let dailyRecs = load(DAILY_KEY, {});
if (!dailyRecs || typeof dailyRecs !== 'object') dailyRecs = {};
let records = load(RECORDS_KEY, {});
if (!records || typeof records !== 'object') records = {};
const recKey = (size, difficulty) => `${size}x${size}:${difficulty}`;

// 난이도 코스 진행: { easy: n, normal: n, hard: { ch: 다음에 풀 큰 그림(장), done: [조각 번호 — ?pieces 때만] }, veryhard: Very Hard 몇 번째 큰 그림까지 풀었나 }
// 처음 읽을 때 없으면 만들고, 예전 단계 진행(mosaic.cleared)이 있으면 Normal 로 옮긴다(시험 모드는 읽기만).
let course = load(COURSE_KEY, null);
if (!course || typeof course !== 'object') {
  course = { easy: 0, normal: 0, hard: { ch: 0, done: [] } };
  let old = null;
  try { old = localStorage.getItem('mosaic.cleared'); } catch { old = null; }
  if (old != null) course.normal = migrateCleared(Number(old));
  save(COURSE_KEY, course);
}
for (const d of ['easy', 'normal', 'veryhard']) course[d] = Math.max(0, Math.floor(Number(course[d]) || 0));
// Hard(최대 20×20)·Very Hard(그보다 큰 원래 크기) 큰 그림 한 판의 풀던 판: 판째로 저장(course.js packWhole) — 새로고침·다음 접속에도 이어 한다
const WHOLE_KEYS = { hard: 'mosaic.hard.game', veryhard: 'mosaic.veryhard.game' };
const wholeSaves = { hard: unpackWhole(load(WHOLE_KEYS.hard, null)), veryhard: unpackWhole(load(WHOLE_KEYS.veryhard, null)) };
// 코스에서 푼 큰 그림 수와 지금 풀 큰 그림(id: 처음 8장·무늬는 장 번호, 그림 묶음은 'pk:이름' — catalog.js)
const coursePos = c => (c === 'hard' ? course.hard.ch : course.veryhard);
const courseChapter = c => nextId(c, coursePos(c), dex, wholeSaves[c] && wholeSaves[c].ch);
const wholeArts = new Map();
function wholeArt(id, c) {
  const k = `${c === 'hard' ? 'h' : 'v'}:${id}`;
  if (!wholeArts.has(k)) wholeArts.set(k, picOf(id, c));
  return wholeArts.get(k);
}
const wholeSize = (id, c) => wholeArt(id, c).size;
if (!course.hard || !Array.isArray(course.hard.done)) course.hard = { ch: 0, done: [] };

// 그림 도감: 푼 그림을 모은다. 키는 '크기:이름'(이름은 크기마다 하나뿐).
// 시험 모드(?test)에서는 저장하지 않고 이번 접속 동안만 기억한다.
const DEX_KEY = 'mosaic.dex';
const picKey = p => `${pictureSize(p)}:${p.name}`;
let dex = load(DEX_KEY, {});
if (!dex || typeof dex !== 'object') dex = {};
const saveDex = () => save(DEX_KEY, dex);
const dexCount = () => PICTURES.filter(p => dex[picKey(p)]).length;
// 큰 그림(Hard 장마다 하나)도 도감에 — 따로 저장하지 않고 Hard 진행에서 읽는다(지금 장보다 앞 장 = 다 채운 큰 그림).
// 그래서 예전에 다 채운 큰 그림도 바로 보인다.
const bigKey = ch => `big:${ch}`;
const wholeDone = new Set(); // ?whole 시험에서 한 판으로 다 채운 큰 그림(이번 접속 동안만)
const vhDone = ch => { for (let i = 0; i < course.veryhard; i++) if (veryHardChapter(i) === ch) return true; return false; };
const bigDone = ch => ch < course.hard.ch || vhDone(ch) || wholeDone.has(ch); // Hard 로든 Very Hard 로든 채우면
// 그림 묶음(PACK)은 작은 그림처럼 dex['pk:이름'] 에 기록이 남는다
const dexTotal = () => PICTURES.length + BIG_PICTURES.length + PACK.length;
const dexGot = () => dexCount() + BIG_PICTURES.filter((_, ch) => bigDone(ch)).length + PACK.filter(p => dex[p.id]).length;

// 그림은 한 번 나온 건 이번 접속 동안 다시 안 쓴다. 아직 안 모은 그림을 먼저 고르고,
// 그 크기 그림이 다 떨어지면(그림이 없는 크기도) 좌우 대칭 무늬. Easy 는 기본 추론만으로 풀리는 그림만.
const usedPics = new Set();
const PATTERN_COLORS = ['#2f7d6d', '#3d86e0', '#8a6bd1', '#d14d7a', '#c4703a', '#3f9a5c'];
const firstTimer = () => !Object.keys(records).length && !dexCount() && !course.easy && !course.normal && !course.hard.ch && !course.hard.done.length && !course.veryhard;
function pickPicture(size, difficulty) {
  const pool = PICTURES.filter(p => pictureSize(p) === size && !usedPics.has(p) && (difficulty !== 'easy' || p.easy));
  if (!pool.length) return null;
  const fresh = pool.filter(p => !dex[picKey(p)]);
  const from = fresh.length ? fresh : pool;
  const tree = from.find(p => p.name === '나무');
  const pic = firstTimer() && tree ? tree : from[Math.floor(rng() * from.length)];
  usedPics.add(pic);
  return pic;
}

let g = null;
let drag = null;
// 큰 그림 한 판 시험의 스크롤·확대 창(whole.js). ?whole 일 때만
const zoom = mountWhole(boardEl, { cancelPaint: () => cancelDrag(), header: $('.top'), onView: () => saveWholeSoon() });
const cells = [];

// ── 판 만들기: 워커가 뒤에서 만들고, 마지막으로 요청한 판만 그린다(빠르게 연달아 시작해도 예전 판이 덮지 않게)
let reqId = 0, pending = null;
let worker = null;
try {
  worker = new Worker(new URL('./gen-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { if (pending && e.data.id === pending.id) onMap(e.data.map); };
  // 워커를 못 띄우는 환경이면 화면에서 직접 만든다
  worker.onerror = () => { worker = null; if (pending) onMap(makeMap(pending.job)); };
} catch { worker = null; }

// 지금 판의 설정: { size, difficulty, daily, course, pos, piece, tutorial }
// daily: 오늘의 퍼즐일 때 { key, ... } · course: 코스 판일 때 난이도 이름, pos: 시작할 때의 코스 자리
let cur = null;
const newSeed = () => Math.floor(rng() * 2 ** 31);
const TREE = PICTURES.find(p => p.name === '나무');

// whole: 큰 그림 한 판(Very Hard)의 장 번호 · resume: 저장해 둔 한 판(unpackWhole) — 판을 새로 만들지 않고 그대로 연다
export function startGame({ size, difficulty, seed = newSeed(), daily = null, course: courseName = null, pos = null, piece = null, tutorial = false, picName = undefined, whole = null, resume = null }) {
  cur = { size, difficulty, daily, course: courseName, pos, piece, tutorial, whole };
  // picName: 시안 조절판에서 고른 그림('' = 대칭 무늬)
  const pic = picName !== undefined ? (PICTURES.find(p => p.name === picName && pictureSize(p) === size) || null)
    : daily || piece || whole != null ? null : tutorial ? TREE : pickPicture(size, difficulty);
  const job = { w: size, seed, difficulty: difficulty === 'veryhard' ? 'hard' : difficulty, rows: pic ? pic.rows : null }; // Very Hard = Hard 규칙의 큰 판
  if (piece) {
    const { k, big } = hardChapter(piece.ch);
    job.piece = { big: chapterGrid(piece.ch), bigW: big, k, index: piece.index };
  }
  // 큰 그림 한 판: 큰 그림 전체를 1×1 조각 하나로(조각 판 만드는 길을 그대로 쓴다)
  if (whole != null) job.piece = { big: wholeArt(whole, courseName).grid, bigW: size, k: 1, index: 0, lock: LOCK };
  pending = { id: ++reqId, job, pic, t: performance.now() };
  showScreen('game');
  g = null;
  boardEl.className = 'board';
  boardEl.innerHTML = '';
  cells.length = 0;
  modeEl.textContent = modeLabel();
  msgEl.className = '';
  msgEl.textContent = resume ? '풀던 판을 여는 중…' : size >= 24 ? '큰 판 만드는 중… 몇 초 걸려.' : '판 만드는 중…';
  nextBtn.classList.remove('pulse');
  nextBtn.hidden = true; // 다음 판 버튼은 다 풀었을 때만(사용자: 게임 중 '다른 맵'은 안 나오는 게 자연스러움)
  for (const id of ['#undo', '#hint', '#reset']) $(id).disabled = true;
  if (resume) { const p = pending; setTimeout(() => { if (pending === p) { onMap(resume.map); restoreWhole(resume); } }); }
  else if (takeAhead(pending)) { /* 미리 만들어 둔 판 */ }
  else if (worker) worker.postMessage({ id: pending.id, ...job });
  else { const p = pending; setTimeout(() => { if (pending === p) onMap(makeMap(p.job)); }); }
}

// ── 다음 큰 판 미리 만들기: 40×40 은 만드는 데 10초쯤 걸리니, 지금 판을 푸는 동안(또는 처음 화면에 있는 동안) 따로 도는 워커가 다음 판을 만들어 둔다
let aheadWorker = null, ahead = null; // ahead = { key: '코스:그림', map, then }
function prepareAhead(c, id) {
  const key = `${c}:${id}`;
  if (!worker || (ahead && ahead.key === key)) return;
  if (ahead && !ahead.map && aheadWorker) { aheadWorker.terminate(); aheadWorker = null; } // 만들던 것이 쓸모없어졌으면 그만둔다
  ahead = { key, map: null, then: null };
  if (!aheadWorker) {
    aheadWorker = new Worker(new URL('./gen-worker.js', import.meta.url), { type: 'module' });
    aheadWorker.onmessage = e => {
      if (!ahead || ahead.key !== e.data.id) return;
      ahead.map = e.data.map;
      if (ahead.then) ahead.then();
    };
    aheadWorker.onerror = () => { const then = ahead && ahead.then; ahead = null; aheadWorker = null; if (then) then(); };
  }
  const a = wholeArt(id, c);
  aheadWorker.postMessage({ id: key, w: a.size, seed: newSeed(), difficulty: 'hard', rows: null, piece: { big: a.grid, bigW: a.size, k: 1, index: 0, lock: LOCK } });
}
// 시작하려는 판(p)이 미리 만든(또는 만드는 중인) 판이면 그걸 쓴다
function takeAhead(p) {
  if (!ahead || cur.whole == null || !cur.course || ahead.key !== `${cur.course}:${cur.whole}`) return false;
  const a = ahead;
  a.then = () => {
    if (ahead === a) ahead = null;
    if (pending !== p) return;
    if (a.map) onMap(a.map); else worker.postMessage({ id: p.id, ...p.job });
  };
  if (a.map) setTimeout(a.then);
  return true;
}
let aheadTimer = 0;
function prepareSoon(c, id, ms) { clearTimeout(aheadTimer); aheadTimer = setTimeout(() => prepareAhead(c, id()), ms); }

function modeLabel() {
  const sz = `${cur.size}×${cur.size}`;
  if (cur.tutorial) return `튜토리얼 · ${sz}`;
  if (cur.daily) return `오늘의 퍼즐 · ${sz} · ${DIFFS[cur.difficulty]}`;
  if (cur.piece) return `Hard · 큰 그림 ${cur.piece.ch + 1} · 조각 ${cur.piece.index + 1}`;
  if (cur.whole != null) return `${DIFFS[cur.difficulty]} · ${cur.pos != null ? `${cur.pos + 1}번째 그림` : '시험 판'} · ${sz}`;
  if (cur.course && cur.pos != null) return `${DIFFS[cur.difficulty]} · ${cur.pos + 1}번째 · ${sz}`;
  return `${sz} · ${DIFFS[cur.difficulty]}`;
}

function onMap(map) {
  const { pic, t } = pending;
  pending = null;
  const size = map.w, n = size * size;
  g = {
    w: size, h: size, n, nb: neighborhoods(size, size), map, pic, genMs: performance.now() - t,
    color: pic ? pic.color : cur.piece ? chapterColor(cur.piece.ch) : cur.whole != null ? wholeArt(cur.whole, cur.course).color : PATTERN_COLORS[Math.floor(rng() * PATTERN_COLORS.length)],
    // 조각 판은 정해 둔 칸(given)이 칠함/빈칸으로 시작하고 바꿀 수 없다
    state: map.start ? map.start.slice() : new Array(n).fill(UNKNOWN), given: new Set(map.given || []), locked: new Set(map.locked || []),
    history: [], hint: null, hints: 0, t0: 0, tEnd: 0, won: false, auto: new Set(),
  };
  const way = autoOn() ? 'auto' : TOUCH === 'pen' ? 'pen' : 'hold'; // 자동 빈칸이 있는 판과 없는 판은 안내가 다르니 따로 센다
  g.help = !cur.tutorial && (helpSeen[way] || 0) < 3 ? (PHONE ? TOUCH_HELP : MOUSE_HELP)[way] : '';
  if (g.help) { helpSeen[way] = (helpSeen[way] || 0) + 1; save(HELP_KEY, helpSeen); }
  buildBoard();
  if (cur.whole != null) zoom.start(size); else zoom.stop();
  titleEl.textContent = `${size}×${size} · ${DIFFS[cur.difficulty]} · 무슨 그림일까?`;
  infoEl.textContent = `숫자 ${map.shown}/${n}개 공개`;
  // 게임 중엔 튜토리얼 '건너뛰기'만 보인다. 다음 판은 다 풀었을 때 나오고, 처음 화면·큰 그림으로는 위 '<' 버튼
  nextBtn.textContent = '건너뛰기';
  nextBtn.hidden = !cur.tutorial;
  applyAuto(true);
  tutorialGuide();
  update();
  if (cur.whole != null && WHOLE_KEYS[cur.course]) {
    const c = cur.course, id = cur.whole;
    prepareSoon(c, () => nextId(c, coursePos(c) + (courseChapter(c) === id ? 1 : 0), { ...dex, [id]: 1 }), 1500);
  }
}

function buildBoard() {
  setTimeout(() => { if (cells[0]) boardEl.classList.toggle('tiny', cells[0].getBoundingClientRect().width < 30); }); // 작은 칸: 숫자 재질 효과를 단순화
  fx.clear();
  fx.cancelFinale();
  document.body.classList.remove('admire');
  pendingUpdate = null;
  boardEl.className = 'board';
  boardEl.style.setProperty('--w', g.w);
  boardEl.innerHTML = '';
  cells.length = 0;
  for (let i = 0; i < g.n; i++) {
    const d = document.createElement('div');
    d.className = g.locked.has(i) ? 'cell given lock' : g.given.has(i) ? 'cell given' : 'cell';
    d.dataset.i = i;
    const v = g.map.clues[i];
    if (v != null) {
      d.classList.add('n');
      const s = document.createElement('span');
      s.textContent = v;
      d.appendChild(s);
    }
    boardEl.appendChild(d);
    cells.push(d);
  }
  // 바깥 바탕을 뺀 한 판: 남은 판 둘레를 따라 한 줄로 이어진 외곽선(칸마다 네모가 아니라 지도 해안선처럼)
  if (g.locked.size) boardEl.appendChild(outlineSVG(g.w, (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.w && !g.locked.has(y * g.w + x)));
}

// 열린 칸 영역의 경계를 시계 방향 선분으로 모아 닫힌 고리로 잇는다(같은 줄에 이어진 점은 하나로). 좌표 1 = 칸 하나(+ 틈 한 칸)
function outlinePath(W, open) {
  const next = new Map();
  const add = (x1, y1, x2, y2) => { const k = `${x1},${y1}`; if (!next.has(k)) next.set(k, []); next.get(k).push([x2, y2]); };
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (!open(x, y)) continue;
    if (!open(x, y - 1)) add(x, y, x + 1, y);
    if (!open(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!open(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!open(x - 1, y)) add(x, y + 1, x, y);
  }
  let d = '';
  for (const [k, list] of next) {
    while (list.length) {
      const [sx, sy] = k.split(',').map(Number), pts = [[sx, sy]];
      let [cx, cy] = list.pop();
      while (cx !== sx || cy !== sy) {
        pts.push([cx, cy]);
        const nx = next.get(`${cx},${cy}`);
        if (!nx || !nx.length) break;
        [cx, cy] = nx.pop();
      }
      const keep = pts.filter((p, i) => {
        const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
        return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
      });
      if (keep.length > 2) d += `M${keep.map(p => p.join(' ')).join('L')}Z`;
    }
  }
  return d;
}
function outlineSVG(W, open) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'lockline');
  svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', outlinePath(W, open));
  svg.appendChild(path);
  return svg;
}

// 빨강: 칠한 칸이 숫자보다 많거나, 빈칸 표시가 많아 숫자를 못 채우게 됐을 때(바로 표시)
// 흐림: 둘레를 칠함·빈칸으로 전부 정했고 숫자와 맞을 때만
function clueStatus(i) {
  const v = g.map.clues[i];
  let f = 0, u = 0;
  for (const j of g.nb[i]) {
    if (g.state[j] === FILL) f++;
    else if (g.state[j] === UNKNOWN) u++;
  }
  if (f > v || f + u < v) return 'bad';
  if (u === 0 && f === v) return 'done';
  return '';
}

const HINT_CLASSES = ['hr', 'ho', 'hc2', 'hc', 'ht', 'hw'];

// fxFrom: 방금 칠한 칸 번호(사용자 조작으로 부른 갱신일 때만). 그때 '새로' 맞춘 숫자에만 반짝임을 준다.
// 클래스는 바뀐 것만 켜고 끈다(toggle) — 지웠다 다시 붙여 연출이 다시 시작되는 일이 없게.
function update({ fxFrom = null } = {}) {
  saveWholeSoon();
  const h = g.hint || {};
  let anyBad = false;
  const newlyDone = [];
  for (let i = 0; i < g.n; i++) {
    const c = cells[i], s = g.state[i];
    c.classList.toggle('f', s === FILL);
    c.classList.toggle('x', s === EMPTY);
    if (g.map.clues[i] != null && !g.won) {
      const st = clueStatus(i), was = c.classList.contains('done');
      c.classList.toggle('done', st === 'done');
      c.classList.toggle('bad', st === 'bad');
      if (st === 'bad') anyBad = true;
      if (fxFrom != null && st === 'done' && !was) newlyDone.push(i);
    } else if (g.map.clues[i] == null) c.classList.remove('done', 'bad'); // 완성 뒤엔 숫자 표시를 그대로 두고 완성 연출이 흐린다
    for (const k of HINT_CLASSES) c.classList.toggle(k, !!(h[k] && h[k].includes(i)));
  }
  boardEl.classList.toggle('hinting', HINT_CLASSES.some(k => h[k] && h[k].length));
  if (newlyDone.length) {
    // 방금 칠한 칸에서 가까운 숫자부터 차례로
    const fx0 = fxFrom % g.w, fy0 = Math.floor(fxFrom / g.w);
    newlyDone.sort((a, b) => Math.hypot(a % g.w - fx0, Math.floor(a / g.w) - fy0) - Math.hypot(b % g.w - fx0, Math.floor(b / g.w) - fy0));
    fx.clueDone(newlyDone.map(i => cells[i]));
  }
  document.body.classList.toggle('is-won', g.won);
  $('#undo').disabled = g.won || !g.history.length;
  $('#hint').disabled = g.won;
  $('#reset').disabled = g.won;
  if (g.won) return;
  msgEl.className = '';
  if (h.text) msgEl.textContent = h.text;
  else if (anyBad) msgEl.textContent = '빨간 숫자는 지금 칠한 대로는 맞출 수 없어.';
  else if (!g.t0) msgEl.textContent = g.help ? g.help
    : g.locked.size ? `가장자리의 빈 바탕 ${g.locked.size}칸은 판에서 뺐어. 테두리 안만 풀면 돼.`
    : g.given.size ? `처음부터 정해 둔 칸 ${g.given.size}개는 바꿀 수 없어.`
    : firstTimer() ? '0이나 큰 숫자부터 보면 쉬워.' : '숫자를 보고 칠할 칸을 찾아 봐.';
  else msgEl.textContent = '';
}

// 칠할 때의 화면 갱신은 한 프레임에 한 번으로 묶는다(상태는 즉시 바뀜). 끌기가 끝나면 바로 반영.
let pendingUpdate = null;
function requestUpdate(from) {
  if (pendingUpdate) { pendingUpdate.from = from; return; }
  pendingUpdate = { from, raf: requestAnimationFrame(flushUpdate) };
}
function flushUpdate() {
  if (!pendingUpdate) return;
  const { from, raf } = pendingUpdate;
  cancelAnimationFrame(raf);
  pendingUpdate = null;
  if (g) update({ fxFrom: from });
}

// ── 칠하기 (누른 칸과 같은 상태의 칸만 끌어서 바꾼다)
boardEl.addEventListener('pointerdown', e => {
  if (!g || g.won) return;
  const c = e.target.closest('.cell');
  if (!c) return;
  e.preventDefault();
  const i = Number(c.dataset.i);
  if (g.given.has(i)) return;
  const from = stateAt(i);
  let paint;
  if (e.pointerType !== 'mouse' && TOUCH !== 'pen') { startPress(i, e); return; }
  if (e.button === 2 && sweepAt(i)) return; // 다 찬 숫자를 오른쪽 클릭 = 남은 둘레를 한 번에
  if (e.button === 2) paint = from === EMPTY ? UNKNOWN : EMPTY;
  else if (e.pointerType === 'mouse') paint = NEXT[from];
  else {
    // 손가락: 고른 도구로 칠하고, 이미 그 상태면 지운다
    showPen();
    paint = from === pen ? UNKNOWN : pen;
  }
  beginDrag(i, from, paint);
});
function beginDrag(i, from, paint) {
  g.history.push(snapshot());
  drag = { from, paint, changed: false, first: i, last: i, count: 0 };
  paintCell(i);
}

// ── 버튼 없는 터치(?touch=hold|auto): 손을 뗄 때·끌기 시작할 때·길게 눌렀을 때 중 먼저 오는 것으로 무엇을 칠할지 정한다
//    (누르자마자 칠하지 않으니 두 손가락으로 확대할 때 잘못 칠해지지도 않는다)
const TOUCH_HELP = {
  hold: '톡 누르면 칠하기, 길게 누르면 빈칸. 다 찬 숫자를 길게 누르면 남은 둘레가 한 번에 빈칸이 돼.',
  auto: '톡 누르면 칠하기. Normal부터는 숫자만큼 다 칠하면 남은 둘레가 저절로 빈칸이 돼. 길게 누르면 직접 빈칸.',
  pen: "아래에서 '칠하기'나 '빈칸'을 고르고 눌러.",
};
// 조작 안내는 처음 세 판에서만(그다음부터는 평소 문구) — 규칙 창(?)에는 늘 있다
const MOUSE_HELP = {
  hold: '왼쪽 클릭은 칠하기, 오른쪽 클릭은 빈칸. 다 찬 숫자를 오른쪽 클릭하면 남은 둘레가 한 번에 빈칸이 돼.',
  auto: 'Normal부터는 숫자만큼 다 칠하면 남은 둘레가 저절로 빈칸이 돼. 오른쪽 클릭은 직접 빈칸.',
};
MOUSE_HELP.pen = MOUSE_HELP.hold;
const HELP_KEY = 'mosaic.inputHelp';
let helpSeen = load(HELP_KEY, {});
if (!helpSeen || typeof helpSeen !== 'object') helpSeen = {};
if (TOUCH_PARAM) { $('#touchHelp').textContent = TOUCH_HELP[TOUCH]; $('#autoHelp').hidden = TOUCH !== 'auto'; }
const HOLD_MS = 260;
let press = null; // { i, x, y, timer }
function startPress(i, e) {
  if (press || drag) return;
  press = { i, x: e.clientX, y: e.clientY, timer: setTimeout(holdPress, HOLD_MS) };
  cells[i].classList.add('pressing');
}
function dropPress() {
  if (!press) return null;
  const p = press;
  clearTimeout(p.timer);
  if (cells[p.i]) cells[p.i].classList.remove('pressing');
  press = null;
  return p;
}
function tapPress() { // 톡(또는 톡 누르고 바로 끌기): 컴퓨터 왼쪽 버튼과 같은 순서
  const p = dropPress();
  if (p && g && !g.won) beginDrag(p.i, stateAt(p.i), NEXT[stateAt(p.i)]);
}
function holdPress() {
  const p = dropPress();
  if (!p || !g || g.won) return;
  if (navigator.vibrate) navigator.vibrate(12);
  const from = stateAt(p.i);
  if (!sweepAt(p.i)) beginDrag(p.i, from, from === EMPTY ? UNKNOWN : EMPTY);
}
// 다 찬 숫자의 남은 둘레를 한 번에 빈칸으로(길게 누르기·오른쪽 클릭). 할 게 없으면 false
function sweepAt(i) {
  const sweep = sweepCells(i, g.map.clues, g.nb, g.state);
  if (!sweep.length) return false;
  g.history.push(snapshot());
  drag = { from: UNKNOWN, paint: EMPTY, changed: true, first: i, last: i, count: sweep.length }; // 그대로 끌면 빈칸이 이어진다
  if (!g.t0) g.t0 = Date.now();
  g.hint = null;
  sweep.forEach((j, k) => { g.state[j] = EMPTY; fx.paint(cells[j], { value: EMPTY, drag: k > 0, delay: k * fx.params.dragStagger }); });
  requestUpdate(i);
  return true;
}

// 빈칸 자동(?touch=auto): 저절로 표시된 빈칸(g.auto)은 늘 '직접 칠한 것'에서 다시 계산한다 — 되돌리거나 지우면 자동 빈칸도 같이 물러난다
const stateAt = i => (g.auto.has(i) ? UNKNOWN : g.state[i]); // 자동 빈칸은 안 정한 칸처럼 눌러서 칠할 수 있다
const baseState = () => (g.auto.size ? g.state.map((v, i) => (g.auto.has(i) ? UNKNOWN : v)) : g.state);
const snapshot = () => baseState().slice();
function applyAuto(quiet = false) {
  if (!g || g.won || !autoOn()) return;
  const old = g.auto, base = snapshot(), now = autoEmpties(g.map.clues, g.nb, base);
  for (const i of now) base[i] = EMPTY;
  g.state = base;
  g.auto = new Set(now);
  if (!quiet) now.filter(i => !old.has(i)).forEach((i, k) => fx.paint(cells[i], { value: EMPTY, drag: true, delay: Math.min(k, 12) * fx.params.dragStagger }));
}
// 되돌리기·다시 하기·이어 하기처럼 판을 통째로 바꿀 때
function setState(s) { g.state = s; g.auto = new Set(); applyAuto(true); }

window.addEventListener('pointermove', e => {
  if (press) {
    const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest ? el.closest('#board .cell') : null;
    if (c && Number(c.dataset.i) !== press.i && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) tapPress();
  }
  if (!drag) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const c = el && el.closest ? el.closest('#board .cell') : null;
  if (!c) return;
  const i = Number(c.dataset.i);
  if (i === drag.last) return;
  // 빨리 끌면 중간 칸을 건너뛰므로 지난 칸과 지금 칸 사이를 이어서 칠한다
  const W = g.w, x0 = drag.last % W, y0 = Math.floor(drag.last / W), dx = (i % W) - x0, dy = Math.floor(i / W) - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let k = 1; k <= steps; k++) paintCell((y0 + Math.round((dy * k) / steps)) * W + x0 + Math.round((dx * k) / steps), k - 1);
  drag.last = i;
});
window.addEventListener('pointerup', () => { tapPress(); endDrag(); });

// 폰용 칠하기/빈칸 전환 버튼. 터치가 되는 기기에서만 보인다.
const penEl = $('#pen');
let pen = FILL;
function showPen() { if (TOUCH === 'pen') penEl.hidden = false; }
if (matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0) showPen();
penEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  pen = Number(b.dataset.pen);
  for (const x of penEl.querySelectorAll('button')) x.classList.toggle('on', x === b);
});
window.addEventListener('pointercancel', () => { dropPress(); endDrag(); });
boardEl.addEventListener('contextmenu', e => e.preventDefault());

// k: 빠르게 끌어 한 번에 이어 칠한 칸들 중 몇 번째인지(연출을 경로 순서대로 조금씩 늦춘다)
function paintCell(i, k = 0) {
  if (g.given.has(i) || (g.auto.has(i) ? i !== drag.first : g.state[i] !== drag.from)) return; // 끌어서 지나가는 자동 빈칸은 덮지 않는다
  g.auto.delete(i);
  g.state[i] = drag.paint;
  drag.changed = true;
  if (!g.t0) g.t0 = Date.now();
  g.hint = null;
  fx.paint(cells[i], { value: drag.paint, drag: drag.count > 0, delay: k * fx.params.dragStagger });
  g.lastPainted = i;
  drag.count++;
  requestUpdate(i);
}

// 한 판 시험: 두 번째 손가락이 닿으면(옮기기·확대) 첫 손가락이 막 칠하던 것을 되돌린다
function cancelDrag() {
  dropPress();
  if (!drag || !g) { drag = null; return; }
  const prev = g.history.pop();
  if (drag.changed && prev) setState(prev);
  drag = null;
  pendingUpdate = null;
  update();
}
function endDrag() {
  if (!drag || !g) { drag = null; return; }
  if (!drag.changed) g.history.pop();
  drag = null;
  applyAuto();
  flushUpdate();
  tutorialGuide();
  update();
  checkWin();
}

// ── 완성
function checkWin() {
  if (g.won) return;
  for (let i = 0; i < g.n; i++) {
    if ((g.state[i] === FILL) !== (g.map.solution[i] === 1)) return;
  }
  g.won = true;
  g.tEnd = Date.now();
  g.hint = null;
  for (let i = 0; i < g.n; i++) if (g.state[i] !== FILL) g.state[i] = EMPTY;
  boardEl.classList.add('won');
  update();
  const ms = g.tEnd - g.t0;
  const rk = recKey(g.w, cur.difficulty), old = records[rk];
  const best = !!old && ms < old.best;
  records[rk] = { n: (old ? old.n : 0) + 1, best: old ? Math.min(old.best, ms) : ms };
  save(RECORDS_KEY, records);
  const name = cur.piece ? `조각 ${cur.piece.index + 1}` : cur.whole != null ? `「${wholeArt(cur.whole, cur.course).name}」` : `「${g.pic ? g.pic.name : patternName(g.map.solution)}」`;
  if (cur.whole != null) {
    wholeDone.add(cur.whole);
    g.chapterDone = true;
    // Hard·Very Hard 코스의 지금 큰 그림이면 다음 큰 그림으로, 풀던 판 저장은 지운다
    if (WHOLE_KEYS[cur.course] && courseChapter(cur.course) === cur.whole) {
      if (cur.course === 'hard') course.hard = { ch: course.hard.ch + 1, done: [] };
      else course.veryhard += 1;
      save(COURSE_KEY, course);
      clearWholeSave(cur.course);
    }
    if (!packById(cur.whole)) renderDexCount(); // 묶음 그림은 아래에서 도감에 넣으며 올린다
  }
  // Hard 조각: 지금 장의 조각일 때만 진행에 넣는다(중복 없이, 다 채우면 다음 장)
  if (cur.piece && cur.piece.ch === course.hard.ch) {
    const r = finishPiece(course.hard, cur.piece.index);
    course.hard = r.hard;
    g.chapterDone = r.chapterDone;
    save(COURSE_KEY, course);
    if (r.chapterDone) renderDexCount(); // 다 채운 큰 그림은 도감에 바로 들어간다
  }
  // 코스 판: 시작할 때의 자리가 지금 진행과 같을 때만 한 칸 나아간다('다른 맵'·다시 풀기로 건너뛰지 않게)
  let courseNote = '';
  if (cur.course && cur.pos != null && course[cur.course] === cur.pos) {
    course[cur.course] = cur.pos + 1;
    save(COURSE_KEY, course);
    const next = courseSize(cur.pos + 1);
    if (next !== courseSize(cur.pos)) courseNote = `<br><small>이제 ${next}×${next}${hasBatchim(next % 10) ? '이야' : '야'}!</small>`;
  }
  // 오늘의 퍼즐: 그날 처음 푼 기록만 남기고, 결과 문구는 그 기록으로
  let dailyNote = '';
  if (cur.daily) {
    const key = cur.daily.key;
    if (!dailyRecs[key]) { dailyRecs[key] = { t: ms, hints: g.hints }; save(DAILY_KEY, dailyRecs); }
    const rec = dailyRecs[key];
    g.share = shareText(cur.daily, rec.t, rec.hints);
    dailyNote = '<br><button id="share" class="sharebtn">결과 복사</button><input id="shareText" class="sharetext" readonly hidden>';
  }
  let dexNote = '';
  if (g.pic || packById(cur.whole)) {
    const key = g.pic ? picKey(g.pic) : cur.whole, had = dex[key];
    if (!had) dexNote = `새 그림! 도감에 넣었어 (${dexGot() + 1}/${dexTotal()})`;
    dex[key] = {
      ...(had ? {} : { fresh: 1 }), // 도감에서 처음 한 번만 반짝(컬렉션 시안)
      n: (had ? had.n : 0) + 1,
      t: had ? Math.min(had.t, ms) : ms,
      h: had ? Math.min(had.h, g.hints) : g.hints,
    };
    saveDex();
    if (!dexNote) renderDexCount(); // 새 그림이면 작은 그림이 도감 버튼에 닿을 때 숫자를 올린다
  }
  // 작품명 → 기록 한 줄 → 알림들(줄마다 떠오름)
  // 알림 줄: 종류마다 색 위계가 다르다(design.css — 새 그림 = 샴페인 골드, 튜토리얼 = 중간 밝기 보조색 …)
  const notes = [
    best ? ['best', `최고 기록! (${g.w}×${g.w} ${DIFFS[cur.difficulty]})`] : null,
    courseNote ? ['course', courseNote.replace(/<\/?(br|small)>/g, '')] : null,
    dexNote ? ['dex', dexNote] : null,
    cur.tutorial ? ['tut', '튜토리얼 끝! 이제 Easy 코스로 가 보자.'] : null,
    g.chapterDone && !packById(cur.whole) ? ['chapter', BIG_PICTURES[cur.piece ? cur.piece.ch : cur.whole] ? `큰 그림을 다 채웠어! 도감에 넣었어 (${dexGot()}/${dexTotal()})` : '큰 그림을 다 채웠어!'] : null,
  ].filter(Boolean);
  msgEl.className = 'win';
  msgEl.innerHTML = `<div class="art-name">${name}</div>`
    + `<div class="art-meta">완성 · ${fmt(ms)}${g.hints ? ` · 힌트 ${g.hints}번` : ''}</div>`
    + (notes.length ? `<div class="art-note">${notes.map(([k, t]) => `<small class="n-${k}">${t}</small>`).join('<br>')}</div>` : '')
    + (dailyNote ? `<div class="art-extra">${dailyNote.replace(/^<br>/, '')}</div>` : '');
  nextBtn.textContent = cur.tutorial ? '코스 시작' : cur.piece ? '큰 그림으로' : cur.whole != null ? '다음 큰 그림' : cur.daily ? '처음 화면' : '다음 맵';
  nextBtn.hidden = false;
  if (zoom && cur.whole != null) zoom.fit(); // 완성 연출은 작품 전체가 보이게
  g.fresh = dexNote ? { solution: g.map.solution, w: g.w, color: g.color } : null;
  runFinale();
}

// 완성 연출(fx.finale): 숫자 사라짐 → 칸이 이어짐 → 그림 색 물결 → 감상 상태 → 작품명 → (새 그림) 도감으로
function runFinale({ instant = false } = {}) {
  const gg = g;
  nextBtn.classList.remove('pulse');
  boardEl.classList.remove('joined', 'sweeping');
  fx.finale({
    board: boardEl, cells, w: g.w, color: g.color,
    title: [...msgEl.children], instant,
    lastIndex: g.lastPainted ?? -1, look: design.design.fin, anim: design.design.anim, shape: design.finShape(), speed: design.animSpeed(),
    fresh: g.fresh && { ...g.fresh, target: $('#dexBtn'), onArrive: () => renderDexCount() },
    onAdmire: () => { if (g !== gg) return; g.admired = true; document.body.classList.toggle('admire', screen === 'game'); },
    onDone: () => { if (g === gg) nextBtn.classList.add('pulse'); },
  });
}

// 숫자 뒤 조사: 영·일·삼·육·칠·팔은 받침이 있어 '은/과/을', 이·사·오·구는 '는/와/를'
const hasBatchim = n => [0, 1, 3, 6, 7, 8].includes(n);
const eun = n => `${n}${hasBatchim(n) ? '은' : '는'}`;
const wa = n => `${n}${hasBatchim(n) ? '과' : '와'}`;
const eul = n => `${n}${hasBatchim(n) ? '을' : '를'}`;

// ── 힌트: 틀린 칸이 있으면 그걸, 없으면 다음 추론 한 걸음을 보여준다
function giveHint() {
  if (!g || g.won) return;
  g.hints++;
  const wrong = [];
  for (let i = 0; i < g.n; i++) {
    const s = g.state[i], sol = g.map.solution[i];
    if ((s === FILL && !sol) || (s === EMPTY && sol && !g.auto.has(i))) wrong.push(i); // 자동 빈칸이 틀렸다면 원인은 잘못 칠한 칸 쪽이다
  }
  if (wrong.length) {
    g.hint = { hw: [wrong[0]], text: `잘못 정한 칸이 ${wrong.length}개 있어. 빨간 테두리 칸부터 다시 봐.` }; // 실제 오류만 빨강(모든 힌트 시안 공통)
    update();
    if (zoom) zoom.reveal(cells[wrong[0]]);
    return;
  }
  const st = findStep(g.state, g.map.clues, g.nb, { pair: true });
  if (!st || st.contradiction) return;
  g.hintStep = st;
  g.hint = buildHint(st);
  update();
  if (zoom) zoom.reveal(cells[g.hint.hc ? g.hint.hc[0] : st.cells[0]]);
}

// 추론 한 걸음을 화면 표시(테두리·깜빡임)와 설명 문장으로. 힌트와 튜토리얼이 같이 쓴다.
function buildHint(st) {
  const W = design.hintWords(); // 문구 속 색 이름을 실제 힌트 시안 색과 맞춘다
  const [a, b] = st.clues;
  const va = g.map.clues[a];
  const fill = st.value === FILL;
  const hint = { hc: [a], hr: g.nb[a], ht: st.cells };
  if (st.rule === 'empty') {
    hint.text = va === 0
      ? '0이니까 이 칸과 둘레는 모두 빈칸이야.'
      : `이 ${va} 둘레엔 이미 ${va}칸을 칠했어. ${W.act} 칸은 모두 빈칸.`;
  } else if (st.rule === 'fill') {
    hint.text = `이 ${eun(va)} ${st.need}칸을 더 칠해야 하는데, 정하지 않은 칸도 딱 ${st.need}칸이야. ${W.act} 칸을 모두 칠해.`;
  } else {
    const vb = g.map.clues[b];
    // 겹치는 곳은 이미 정한 칸까지 전부 파랗게, 빨간 테두리는 빨간 숫자에만 속한 칸에만
    const inB = new Set(g.nb[b]);
    const overlap = g.nb[a].filter(j => inB.has(j));
    hint.hc2 = [b];
    hint.ho = overlap.filter(j => j !== a && j !== b);
    hint.hr = g.nb[a].filter(j => !inB.has(j));
    // 두 숫자가 같을 때도 헷갈리지 않게 테두리 색으로 부른다
    const A = W.base, B = W.other, act = W.act;
    hint.text = fill
      ? `${A} ${eun(va)} ${st.need}칸을 더 칠해야 해. 그런데 ${B} ${wa(vb)} 겹치는 곳(${W.ov})에는 ${B} ${vb} 때문에 많아야 ${st.xmax}칸만 더 칠할 수 있어. 그래서 ${A} ${va}에만 속한 ${act} 칸은 모두 칠해.`
      : `${B} ${vb} 때문에 두 숫자가 겹치는 곳(${W.ov})에 적어도 ${st.xmin}칸은 더 칠해야 해. 그것만으로 ${A} ${eun(va)} 다 채워져. 그래서 ${A} ${va}에만 속한 ${act} 칸은 모두 빈칸.`;
  }
  // 이미 정한 칸(칠함·빈칸)은 영역 테두리에서 뺀다 — 힌트 문장도 '더 칠할 칸'만 세므로 아직 정하지 않은 칸만 표시(숫자 테두리는 그대로)
  const open = i => g.state[i] === UNKNOWN;
  if (hint.hr) hint.hr = hint.hr.filter(open);
  if (hint.ho) hint.ho = hint.ho.filter(open);
  return hint;
}

// ── 첫 판 튜토리얼: 다음 한 걸음을 힌트처럼 보여 주고, 그 칸들을 맞게 정하면 다음 걸음. 세 걸음 뒤엔 혼자.
const TUTORIAL_STEPS = 3;
function tutorialGuide() {
  if (!g || !cur || !cur.tutorial || g.won) return;
  const t = (g.tut ||= { done: 0, step: null, off: false });
  if (t.off) return;
  for (let i = 0; i < g.n; i++) {
    const s = g.state[i], sol = g.map.solution[i];
    if ((s === FILL && !sol) || (s === EMPTY && sol)) {
      g.hint = { hw: [i], text: '이 칸은 아니야. 되돌리기(↶)를 누르거나 다시 눌러서 바꿔 봐.' };
      return;
    }
  }
  if (t.step && t.step.cells.every(j => g.state[j] === t.step.value)) {
    t.done++;
    t.step = null;
    if (t.done >= TUTORIAL_STEPS) {
      t.off = true;
      g.hint = { text: '잘했어! 이제 혼자 해 봐. 막히면 아래 전구(힌트)를 눌러.' };
      return;
    }
  }
  const st = findStep(g.state, g.map.clues, g.nb, { pair: false });
  if (!st || st.contradiction) return;
  t.step = st;
  const hint = buildHint(st);
  const how = st.value === FILL
    ? (PHONE ? (TOUCH === 'pen' ? "(아래 '칠하기'를 고르고 눌러)" : '(톡 누르면 칠해져)') : '(칸을 누르면 칠해져)')
    : (PHONE ? (TOUCH === 'pen' ? "(아래 '빈칸'을 고르고 눌러)" : '(이 숫자를 길게 누르면 한 번에 비워져)') : '(이 숫자를 오른쪽 클릭하면 한 번에 비워져)'); // 빈칸 걸음은 늘 '다 찬 숫자'에서 나온다
  const intro = t.done === 0 ? '숫자는 그 칸과 둘레 8칸, 모두 9칸 중 칠할 칸 수야. '
    : `${t.done + 1}/${TUTORIAL_STEPS} · ${autoOn() && t.done === 1 ? '다 찬 숫자의 남은 둘레는 저절로 비워져. ' : ''}`;
  hint.text = `${intro}${hint.text} ${how}`;
  g.hint = hint;
}

function undo() {
  if (!g || g.won || !g.history.length) return;
  setState(g.history.pop());
  g.hint = null;
  fx.clear();
  tutorialGuide();
  update();
}

function reset() {
  const base = g && g.map.start ? g.map.start : null;
  if (!g || g.won || baseState().every((v, i) => v === (base ? base[i] : UNKNOWN))) return;
  g.history.push(snapshot());
  setState(base ? base.slice() : new Array(g.n).fill(UNKNOWN));
  g.hint = null;
  fx.clear();
  tutorialGuide();
  update();
}

function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

setInterval(() => {
  if (!g) return;
  const end = g.won ? g.tEnd : Date.now();
  timeEl.textContent = g.t0 ? fmt(end - g.t0) : '0:00';
}, 250);

$('#undo').addEventListener('click', undo);
$('#hint').addEventListener('click', giveHint);
$('#reset').addEventListener('click', reset);
// 다음 맵(다 풀었을 때만 보임): 코스 판이면 코스의 지금 자리(다 풀었으면 다음 자리), 튜토리얼 뒤엔 Easy 코스, 아니면 같은 크기·난이도의 새 판.
// 조각 판은 큰 그림 화면으로(게임 중엔 위 '<' 버튼도 같은 일)
function goNext() {
  if (!cur) return;
  if (cur.daily) showHome();
  else if (cur.whole != null) { if (WHOLE_KEYS[cur.course]) startCourse(cur.course); else startWhole(typeof cur.whole === 'number' ? cur.whole + 1 : PACK[(PACK.findIndex(p => p.id === cur.whole) + 1) % PACK.length].id); }
  else if (cur.tutorial) startCourse('easy');
  else if (cur.piece) {
    if (g && g.won && g.chapterDone) showChapter({ ch: cur.piece.ch, complete: true, flash: cur.piece.index });
    else showChapter({ flash: g && g.won ? cur.piece.index : null });
  } else if (cur.course) startCourse(cur.course, true);
  else startGame({ size: cur.size, difficulty: cur.difficulty });
}
nextBtn.addEventListener('click', goNext);
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
});
// 결과 복사: 클립보드를 못 쓰면 문구를 칸에 보여 주고 골라 둔다(직접 복사)
msgEl.addEventListener('click', e => {
  const b = e.target.closest('#share');
  if (!b || !g || !g.share) return;
  const fallback = () => {
    const t = $('#shareText');
    t.hidden = false;
    t.value = g.share;
    t.select();
    b.textContent = '이 문구를 복사해 줘';
  };
  try {
    navigator.clipboard.writeText(g.share).then(() => { b.textContent = '복사했어!'; }, fallback);
  } catch { fallback(); }
});

// ── 화면 전환: 처음 화면 · 게임 · 도감
const homeEl = $('#home'), gameEl = $('#game'), dexEl = $('#dex'), chapterEl = $('#chapter');
let screen = 'home', backTo = 'home';
function showScreen(name) {
  if (screen === 'game' && name !== 'game') saveWholeNow(); // 큰 판을 두고 나가면 바로 저장
  if (name !== 'game') renderDexCount(); // 완성 연출(도감으로 날아가기)이 끝나기 전에 옮겨도 숫자가 맞게
  screen = name;
  homeEl.hidden = name !== 'home';
  gameEl.hidden = name !== 'game';
  dexEl.hidden = name !== 'dex';
  chapterEl.hidden = name !== 'chapter';
  document.body.classList.toggle('on-home', name === 'home');
  document.body.classList.toggle('on-game', name === 'game');
  $('#homeBtn').title = name === 'dex' ? '돌아가기' : name === 'game' && cur && cur.piece ? '큰 그림으로' : '처음 화면';
  document.body.classList.toggle('admire', name === 'game' && !!(g && g.admired));
  window.scrollTo(0, 0);
}
function renderDexCount() {
  $('#dexCount').textContent = `${dexGot()}/${dexTotal()}`;
}
// 도감 그림 한 장(작은 칸들). 컬렉션 시안(B)은 완성 그림 시안의 재질을 단순화해서 칸마다 입힌다.
function dexPicHTML(p, px, glass, gap = null) {
  const size = pictureSize(p);
  const cellsHTML = p.rows.join('').split('').map((ch, i) => (ch !== '#' ? '<i></i>'
    : glass ? `<i class="glasspx pic-${design.design.fin === 'A' ? 'B' : design.design.fin}" style="--pic:${p.color};--j:${((((i * 2654435761) >>> 0) % 200) / 100 - 1).toFixed(2)}"></i>`
      : `<i style="background:${p.color}"></i>`)).join('');
  return `<div class="pic" style="--px:${px}px;grid-template-columns:repeat(${size},${px}px)${gap != null ? `;gap:${gap}px` : ''}">${cellsHTML}</div>`;
}
// 큰 그림 칸 크기(도감 칸 안에 들어가게): 칸이 작으면 틈 없이·유리 재질 없이
const bigPx = (size, room) => Math.max(1, Math.floor(room / size));
function bigDexHTML(collection) {
  const have = BIG_PICTURES.filter((_, ch) => bigDone(ch)).length;
  const tiles = BIG_PICTURES.map((p, ch) => {
    const size = pictureSize(p);
    if (!bigDone(ch)) return collection ? `<div class="dextile shelf locked"><div class="q">?</div><span class="dn">???</span></div>`
      : `<div class="dextile"><div class="q">?</div>???<small>큰 그림 ${ch + 1}</small></div>`;
    const px = bigPx(size, collection ? 64 : 70), pic = dexPicHTML(p, px, collection && px >= 4, px >= 4 ? 1 : 0);
    return collection ? `<button type="button" class="dextile shelf" data-key="${bigKey(ch)}">${pic}<span class="dn">${p.name}</span></button>`
      : `<div class="dextile">${pic}${p.name}<small>큰 그림 ${ch + 1} · ${size}×${size}</small></div>`;
  }).join('');
  return `<div class="dexsize">큰 그림<span>${have}/${BIG_PICTURES.length}</span></div><div class="dexgrid${collection ? ' shelfgrid' : ''}">${tiles}</div>`;
}
// 그림 묶음(Hard·Very Hard) 칸: 천 장이 넘으니 썸네일은 캔버스 한 장으로 그리고, 못 본 그림은 몇 칸만 '?' 로 보여 주고 나머지는 수로
const packRows = id => { const a = picOf(id), out = []; for (let y = 0; y < a.size; y++) out.push(a.grid.slice(y * a.size, (y + 1) * a.size).map(v => (v ? '#' : '.')).join('')); return out; };
function packDexHTML(collection, fresh) {
  const lock = t => `<div class="dextile${collection ? ' shelf' : ''} locked"><div class="q">?</div><span class="dn">${t}</span></div>`;
  return ['hard', 'veryhard'].map(c => {
    const list = PACK.filter(p => p.tier === c), have = list.filter(p => dex[p.id]), left = list.length - have.length, show = Math.min(6, left);
    const tiles = have.map(p => {
      const rec = dex[p.id];
      if (rec.fresh) fresh.push(p.id);
      return `<button type="button" class="dextile${collection ? ' shelf' : ''}${rec.fresh ? ' fresh' : ''}" data-key="${p.id}"><canvas class="pkthumb" data-pk="${p.id}"></canvas><span class="dn">${p.name}</span></button>`;
    }).join('');
    const sizes = list.map(p => p.size);
    return `<div class="dexsize">${DIFFS[c]} ${Math.min(...sizes)}~${Math.max(...sizes)}칸<span>${have.length}/${list.length}</span></div>`
      + `<div class="dexgrid${collection ? ' shelfgrid' : ''}">${tiles}${Array.from({ length: show }, (_, i) => lock(i === show - 1 && left > show ? `+${left - show + 1}장` : '???')).join('')}</div>`;
  }).join('');
}
function paintThumbs() {
  for (const cv of $('#dexBody').querySelectorAll('canvas[data-pk]')) {
    const a = picOf(cv.dataset.pk), px = Math.max(2, Math.floor(152 / a.size)), gap = a.size <= 20 ? 1 : 0, ctx = cv.getContext('2d');
    const rgb = [1, 3, 5].map(k => parseInt(a.color.slice(k, k + 2), 16));
    cv.width = cv.height = a.size * px;
    a.grid.forEach((v, i) => { // 왼쪽 위에서 빛이 오는 판유리 한 장처럼(갤러리 완성 그림과 같은 결)
      if (!v) return;
      const x = i % a.size, y = (i - x) / a.size, t = .26 - .4 * (x + y) / (2 * a.size), to = t > 0 ? 255 : 0;
      ctx.fillStyle = `rgb(${rgb.map(q => Math.round(q + (to - q) * Math.abs(t))).join(',')})`;
      ctx.fillRect(x * px, y * px, px - gap, px - gap);
    });
  }
}
function renderDex() {
  if (design.design.dex === 'B') return renderDexCollection();
  const got = dexGot(), total = dexTotal();
  $('#dexSum').innerHTML = `모은 그림 <b>${got}</b> / ${total}`
    + `<div class="bar"><i style="width:${(got / total) * 100}%"></i></div>`;
  const sizes = [...new Set(PICTURES.map(pictureSize))].sort((a, b) => a - b);
  $('#dexBody').innerHTML = sizes.map(size => {
    const pics = PICTURES.filter(p => pictureSize(p) === size);
    const have = pics.filter(p => dex[picKey(p)]).length;
    const px = Math.max(5, Math.floor(70 / size) - 1);
    const tiles = pics.map(p => {
      const rec = dex[picKey(p)];
      // 못 본 그림은 모양을 숨긴다(실루엣만 보여도 정답 모양이 드러나니까)
      if (!rec) return `<div class="dextile"><div class="q">?</div>???<small>${size}×${size}</small></div>`;
      const pixels = p.rows.join('').split('').map(ch => `<i${ch === '#' ? ` style="background:${p.color}"` : ''}></i>`).join('');
      return `<div class="dextile"><div class="pic" style="--px:${px}px;grid-template-columns:repeat(${size},${px}px)">${pixels}</div>`
        + `${p.name}<small>최고 ${fmt(rec.t)}${rec.h ? ` · 힌트 ${rec.h}` : ''}</small></div>`;
    }).join('');
    return `<div class="dexsize">${size}×${size}<span>${have}/${pics.length}</span></div><div class="dexgrid">${tiles}</div>`;
  }).join('') + bigDexHTML(false) + packDexHTML(false, []);
  paintThumbs();
  dexJumps();
}
// 컬렉션 시안(B): 작은 공예품 진열장 — 모은 그림은 재질을 살린 썸네일, 누르면 크게 감상, 새로 들어온 그림은 처음 한 번만 반짝.
function renderDexCollection() {
  const got = dexGot(), total = dexTotal();
  $('#dexSum').innerHTML = `모은 작품 <b>${got}</b> / ${total}<div class="bar"><i style="width:${(got / total) * 100}%"></i></div>`;
  const sizes = [...new Set(PICTURES.map(pictureSize))].sort((a, b) => a - b);
  const fresh = [];
  $('#dexBody').innerHTML = sizes.map(size => {
    const pics = PICTURES.filter(p => pictureSize(p) === size);
    const have = pics.filter(p => dex[picKey(p)]).length;
    const px = Math.max(5, Math.floor(64 / size) - 1);
    const tiles = pics.map(p => {
      const key = picKey(p), rec = dex[key];
      if (!rec) return `<div class="dextile shelf locked"><div class="q">?</div><span class="dn">???</span></div>`;
      if (rec.fresh) fresh.push(key);
      return `<button type="button" class="dextile shelf${rec.fresh ? ' fresh' : ''}" data-key="${key}">${dexPicHTML(p, px, true)}<span class="dn">${p.name}</span></button>`;
    }).join('');
    return `<div class="dexsize">${size}×${size}<span>${have}/${pics.length}</span></div><div class="dexgrid shelfgrid">${tiles}</div>`;
  }).join('') + bigDexHTML(true) + packDexHTML(true, fresh);
  paintThumbs();
  dexJumps();
  // 반짝임은 한 번만: 보여 준 뒤 표시를 지운다(시험 모드는 저장 안 함)
  if (fresh.length) { for (const k of fresh) delete dex[k].fresh; saveDex(); }
}
// 바로 가기: 작은 그림부터 Very Hard 까지 한 화면에 다 있어 길다 — 누르면 그 칸으로 내려간다
function dexJumps() {
  const heads = [...$('#dexBody').querySelectorAll('.dexsize')], row = document.createElement('div');
  row.className = 'dexjump';
  for (const [label, k] of [['작은 그림', 0], ['큰 그림', heads.length - 3], ['Hard', heads.length - 2], ['Very Hard', heads.length - 1]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => window.scrollTo({ top: heads[k].getBoundingClientRect().top + scrollY - $('.dexhead').getBoundingClientRect().bottom - 10, behavior: 'smooth' });
    row.append(b);
  }
  $('#dexSum').append(row);
}
$('#dexBody').addEventListener('click', e => {
  const t = e.target.closest('.dextile[data-key]');
  if (!t) return;
  const v = $('#dexView'), key = t.dataset.key;
  if (key.startsWith('big:')) {
    const ch = Number(key.slice(4)), p = BIG_PICTURES[ch];
    if (!p || !bigDone(ch)) return;
    const size = pictureSize(p), px = bigPx(size, 240), { k } = hardChapter(ch); // 틈 1px 까지 더해 좁은 화면(375px)에도 들어가게
    v.querySelector('.dv-pic').innerHTML = dexPicHTML(p, px, px >= 6, px >= 6 ? 1 : 0);
    v.querySelector('.dv-name').textContent = `「${p.name}」`;
    v.querySelector('.dv-meta').textContent = `큰 그림 ${ch + 1} · ${size}×${size}${vhDone(ch) ? ' · Very Hard' : ''}`;
  } else {
    const pk = packById(key), p = pk ? { ...pk, rows: packRows(key) } : PICTURES.find(x => picKey(x) === key), rec = dex[key];
    if (!p || !rec) return;
    const size = pictureSize(p), px = pk ? bigPx(size, 240) : Math.max(10, Math.floor(260 / size) - 2);
    v.querySelector('.dv-pic').innerHTML = pk ? dexPicHTML(p, px, px >= 6, px >= 6 ? 1 : 0) : dexPicHTML(p, px, true);
    v.querySelector('.dv-name').textContent = `「${p.name}」`;
    v.querySelector('.dv-meta').textContent = `${size}×${size} · 최고 ${fmt(rec.t)}${rec.h ? ` · 힌트 ${rec.h}번` : ' · 힌트 없이'} · ${rec.n}번 완성`;
  }
  if (typeof v.showModal === 'function') v.showModal(); else v.setAttribute('open', '');
});
$('#dexView').addEventListener('click', e => {
  const v = $('#dexView');
  if (e.target === v || e.target.closest('.dv-close')) { if (typeof v.close === 'function') v.close(); else v.removeAttribute('open'); }
});
function showDex(on) {
  if (on) {
    if (screen !== 'dex') backTo = screen;
    renderDex();
    showScreen('dex');
  } else if (backTo === 'game' && cur) showScreen('game');
  else if (backTo === 'chapter' && chapView) showScreen('chapter');
  else showHome();
}
$('#dexBtn').addEventListener('click', () => showDex(screen !== 'dex'));
// 도감에서는 위 '<' 버튼이 왔던 화면으로 돌아가기(도감 버튼을 한 번 더 눌러도 돌아감)

// ── 처음 화면: 가운데 움직이는 작은 판 + 오늘의 퍼즐 카드(Task 6) + 난이도 고르기 + 시작(그 난이도 코스를 이어서)
let diff = load(DIFF_KEY, 'easy');
if (!PLAYABLE.includes(diff)) diff = 'easy';
const diffsEl = $('.diffs');
function progressText(d) {
  if (d === 'veryhard' || (d === 'hard' && !PIECES)) {
    const ch = courseChapter(d), sz = wholeSize(ch, d), sv = wholeSaves[d];
    return `${coursePos(d) + 1}번째 그림 (전체 ${courseTotal(d)}장) · ${sz}×${sz}${sv && sv.ch === ch ? ' · 풀던 판 있음' : ''}`;
  }
  if (d === 'hard') {
    const { k } = hardChapter(course.hard.ch);
    return `큰 그림 ${course.hard.ch + 1} · 조각 ${course.hard.done.length}/${k * k}`;
  }
  const n = course[d], sz = courseSize(n);
  return `${n + 1}번째 판 · ${sz}×${sz}`;
}
// 오늘의 퍼즐 카드: 처음 화면을 보여 줄 때마다 날짜를 다시 계산(자정 넘김)
function renderDaily() {
  const spec = dailySpec(new Date()), rec = dailyRecs[spec.key];
  const wd = '일월화수목금토'[new Date().getDay()];
  const el = $('#daily');
  el.innerHTML = `<button class="dailycard"><span class="dl">오늘의 퍼즐 · ${spec.month}/${spec.day} (${wd})</span>`
    + `<b>${spec.label} ${spec.size}×${spec.size}</b><span class="dd">${rec ? `✓ ${fmt(rec.t)}${rec.hints ? ` · 힌트 ${rec.hints}` : ''}` : '모두 같은 문제'}</span></button>`;
  el.firstChild.onclick = () => { if (!resumeIf({ daily: spec.key })) startGame({ size: spec.size, difficulty: spec.difficulty, seed: spec.seed, daily: spec }); };
}
function renderHome() {
  renderDaily();
  for (const b of diffsEl.querySelectorAll('button')) {
    const on = b.dataset.d === diff;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
  }
  $('#prog').textContent = progressText(diff);
  const hasSave = d => !!(wholeSaves[d] && wholeSaves[d].ch === courseChapter(d));
  const started = diff === 'hard' ? course.hard.ch || course.hard.done.length || hasSave('hard') : diff === 'veryhard' ? course.veryhard || hasSave('veryhard') : course[diff];
  $('#start').textContent = started ? '이어 하기' : '시작';
  if (WHOLE_KEYS[diff] && !PIECES && !hasSave(diff)) { const c = diff; prepareSoon(c, () => courseChapter(c), 700); }
}
diffsEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  diff = b.dataset.d;
  save(DIFF_KEY, diff);
  renderHome();
});
// 이어 하기: 풀던(또는 만드는 중인) 판이 누르려는 판과 같으면 새로 만들지 않고 그 판으로 돌아간다
// (리뷰: 처음 화면에 다녀오면 칠한 것이 사라지던 문제)
function resumeIf(target) {
  if (!cur || !(pending || (g && !g.won)) || !sameGame(cur, target)) return false;
  showScreen('game');
  return true;
}
// 코스 시작: Easy·Normal 은 지금 자리의 낱장 판, Hard 는 장 화면(큰 그림 조각 고르기).
// fresh: '다른 맵'처럼 같은 자리라도 새 판을 만들 때
// 큰 그림 한 판: Hard(최대 20×20)·Very Hard(원래 크기) 코스(진행 저장) 또는 시험 주소 ?whole=N(원래 크기, 저장 안 함)
function startWhole(ch, courseName = null) {
  const d = courseName === 'hard' ? 'hard' : 'veryhard';
  startGame({ size: wholeSize(ch, d), difficulty: d, whole: ch, course: courseName, pos: courseName ? coursePos(courseName) : null });
}
function startCourse(d, fresh = false) {
  if (d === 'hard' && PIECES) return showChapter();
  // Hard·Very Hard: 지금 큰 그림을 이번 접속에서 풀던 중이면 그 판, 저장해 둔 판이 있으면 그 판, 아니면 새로 만든다
  if (d === 'hard' || d === 'veryhard') {
    const ch = courseChapter(d), sv = wholeSaves[d];
    if (resumeIf({ whole: ch, course: d })) return;
    if (sv && sv.ch === ch && sv.map.w === wholeSize(ch, d)) {
      return startGame({ size: sv.map.w, difficulty: d, whole: ch, course: d, pos: coursePos(d), resume: sv });
    }
    return startWhole(ch, d);
  }
  const n = course[d];
  if (!fresh && resumeIf({ course: d, pos: n })) return;
  startGame({ size: courseSize(n), difficulty: d, course: d, pos: n });
}
// Very Hard 진행 저장: 칠하기·되돌리기·힌트·화면 옮기기 뒤 잠깐 기다렸다 한 번, 화면을 떠나거나 탭을 숨길 때 바로
const wholeGame = () => !!(cur && WHOLE_KEYS[cur.course] && cur.whole != null && g && !g.won && g.w === wholeSize(cur.whole, cur.course));
let wholeTimer = 0;
function saveWholeSoon() {
  if (!wholeGame()) return;
  clearTimeout(wholeTimer);
  wholeTimer = setTimeout(saveWholeNow, 600);
}
function saveWholeNow() {
  clearTimeout(wholeTimer);
  if (!wholeGame()) return;
  const raw = packWhole({ ch: cur.whole, map: g.map, state: baseState(), hints: g.hints, elapsed: g.t0 ? Date.now() - g.t0 : 0, view: zoom.view() });
  wholeSaves[cur.course] = unpackWhole(raw);
  save(WHOLE_KEYS[cur.course], raw);
}
function clearWholeSave(c) {
  clearTimeout(wholeTimer);
  wholeSaves[c] = null;
  save(WHOLE_KEYS[c], null);
}
// 저장한 판을 다시 열 때: 칠한 상태·힌트 수·걸린 시간·보던 자리
function restoreWhole(r) {
  if (!g) return;
  setState(r.state.slice());
  g.hints = r.hints;
  g.t0 = r.elapsed ? Date.now() - r.elapsed : 0;
  update();
  if (r.view) zoom.setView(r.view);
}
addEventListener('pagehide', saveWholeNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveWholeNow(); });
$('#start').addEventListener('click', () => {
  save(DIFF_KEY, diff);
  if (diff === 'easy' && firstTimer()) startTutorial();
  else startCourse(diff);
});
export function showHome() {
  showScreen('home');
  renderHome();
}
$('#homeBtn').addEventListener('click', () => (screen === 'dex' ? showDex(false) : screen === 'game' && cur && cur.piece ? goNext() : showHome()));

// ── Hard 조각 그림 코스: 장 화면에서 큰 그림을 k×k 조각 격자로 보여 주고, 조각을 눌러 그 조각 판을 푼다.
// 큰 그림은 bigpics.js(그림이 없는 장은 큰 대칭 무늬 자리 그림 + 무늬 이름).
const artCache = new Map();
function art(ch) {
  if (!artCache.has(ch)) artCache.set(ch, chapterArt(ch));
  return artCache.get(ch);
}
const chapterGrid = ch => art(ch).grid;
const chapterColor = ch => art(ch).color;
let chapView = null; // { ch, done, complete, flash }
export function showChapter({ ch = course.hard.ch, complete = false, flash = null } = {}) {
  const { k } = hardChapter(ch);
  const done = complete ? [...Array(k * k).keys()] : course.hard.done.slice();
  chapView = { ch, done, complete, flash };
  showScreen('chapter');
  renderChapter();
}
function renderChapter() {
  if (!chapView) return;
  const { ch, done, complete, flash } = chapView;
  const { piece: p, k, big } = hardChapter(ch);
  const W = Math.min(window.innerWidth - 32, 420);
  const wrap = $('#chapWrap');
  wrap.style.setProperty('--W', `${W}px`);
  wrap.style.setProperty('--k', k);
  $('#chapHead').textContent = `Hard · 큰 그림 ${ch + 1} · ${big}×${big}`;
  // 푼 조각의 픽셀만 그림 색으로(작은 칸 사이엔 1px 틈)
  const cv = $('#chapCanvas'), dpr = window.devicePixelRatio || 1;
  cv.width = cv.height = Math.round(W * dpr);
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, W);
  ctx.fillStyle = chapterColor(ch);
  const grid = chapterGrid(ch), px = W / big, gap = px >= 6 ? 1 : 0, solved = new Set(done);
  for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) {
    if (!grid[y * big + x] || !solved.has(Math.floor(y / p) * k + Math.floor(x / p))) continue;
    ctx.fillRect(x * px + gap / 2, y * px + gap / 2, px - gap, px - gap);
  }
  // 위에 조각 타일: 안 푼 조각은 타일 + 번호, 푼 조각은 비워서 그림이 보이게(방금 푼 조각은 걷히는 연출)
  const tiles = $('#chapGrid');
  tiles.innerHTML = '';
  for (let i = 0; i < k * k; i++) {
    const b = document.createElement('button');
    b.dataset.i = i;
    b.innerHTML = `<span>${i + 1}</span>`;
    b.setAttribute('aria-label', `조각 ${i + 1}${solved.has(i) ? ' · 다 풀었어' : ''}`);
    if (solved.has(i) && i !== flash) b.classList.add('solved');
    tiles.appendChild(b);
    if (solved.has(i) && i === flash) setTimeout(() => b.classList.add('solved'), 60);
  }
  $('#chapMsg').textContent = complete ? `큰 그림 완성! 「${art(ch).name}」` : `조각 ${done.length}/${k * k} · 아무 조각이나 눌러서 풀어.`;
  $('#chapNext').textContent = complete ? '다음 큰 그림' : done.length ? '다음 조각' : '첫 조각';
}
function startPiece(ch, index) {
  if (resumeIf({ piece: { ch, index } })) return;
  startGame({ size: hardChapter(ch).piece, difficulty: 'hard', seed: ch * 100 + index, course: 'hard', piece: { ch, index } });
}
$('#chapGrid').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !chapView || chapView.complete) return;
  startPiece(chapView.ch, Number(b.dataset.i));
});
$('#chapNext').addEventListener('click', () => {
  if (!chapView || chapView.complete) return showChapter();
  const { k } = hardChapter(chapView.ch);
  const next = [...Array(k * k).keys()].find(i => !chapView.done.includes(i));
  startPiece(chapView.ch, next ?? 0);
});
window.addEventListener('resize', () => { if (screen === 'chapter') renderChapter(); });

// 가운데 그림: 7×7 판에 숫자가 몇 개, 한 칸씩 저절로 정해지다 다 차면 '9'가 그 모습 그대로 숫자만 사라지고
// 칠한 칸 위에서 작은 별이 반짝(2026-12-15 사용자: 노란 단색으로 바뀌기보다 그대로 + 반짝이는 별), 그리고 처음으로.
// 게임 판과 같은 칸 모양(.board .cell)이라 테마를 그대로 따른다. 처음 화면이 보일 때만 움직인다.
const HERO = ['..###..', '.#...#.', '.#...#.', '..####.', '.....#.', '.#...#.', '..###..'];
const heroEl = $('#hero');
const hero = (() => {
  const w = 7, sol = HERO.join('').split('').map(c => (c === '#' ? 1 : 0)), clues = computeClues(sol, w, w);
  const hrng = mulberry32(9);
  const shown = new Set(shuffle([...Array(w * w).keys()], hrng).slice(0, 16));
  heroEl.style.setProperty('--w', w);
  const cs = sol.map((v, i) => {
    const d = document.createElement('div');
    d.className = 'cell';
    if (shown.has(i)) { d.classList.add('n'); const sp = document.createElement('span'); sp.textContent = clues[i]; d.appendChild(sp); }
    heroEl.appendChild(d);
    return d;
  });
  return { w, sol, cs, order: shuffle([...Array(w * w).keys()], hrng), step: 0, round: 1 };
})();
function heroShine() {
  heroEl.classList.add('shine');
  const filled = hero.sol.map((v, i) => (v ? i : -1)).filter(i => i >= 0);
  shuffle(filled, mulberry32(hero.round++)).slice(0, 8).forEach((i, j) => {
    const c = hero.cs[i], sp = document.createElement('i');
    sp.className = 'spark';
    sp.innerHTML = '<b></b>';
    const size = j % 3 === 0 ? 22 : 14;
    // 칸 모서리(칸 사이 틈)에 — 칠한 칸 위보다 잘 보인다. 모서리는 돌아가며
    const cx = j % 2 ? c.offsetWidth + 2 : -2, cy = (j >> 1) % 2 ? c.offsetHeight + 2 : -2;
    sp.style.cssText = `left:${c.offsetLeft + cx}px; top:${c.offsetTop + cy}px;`
      + ` --s:${size}px; animation-delay:${j * 170}ms; animation-duration:${1300 + (j % 4) * 250}ms`;
    heroEl.appendChild(sp);
  });
}
setInterval(() => {
  if (homeEl.hidden || document.hidden) return;
  const n = hero.sol.length, k = hero.step++;
  if (k < n) {
    const i = hero.order[k];
    hero.cs[i].classList.add(hero.sol[i] ? 'f' : 'x');
  } else if (k === n) heroShine();
  else if (k > n + 36) {
    heroEl.classList.remove('shine');
    for (const sp of heroEl.querySelectorAll('.spark')) sp.remove();
    for (const c of hero.cs) c.classList.remove('f', 'x');
    hero.step = 0;
  }
}, 110);

// ── 규칙 팝업(?): 짧은 규칙 + 조작 + 튜토리얼 다시 하기
const rulesEl = $('#rules');
export function openRules() {
  if (typeof rulesEl.showModal === 'function') rulesEl.showModal();
  else rulesEl.setAttribute('open', '');
}
const closeRules = () => (typeof rulesEl.close === 'function' ? rulesEl.close() : rulesEl.removeAttribute('open'));
$('#rulesBtn').addEventListener('click', openRules);
$('#rulesClose').addEventListener('click', closeRules);
rulesEl.addEventListener('click', e => { if (e.target === rulesEl) closeRules(); });
$('#tutorialBtn').addEventListener('click', () => { closeRules(); startTutorial(); });
// 튜토리얼: 5×5 나무(Easy, 고정 시드). 코스 진행은 안 올리고 기록·도감은 남긴다.
function startTutorial() {
  startGame({ size: 5, difficulty: 'easy', seed: 1, tutorial: true });
}

// 화면: 기본은 심플(body 에 look-simple). 주소에 ?look=classic 이면 예전 화면, 다른 이름이면 그 시안.
const LOOK = params.get('look');
if (LOOK && /^[a-z]+$/.test(LOOK)) {
  document.body.classList.remove('look-simple');
  if (LOOK !== 'classic') document.body.classList.add(`look-${LOOK}`);
}
// 칠한 칸 색 비교용(심플 화면): ?fill=이름. 밝은 색은 숫자를 검정으로.
const DARK_NUM = { num: '#1e1b15', faded: 'rgba(30,27,21,.32)' };
const LIGHT_NUM = { num: '#f5efe6', faded: '#7b7973' };
const FILLS = {
  charcoal: ['#2c2a26', LIGHT_NUM], graphite: ['#55524b', LIGHT_NUM], warmgray: ['#7a756b', LIGHT_NUM],
  slate: ['#6b7a8c', LIGHT_NUM], sage: ['#7f8f77', LIGHT_NUM], terracotta: ['#b97b60', LIGHT_NUM],
  sky: ['#9cc4e4', DARK_NUM], mint: ['#9dd3bd', DARK_NUM], lavender: ['#bdb2e4', DARK_NUM],
  coral: ['#f0a596', DARK_NUM], rose: ['#e9aac2', DARK_NUM], sea: ['#83b5cc', DARK_NUM],
  mustard: ['#d29b1e', DARK_NUM],
};
// 칠한 칸 표시 방식(심플 화면): 기본은 진한 타일. 시안 비교용 주소 ?mark=pin(작은 점)·dot(큰 동그라미).
// 작은 점 모드는 "예쁘지만 플레이할 때 헷갈린다"(2026-12-15)는 의견으로 화면 버튼을 뺐다.
localStorage.removeItem('mosaic.mark');
const mark = params.get('mark');
if (mark === 'pin' || mark === 'dot') {
  document.body.classList.add(`mark-${mark}`);
  penEl.querySelector('[data-pen="1"]').textContent = '● 칠하기';
}
// 빈칸 표시: 기본은 점 격자(body.edge-dots, 2026-12-15 사용자 "점격자 좋다").
// 시안 비교: ?edge=line(아주 연한 테두리) | thin(거의 안 보이는 1px) | corner(모서리 꺾쇠) | tick(짧은 꺾쇠)
const edge = params.get('edge');
if (['line', 'thin', 'corner', 'tick'].includes(edge)) {
  document.body.classList.remove('edge-dots');
  if (edge !== 'line') document.body.classList.add(`edge-${edge}`);
}
// 맞춘 숫자: 기본은 더 연하게 + 조금 작게(body.done-small). ?done=light(연하게만) | plain(예전 그대로)
const done = params.get('done');
if (done === 'light' || done === 'plain') {
  document.body.classList.remove('done-small');
  if (done === 'light') document.body.classList.add('done-light');
}
// 빈칸 테두리 진하기 비교용: ?ghost=0(없음)~40(%)
if (params.has('ghost')) document.body.style.setProperty('--k-ghost', `rgba(120,105,75,${Number(params.get('ghost')) / 100})`);
const fillLook = FILLS[params.get('fill')];
if (fillLook) {
  document.body.style.setProperty('--k-fill', fillLook[0]);
  document.body.style.setProperty('--k-fill-num', fillLook[1].num);
  document.body.style.setProperty('--k-fill-faded', fillLook[1].faded);
}

// ── 색 테마(심플 화면): 위 오른쪽 팔레트 버튼. 바탕·타일·칠한 칸·숫자·겨자 점을 한 묶음으로 바꾼다.
// 종이 = 기본(스타일시트 그대로). 나머지는 다섯 가지 색에서 흐린 숫자·점·그림자 색을 섞어 만든다. 고른 테마는 기억.
const THEMES = [
  { id: 'paper', name: '종이', bg: '#f5efe6', tile: '#e9e3d1', fill: '#2c2a26', num: '#1e1b15', accent: '#d29b1e' },
  { id: 'ink', name: '먹', bg: '#f3f3f1', tile: '#e2e2de', fill: '#2f3236', num: '#1d1f22', accent: '#4a7bd0' },
  { id: 'forest', name: '숲', bg: '#eff2ec', tile: '#dee5d7', fill: '#43614a', num: '#1f2b20', accent: '#d29b1e' },
  { id: 'sea', name: '바다', bg: '#eef3f6', tile: '#d9e5ec', fill: '#2d5a78', num: '#16293a', accent: '#e3864a' },
  { id: 'blossom', name: '벚꽃', bg: '#f9f0f1', tile: '#f0dfe2', fill: '#b65a72', num: '#3a1f27', accent: '#5f9a7a' },
  { id: 'lavender', name: '라벤더', bg: '#f2f0f8', tile: '#e2ddf0', fill: '#5a4c8e', num: '#251f3d', accent: '#d9a23a' },
  { id: 'terracotta', name: '테라코타', bg: '#f7efe8', tile: '#eddccf', fill: '#b0603e', num: '#3a2418', accent: '#3f7f86' },
  { id: 'sky', name: '하늘', bg: '#f4f7fa', tile: '#e4ebf1', fill: '#8fbde0', num: '#1b2733', accent: '#e0a43a' },
  { id: 'night', name: '밤', bg: '#1e1d1b', tile: '#34322d', fill: '#e6dfcf', num: '#ece7dc', accent: '#d29b1e' },
  // GPT 시안 6종: 어두운 바탕 + 크림 칸, 재질(skin)만 다름. 견본 칸은 재질 느낌(sw)
  ...[
    ['glass', '유리', 'radial-gradient(circle at 28% 22%, #fff 0 14%, #efe5cf 42%, #d6c4a0)'],
    ['matte', '무광', 'linear-gradient(#eee6d4, #e2d8c2)'],
    ['gold', '금빛', 'radial-gradient(circle at 28% 22%, #fff 0 12%, #f0d9a8 45%, #d9b979)'],
    ['curl', '종잇장', 'linear-gradient(225deg, #1c1b19 0 22%, #fffdf7 23%, #e5d9c3 60%)'],
    ['glow', '달빛', 'radial-gradient(circle at 50% 10%, #fff8e9, #ddcca8)'],
    ['marble', '대리석', 'linear-gradient(135deg, #f0e7d6 40%, #b89b6a 42%, #f0e7d6 45%, #e1d4b9)'],
  ].map(([skin, name, sw]) => ({ id: skin, name, bg: '#1b1a18', tile: '#2b2926', fill: '#ece2cc', num: '#ece6da', accent: '#d9a441', skin, sw, dot: '#5f5a51' })),
];
const THEME_KEY = 'mosaic.theme';
const hex = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, k) => Math.round(v + (hex(b)[k] - v) * t).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g2, b] = hex(c); return (0.299 * r + 0.587 * g2 + 0.114 * b) / 255; };
const THEME_VARS = ['--k-bg', '--k-tile', '--k-fill', '--k-num', '--k-accent', '--k-fill-num', '--k-faded', '--k-fill-faded', '--k-float', '--k-sub', '--k-dot', '--k-shadow'];
function applyTheme(id) {
  const t = THEMES.find(x => x.id === id) || THEMES[0];
  const st = document.body.style;
  for (const v of THEME_VARS) st.removeProperty(v);
  if (t.id !== 'paper') {
    const dark = lum(t.bg) < 0.4;
    const fillNum = lum(t.fill) < 0.5 ? (dark ? t.bg : mix(t.bg, '#ffffff', 0.3)) : t.num;
    const vars = {
      '--k-bg': t.bg, '--k-tile': t.tile, '--k-fill': t.fill, '--k-num': t.num, '--k-accent': t.accent,
      '--k-fill-num': lum(t.fill) < 0.5 ? fillNum : (dark ? t.bg : t.num),
      '--k-faded': mix(t.tile, t.num, dark ? 0.3 : 0.16),
      '--k-fill-faded': mix(t.fill, lum(t.fill) < 0.5 ? fillNum : (dark ? t.bg : t.num), 0.2),
      '--k-float': dark ? mix(t.bg, '#ffffff', 0.07) : mix(t.bg, '#ffffff', 0.6),
      // 보조 글씨: 어두운 테마는 바탕과 대비가 4.5 이상 되게 더 밝게(사용자: 어두운 테마에서 글씨가 잘 안 보임)
      '--k-sub': mix(t.num, t.bg, dark ? 0.3 : 0.5),
      '--k-dot': t.dot || mix(t.tile, t.num, dark ? 0.2 : 0.1),
      '--k-shadow': dark ? 'rgba(0,0,0,.45)' : 'rgba(40,35,25,.10)',
    };
    for (const [k, v] of Object.entries(vars)) st.setProperty(k, v);
  }
  document.body.classList.toggle('dark', lum(t.bg) < 0.4);
  // 칠한 칸이 밝은 테마(크림·하늘 등)에서만 숫자 색 시안(--num-color, 짙은 갈색 계열)을 쓴다 — 칠한 칸이 어두운 테마는 테마 숫자색 그대로
  document.body.classList.toggle('light-fill', lum(t.fill) >= 0.5);
  // 손맛 연출 재질: 재질 테마 6종은 각자, 나머지 색 테마는 기본
  fx.setMaterial(t.skin || 'base');
  if (fxLab && fxLab.render) fxLab.render();
  document.body.classList.toggle('skin', !!t.skin);
  for (const x of THEMES) if (x.skin) document.body.classList.toggle(`skin-${x.skin}`, x.skin === t.skin);
  document.querySelector('meta[name=theme-color]').content = t.bg;
  for (const b of themesEl.querySelectorAll('button')) b.classList.toggle('on', b.dataset.t === t.id);
  return t.id;
}
const themesEl = $('#themes'), themeBtn = $('#themeBtn');
themesEl.innerHTML = THEMES.map(t => `<button data-t="${t.id}" role="menuitemradio">`
  + `<span class="sw" style="background:${t.bg};box-shadow:0 0 0 1px rgba(0,0,0,.06)"><b style="background:${t.sw || t.fill}"></b><b style="background:${t.tile}"></b><b style="background:${t.tile}"></b><b style="background:${t.sw || t.fill}"></b></span>${t.name}</button>`).join('');
// 효과음: 위 오른쪽 스피커 버튼으로 켜고 끔(기억). 처음 조작 때 오디오를 깨운다(브라우저 자동 재생 정책).
const SOUND_KEY = 'mosaic.sound';
const soundBtn = $('#soundBtn');
function setSound(on) {
  sound.setEnabled(on);
  soundBtn.classList.toggle('muted', !on);
  soundBtn.setAttribute('aria-pressed', on);
  soundBtn.title = on ? '효과음 끄기' : '효과음 켜기';
}
setSound(load(SOUND_KEY, true) !== false);
soundBtn.addEventListener('click', () => { const on = !sound.isEnabled(); setSound(on); save(SOUND_KEY, on); if (on) sound.unlock(); });
document.addEventListener('pointerdown', () => sound.unlock(), { once: true, capture: true });

// 연출 시험용 조절판: 주소에 ?fxlab 이 있을 때만(일반 화면엔 안 보임)
// 시안(주소 옵션으로도 고를 수 있음 — 기본은 전부 Original)
design.fromParams(params);
design.apply();
// 시안 비교 조절판: 주소에 ?fxlab 이 있을 때만(일반 화면엔 안 보임). 기존 손맛 연출 값 조절은 그 안의 한 칸으로.
let fxLab = null, labSize = 5;
const specimen = { el: null };
function toggleSpecimen() {
  if (specimen.el) { specimen.el.remove(); specimen.el = null; return; }
  // 숫자 견본: 0~9 를 네 상태(기본 타일 · 채색 · 채색+조건 충족 · 채색+오류)로
  const el = document.createElement('div');
  el.className = 'specimen';
  const rows = [['기본', ''], ['채색', 'f'], ['채색·맞춤', 'f done'], ['채색·오류', 'f bad']];
  el.innerHTML = rows.map(([t, c]) => `<div class="sp-row"><span class="sp-label">${t}</span><div class="board sp-board" style="--w:10">${[...Array(10).keys()].map(d => `<div class="cell n ${c}"><span>${d}</span></div>`).join('')}</div></div>`).join('');
  gameEl.appendChild(el);
  specimen.el = el;
}
function nearComplete() {
  if (!g || g.won) return null;
  const sol = g.map.solution, last = sol.findIndex((v, i) => v === 1 && !g.given.has(i));
  g.history.push(g.state.slice());
  g.state = sol.map((v, i) => (i === last ? UNKNOWN : g.given.has(i) ? g.state[i] : v ? FILL : EMPTY));
  if (!g.t0) g.t0 = Date.now() - 60000;
  g.hint = null;
  fx.clear();
  update();
  return last;
}
// 겹쳐 보기 힌트 미리보기: 기본 추론을 자동으로 진행하다 겹쳐 보기가 필요한 순간에서 멈추고 힌트를 보여 준다
function pairPreview() {
  if (!g || g.won) return;
  const st0 = g.map.start ? g.map.start.slice() : new Array(g.n).fill(UNKNOWN);
  for (let guard = 0; guard < g.n * 4; guard++) {
    const st = findStep(st0, g.map.clues, g.nb, { pair: true });
    if (!st || st.contradiction) break;
    if (st.rule === 'pair') {
      g.history.push(g.state.slice());
      g.state = st0;
      if (!g.t0) g.t0 = Date.now();
      g.hintStep = st;
      g.hint = buildHint(st);
      fx.clear();
      update();
      return;
    }
    for (const j of st.cells) st0[j] = st.value;
  }
  msgEl.textContent = '이 판에는 겹쳐 보기가 필요한 순간이 없어(다른 판으로 해 봐).';
}
if (params.has('fxlab')) {
  fxLab = design.mountLab({
    pictures: () => PICTURES.filter(p => pictureSize(p) === labSize).map(p => p.name),
    size: () => labSize,
    labSize: n => { labSize = n; },
    pic: () => (g && g.pic ? g.pic.name : ''),
    specimen: () => !!specimen.el,
    mountFx: host => fx.mountLab(undefined, null, host),
    newPuzzle: (size, name) => { labSize = size; startGame({ size, difficulty: 'normal', picName: name }); },
    changed: what => {
      if (g && g.won && ['fin', 'anim', 'all'].includes(what)) runFinale({ instant: true });
      if (g && g.hintStep && (what === 'hint' || what === 'all')) { g.hint = buildHint(g.hintStep); update(); }
      if (screen === 'dex' && (what === 'dex' || what === 'fin' || what === 'all')) renderDex();
    },
    action: a => {
      if (a === 'near') nearComplete();
      else if (a === 'win') {
        const last = nearComplete();
        if (last != null) {
          drag = { from: UNKNOWN, paint: FILL, changed: false, last, count: 0 };
          g.history.push(g.state.slice());
          paintCell(last);
          endDrag();
        }
      } else if (a === 'replay') { if (g && g.won) runFinale(); }
      else if (a === 'hint') giveHint();
      else if (a === 'pair') pairPreview();
      else if (a === 'dex') showDex(true);
      else if (a === 'spec') toggleSpecimen();
    },
  });
  if (g) labSize = g.w;
}
let theme = applyTheme(params.get('theme') || load(THEME_KEY, 'glass')); // 처음 오는 사람은 유리 테마(정식 디자인 = 유리 중심). 고른 테마가 있으면 그대로
function showThemes(on) {
  themesEl.hidden = !on;
  themeBtn.setAttribute('aria-expanded', on);
}
themeBtn.addEventListener('click', e => { e.stopPropagation(); showThemes(themesEl.hidden); });
themesEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  theme = applyTheme(b.dataset.t);
  save(THEME_KEY, theme);
});
document.addEventListener('pointerdown', e => {
  if (!themesEl.hidden && !e.target.closest('#themes, #themeBtn')) showThemes(false);
});
window.addEventListener('keydown', e => { if (e.key === 'Escape') showThemes(false); });

renderDexCount();
showHome();
// ?whole=N 또는 ?whole=그림이름: 시험용 — 그 그림을 바로 한 판으로(저장 안 함, 번호가 없으면 1)
if (WHOLE) {
  const v = params.get('whole'), n = Number(v) || 1;
  startWhole(packById(`pk:${v}`) ? `pk:${v}` : Math.max(0, Math.min(BIG_PICTURES.length - 1, n - 1)));
}
// 검사용
window.__mosaic = { get g() { return g; }, get cur() { return cur; }, get records() { return records; }, get dex() { return dex; }, get course() { return course; }, seed, startGame, startCourse, showHome, showChapter, openRules, heroShine, TEST };
