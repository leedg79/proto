// 리듬 받아 적기(R2, v2.15.0): 패턴을 소리로만 듣고 빈 칸 표에 직접 적은 뒤 정답과 맞춰 봄
// 칸을 누를 때마다: 빈칸 → 침(코드) → 칙(뮤트) → 빈칸. 손 방향은 칸 자리로 정해지므로 적지 않음
// 문제는 리듬 읽기와 같은 주제에서 무작위. 10문제 = 완료 1회

import * as R from "./rhythm-core.js";
import { rhythmSvg } from "../../render/rhythm.js";
import { startRhythm, stopRhythm, setRhythmLevel, setRhythmBpm } from "../../audio/rhythm-player.js";
import { getSetting, setSetting } from "../../core/storage.js";
import { segHtml, bindPicker, readSel, makeStore } from "../scales/common.js";
import { gridHtml } from "./pattern-view.js";

const store = makeStore("fretlab:rhd1");
export const clearFinder = () => store.clear();
const PER_UNIT = 10;
const clampBpm = v => Math.max(40, Math.min(140, Math.round(Number(v) || 70)));
const MARKS = ["", "hit", "mute"];

export function settingsHtml() {
  const bpm = clampBpm(getSetting("rhd.bpm", 70));
  return `
    <div class="field"><label>들려주는 횟수</label>${segHtml("rhdLoops", [["2", "2번"], ["4", "4번"]], getSetting("rhd.loops", "2"))}</div>
    <div class="field" style="margin-top:14px">
      <label for="rhdBpm">BPM <b id="rhdBpmOut">${bpm}</b></label>
      <input id="rhdBpm" type="range" min="40" max="140" step="1" value="${bpm}">
    </div>
    <p class="muted small" style="margin:4px 0 0">"문제 듣기"로 리듬을 듣고, 칸을 눌러 소리 난 자리를 적음(한 번 = 코드, 두 번 = 칙, 세 번 = 지움). "정답 확인"으로 맞춰 봄. ${PER_UNIT}문제 = 완료 1회</p>`;
}
export function bindSettings(root) {
  bindPicker(root, "rhdLoops");
  const r = root.querySelector("#rhdBpm");
  r.oninput = () => { root.querySelector("#rhdBpmOut").textContent = r.value; };
}
export function readSettings(root) {
  const bpm = clampBpm(root.querySelector("#rhdBpm").value), loops = readSel(root, "rhdLoops", "v") || "2";
  setSetting("rhd.bpm", bpm); setSetting("rhd.loops", loops);
  return { bpm, loops };
}

const plain = p => ({ id: p.id, kind: "strum", topic: p.topic, name: p.name, grid: p.grid, tokens: [...p.tokens], bars: p.bars, opts: { ...p.opts }, tip: p.tip });
// 칸의 정답 종류: hit | mute | ""
export const truthOf = ch => (/[dDuUp]/.test(ch) ? "hit" : /[xX]/.test(ch) ? "mute" : "");
// 채점: 정답이나 적은 답이 있는 칸만 셈
export function gradeDictation(p, marks) {
  const cells = p.tokens.map((ch, i) => ({ i, want: truthOf(ch), got: marks[i] || "" })).filter(c => c.want || c.got);
  const right = cells.filter(c => c.want === c.got).length;
  return { right, total: cells.length, ok: cells.length > 0 && right === cells.length, wrong: cells.filter(c => c.want !== c.got).map(c => c.i) };
}

