// 키별 코드표(C1, v2.13.0): 키를 고르면 1~7도 코드를 3화음·4화음·파워·add9·분수 코드로
// 문제: "D키 4도 · 4화음" → 코드 이름을 떠올려 잡은 뒤 "정답 확인"(이름·운지·소리) → 다음. 고른 줄의 칸을 모두 풀면 완료 1회
// "표 보기"로 그 키의 코드표 전체를 볼 수 있음(먼저 외우고 문제로 확인)
import * as K from "./keychart-core.js";
import { unlockAudio, getAudioContext } from "../../audio/context.js";
import { loadInstrument, strum, masterOut } from "../../audio/sampler.js";
import { chordBoxSvg, usageTag } from "../../render/chordbox.js";
import { getSetting, setSetting } from "../../core/storage.js";
import { segHtml, bindPicker, readSel, makeStore } from "../scales/common.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = makeStore("fretlab:keychart");
const ROW_SETS = [["basic", "3화음·4화음"], ["triad", "3화음만"], ["all", "전체(파워·add9·분수 포함)"]];
const rowsOf = v => (v === "triad" ? ["triad"] : v === "all" ? K.ROWS.map(r => r[0]) : ["triad", "seventh"]);
const KEY_OPTS = [["rand", "무작위"], ...K.KEYS.map(([k, n]) => [String(k), n])];

export function settingsHtml() {
  return `
    <div class="field"><label>키</label>${segHtml("kcKey", KEY_OPTS, getSetting("kc.key", "0"))}</div>
    <div class="field" style="margin-top:14px"><label>문제 범위</label>${segHtml("kcRows", ROW_SETS, getSetting("kc.rows", "basic"))}</div>
    <p class="muted small" style="margin:4px 0 0">키 안의 1~7도 코드를 도수로 묻고, 코드 이름을 떠올려 잡은 뒤 "정답 확인"으로 이름·운지·소리를 확인. "표 보기"로 그 키의 코드표 전체를 볼 수 있음. 고른 범위의 칸을 모두 풀면 완료 1회</p>`;
}
export function bindSettings(root) { bindPicker(root, "kcKey"); bindPicker(root, "kcRows"); }
export function readSettings(root) {
  const key = readSel(root, "kcKey", "v") || "0", rows = readSel(root, "kcRows", "v") || "basic";
  setSetting("kc.key", key); setSetting("kc.rows", rows);
  return { key, rows };
}
export function clearFinder() { store.clear(); }

async function hear(v) {
  if (!v) return;
  try { await unlockAudio(); await loadInstrument("acoustic"); } catch (_) { return; }
  const ctx = getAudioContext();
  strum("acoustic", v.notes.map(n => n.midi).sort((a, b) => a - b), ctx.currentTime + 0.05, 1.8, { gain: 0.55, spread: 0.03, out: masterOut(ctx) });
}
const box = (v, cap) => `<figure class="chord-cell vc-cell" data-midis="${v.notes.map(n => n.midi).join(",")}">${chordBoxSvg(v)}<figcaption>${esc(cap)} <span class="use-tag use-${usageTag(v) === "재즈" ? "jazz" : usageTag(v) === "팝·록" ? "pop" : "both"}">${usageTag(v)}</span></figcaption></figure>`;

export function mount(container, api) {
  const s0 = api.getActive();
  const o = s0.options || {};
  const rows = rowsOf(o.rows || "basic");
  const pickKey = () => (o.key === "rand" || o.key == null ? K.KEYS[Math.floor(Math.random() * K.KEYS.length)][0] : Number(o.key));
  let st = store.load(s0.id) || { key: pickKey(), idx: 0, shown: false, units: 0, table: false };
  let deck = K.deck(st.key, rows, mulberry(st.key * 31 + st.units));
  const persist = () => store.save(s0.id, st);
  const $ = s => container.querySelector(s);
  const running = () => { const s = api.getActive(); return !!s && s.status === "running"; };
  const keyName = () => K.KEYS.find(([k]) => k === st.key)[1];

  container.innerHTML = `
    <div class="nf vc">
      <div class="nf-meta"><span id="kcTitle"></span><span id="kcProg"></span></div>
      <div class="vc-mission" id="kcQ"></div>
      <div class="vc-row" id="kcAns"></div>
      <div id="kcTable"></div>
      <div class="ctl-dock"><div class="btn-row" style="gap:8px">
        <button class="btn primary wide" id="kcShow" type="button">정답 확인</button>
        <button class="btn" id="kcNext" type="button">다음 ›</button>
        <button class="btn small" id="kcTab" type="button">표 보기</button>
      </div></div>
    </div>`;

  function draw() {
    const q = deck[st.idx % deck.length];
    const rowName = K.ROWS.find(r => r[0] === q.row)[1];
    $("#kcTitle").textContent = `${keyName()} 키 코드표`;
    $("#kcProg").textContent = `${st.idx + 1}/${deck.length} · 완료 ${st.units}회`;
    $("#kcQ").innerHTML = `<p class="vc-sit"><b>${esc(keyName())}키 ${q.deg}도</b> · ${esc(rowName)}${q.roman ? ` <span class="muted">(${esc(q.roman)})</span>` : ` <span class="muted">(${K.ROMAN[q.deg - 1]})</span>`}</p>`;
    $("#kcAns").innerHTML = st.shown ? `<p style="margin:0 0 6px"><b style="font-size:20px">${esc(q.name)}</b></p>${q.voicings.map((v, i) => box(v, i ? "다른 자리" : "기본")).join("")}` : `<p class="muted">코드 이름을 떠올리고 직접 잡아 본 뒤 "정답 확인"</p>`;
    $("#kcTab").textContent = st.table ? "표 닫기" : "표 보기";
    $("#kcTable").innerHTML = st.table ? tableHtml() : "";
  }
  function tableHtml() {
    const t = K.table(st.key, K.ROWS.map(r => r[0]));
    return `<div class="kc-table">${t.map(r => `<div class="kc-row"><b>${esc(r.name)}</b>${r.cells.map((c, i) => `<span class="kc-c">${c ? `<small>${i + 1}도</small>${esc(c.name)}` : ""}</span>`).join("")}</div>`).join("")}</div>`;
  }
  $("#kcShow").onclick = () => { if (!running()) { api.toast("세션을 재개한 뒤 진행할 수 있음"); return; } st.shown = true; persist(); draw(); hear(deck[st.idx % deck.length].voicings[0]); };
  $("#kcNext").onclick = () => {
    if (!running()) { api.toast("세션을 재개한 뒤 진행할 수 있음"); return; }
    if (!st.shown) { api.toast("정답을 확인한 뒤 넘어감"); return; }
    st.idx++; st.shown = false;
    if (st.idx >= deck.length) {
      st.units++; api.addUnit(1); api.toast(`${keyName()}키 코드표 한 바퀴 · 이번 세션 ${st.units}회`);
      st.idx = 0; st.key = pickKey(); deck = K.deck(st.key, rows, mulberry(st.key * 31 + st.units));
    }
    persist(); draw();
  };
  $("#kcTab").onclick = () => { st.table = !st.table; persist(); draw(); };
  container.onclick = e => { const c = e.target.closest(".vc-cell[data-midis]"); if (c) hear({ notes: c.dataset.midis.split(",").map(m => ({ midi: Number(m) })) }); };
  draw();
  return () => {};
}
// 같은 세션에서 다시 열어도 같은 순서(저장된 진행 위치와 맞게)
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
