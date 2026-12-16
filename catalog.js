// 큰 그림 목록과 코스 순서(순수 함수). 화면(main.js)과 검증(tools/test.mjs)이 같이 쓴다.
// 그림을 가리키는 값(id): 숫자 = 처음 8장·큰 무늬의 장 번호(bigpics.js), 'pk:이름' = 그림 묶음(picpack.js)의 그림.
import { RAW } from './picpack.js';
import { chapterArt, hardArt } from './bigpics.js';
import { hardChapter, veryHardChapter } from './course.js';

// 칸(0/1)을 6칸씩 한 글자로 묶는다 — 1000장이 넘어도 파일이 작게(40×40 한 장 267글자)
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function encodeGrid(grid) {
  let s = '';
  for (let i = 0; i < grid.length; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) v = v * 2 + (grid[i + b] || 0);
    s += ABC[v];
  }
  return s;
}
export function decodeGrid(s, size) {
  const out = [];
  for (const c of s) { const v = ABC.indexOf(c); for (let b = 5; b >= 0 && out.length < size * size; b--) out.push((v >> b) & 1); }
  return out;
}

// 파일 속 순서 = 나오는 순서. 새 그림은 뒤에 붙이거나 순서를 바꿔도 된다 — 푼 기록은 자리가 아니라 id 로 남는다(nextId).
export const PACK = RAW.map(l => {
  const [name, color, size, bits] = l.split('|');
  return { id: `pk:${name}`, name, color: `#${color}`, size: Number(size), tier: Number(size) > 20 ? 'veryhard' : 'hard', bits };
});
const byId = new Map(PACK.map(p => [p.id, p]));
export const packById = id => byId.get(id);
const lists = { hard: PACK.filter(p => p.tier === 'hard'), veryhard: PACK.filter(p => p.tier === 'veryhard') };

// 그림 묶음이 생기기 전부터 있던 처음 그림 수(Hard 여우~용 8장, Very Hard 고래~용 5장): 여기까지는 예전 순서 그대로
export const FIRST = { hard: 8, veryhard: 5 };
export const courseTotal = c => FIRST[c] + lists[c].length;

// 코스 c 에서 n장을 푼 사람의 다음 그림. 처음 몇 장은 순서대로, 그다음은 도감(dex)에 없는 첫 그림, 다 풀었으면 큰 무늬.
// saved: 풀던 판이 저장된 그림 id — 아직 안 푼 그림이면 그것부터
export function nextId(c, n, dex, saved = null) {
  const chapter = k => (c === 'hard' ? k : veryHardChapter(k));
  if (n < FIRST[c]) return chapter(n);
  if (saved != null && saved === chapter(n)) return saved; // 그림 묶음이 생기기 전에 풀던 무늬 판
  const s = typeof saved === 'string' ? byId.get(saved) : null;
  if (s && s.tier === c && !dex[saved]) return saved;
  const p = lists[c].find(x => !dex[x.id]);
  return p ? p.id : chapter(Math.max(n, 8));
}

// id 의 그림: { grid, name, color, size, drawn }. 같은 장 번호도 Hard 는 20×20 까지 줄인 그림
export function picOf(id, c = 'veryhard') {
  if (typeof id === 'string') {
    const p = byId.get(id);
    return p && { grid: decodeGrid(p.bits, p.size), name: p.name, color: p.color, size: p.size, drawn: true };
  }
  return c === 'hard' ? hardArt(id) : { ...chapterArt(id), size: hardChapter(id).big };
}
