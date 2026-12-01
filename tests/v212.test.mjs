// v2.12.0: 장르별 백킹 재편, Chords C5~C7 재편, 코드 멜로디 3레벨, 소에지마 릭, 틀린 자리 표시
import test from "node:test";
import assert from "node:assert/strict";

const mod = n => ((n % 12) + 12) % 12;

test("장르별 백킹 묶음: 8장르, 진행·리듬이 모두 있고 컨트리는 없음", async () => {
  const G = await import("../js/data/backing-genres.js");
  const B = await import("../js/audio/backing.js");
  assert.deepEqual(G.BACKING_GENRES.map(g => g.id), ["blues", "neosoul", "rnb", "pop", "funk", "rock", "metal", "jazz"]);
  for (const g of G.BACKING_GENRES) {
    assert.ok(g.progs.length >= 2, g.id);
    for (const p of g.progs) assert.ok(B.PROGRESSIONS[p], `${g.id} ${p}`);
    for (const s of g.styles) assert.ok(B.STYLES[s], `${g.id} ${s}`);
    assert.ok(!g.styles.includes("country"));
  }
  assert.ok(G.genreById("jazz").styles.includes("bossa"));
  assert.ok(G.genreById("pop").styles.includes("reggae"));
  // 진행 기본 리듬이 장르 밖이면 장르 첫 리듬
  assert.equal(G.styleFor(G.genreById("rock"), "shuffle"), "rock");
  assert.equal(G.styleFor(G.genreById("blues"), "shuffle"), "shuffle");
  // 메탈: 파워 코드(근음·5음·옥타브), ø7은 ♭5
  const m = B.buildBacking({ prog: "metal-aeolian", key: 4, style: "metal" }).events.find(e => e.part === "comp");
  assert.deepEqual(m.midis.map(x => x - m.midis[0]), [0, 7, 12]);
  const lo = B.buildBacking({ prog: "locrian-vamp", key: 11, style: "metal" }).events.find(e => e.part === "comp");
  assert.deepEqual(lo.midis.map(x => x - lo.midis[0]), [0, 6, 12]);
});

test("장르별 컴핑: 패턴마다 장르가 있고 모든 장르에 패턴, 운지 빠짐 없음", async () => {
  const C = await import("../js/modules/chords/comping-core.js");
  const G = await import("../js/data/backing-genres.js");
  for (const g of G.BACKING_GENRES) assert.ok(Object.values(C.GENRES).some(x => x.genre === g.id), `${g.id} 패턴 없음`);
  for (const [id, g] of Object.entries(C.GENRES)) {
    const pk = G.genreById(g.genre);
    assert.ok(pk.progs.includes(g.prog) && pk.styles.includes(g.style), `${id} 장르 묶음 밖`);
    for (const p of C.compProgs(g.genre)) for (const key of [0, 7, 9]) {
      const v = C.progVoicings(p, key, g.voicing);
      assert.ok(v.voicings.every(Boolean), `${id} ${p} ${key} 운지 없음`);
    }
  }
});

test("C5 보이싱 선택: 묶음·포지션·맨 위 음·상황 카드", async () => {
  const V = await import("../js/modules/chords/voicing-core.js");
  for (const [p] of V.VOICING_PROGS) for (const key of [0, 5, 7, 9]) {
    const ch = V.progChords(p, key);
    for (const f of V.familiesFor(p)) {
      const pl = V.familyPlan(ch, f);
      assert.ok(pl.every(Boolean), `${p} ${key} ${f}`);
      // 고른 운지는 그 코드의 음으로만
      pl.forEach((v, i) => { const pcs = new Set(v.notes.map(n => mod(n.midi))); assert.ok(pcs.has(mod(ch[i].rootPc + (["m", "m7", "m7b5"].includes(ch[i].type) ? 3 : 4))) || f === "power", `${p} ${f} 3음`); });
    }
    for (const [lo, hi] of V.REGIONS) {
      const r = V.regionPlan(ch, lo, hi);
      r.forEach(v => { if (v) assert.ok(V.inRegion(v, lo, hi), `${p} 구간 밖`); });
      assert.ok(r.filter(Boolean).length >= ch.length - 1, `${p} ${key} ${lo}-${hi} 구간 운지 부족`);
    }
    const t = V.topLinePlan(ch);
    assert.ok(t.every(Boolean));
    const tops = t.map(v => Math.max(...v.notes.map(n => n.midi)));
    for (let i = 1; i < tops.length; i++) assert.ok(Math.abs(tops[i] - tops[i - 1]) <= 3, `${p} ${key} 맨 위 음 ${tops[i - 1]}→${tops[i]}`);
  }
  let r = 0.1;
  const rand = () => (r = (r * 9301 + 49297) % 233280 / 233280);
  for (let i = 0; i < 60; i++) { const c = V.situationCard(rand); assert.ok(c.answer, `${c.id} ${c.chord}`); assert.ok(V.FAMILIES[c.family]); }
});

