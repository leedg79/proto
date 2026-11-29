// 키별 코드표(v2.13.0, 순수 함수): 키를 고르면 1~7도 코드를 줄(3화음·4화음·파워·add9·분수)별로
// 운지는 오픈 → 오픈 분수 → 바레·이동형 → 그 밖의 순으로 1~2개(코드표 책과 같은 구성)
import * as V from "../../theory/voicings.js";

const mod = n => ((n % 12) + 12) % 12;
const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
export const KEYS = [[0, "C"], [7, "G"], [2, "D"], [9, "A"], [4, "E"], [5, "F"], [10, "B♭"]];
const FLAT_KEYS = new Set([5, 10, 3, 8]);
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const TRIAD = ["maj", "m", "m", "maj", "maj", "m", "dim"];
const SEVENTH = ["maj7", "m7", "m7", "maj7", "7", "m7", "m7b5"];
const SUFFIX = { maj: "", m: "m", dim: "dim", maj7: "maj7", m7: "m7", "7": "7", m7b5: "m7♭5", "5": "5", add9: "add9" };

export const ROWS = [
  ["triad", "3화음"], ["seventh", "4화음"], ["power", "파워 코드"], ["add9", "add9"], ["slash", "분수 코드"]
];
export const noteName = (pc, key) => (FLAT_KEYS.has(key) ? FLAT : SHARP)[mod(pc)];

// 운지 고르기: 낮은 포지션부터 1~2개
const low = v => Math.max(...v.notes.map(n => n.f));
function pickVoicings(rootPc, type, kind) {
  const list = [];
  const push = arr => { for (const v of arr) if (!list.some(x => x.key === v.key)) list.push(v); };
  if (kind === "power") push(V.powerVoicings(rootPc).sort((a, b) => low(a) - low(b)));
  else {
    push(V.openVoicingsOf(rootPc, type));
    push(V.barreVoicings(rootPc, type).sort((a, b) => low(a) - low(b)));
    if (type === "dim") push(V.closeTriads(rootPc, "dim", { sets: [[4, 3, 2]] }).sort((a, b) => low(a) - low(b)));
    if (type === "add9" && list.length < 2) push(V.add9Voicings(rootPc).sort((a, b) => low(a) - low(b)));
  }
  return list.slice(0, 2);
}

// 칸 하나: { deg, roman, name, rootPc, type, bassPc, voicings }
export function cell(key, row, deg) {
  const i = deg - 1;
  const rootPc = mod(key + MAJOR[i]);
  const nm = pc => noteName(pc, key);
  if (row === "triad") return { deg, rootPc, type: TRIAD[i], name: nm(rootPc) + SUFFIX[TRIAD[i]], voicings: pickVoicings(rootPc, TRIAD[i]) };
  if (row === "seventh") return { deg, rootPc, type: SEVENTH[i], name: nm(rootPc) + SUFFIX[SEVENTH[i]], voicings: pickVoicings(rootPc, SEVENTH[i]) };
  if (row === "power") return deg === 7 ? null : { deg, rootPc, type: "5", name: nm(rootPc) + "5", voicings: pickVoicings(rootPc, "5", "power") };
  if (row === "add9") return [1, 4, 5].includes(deg) ? { deg, rootPc, type: "add9", name: nm(rootPc) + "add9", voicings: pickVoicings(rootPc, "add9") } : null;
  if (row === "slash") {
    // 3도 = I/3, 5도 = IV/5, 6도 = IV/6, 7도 = V/7 (베이스가 그 도수, 위는 다른 다이어토닉 코드)
    const map = { 3: [0, 4, "I/3"], 5: [5, 7, "IV/5"], 6: [5, 9, "IV/6"], 7: [7, 11, "V/7"] }[deg];
    if (!map) return null;
    const r = mod(key + map[0]), b = mod(key + map[1]);
    // 두 번째 운지는 개방현 없는 4음 이상 이동형만(오픈 모양을 줄인 부분 모양 제외)
    const full = v => v.notes.length >= 4 && v.frets.every(f => f == null || f > 0);
    const vs = [...V.openSlashOf(r, "maj", b), ...V.slashVoicings(r, "maj", b).filter(full).sort((a, c) => low(a) - low(c))];
    return { deg, rootPc: r, type: "maj", bassPc: b, roman: map[2], name: `${nm(r)}/${nm(b)}`, voicings: vs.slice(0, 2) };
  }
  return null;
}
export function table(key, rows = ROWS.map(r => r[0])) {
  return rows.map(row => ({ row, name: ROWS.find(r => r[0] === row)[1], cells: [1, 2, 3, 4, 5, 6, 7].map(d => cell(key, row, d)) }));
}
// 문제 묶음: 고른 줄의 칸을 섞음
export function deck(key, rows, rand = Math.random) {
  const out = [];
  for (const row of rows) for (let d = 1; d <= 7; d++) { const c = cell(key, row, d); if (c && c.voicings.length) out.push({ row, ...c }); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const ROMAN = ["I", "ii", "iii", "IV", "V", "vi", "vii°"];
