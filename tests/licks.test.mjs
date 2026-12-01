import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../js/modules/licks/lick-core.js";
import { LICK_LEVELS, topicsFor, findTask } from "../js/data/catalog.js";

test("릭 114개(v2.16.0 정리): 분류별 수량, 번호 중복 없음, 분류마다 3개 이상", () => {
  assert.equal(L.LICKS.filter(l => !l.custom).length, 114);
  const by = {};
  for (const l of L.LICKS) by[l.level] = (by[l.level] || 0) + 1;
  assert.deepEqual(by, { l1: 22, l2: 15, l3: 17, l4: 25, l5: 15, l6: 20 });
  assert.equal(new Set(L.LICKS.map(l => l.id)).size, 114);
  const sub = {}; for (const l of L.LICKS) sub[l.sub] = (sub[l.sub] || 0) + 1;
  for (const lv of LICK_LEVELS.filter(x => x.id !== "l7")) for (const [id] of lv.subs) assert.ok((sub[id] || 0) >= 2, `${id} ${sub[id]}`);
  for (const l of L.LICKS) assert.ok(LICK_LEVELS.find(x => x.id === l.level).subs.some(([id]) => id === l.sub), l.id);
});

test("릭 검사: 2마디 이내, 스케일·코드 스케일 안, 기법 연결 올바름", () => {
  for (const l of L.LICKS) assert.deepEqual(L.validate(l), [], l.id);
});

test("키 이동: 모양 그대로 수평 이동, 도수 유지, 0~20프렛", () => {
  for (const l of L.LICKS) for (let k = 0; k < 12; k++) {
    const a = L.realize(l), b = L.realize(l, k);
    assert.deepEqual(b.notes.map(n => n.deg), a.notes.map(n => n.deg), `${l.id} → ${k}`);
    assert.ok(b.lo >= 0 && b.hi <= 20, `${l.id} ${k} ${b.lo}-${b.hi}`);
    const d = b.notes[0].f - a.notes[0].f;
    assert.ok(b.notes.every((n, i) => n.f - a.notes[i].f === d && n.s === a.notes[i].s));
  }
});

test("위치·코드 관계 정보", () => {
  const a = L.realize(L.lickById("MP-05"));
  assert.equal(a.blockName, "블록 1"); assert.equal(a.rootString, 6); assert.equal(a.rootFret, 5);
  assert.equal(a.land, "R");
  assert.equal(L.realize(L.lickById("MP-15")).notes[4].bendDeg, "R");
  assert.equal(L.overText(a), "Am, A7(블루스)");
  const t = L.realize(L.lickById("TF-01"));
  assert.deepEqual(t.chords.map(c => c.name), ["Dm7", "G7", "Cmaj7"]);
  assert.equal(t.land, "3");
  const f = L.realize(L.lickById("TF-01"), 5);
  assert.deepEqual(f.chords.map(c => c.name), ["Gm7", "C7", "Fmaj7"]);
  const m = L.realize(L.lickById("MT-04"));
  assert.ok(m.notes.some(n => n.cdeg === "♭9") && m.notes.some(n => n.cdeg === "♯9"));
});

test("내 릭: 직접 입력한 릭이 목록에 붙고, 4마디까지 허용", async () => {
  globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
  const M = await import("../js/modules/licks/my-licks.js");
  assert.equal(M.nextMyId(), "MY-01");
  M.saveMyLick(["MY-01", "my", "minor-penta", 9, "f", "straight", "1-5:q 2-8:qb2 2-5:q 3-7:q 3-5:w", "", "테스트 릭"]);
  const l = L.lickById("MY-01");
  assert.equal(l.level, "l7"); assert.equal(l.name, "테스트 릭"); assert.equal(l.bars, 2);
  assert.deepEqual(L.validate(l), []);
  assert.ok(L.realize(l).title.startsWith("테스트 릭"));
  assert.equal(M.nextMyId(), "MY-02");
  M.deleteMyLick("MY-01");
  assert.equal(L.lickById("MY-01"), null);
  assert.equal(L.LICKS.length, 114);
});

test("Licks 메뉴: 레벨별 과제", () => {
  assert.equal(topicsFor("licks", "l1", "lick-learn").length, 4);
  assert.ok(findTask("licks", "l4", "lick-list").reference);
  assert.ok(!findTask("licks", "l2", "lick-backing").pending);
  for (const l of LICK_LEVELS) for (const id of l.id === "l7" ? ["my-edit", "lick-learn", "lick-list"] : ["lick-learn", "lick-list", "lick-move"]) assert.ok(findTask("licks", l.id, id).unit.label, `${l.id} ${id} 완료 단위`);
});