test("코드 멜로디: 4곡 × 3레벨 × 5키, 코드 전환 규칙·맨 위 음·운지", async () => {
  const M = await import("../js/modules/chords/melody-core.js");
  const { isPlayable } = await import("../js/theory/voicings.js");
  const { TUNING } = await import("../js/theory/notes.js");
  assert.deepEqual(Object.keys(M.TUNES), ["twinkle", "airplane", "ode-to-joy", "jingle-bells"]);
  for (const id of Object.keys(M.TUNES)) for (const lv of [1, 2, 3]) for (const [key] of M.KEYS) {
    const d = M.tuneData(id, key, lv), a = M.arrange(d);
    const byAt = new Map(d.notes.map(n => [n.at, n]));
    for (const c of d.chords) {
      const n = byAt.get(c.at);
      assert.ok(n && n.dur >= 12, `${id} L${lv} ${c.name}@${c.at}: 코드 전환은 4분음표 이상 음에서만`);
      assert.ok(M.CHORD[c.type].some(x => mod(c.root + x) === mod(n.midi)), `${id} L${lv} ${c.name}@${c.at}: 멜로디가 코드 밖`);
      if (lv === 1) assert.ok(["", "m"].includes(c.type), `${id} 레벨 1은 트라이어드`);
      const e = a.events.find(x => x.at === c.at);
      assert.ok(e.voiced && e.notes.length >= 3, `${id} L${lv} key${key} ${c.name}@${c.at} 운지 없음`);
    }
    assert.ok(d.chords.some(c => ["9", "maj9", "m9", "13"].includes(c.type)) === (lv === 3), `${id} L${lv} 텐션`);
    for (const e of a.events) {
      const frets = [null, null, null, null, null, null];
      for (const n of e.notes) frets[n.s - 1] = n.f;
      assert.ok(isPlayable(frets), `${id} L${lv} key${key} @${e.at} 운지 불가`);
      const midis = e.notes.map(n => TUNING[n.s - 1] + n.f);
      const mel = byAt.get(e.at).midi;
      assert.equal(Math.max(...midis), mel, `${id} L${lv} @${e.at} 맨 위 음 ≠ 멜로디`);
    }
  }
});

test("소에지마 릭 22개(v2.17.0 Life is Better 12개 추가): 4/4 길이·검사 통과·난이도", async () => {
  const L = await import("../js/modules/licks/lick-core.js");
  const sj = L.GENRE_LICKS.filter(l => l.player === "soejima");
  assert.equal(sj.length, 22);
  for (const l of sj) {
    assert.equal(l.ticks % 48, 0, `${l.id} 마디 길이`);
    assert.deepEqual(L.validate(l), [], `${l.id} 검사`);
    assert.equal(l.genre, "neosoul");
  }
  assert.deepEqual(sj.slice(0, 10).map(l => l.diff), [3, 2, 2, 2, 2, 2, 1, 2, 2, 1]);
});

test("틀린 자리: 음마다 판정·누적", async () => {
  const E = await import("../js/eval/eval-core.js");
  const ex = [{ t: 1, midis: [60], i: 0 }, { t: 2, midis: [62], i: 2 }, { t: 3, midis: [64], i: 3 }];
  const st = E.followStatus(ex, [{ t: 1.02, midi: 60 }, { t: 2.01, midi: 61 }], [1.0, 2.0]);
  assert.deepEqual(st.map(x => x.why), ["ok", "wrong", "miss"]);
  let h = {};
  const ref = { key: "lick:X", kind: "score", title: "X", events: [] };
  h = E.addHeat(h, { ref, bad: [2, 3] });
  h = E.addHeat(h, { ref, bad: [3] });
  assert.deepEqual(h["lick:X"].bad, { 2: 1, 3: 2 });
  assert.equal(h["lick:X"].tries, 2);
  const { heatLevels } = await import("../js/render/marks.js");
  assert.deepEqual(heatLevels({ 2: 1, 3: 2 }, 2), { 2: 2, 3: 3 });
});
