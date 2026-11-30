// Rhythm 패턴 연습 화면(R1 스트로크, R2 컴핑·핑거스타일·퍼커시브 공용)
// 화면: 리듬 악보(또는 TAB), 칸 표(손 흐름·지금 칸), 코드 진행표, 지금·다음 코드 운지, 설명
// 방식: 시범 듣기 → 같이 치기(시범 소리 작게) → 혼자 치기(시범 소리 없음). 같이·혼자 치기 8마디 = 완료 1회 → 다음 패턴

import * as R from "./rhythm-core.js";
import { CHORD_SETS } from "./rhythm-data.js";
import { rhythmSvg } from "../../render/rhythm.js";
import { scoreSvg } from "../../render/score.js";
import { chordBoxSvg } from "../../render/chordbox.js";
import { startRhythm, stopRhythm, setRhythmBpm, setRhythmLevel, isRhythmRunning } from "../../audio/rhythm-player.js";
import { progVoicings } from "../chords/comping-core.js";
import { keyName } from "../../theory/scales.js";
import { PROGRESSIONS } from "../../audio/backing.js";
import { getSetting, setSetting } from "../../core/storage.js";
import { esc, segHtml, bindPicker, readSel, keyPickerHtml, makeStore, pickKey } from "../scales/common.js";
import { timingTarget, beatLabel } from "../../eval/targets.js";

export const MODES = [["listen", "시범 듣기"], ["along", "같이 치기"], ["solo", "혼자 치기"]];
const MODE_LEVEL = { listen: 0.9, along: 0.28, solo: 0 };
const BARS_PER_UNIT = 8;
const BACKINGS = [["click", "클릭"], ["drums", "드럼"], ["band", "드럼+베이스"]];
const ORDERS = [["seq", "순서대로"], ["rand", "무작위"]];
const BPM_MIN = 40, BPM_MAX = 180;
const clampBpm = v => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(Number(v) || 80)));

const KIND_INFO = {
  strum: { store: "fretlab:rhs1", inst: "acoustic", defBacking: "click", defBpm: 70, chordSet: true },
  comp: { store: "fretlab:rhc1", inst: "acoustic", defBacking: "band", defBpm: 85, chordSet: false },
  finger: { store: "fretlab:rhf1", inst: "acoustic", defBacking: "click", defBpm: 65, chordSet: true },
  perc: { store: "fretlab:rhp1", inst: "acoustic", defBacking: "click", defBpm: 80, chordSet: true },
  basic: { store: "fretlab:rhb1", inst: "guitar", defBacking: "click", defBpm: 70, chordSet: false },
  genre: { store: "fretlab:rhg1", inst: "acoustic", defBacking: "band", defBpm: 90, chordSet: false }
};
const PLAYS = [["strum", "스트럼(코드)"], ["pick", "피킹(한 음)"]];
const FILLS = [["x", "칙(뮤트)"], ["air", "허공(소리 없이 손만)"]];
const FORMS = [["ninth", "9th 코드(x76777)"], ["power", "파워 코드(x799xx)"]];
const AUTOS = [["off", "끔"], ["on", "켬(4마디 연속 통과 → +5)"]];
const AUTO_BARS = 4;

// 패턴 칸 표
export function gridHtml(p, { now = -1, showAir = true, hide = false } = {}) {
  const rows = [];
  const labels = R.countLabels(p.grid);
  for (let b = 0; b < p.bars; b++) {
    const cells = [];
    for (let k = 0; k < p.grid; k++) {
      const i = b * p.grid + k;
      const hit = R.isHitCell(p, i);
      let txt = hide ? "" : R.cellText(p, i);
      const air = !hit && p.tokens[i] === ".";
      if (!hide && air && showAir && (p.kind === "strum" || p.kind === "comp") && !p.opts.pluck) txt = R.dirOf(p, i) === "up" ? "↑" : "↓";
      const cls = ["rg-c", hit && !hide ? "hit" : "", air && !hide ? "air" : "", p.tokens[i] === "r" && !hide ? "rest" : "", R.isAccent(p, i) && !hide ? "acc" : "", k % (p.grid / 4) === 0 ? "rg-beat" : "", i === now ? "now" : "", txt.length > 2 ? "long" : ""].filter(Boolean).join(" ");
      cells.push(`<span class="${cls}" data-i="${i}">${esc(txt)}</span>`);
    }
    const lab = labels.map((x, k) => `<span class="rg-l ${k % (p.grid / 4) === 0 ? "rg-beat" : ""}">${x}</span>`).join("");
    rows.push(`<div class="rgrid" style="grid-template-columns:repeat(${p.grid},minmax(0,1fr))">${cells.join("")}</div><div class="rgrid lab" style="grid-template-columns:repeat(${p.grid},minmax(0,1fr))">${lab}</div>`);
  }
  return `<div class="rgrid-wrap">${rows.join("")}</div>`;
}