test("릭 활용: 옮기기·변형·주고받기 코드", async () => {
  const A = await import("../js/modules/licks/apply-core.js");
  for (const l of L.LICKS.filter(x => !x.custom)) {
    const r = L.realize(l);
    const m = A.moveTo(r, (r.key + 5) % 12, { lo: 7, hi: 11 });
    const d = m.events.find(e => !e.rest).notes[0].f - r.events.find(e => !e.rest).notes[0].f;
    assert.ok(((d % 12) + 12) % 12 === 5, `${l.id} 4도 위로`);
    assert.ok(m.events.every(e => e.notes.every(n => n.f >= 0 && n.f <= 20)));
    for (const t of A.variationTypes(r)) {
      const v = A.makeVariation(r, t);
      assert.ok(v.events.some(e => !e.rest), `${l.id} ${t}`);
      assert.ok(v.events.every(e => e.notes.every(n => n.f >= 0 && n.f <= 20)), `${l.id} ${t} 범위`);
    }
    const c = A.callResponse(r);
    assert.equal(c.custom.length, c.bars * 2);
    assert.ok(c.custom.every(b => b.segs.reduce((a, x) => a + x.beats, 0) === 4), `${l.id} 마디 4박`);
  }
});

test("장르 릭 자리: 장르 8개 + 레슨 과제·기타리스트, 줄 형식으로 넣으면 메뉴·검색·난이도에 반영", async () => {
  const L = await import("../js/modules/licks/lick-core.js");
  const { LICK_GENRES, findTask, topicsFor } = await import("../js/data/catalog.js");
  assert.deepEqual(LICK_GENRES.map(g => g[0]), ["blues", "neosoul", "rnb", "pop", "funk", "rock", "metal", "jazz", "lesson"]);
  assert.deepEqual(L.GENRES.map(g => g.id), LICK_GENRES.map(g => g[0]));
  assert.ok(L.GENRES.filter(g => g.id !== "lesson").every(g => g.players.length >= 4 && new Set(g.players.map(p => p.id)).size === g.players.length));
  assert.ok(L.GENRES.find(g => g.id === "blues").players.some(p => p.id === "srv"));
  for (const [id] of LICK_GENRES) { assert.ok(findTask("licks", `g-${id}`, "lick-one")); assert.deepEqual(topicsFor("licks", `g-${id}`, "lick-one"), []); }
  assert.equal(L.basicLicksSorted().length, 114);
  const ds = L.basicLicksSorted().map(L.lickDifficulty);
  assert.deepEqual(ds, [...ds].sort((a, b) => a - b));
  // 시험용 줄 2개(4마디·20프렛까지 허용)
  L.setGenreRows([
    ["T-01", "blues", "srv", 2, "minor-penta", 4, "c", "shuffle", "1-15:qb2 1-12:e 2-15:e 2-12:q 3-14:q~"],
    ["T-02", "blues", "srv", 3, "minor-penta", 4, "l", "straight", "1-19:s 1-17:s 2-20:s 2-17:s 3-19:s 3-16:s 4-19:s 4-17:s -:h -:w -:w -:w"]
  ]);
  assert.equal(L.genreLicks({ genre: "blues", player: "srv" }).length, 2);
  assert.equal(L.genreLicks({ genre: "blues", player: "srv", diff: 2 }).length, 1);   // 줄의 난이도 값이 아니라 자동 계산(T-02: 4마디 2 + 16분 2 = 4점 → 중급)
  const t2 = L.lickById("T-02");
  assert.equal(t2.level, "g-blues"); assert.equal(t2.bars, 4); assert.equal(L.realize(t2).difficulty, 2);
  assert.deepEqual(L.validate(t2), []);
  assert.equal(L.playerOf(t2).name, "Stevie Ray Vaughan");
  assert.equal(L.allLicks().length, L.LICKS.length + 2);
  L.setGenreRows([]);
  assert.equal(L.lickById("T-02"), null);
});

