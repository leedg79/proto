// Rhythm 엔진 검사
import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/modules/rhythm/rhythm-core.js";
import { buildBacking } from "../js/audio/backing.js";
import { progVoicings } from "../js/modules/chords/comping-core.js";
import { MODULES, topicsFor, levelName, taskName } from "../js/data/catalog.js";

const all = Object.values(R.PATTERNS).flat();

test("패턴 전체: 길이·문자·손 방향 규칙(짝수 칸 다운, 홀수 칸 업) 통과, 번호 중복 없음", () => {
  for (const p of all) assert.deepEqual(R.validatePattern(p), [], p.id);
  const ids = [...all.map(p => p.id), ...R.PHRASE_LIST.map(p => p.id)];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(R.PATTERNS.strum.length, 40);     // v2.14.0 장르별 5개 삭제
  assert.equal(R.PATTERNS.basic.length, 88);     // v2.15.0 4비트 18·8비트 8·16비트 22·셋잇단 10(박 위치) + 음 길이 8·8·8·6
  assert.equal(R.PATTERNS.genre.length, 35);     // 재즈 11(1번 두 버전) + 펑크 6 + 나머지 6장르 × 3
  assert.equal(R.PATTERNS.comp.length, 17);
  assert.equal(R.PATTERNS.finger.length, 8);
  assert.equal(R.PATTERNS.perc.length, 9);
});

test("카탈로그 주제마다 패턴이 있음(R1 9개, R2 컴핑·핑거·퍼커시브, R3 프레이즈)", () => {
  const cases = [["r1", "strum-pattern", "mix"], ["r1", "rhythm-basics", "basic"], ["r1", "genre-rhythm", "genre"]];
  for (const [lv, task, kind] of cases) {
    const tps = topicsFor("rhythm", lv, task);
    assert.ok(tps.length >= 2, task);
    for (const t of tps) assert.ok(R.patternsFor(kind, [t.id]).every(p => R.topicKey(p) === t.id) && R.patternsFor(kind, [t.id]).length > 0, `${task}/${t.id}`);
  }
  for (const t of topicsFor("rhythm", "r4", "phrase")) assert.ok(R.PHRASE_LIST.filter(p => p.topic === t.id).length === 5, t.id);
  assert.equal(topicsFor("rhythm", "r1", "strum-pattern").length, 17);
  assert.equal(topicsFor("rhythm", "r1", "genre-rhythm").length, 8);
});

test("Rhythm 레벨: R3 Picking은 Technique로 옮기고 예전 기록 이름은 남김", () => {
  const m = MODULES.find(x => x.id === "rhythm");
  assert.deepEqual(m.levels.map(l => l.id), ["r1", "r2", "r4"]);
  assert.equal(m.levels[2].name, "R3 Rhythm Phrases");
  assert.match(levelName("rhythm", "r3"), /Technique/);
  assert.match(taskName("rhythm", "r3", "picking"), /Technique/);
});

test("소리 길이: 허공 칸은 앞 소리를 이어 가고, r에서 끊김", () => {
  const p = R.patternById("S8-03"); // d.du.udu
  const ev = R.soundEvents(p);
  assert.deepEqual(ev.map(e => [e.i, e.len]), [[0, 2], [2, 1], [3, 2], [5, 1], [6, 1], [7, 1]]);
  const r = R.soundEvents(R.patternById("RS-03")); // d.dur.du
  assert.deepEqual(r.map(e => [e.i, e.type]), [[0, "hit"], [2, "hit"], [3, "hit"], [4, "rest"], [6, "hit"], [7, "hit"]]);
});