export const PERC_LEGEND = "K 엄지로 몸통(킥) · S 손바닥으로 줄 때리기(슬랩) · T 손가락으로 몸통 두드리기(탭) · P 팜뮤트 근음 · ↓↑ 스트럼 · x 뮤트";
export const FINGER_LEGEND = "p 엄지(근음 베이스) · p' 엄지(교대 베이스) · i 검지(3번 줄) · m 중지(2번 줄) · a 약지(1번 줄)";

const lcm = (a, b) => { const g = (x, y) => (y ? g(y, x % y) : x); return (a * b) / g(a, b); };

export function makePatternTask(kind) {
  const info = KIND_INFO[kind];
  const P = `rh.${kind}`;                                  // 설정 저장 키
  const I = `rh${kind[0].toUpperCase()}${kind.slice(1)}`;   // 화면 요소 id
  const store = makeStore(info.store);

  function settingsHtml() {
    const bpm = clampBpm(getSetting(`${P}.bpm`, info.defBpm));
    return `
      ${kind === "basic"
        ? `<div class="field"><label>연주 방식</label>${segHtml(`${I}Play`, PLAYS, getSetting(`${P}.play`, "strum"))}</div>
           <div class="field" style="margin-top:14px"><label>쉬는 칸</label>${segHtml(`${I}Fill`, FILLS, getSetting(`${P}.fill`, "x"))}</div>
           <div class="field" style="margin-top:14px"><label>코드 모양(스트럼)</label>${segHtml(`${I}Form`, FORMS, getSetting(`${P}.form`, "ninth"))}</div>
           <div class="field" style="margin-top:14px"><label>반주</label>${segHtml(`${I}Back`, [["click", "클릭"], ["drums", "드럼"]], getSetting(`${P}.back`, "click"))}</div>
           <div class="field" style="margin-top:14px"><label>BPM 자동 올리기(연주 평가 켬일 때)</label>${segHtml(`${I}Auto`, AUTOS, getSetting(`${P}.auto`, "off"))}</div>`
        : info.chordSet
        ? `<div class="field"><label>코드 진행</label>${segHtml(`${I}Set`, CHORD_SETS.map(c => [c[0], c[1]]), getSetting(`${P}.set`, kind === "strum" ? "g-c-d" : "c-am-f-g"))}</div>
           <div class="field" style="margin-top:14px"><label>반주</label>${segHtml(`${I}Back`, BACKINGS, getSetting(`${P}.back`, info.defBacking))}</div>`
        : `<div class="field"><label>키</label>${keyPickerHtml(`${I}Key`, `${P}.key`)}</div>
           <div class="field" style="margin-top:14px"><label>클릭</label>${segHtml(`${I}Click`, [["on", "드럼·베이스 + 클릭"], ["off", "드럼·베이스만"]], getSetting(`${P}.click`, "off"))}</div>`}
      <div class="field" style="margin-top:14px"><label>패턴 순서</label>${segHtml(`${I}Order`, ORDERS, getSetting(`${P}.order`, "seq"))}</div>
      <div class="field" style="margin-top:14px">
        <label for="${I}Bpm">BPM <b id="${I}BpmOut">${bpm}</b></label>
        <input id="${I}Bpm" type="range" min="${BPM_MIN}" max="${BPM_MAX}" step="1" value="${bpm}">
      </div>
      <p class="muted small" style="margin:4px 0 0">${kind === "basic" ? "16분음표 한 박(1·e·&·a) 중 고른 칸만 소리 내는 기계 훈련. 손은 16분 다운·업을 멈추지 않고, 스트럼·피킹 모두 같은 리듬. " : kind === "genre" ? "장르를 고르면 그 장르에서 많이 쓰는 리듬 유형을 장르 반주(드럼·베이스) 위에서 연습. 키를 무작위로 하면 패턴마다 바뀜(펑크는 5번 줄 근음 9th 모양 고정). " : ""}고른 주제의 패턴을 하나씩 연습함. 시범 듣기 → 같이 치기(시범 소리 작게) → 혼자 치기 순서로. 같이·혼자 치기로 ${BARS_PER_UNIT}마디를 치면 완료 1회, 다음 패턴으로 넘어감</p>`;
  }
  function bindSettings(root) {
    [`${I}Set`, `${I}Back`, `${I}Key`, `${I}Click`, `${I}Order`, `${I}Play`, `${I}Fill`, `${I}Form`, `${I}Auto`].forEach(id => bindPicker(root, id));
    const r = root.querySelector(`#${I}Bpm`);
    r.oninput = () => { root.querySelector(`#${I}BpmOut`).textContent = r.value; };
  }
  function readSettings(root) {
    const o = { bpm: clampBpm(root.querySelector(`#${I}Bpm`).value), order: readSel(root, `${I}Order`, "v") || "seq" };
    setSetting(`${P}.bpm`, o.bpm); setSetting(`${P}.order`, o.order);
    if (kind === "basic") {
      for (const [k, id, def] of [["play", "Play", "strum"], ["fill", "Fill", "x"], ["form", "Form", "ninth"], ["back", "Back", "click"], ["auto", "Auto", "off"]]) {
        o[k] = readSel(root, `${I}${id}`, "v") || def; setSetting(`${P}.${k}`, o[k]);
      }
    } else if (info.chordSet) {
      o.set = readSel(root, `${I}Set`, "v") || "g-c-d"; o.back = readSel(root, `${I}Back`, "v") || info.defBacking;
      setSetting(`${P}.set`, o.set); setSetting(`${P}.back`, o.back);
    } else {
      o.key = Number(readSel(root, `${I}Key`)); o.click = readSel(root, `${I}Click`, "v") || "off";
      setSetting(`${P}.key`, o.key); setSetting(`${P}.click`, o.click);
    }
    return o;
  }

  function mount(container, api) {
    const s0 = api.getActive();
    const o = s0.options || {};
    const pool = R.patternsFor(kind, s0.topics);
    const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let st = store.load(s0.id) || {
      order: (o.order === "rand" ? shuffle(pool) : pool).map(p => p.id), n: 0, units: 0, mode: "listen",
      bpm: clampBpm(o.bpm || info.defBpm), set: o.set || "g-c-d", back: o.back || info.defBacking, key: pickKey(o.key ?? -1), click: o.click || "off",
      keyMode: o.key ?? -1, play: o.play || "strum", fill: o.fill || "x", form: o.form || "ninth", auto: o.auto || "off"
    };
    let clean = 0;                       // BPM 자동 올리기: 연속 통과 마디 수
    const persist = () => store.save(s0.id, st);
    let p, events = [], chords, voicings, loopBars, counted = 0, bar = -1, playing = false, stepEls = null, lastOn = [];
    const offRec = [];

    container.innerHTML = `
      <div class="nf rh">
        <div class="nf-meta"><span id="rhNo"></span><span id="rhProg"></span></div>
        <div class="rh-head"><b id="rhName"></b><small id="rhTopic" class="muted"></small></div>
        <div class="score-wrap" id="rhScore"></div>
        <div id="rhGrid"></div>
        <p class="muted small" id="rhLegend" style="margin:6px 0 0"></p>
        <div class="jam-chart" id="rhChart"></div>
        <div class="cmp-now">
          <div><small>지금</small><div id="rhNow" class="cmp-box"></div></div>
          <div><small>다음</small><div id="rhNext" class="cmp-box"></div></div>
        </div>
        <p class="small rh-tip" id="rhTip"></p>
        ${segHtml("rhMode", MODES, st.mode)}
        <div class="jam-state muted small" id="rhState">정지</div>
        <div class="ctl-dock">
        <div class="nf-actions" style="margin-top:8px"><button class="btn primary wide" id="rhPlay" type="button" data-autostart>시작</button></div>
        <div class="btn-row" style="gap:8px;margin-top:8px">
          <button class="btn small" id="rhPrev" type="button">← 이전 패턴</button>
          <button class="btn small" id="rhNextP" type="button">다음 패턴 →</button>
        </div>
        <div class="bf-controls"><div class="bpm-row">
          <button type="button" data-bpm="-5">−5</button><button type="button" data-bpm="-1">−1</button>
          <div class="bpm-val"><b id="rhBpm">${st.bpm}</b><span>BPM</span></div>
          <button type="button" data-bpm="1">+1</button><button type="button" data-bpm="5">+5</button>
        </div></div>
        </div>
      </div>`;
    const $ = s => container.querySelector(s);
    const running = () => { const s = api.getActive(); return !!s && s.status === "running"; };

    function load() {
      p = R.patternById(st.order[st.n % st.order.length]) || pool[0];
      if (kind === "basic") {
        // 설정 반영: 쉬는 칸(칙/허공), 피킹이면 한 음
        p = { ...p, tokens: p.tokens.map(c => (c === "x" && st.fill === "air" ? "." : c)), opts: { ...p.opts, pick: st.play === "pick" } };
        const v = st.form === "power" || st.play === "pick" ? R.powerForm(4) : R.ninthForm(4);
        chords = [v.name]; voicings = [v];
      } else if (kind === "genre") {
        // 키: 고정이면 그 키, 무작위면 패턴마다 새로(펑크는 5번 줄 근음 3~10프렛 키만)
        if (st.keyMode >= 0) st.key = st.keyMode;
        else if (st.keyFor !== p.id) { const list = p.opts.form === "funk9" ? R.FUNK_KEYS : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; st.key = list[Math.floor(Math.random() * list.length)]; st.keyFor = p.id; persist(); }
        if (p.opts.form === "funk9" && !R.FUNK_KEYS.includes(st.key)) st.key = R.FUNK_KEYS[st.key % R.FUNK_KEYS.length];
        if (p.opts.form === "funk9") {
          const v = R.ninthForm(st.key);
          chords = PROGRESSIONS[p.opts.prog].bars.map(() => v.name); voicings = chords.map(() => v);
        } else {
          const pv = progVoicings(p.opts.prog, st.key, p.opts.voicing);
          chords = pv.bars.map(b => b.name);
          voicings = pv.voicings.map((v, i) => (v ? R.withBass({ ...v, name: pv.bars[i].name }) : null));
        }
      } else if (kind === "comp") {
        const pv = progVoicings(p.opts.prog, st.key, p.opts.voicing);
        chords = pv.bars.map(b => b.name);
        voicings = pv.voicings.map((v, i) => (v ? R.withBass({ ...v, name: pv.bars[i].name }) : null));
      } else {
        chords = R.chordSet(st.set);
        voicings = chords.map(R.chordVoicing);
      }
      loopBars = lcm(chords.length, p.bars);
      events = p.kind === "strum" || p.kind === "comp" ? R.soundEvents(p) : [];
      counted = 0; bar = -1;
    }
    const vAt = i => voicings[((i % voicings.length) + voicings.length) % voicings.length];
    const nameAt = i => chords[((i % chords.length) + chords.length) % chords.length];

    function drawScore() {
      const el = $("#rhScore");
      stepEls = null;
      if (kind === "perc") { el.innerHTML = ""; el.classList.add("hidden"); return; }
      el.classList.remove("hidden");
      if (kind === "finger") {
        const cur = vAt(Math.max(0, bar));
        if (!scoreSvg(el, R.fingerTabEvents(p, cur, Math.max(0, bar)), { ticks: 48, chords: [{ name: cur.name, at: 0 }] })) el.textContent = "악보를 그릴 수 없음";
        return;
      }
      const names = Array.from({ length: p.bars }, (_, b) => nameAt(Math.max(0, bar) - (Math.max(0, bar) % p.bars) + b));
      const res = rhythmSvg(el, p, { chords: names });
      if (!res) { el.textContent = "악보를 그릴 수 없음"; return; }
      // 칸 번호 → 음표 그림 요소
      stepEls = new Map();
      el.querySelectorAll("[data-step]").forEach(g => { const k = Number(g.dataset.step); stepEls.set(k, [...(stepEls.get(k) || []), g]); });
    }
    function drawChords() {
      $("#rhChart").innerHTML = chords.map((c, i) => `<div class="jam-bar ${bar >= 0 && i === bar % chords.length ? "now" : ""}"><small>${i + 1}</small><b>${esc(c)}</b></div>`).join("");
      const cur = Math.max(0, bar);
      const box = (v, name) => (v ? `<figure class="chord-cell" data-midis="${v.notes.map(n => n.midi).join(",")}">${chordBoxSvg(v)}<figcaption>${esc(name)}</figcaption></figure>` : `<div class="muted small">${esc(name)}</div>`);
      $("#rhNow").innerHTML = box(vAt(cur), nameAt(cur));
      $("#rhNext").innerHTML = box(vAt(cur + 1), nameAt(cur + 1));
    }
    function drawAll() {
      $("#rhNo").textContent = `${(st.n % st.order.length) + 1}/${st.order.length} · ${p.id}`;
      $("#rhName").textContent = p.name;
      const sub = kind === "comp" || kind === "genre" ? ` · ${keyName(st.key, "major")} 키 · ${chords.length}마디 진행` : "";
      $("#rhTopic").textContent = `${R.TOPIC_NAMES[p.topic] || p.topic}${p.opts.swing ? " · 셔플" : p.opts.swing16 ? " · 16분 스윙" : ""}${p.opts.pick ? " · 피킹" : ""}${sub}`;
      $("#rhTip").textContent = p.tip;
      $("#rhLegend").textContent = kind === "perc" ? R_LEGEND.perc : kind === "finger" ? R_LEGEND.finger : p.opts.pluck ? "● 손가락으로 뜯기" : p.opts.pick ? "↓ 다운 피킹 · ↑ 업 피킹 · 흐린 화살표 = 허공 피킹 · x 뮤트 피킹" : (p.opts.slide ? "↓½ 반음 아래 같은 모양으로 치기 · sl 미끄러져 도착(다시 치지 않음) · " : "") + "↓ 다운 · ↑ 업 · 흐린 화살표 = 허공 스트로크 · x 뮤트(칙) · P 팜뮤트 · ∅ 끊기 · 진한 칸 = 강세";
      drawProg();
      drawScore();
      $("#rhGrid").innerHTML = gridHtml(p);
      drawChords();
    }
    function drawProg() { $("#rhProg").textContent = `${st.mode === "listen" ? "듣기" : `${counted}/${BARS_PER_UNIT}마디`} · 완료 ${st.units}회`; }

    function onStep(b, step) {
      const i = (b % p.bars) * p.grid + step;
      container.querySelectorAll(".rg-c.now").forEach(x => x.classList.remove("now"));
      const c = container.querySelector(`.rg-c[data-i="${i}"]`);
      if (c) c.classList.add("now");
      if (stepEls) {
        // 지금 울리는 음 = 지금 칸 이전의 마지막 사건(끊기면 없음)
        let last = null;
        for (const e of events) if (e.i <= i) last = e;
        lastOn.forEach(x => x.classList.remove("on"));
        lastOn = last && last.type !== "rest" ? stepEls.get(last.i) || [] : [];
        lastOn.forEach(x => x.classList.add("on"));
      }
    }

    function onBar(b, loop) {
      bar = b;
      // 이 마디를 다시 치기 시작하면 앞 바퀴의 빨간 칸을 지움
      container.querySelectorAll(".rg-c.miss").forEach(x => { if (Math.floor(Number(x.dataset.i) / p.grid) === b % p.bars) x.classList.remove("miss"); });
      if (playing && st.mode !== "listen" && (loop > 0 || b > 0 || counted > 0)) {
        counted++;
        if (counted >= BARS_PER_UNIT) {
          st = { ...st, units: st.units + 1, n: st.n + 1 }; persist();
          api.addUnit(1); api.toast(`${p.name} ${BARS_PER_UNIT}마디 완료 · 이번 세션 ${st.units}회`);
          stop(); load(); drawAll(); return;
        }
      }
      $("#rhState").textContent = `${b + 1}마디 · ${nameAt(b)}`;
      // 연주 평가: 마디마다 어택이 패턴의 칸에 맞았는지(듣기 모드는 평가하지 않음)
      if (playing && st.mode !== "listen" && api.eval) api.eval.prompt(timingTarget(`${p.name} · ${b + 1}마디`));
      else if (playing && api.eval) api.eval.info("듣기 모드는 평가하지 않음 · 같이 치기·혼자 치기에서 평가");
      drawProg();
      if (kind === "finger" || p.bars > 1 || chords.length > 1) drawScore();
      drawChords();
    }
    async function play() {
      if (!running()) { api.toast("세션을 재개한 뒤 시작할 수 있음"); return; }
      $("#rhPlay").textContent = "음원 불러오는 중…";
      const progKind = kind === "comp" || kind === "genre";
      const backing = progKind
        ? { prog: p.opts.prog, key: st.key, style: p.opts.style }
        : kind === "basic"
        ? (st.back === "click" ? null : { prog: { bars: ["I"], style: "funk" }, custom: [{ segs: [{ rootPc: 4, quality: voicings[0].q, beats: 4, name: chords[0] }] }], key: 0, style: "funk" })
        : st.back === "click" ? null : { prog: { bars: chords.map(() => "I"), style: p.opts.swing ? "shuffle" : "straight" }, custom: R.customBars(chords), key: 0, style: p.opts.swing ? "shuffle" : "straight" };
      try {
        counted = 0;
        await startRhythm({
          bpm: st.bpm, loopBars, countIn: 4, swing: !!p.opts.swing, swing16: !!p.opts.swing16, grid: p.grid,
          click: progKind ? st.click === "on" : st.back !== "band",
          backing, noBass: !progKind && st.back === "drums", inst: p.opts.inst || info.inst,
          barEvents: b => R.barEvents(p, b, vAt(b), vAt(b + 1)),
          onCount: left => { $("#rhState").textContent = `준비 ${left}`; },
          onBar, onStep,
          onSchedule: (e, b, loop, t) => { if (e.noEval) return; if (st.mode !== "listen" && api.eval) api.eval.expect(beatLabel(e.at, b), t, { i: (b % p.bars) * p.grid + Math.round((e.at * p.grid) / 4) }); }
        });
        setRhythmLevel("guitar", MODE_LEVEL[st.mode]);
        playing = true; $("#rhPlay").textContent = "멈춤";
      } catch (e) { api.toast("소리를 켤 수 없음: " + e.message); $("#rhPlay").textContent = "시작"; }
    }
    function stop() {
      stopRhythm(); if (playing && api.eval) api.eval.end(); playing = false; bar = -1; counted = 0;
      $("#rhPlay").textContent = "시작"; $("#rhState").textContent = "정지";
      container.querySelectorAll(".rg-c.now").forEach(x => x.classList.remove("now"));
      lastOn.forEach(x => x.classList.remove("on")); lastOn = [];
      drawProg(); drawChords();
    }
    function go(d) { stop(); st = { ...st, n: (st.n + d + st.order.length) % st.order.length }; persist(); load(); drawAll(); }

    $("#rhPlay").onclick = () => (isRhythmRunning() ? stop() : play());
    // 연주 평가: 마디 판정이 나면 놓친 칸을 빨갛게
    if (api.eval && api.eval.onRecord) offRec.push(api.eval.onRecord(r => {
      if (!playing || r.kind !== "timing") return;
      // 리듬 기초: 연속 통과 마디가 쌓이면 BPM +5
      if (kind === "basic" && st.auto === "on" && st.mode !== "listen") {
        clean = r.ok && !(r.bad && r.bad.length) ? clean + 1 : 0;
        if (clean >= AUTO_BARS && st.bpm < BPM_MAX) {
          clean = 0; st = { ...st, bpm: clampBpm(st.bpm + 5) };
          setSetting(`${P}.bpm`, st.bpm); setRhythmBpm(st.bpm); $("#rhBpm").textContent = st.bpm; persist();
          api.toast(`${AUTO_BARS}마디 연속 통과 · ${st.bpm} BPM으로 올림`);
        }
      }
      if (!r.bad) return;
      for (const i of r.bad) { const c = container.querySelector(`.rg-c[data-i="${i}"]`); if (c) c.classList.add("miss"); }
    }));
    $("#rhPrev").onclick = () => go(-1);
    $("#rhNextP").onclick = () => go(1);
    $("#rhMode").onclick = e => {
      const b = e.target.closest("button[data-v]"); if (!b) return;
      $("#rhMode").querySelectorAll("button").forEach(x => x.classList.toggle("sel", x === b));
      st = { ...st, mode: b.dataset.v }; persist();
      setRhythmLevel("guitar", MODE_LEVEL[st.mode]);
      counted = 0; drawProg();
    };
    container.querySelector(".bf-controls").addEventListener("click", e => {
      const b = e.target.closest("[data-bpm]"); if (!b) return;
      st = { ...st, bpm: clampBpm(st.bpm + Number(b.dataset.bpm)) };
      setSetting(`${P}.bpm`, st.bpm); setRhythmBpm(st.bpm); $("#rhBpm").textContent = st.bpm; persist();
    });
    const watch = setInterval(() => { if (playing && (!running() || !isRhythmRunning())) stop(); }, 300);
    load(); drawAll(); persist();
    return () => { clearInterval(watch); offRec.forEach(f => f()); stopRhythm(); };
  }

  return { settingsHtml, bindSettings, readSettings, mount, clearFinder: () => store.clear() };
}

const R_LEGEND = { perc: PERC_LEGEND, finger: FINGER_LEGEND };