test("SRV 릭 29개: 형식·검사 통과, 마디 정렬, 난이도 3단계, 새 기법 해석", async () => {
  const L = await import("../js/modules/licks/lick-core.js");
  const { GENRE_LICK_ROWS } = await import("../js/modules/licks/genre-data.js");
  L.setGenreRows(GENRE_LICK_ROWS);
  const srv = L.genreLicks({ genre: "blues", player: "srv" });
  assert.equal(srv.length, 29);
  assert.equal(new Set(srv.map(l => l.id)).size, 29);
  for (const l of srv) { assert.deepEqual(L.validate(l), [], l.id); assert.ok(l.bars >= 1 && l.bars <= 5, l.id); }
  // 난이도는 절대 기준 자동 계산(v2.11.0): 초급 4 · 중급 8 · 고급 17
  assert.deepEqual([1, 2, 3].map(d => L.genreLicks({ genre: "blues", player: "srv", diff: d }).length), [4, 8, 17]);
  const p = L.difficultyParts(L.lickById("SRV-04"));
  assert.deepEqual([p.length, p.count, p.rhythm, p.outside, p.tech, p.total, p.level], [2, 2, 2, 2, 2, 10, 3]);
  assert.equal(L.difficultyParts(L.lickById("SRV-16")).level, 1);
  const t = L.parseToken("2-3+3-4:q~g-1");
  assert.equal(t.grace, -1); assert.equal(t.vib, true); assert.equal(t.notes.length, 2);
  assert.equal(L.parseToken("1-15:ebq").bend, 0.5);
  assert.equal(L.parseToken("4-1+3-2:t+h~c").dur, 28);
  const k = L.parseToken("1-14:ek-2"); assert.equal(k.grace, -2); assert.equal(k.graceHP, true);
  assert.equal(L.parseToken("1-2:x").dur, 2); assert.equal(L.parseToken("1-2:u").dur, 8);
});

test("v2.15.1 SRV 솔로 해체 릭·John Mayer 릭: 검사 통과, 마디 단위, 한 마디 넘김", async () => {
  const L = await import("../js/modules/licks/lick-core.js");
  const { GENRE_LICK_ROWS } = await import("../js/modules/licks/genre-data.js");
  L.setGenreRows(GENRE_LICK_ROWS);
  const ids = ["SRV-17", "SRV-18", "SRV-19", "SRV-20", "SRV-21", "SRV-22", "SRV-23", "SRV-24", "SRV-25", "SRV-26", "SRV-27", "SRV-28", "SRV-29"];
  for (const id of ids) { const l = L.lickById(id); assert.ok(l, id); assert.deepEqual(L.validate(l), [], id); assert.equal(l.ticks % 48, 0, id); assert.ok(l.bars >= 2 && l.bars <= 4, id); assert.equal(l.key, 9); }
  const jm = L.genreLicks({ genre: "blues", player: "mayer" });
  assert.deepEqual(jm.map(l => l.id), ["JM-01", "JM-02", "JM-03", "JM-04", "JM-05", "JM-06", "JM-07", "JM-08", "JM-09", "JM-09b", "JM-10"]);
  for (const l of jm) { assert.deepEqual(L.validate(l), [], l.id); assert.equal(l.ticks % 48, 0, l.id); assert.ok(l.bars >= 1 && l.bars <= 3, l.id); }
  });

test("v2.16.0 기본 릭 정리: 음계 하행만 하는 릭 없음, 오르내림·리듬이 같은 릭 없음", () => {
  const T = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
  const seen = new Map();
  for (const l of L.LICKS.filter(x => !x.custom)) {
    const ms = l.events.filter(e => !e.rest).map(e => Math.max(...e.notes.map(n => T[n.s] + n.f)) + (e.bend || 0));
    const iv = ms.slice(1).map((m, i) => m - ms[i]);
    assert.ok(!(iv.every(d => d <= 0) && iv.every(d => Math.abs(d) <= 4)), `${l.id} 음계 하행`);
    const key = iv.map(d => Math.sign(d)).join("") + "|" + l.events.map(e => (e.rest ? "r" : "") + e.dur).join(" ");
    assert.ok(!seen.has(key), `${l.id} = ${seen.get(key)}`); seen.set(key, l.id);
  }
  for (const id of ["MP-01", "MX-01", "NM-01", "EN-02", "SH-03"]) assert.equal(L.lickById(id), null);
  for (const id of ["MX-04", "MX-05", "MX-06", "NM-06", "NM-07", "MJ-05", "EN-06"]) assert.ok(L.lickById(id), id);
});

