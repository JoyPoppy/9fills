// 판 만들기를 화면 뒤에서: 큰 판(15×15·20×20)을 만드는 동안에도 화면이 멈추지 않게.
// 받음 { id, w, seed, difficulty, rows, piece } → 보냄 { id, map }
import { makeMap } from './mosaic.js';

self.onmessage = e => {
  const { id, w, seed, difficulty, rows, piece } = e.data;
  self.postMessage({ id, map: makeMap({ w, seed, difficulty, rows, piece }) });
};
