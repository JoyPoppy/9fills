// 오늘의 퍼즐: 날짜(기기의 현지 날짜)로 시드를 만들어 같은 날이면 누구나 같은 판.
// 요일마다 크기·난이도가 바뀐다(주말로 갈수록 어렵게). 일요일 Very Hard 는 나오기 전까지 Hard.

const LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard', veryhard: 'Very Hard' };
// 0=일 … 6=토
const WEEK = [
  { size: 15, difficulty: 'hard' }, // 일(Very Hard 전까지)
  { size: 7, difficulty: 'easy' }, // 월
  { size: 8, difficulty: 'normal' }, // 화
  { size: 10, difficulty: 'normal' }, // 수
  { size: 10, difficulty: 'hard' }, // 목
  { size: 12, difficulty: 'hard' }, // 금
  { size: 15, difficulty: 'hard' }, // 토
];

const pad = n => String(n).padStart(2, '0');

export function dailySpec(date) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const key = `${y}${pad(m)}${pad(d)}`;
  const { size, difficulty } = WEEK[date.getDay()];
  return { key, seed: Math.imul(Number(key), 2654435761 | 0) >>> 0, size, difficulty, label: LABEL[difficulty], month: m, day: d };
}

const fmt = ms => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

// 결과 문구: '9 Fills 12/15 · Normal 8×8 · 3:42 · 힌트 0'
export function shareText(spec, ms, hints) {
  return `9 Fills ${spec.month}/${spec.day} · ${spec.label} ${spec.size}×${spec.size} · ${fmt(ms)} · 힌트 ${hints}`;
}