test("v2.16.0 새 표기: X 데드 노트(판정·스케일 검사 제외), T 태핑", async () => {
  const d = L.parseToken("5-7:qX"); assert.equal(d.dead, true); assert.equal(d.dur, 12);
  const t = L.parseToken("3-13:eTsl"); assert.equal(t.tap, true); assert.equal(t.sl, true);
  const { lickSeq } = await import("../js/eval/targets.js");
  const { GENRE_LICK_ROWS } = await import("../js/modules/licks/genre-data.js");
  L.setGenreRows(GENRE_LICK_ROWS);
  const j = L.realize(L.lickById("JM-07"));
  const dead = j.events.filter(e => e.dead).length; assert.equal(dead, 2);
  assert.equal(lickSeq("x", j.events).midis.length, j.events.filter(e => !e.rest && !e.dead).length);
  assert.ok(j.techs.includes("X"));
  assert.ok(L.realize(L.lickById("JM-03")).techs.includes("T"));
  assert.ok(j.notes.length < j.events.filter(e => !e.rest).reduce((a, e) => a + e.notes.length, 0));
});

test("v2.17.0 32분음표·점16분·스타카토·팜뮤트, 레슨 과제 32마디", async () => {
  assert.equal(L.parseToken("1-5:z").dur, 1.5);
  assert.equal(L.parseToken("2-7:s.h").dur, 4.5);
  const st = L.parseToken("4-6+3-7+2-8:eS"); assert.equal(st.stac, true); assert.equal(st.dur, 6);
  assert.equal(L.parseToken("1-9+2-9:sM").pm, true);
  const { GENRE_LICK_ROWS } = await import("../js/modules/licks/genre-data.js");
  L.setGenreRows(GENRE_LICK_ROWS);
  const ls = L.genreLicks({ genre: "lesson" });
  assert.deepEqual(ls.map(l => l.id).sort(), ["JBC-00", "JBC-01", "JBC-02", "JBS-00", "JBS-01", "JBS-02", "JBS-03", "JBS-04", "JBS-05", "JBS-06", "JBS-07", "LIB-1", "LIB-2", "LIB-3"]);
  for (const l of ls) { assert.deepEqual(L.validate(l), [], l.id); assert.equal(l.ticks % 48, 0, l.id); }
  // Life is Better 세 구간 = 51마디, 마디 경계가 붙임줄과 맞음
  assert.equal(["LIB-1", "LIB-2", "LIB-3"].reduce((a, id) => a + L.lickById(id).ticks, 0), 51 * 48);
  assert.equal(L.lickById("JBC-00").ticks, 25 * 48);
  assert.ok(L.lickById("LIB-2").events.some(e => e.dur === 1.5));
  assert.ok(L.lickById("JBC-01").events.filter(e => e.stac).length >= 4);
  assert.equal(L.lickById("JBS-00").feel, "swing");
  const { drawable } = await import("../js/render/score.js");
  for (const l of ls) assert.ok(drawable(L.realize(l).events), l.id);
});

test("v2.17.0 Cheek To Cheek 컴핑: 72마디, 한 마디 두 코드마다 운지, dim7·6·7♯11", async () => {
  const B = await import("../js/audio/backing.js");
  const C = await import("../js/modules/chords/comping-core.js");
  assert.equal(B.PROGRESSIONS["cheek-to-cheek"].bars.length, 72);
  assert.equal(B.chordName(0, "♯io7"), "C♯dim7");
  assert.equal(B.chordName(0, "I6"), "C6");
  assert.equal(B.chordName(0, "♭VII7♯11"), "B♭7(♯11)");
  for (const k of [0, 3, 7]) {
    const p = C.progVoicings("cheek-to-cheek", k, "shell");
    assert.equal(p.segVoicings.flat().filter(v => !v).length, 0, `키 ${k}`);
    assert.equal(p.segVoicings[0].length, 2);
  }
  assert.ok(C.GENRES["jazz-cheek"].pattern.every(h => h.d <= 0.3));   // 레슨 메모: 짧게(스타카토)
  const bk = B.buildBacking({ prog: "cheek-to-cheek", key: 0, voicer: (b, i, k) => (k === 1 ? [60, 64, 67] : undefined) });
  assert.ok(bk.events.some(e => e.part === "comp" && e.midis && e.midis.join() === "60,64,67"));
});