test("악보 나누기: 박 경계·마디 가운데를 보이게, 당김 4분음표는 가운데를 넘지 않을 때만", () => {
  const bar = R.notation(R.patternById("S8-03"))[0];
  assert.deepEqual(bar.map(x => [x.start, x.code, !!x.tie]), [[0, "q", false], [4, "8", false], [6, "8", false], [8, "8", true], [10, "8", false], [12, "8", false], [14, "8", false]]);
  assert.deepEqual(R.splitDur(2, 4).map(x => x.code), ["q"]);          // 1박 뒷박 → 2박 뒷박: 당김 4분음표
  assert.deepEqual(R.splitDur(6, 4).map(x => x.code), ["8", "8"]);     // 마디 가운데를 넘음 → 나눔
  assert.deepEqual(R.splitDur(0, 16).map(x => x.code), ["w"]);
  assert.deepEqual(R.splitDur(4, 8).map(x => x.code), ["q", "q"]);     // 2박에서 2분음표는 가운데를 가림 → 나눔
  assert.deepEqual(R.splitDur(1, 3).map(x => x.code), ["8d"]);
  // 모든 패턴: 마디마다 길이 합 16
  for (const p of [...R.PATTERNS.strum, ...R.PATTERNS.comp]) for (const b of R.notation(p)) assert.equal(b.reduce((a, x) => a + x.len, 0), 16, p.id);
  // 마디를 넘는 붙임줄(SY-02)
  const sy = R.notation(R.patternById("SY-02"));
  assert.equal(sy[1][0].tie, true);
});

test("재생 이벤트: 업 스트로크는 위쪽 줄, 앤티시페이션은 다음 코드", () => {
  const G = R.chordVoicing("G"), C = R.chordVoicing("C");
  const ev = R.barEvents(R.patternById("SY-02"), 0, G, C);
  const last = ev[ev.length - 1];
  assert.equal(last.at, 3.5);
  assert.equal(last.up, true);
  assert.deepEqual(last.midis, [52, 55, 60, 64]);   // C 코드 4~1번 줄
  assert.ok(ev[0].midis.includes(43));              // 첫 다운은 G 6번 줄부터
  const mute = R.barEvents(R.patternById("MU-01"), 0, G, G).find(e => e.kind === "mute");
  assert.equal(mute.at, 1);
});

test("핑거스타일: 트래비스는 근음·교대 베이스가 4분음표로 번갈아, TAB 이벤트 길이 합 = 1마디", () => {
  const C = R.chordVoicing("C"), p = R.patternById("FB-03");
  const bass = R.barEvents(p, 0, C, C).filter(e => [48, 52].includes(e.midi) && [0, 1, 2, 3].includes(e.at));
  assert.deepEqual(bass.map(e => [e.at, e.midi]), [[0, 48], [1, 52], [2, 48], [3, 52]]);
  for (const f of R.PATTERNS.finger) for (const ch of ["G", "C", "D", "Am", "Em", "F", "E", "A", "B7", "Bm", "Dm"]) {
    const t = R.fingerTabEvents(f, R.chordVoicing(ch));
    assert.equal(t.reduce((a, e) => a + e.dur, 0), 48, `${f.id} ${ch}`);
  }
});

test("퍼커시브: K·S·T·P가 소리 종류로", () => {
  const G = R.chordVoicing("G");
  const ev = R.barEvents(R.patternById("PP-02"), 0, G, G);
  assert.ok(ev.some(e => e.kind === "pm" && e.midis[0] === 43));
  assert.ok(ev.some(e => e.kind === "perc" && e.drum === "slap"));
  const k = R.barEvents(R.patternById("PS-02"), 0, G, G).filter(e => e.at === 0);
  assert.deepEqual(k.map(e => e.kind).sort(), ["perc", "strum"]);
});

test("컴핑 패턴: 진행·운지를 모든 키에서 찾음", () => {
  for (const p of R.PATTERNS.comp) for (const key of [0, 4, 7, 9, 10]) {
    const pv = progVoicings(p.opts.prog, key, p.opts.voicing);
    assert.ok(pv.voicings.every(v => v && v.notes.length >= 2), `${p.id} ${key}`);
    const ev = R.barEvents(p, 0, R.withBass(pv.voicings[0]), R.withBass(pv.voicings[1 % pv.voicings.length]));
    assert.ok(ev.length >= 1, p.id);
  }
});

test("리듬 읽기 문제: 생성 패턴도 규칙 통과, 주제 특징 포함", () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 200; i++) {
    for (const t of R.GENERATED_TOPICS) {
      const p = R.generatePattern(t, rand);
      assert.deepEqual(R.validatePattern(p), [], `${t} ${p.tokens.join("")}`);
      if (t === "rest") assert.ok(p.tokens.includes("r"));
      if (t === "syncopation") assert.ok(p.tokens.some((c, k) => c === "u" && p.tokens[k + 1] === "." ));
      if (t === "16beat") assert.equal(p.grid, 16);
    }
  }
  const q = R.readingPrompt(["shuffle"], rand);
  assert.equal(q.opts.swing, true);
});