export function mount(container, api) {
  const s0 = api.getActive();
  const o = s0.options || {};
  const fresh = () => plain(R.readingPrompt(s0.topics));
  let st = store.load(s0.id) || { no: 1, done: 0, units: 0, phase: "prompt", bpm: clampBpm(o.bpm || 70), loops: Number(o.loops || 2), cur: fresh(), marks: {} };
  const persist = () => store.save(s0.id, st);
  const voicing = R.chordVoicing("G");

  container.innerHTML = `
    <div class="nf rh rh-dict">
      <div class="nf-meta"><span id="rdNo"></span><span id="rdProg"></span></div>
      <div class="prompt-card">
        <div class="prompt-caption">LISTEN &amp; WRITE · G 코드</div>
        <div class="prompt-sub" id="rdTopic" style="font-size:15px;color:var(--text)"></div>
      </div>
      <div id="rdGrid"></div>
      <p class="muted small" style="margin:6px 0 0">칸 누르기: 한 번 = 코드(밝은 칸) · 두 번 = 칙(어두운 칸) · 세 번 = 지움</p>
      <p class="small rh-acc" id="rdResult"></p>
      <div class="score-wrap hidden" id="rdScore"></div>
      <div class="jam-state muted small" id="rdState"></div>
      <div class="ctl-dock">
      <div class="nf-actions" style="margin-top:8px">
        <button class="btn primary wide" id="rdPlay" type="button">문제 듣기</button>
        <button class="btn wide" id="rdCheck" type="button" style="margin-top:8px">정답 확인</button>
        <button class="btn primary wide hidden" id="rdNext" type="button" style="margin-top:8px">다음 문제 →</button>
      </div>
      <div class="bf-controls"><div class="bpm-row">
        <button type="button" data-bpm="-5">−5</button>
        <div class="bpm-val"><b id="rdBpm">${st.bpm}</b><span>BPM</span></div>
        <button type="button" data-bpm="5">+5</button>
      </div></div>
      </div>
    </div>`;
  const $ = s => container.querySelector(s);
  const running = () => { const s = api.getActive(); return !!s && s.status === "running"; };

  function paintMarks() {
    container.querySelectorAll("#rdGrid .rg-c").forEach(c => {
      const m = st.marks[c.dataset.i] || "";
      c.classList.toggle("dict-hit", m === "hit");
      c.classList.toggle("dict-mute", m === "mute");
      if (st.phase === "prompt") c.textContent = m === "hit" ? "●" : m === "mute" ? "x" : "";
    });
  }
  function draw() {
    const p = st.cur, shown = st.phase === "revealed";
    $("#rdNo").textContent = `문제 ${st.no}`;
    $("#rdProg").textContent = `${st.done % PER_UNIT}/${PER_UNIT} · 완료 ${st.units}회`;
    $("#rdTopic").textContent = `${R.TOPIC_NAMES[p.topic] || p.topic}${p.opts.swing ? " · 셔플" : ""}${p.bars > 1 ? " · 2마디" : ""} · ${p.grid}칸`;
    $("#rdGrid").innerHTML = gridHtml(p, { hide: !shown });
    paintMarks();
    const el = $("#rdScore");
    el.classList.toggle("hidden", !shown);
    if (shown) rhythmSvg(el, p, { arrows: true }); else el.innerHTML = "";
    if (shown) {
      const g = gradeDictation(p, st.marks);
      for (const i of g.wrong) { const c = container.querySelector(`#rdGrid .rg-c[data-i="${i}"]`); if (c) c.classList.add("dict-wrong"); }
      container.querySelectorAll("#rdGrid .rg-c").forEach(c => { if (!g.wrong.includes(Number(c.dataset.i)) && (st.marks[c.dataset.i] || truthOf(p.tokens[c.dataset.i]))) c.classList.add("dict-right"); });
      $("#rdResult").textContent = `${g.ok ? "모두 맞음" : "틀린 칸 있음"} · ${g.right}/${g.total}칸`;
      $("#rdResult").className = `small rh-acc ${g.ok ? "ok" : "bad"}`;
    } else { $("#rdResult").textContent = ""; $("#rdResult").className = "small rh-acc"; }
    $("#rdNext").classList.toggle("hidden", !shown);
    $("#rdCheck").classList.toggle("hidden", shown);
    $("#rdPlay").textContent = shown ? "다시 듣기" : "문제 듣기";
  }
  $("#rdGrid").addEventListener("click", e => {
    const c = e.target.closest(".rg-c"); if (!c || st.phase !== "prompt") return;
    const i = c.dataset.i;
    st.marks = { ...st.marks, [i]: MARKS[(MARKS.indexOf(st.marks[i] || "") + 1) % MARKS.length] };
    persist(); paintMarks();
  });
  function onStep(b, step) {
    const p = st.cur, i = (b % p.bars) * p.grid + step;
    container.querySelectorAll(".rg-c.now").forEach(x => x.classList.remove("now"));
    const c = container.querySelector(`.rg-c[data-i="${i}"]`); if (c) c.classList.add("now");
  }
  const clearNow = () => container.querySelectorAll(".rg-c.now").forEach(x => x.classList.remove("now"));
  async function play() {
    if (!running()) { api.toast("세션을 재개한 뒤 시작할 수 있음"); return; }
    stopRhythm(); clearNow();
    const p = st.cur;
    $("#rdState").textContent = "음원 불러오는 중…";
    try {
      await startRhythm({
        bpm: st.bpm, loopBars: p.bars, countIn: 4, swing: !!p.opts.swing, grid: p.grid, click: true, maxLoops: st.loops,
        barEvents: b => R.barEvents(p, b, voicing, voicing),
        onCount: left => { $("#rdState").textContent = `준비 ${left}`; },
        onBar: (b, loop) => { $("#rdState").textContent = `${loop + 1}/${st.loops}번째 · ${b + 1}마디`; },
        onStep,
        onEnd: () => { clearNow(); $("#rdState").textContent = st.phase === "prompt" ? "다 적었으면 정답 확인" : "다음 문제로"; }
      });
      setRhythmLevel("guitar", 0.9);
    } catch (e) { api.toast("소리를 켤 수 없음: " + e.message); $("#rdState").textContent = ""; }
  }
  $("#rdPlay").onclick = play;
  $("#rdCheck").onclick = () => {
    stopRhythm(); clearNow();
    st = { ...st, phase: "revealed", done: st.done + 1 };
    if (st.done % PER_UNIT === 0) { st.units += 1; api.addUnit(1); api.toast(`${PER_UNIT}문제 완료 · 이번 세션 ${st.units}회`); }
    persist(); draw();
  };
  $("#rdNext").onclick = () => {
    stopRhythm(); clearNow();
    st = { ...st, no: st.no + 1, phase: "prompt", marks: {}, cur: plain(R.readingPrompt(s0.topics, Math.random, st.cur.tokens.join(""))) };
    persist(); draw(); $("#rdState").textContent = "";
  };
  container.querySelector(".bf-controls").addEventListener("click", e => {
    const b = e.target.closest("[data-bpm]"); if (!b) return;
    st = { ...st, bpm: clampBpm(st.bpm + Number(b.dataset.bpm)) };
    setSetting("rhd.bpm", st.bpm); setRhythmBpm(st.bpm); $("#rdBpm").textContent = st.bpm; persist();
  });
  const watch = setInterval(() => { if (!running()) stopRhythm(); }, 400);
  draw(); persist();
  return () => { clearInterval(watch); stopRhythm(); };
}
