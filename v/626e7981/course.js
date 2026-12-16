// 난이도 코스 규칙(순수 함수). 화면(main.js)과 검증(tools/test.mjs)이 같이 쓴다.

// Easy·Normal: 크기마다 PER_SIZE 판씩 커지고, 마지막 크기부터는 끝없이.
export const COURSE_SIZES = [5, 6, 7, 8, 10, 12, 15, 20];
export const PER_SIZE = 3;
export function courseSize(n) {
  return COURSE_SIZES[Math.min(Math.floor(n / PER_SIZE), COURSE_SIZES.length - 1)];
}

// Hard: 장(章)마다 큰 그림 하나를 k×k 조각으로. 작은 조각(5~8)은 3×3, 큰 조각(10~20)은 2×2.
const HARD_PIECES = [5, 6, 7, 8, 10, 12, 15, 20];
export function hardChapter(ch) {
  const piece = HARD_PIECES[Math.min(ch, HARD_PIECES.length - 1)];
  const k = piece <= 8 ? 3 : 2;
  return { ch, piece, k, big: piece * k };
}

// 다 찬 숫자의 남은 둘레를 게임이 저절로 비울지. Easy·튜토리얼은 끈다 — '다 찼으니 비우기'가 Easy 추론의 절반(47%)이라 게임이 대신하면 재미도 배움도 반토막.
// Normal 부터는 켠다 — 핵심인 겹쳐 보기는 그대로 남고 찍는 손품만 준다(Very Hard 손댈 칸 916 → 548). touch: 주소 ?touch= 로 직접 고른 방식이 있으면 그대로
export function autoEmptyOn(difficulty, { tutorial = false, touch = null } = {}) {
  if (touch) return touch === 'auto';
  return !tutorial && difficulty !== 'easy';
}

// 큰 그림 한 판(2026-12-15): Hard 는 최대 20×20(큰 그림이 더 크면 20×20 으로 줄인 그림), Very Hard 는 20보다 큰 그림만 원래 크기로.
export const HARD_MAX = 20;
export const hardWholeSize = ch => Math.min(hardChapter(ch).big, HARD_MAX);
// Very Hard n번째(0부터) 큰 그림의 장 번호: 큰 그림이 HARD_MAX 보다 큰 장만 차례로(고래·성·부엉이·범선·용, 그다음 큰 무늬)
export function veryHardChapter(n) {
  let ch = -1;
  for (let found = -1; found < n;) { ch++; if (hardChapter(ch).big > HARD_MAX) found++; }
  return ch;
}

// 조각 하나를 풀었을 때: 새 진행 객체(중복 없이). 장의 조각을 다 채우면 다음 장으로.
export function finishPiece(hard, index) {
  const { k } = hardChapter(hard.ch);
  const done = hard.done.includes(index) ? hard.done.slice() : [...hard.done, index];
  if (done.length >= k * k) return { hard: { ch: hard.ch + 1, done: [] }, chapterDone: true };
  return { hard: { ch: hard.ch, done }, chapterDone: false };
}

// 예전 단계 코스(5×5 3판 → 6×6 2판 → 7×7 3판 → 8×8 3판 → 10×10 끝없이)의 진행을
// 새 Normal 코스의 '그 크기 첫 자리'로 옮긴다.
const OLD_STAGES = [{ size: 5, maps: 3 }, { size: 6, maps: 2 }, { size: 7, maps: 3 }, { size: 8, maps: 3 }, { size: 10, maps: Infinity }];
export function migrateCleared(cleared) {
  let rest = Math.max(0, Math.floor(Number(cleared) || 0));
  let size = OLD_STAGES[0].size;
  for (const st of OLD_STAGES) {
    size = st.size;
    if (rest < st.maps) break;
    rest -= st.maps;
  }
  return COURSE_SIZES.indexOf(size) * PER_SIZE;
}

// 이어 하기: 지금 판(cur: startGame 의 설정)이 누르려는 판(target)과 같은 판인지.
// target = { course, pos } (Easy·Normal 코스 자리) | { piece: { ch, index } } (Hard 조각, ?pieces) | { whole: ch, course } (Hard·Very Hard 큰 그림 한 판) | { daily: 'YYYYMMDD' }
export function sameGame(cur, target) {
  if (!cur) return false;
  if (target.daily) return !!cur.daily && cur.daily.key === target.daily;
  if (target.piece) return !!cur.piece && cur.piece.ch === target.piece.ch && cur.piece.index === target.piece.index;
  if (target.whole != null) return cur.whole === target.whole && (target.course == null || cur.course === target.course); // 같은 큰 그림도 Hard(20×20)·Very Hard 는 다른 판
  return !cur.piece && cur.whole == null && !cur.daily && !cur.tutorial && cur.course === target.course && cur.pos === target.pos;
}

// Very Hard(큰 그림 한 판) 진행 저장: 40×40 은 한 번에 못 푸니 브라우저에 남겨 다음에 이어 한다.
// 판을 다시 만들지 않고 판 자체(정답·숫자·정해 둔 칸)를 같이 넣는다 — 판 만드는 코드가 바뀌어도 풀던 판이 어긋나지 않고, 큰 판을 다시 만드는 몇 초도 아낀다.
// 칸 배열은 한 칸 한 글자(숫자 없음은 '.')로 묶어 용 40×40 도 몇 KB.
const WHOLE_SAVE_V = 1;
export function packWhole({ ch, map, state, hints = 0, elapsed = 0, view = null }) {
  return {
    v: WHOLE_SAVE_V, ch, w: map.w, shown: map.shown,
    sol: map.solution.join(''),
    clues: map.clues.map(c => (c == null ? '.' : c)).join(''),
    start: map.start ? map.start.join('') : null,
    given: map.given || [], locked: map.locked || [],
    state: state.join(''), hints, elapsed, view,
  };
}
export function unpackWhole(p) {
  if (!p || p.v !== WHOLE_SAVE_V || !Number.isInteger(p.w)) return null;
  const n = p.w * p.w;
  if ([p.sol, p.clues, p.state].some(x => typeof x !== 'string' || x.length !== n) || (p.start && p.start.length !== n)) return null;
  const digits = x => [...x].map(Number);
  return {
    ch: p.ch,
    map: {
      w: p.w, h: p.w, shown: p.shown,
      solution: digits(p.sol),
      clues: [...p.clues].map(c => (c === '.' ? null : Number(c))),
      start: p.start ? digits(p.start) : null,
      given: (p.given || []).slice(), locked: (p.locked || []).slice(),
    },
    state: digits(p.state), hints: p.hints || 0, elapsed: p.elapsed || 0, view: p.view || null,
  };
}