test("프레이즈 25개: 길이 = 마디 배수, 코드 수 = 마디 수, 반주 생성", () => {
  assert.equal(R.PHRASE_LIST.length, 25);
  for (const ph of R.PHRASE_LIST) {
    assert.deepEqual(R.validatePhrase(ph), [], ph.id);
    const song = buildBacking({ prog: { bars: ph.prog, style: ph.style }, key: ph.key, style: ph.style, comp: false });
    assert.equal(song.bars.length, ph.bars, ph.id);
    const n = Array.from({ length: ph.bars }, (_, b) => R.phraseBarEvents(ph, b).length).reduce((a, x) => a + x, 0);
    assert.equal(n, ph.events.filter(e => !e.rest).length, ph.id);
  }
  // SC-04: 첫 마디 4박 뒷박 F♯(2번 줄 7프렛)이 다음 마디로 이어짐
  const sc = R.PHRASE_LIST.find(p => p.id === "SC-04");
  const fs = sc.events.find(e => e.at === 42);
  assert.equal(fs.notes[0].f, 7);
  assert.ok(fs.at + fs.dur > 48);
});

test("코드 표: 근음·교대 베이스가 모양의 음과 맞음", () => {
  for (const ch of ["G", "C", "D", "Em", "Am", "F", "E", "A", "B7", "Bm", "Dm"]) {
    const v = R.chordVoicing(ch);
    assert.equal(v.bass.midi % 12, v.pc, ch);
    const sf = v.frets[v.bass.s - 1];
    assert.equal(sf, v.bass.f, ch);
  }
});

test("v2.14.0 장르별 리듬: 재즈 10개(2마디 셔플)·펑크 6개(9th 모양), 슬라이드 도착은 평가 제외, 피킹은 한 음", () => {
  const G = R.PATTERNS.genre;
  const jz = G.filter(p => p.topic === "jazz");
  assert.equal(new Set(jz.map(p => p.id.replace(/b$/, ""))).size, 10);
  for (const p of jz) { assert.equal(p.bars, 2); assert.ok(p.opts.swing); }
  const fk = G.filter(p => p.topic === "funk");
  assert.equal(fk.length, 6);
  for (const pc of R.FUNK_KEYS) {
    const v = R.ninthForm(pc);
    const r = v.frets[4];
    assert.ok(r >= 3 && r <= 10, `${v.name} ${r}`);
    assert.deepEqual(v.frets, [r, r, r, r - 1, r, null]);           // 21333 모양
    assert.deepEqual([...new Set(v.notes.map(n => n.midi % 12))].sort((a, b) => a - b), [0, 2, 4, 7, 10].map(i => (pc + i) % 12).sort((a, b) => a - b));
  }
  const f5 = G.find(p => p.id === "FK-05");
  const ev = R.barEvents(f5, 0, R.ninthForm(4), R.ninthForm(4));
  assert.equal(ev[0].midis[0], R.ninthForm(4).notes[0].midi - 1);   // 반음 아래에서 출발
  assert.ok(ev[1].noEval);                                            // 도착은 다시 치지 않음
  // 다른 장르: 진행·반주 스타일·운지가 실제로 만들어짐
  for (const p of G.filter(x => !x.opts.form)) {
    const pv = progVoicings(p.opts.prog, 0, p.opts.voicing);
    assert.ok(pv.voicings.every(Boolean), p.id);
    assert.ok(buildBacking({ prog: p.opts.prog, key: 0, style: p.opts.style }).events.length, p.id);
  }
  // 리듬 기초: 피킹이면 칸마다 한 음, 허공 칸은 소리 없음
  const b = { ...R.patternById("BA-11"), opts: { pick: true } };
  const be = R.barEvents(b, 0, R.powerForm(4), R.powerForm(4));
  assert.ok(be.every(e => (e.midis || [e.midi]).length === 1));
  assert.equal(be.filter(e => e.kind === "note").length, 4);
});

test("v2.15.0 리듬 기초: 4·8·16비트·셋잇단 × 박 위치·음 길이, 셋잇단 악보, 끊기 사건, 바꿔 치기, 끊김 감지", async () => {
  const B = R.PATTERNS.basic;
  for (const t of ["b4-pos", "b4-len", "b8-pos", "b8-len", "b16-pos", "b16-len", "t-pos", "t-len"]) assert.ok(B.some(p => p.topic === t), t);
  // 셋잇단: 한 박 3칸, 박 안 조각은 셋잇단 표시, 마디 길이 = 4박
  for (const p of B.filter(x => x.grid === 12)) {
    for (const bar of R.notation(p)) {
      const beats = bar.reduce((s, it) => s + it.len, 0);
      assert.equal(beats, 12, p.id);
      assert.ok(bar.every(it => (it.len < 3) === !!it.trip), p.id);
    }
  }
  assert.deepEqual(R.countLabels(12).slice(0, 4), ["1", "tri", "let", "2"]);
  // 음 길이: 끊는 칸마다 cut 사건
  const l = R.patternById("B8-L6");
  const cuts = R.barEvents(l, 0, R.powerForm(4), R.powerForm(4)).filter(e => e.kind === "cut");
  assert.equal(cuts.length, 4);
  assert.ok(B.filter(p => p.topic.endsWith("-len")).every(p => p.opts.cuts));
  // 바꿔 치기: 유형마다 4마디(재즈는 2마디 × 2), 8칸 팝 유형은 16칸으로 바꿔도 같은 박
  const pop = R.medley("pop");
  assert.equal(pop.grid, 16); assert.deepEqual(pop.sections.map(s => s.bars), [4, 4, 4]);
  const po1 = R.patternById("PO-01"), conv = pop.sections[0].sub;
  const hitsAt = q => q.tokens.map((c, i) => (/[dDuU]/.test(c) ? (i * 4) / q.grid : null)).filter(x => x != null);
  assert.deepEqual(hitsAt(conv), hitsAt(po1));
  assert.ok(R.validatePattern({ ...conv }).length === 0);
  assert.equal(R.patternById("MX-jazz").sections.length, 11);
  // 끊김 감지: 갑자기 끊으면 잡고, 자연 감쇠는 잡지 않음
  const { detectReleases } = await import("../js/audio/onset-core.js");
  const sr = 48000;
  const tone = (dur, cut, decay) => { const n = Math.floor(dur * sr), x = new Float32Array(n); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5); for (let i = 0; i < n; i++) { const t = i / sr; let a = 0.3 * Math.exp(-t / decay); if (cut != null && t > cut) a *= Math.exp(-(t - cut) / 0.008); let v = 0; for (let h = 1; h <= 8; h++) v += Math.sin(2 * Math.PI * 110 * h * t) / h; x[i] = a * v + rnd() * 1e-4; } return x; };
  const d1 = detectReleases(tone(1.2, 0.5, 1.2), sr);
  assert.equal(d1.length, 1); assert.ok(d1[0] > 0.5 && d1[0] < 0.56, String(d1));
  assert.equal(detectReleases(tone(2.5, null, 0.6), sr).length, 0);
  // 끊기 판정: 제때 끊은 곳만 맞음, 70% 이상이면 통과
  const { matchCuts } = await import("../js/eval/eval-core.js");
  const m = matchCuts([{ t: 1 }, { t: 2 }, { t: 3 }], [1.05, 2.3, 2.95]);
  assert.deepEqual(m.map(x => x.dt != null), [true, false, true]);
});

test("v2.15.0 받아 적기 채점: 코드·칙·빈칸이 다 맞아야 정답", async () => {
  const { gradeDictation, truthOf } = await import("../js/modules/rhythm/dictation-view.js").catch(() => ({}));
  if (!gradeDictation) return;   // 화면 모듈이 브라우저 전용 import를 쓰면 건너뜀
  const p = { tokens: "d.uxd...".split("") };
  assert.equal(truthOf("x"), "mute");
  assert.ok(gradeDictation(p, { 0: "hit", 2: "hit", 3: "mute", 4: "hit" }).ok);
  const g = gradeDictation(p, { 0: "hit", 3: "hit", 4: "hit", 6: "hit" });
  assert.deepEqual(g.wrong.sort(), [2, 3, 6]);
});
