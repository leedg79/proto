// v2.17.0: 레슨 매니저 기록 가져오기(Free practice), 스케일 문제 구간 문구, 코드 정리(서비스 워커 목록·버전 한 곳)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as LI from "../js/core/lesson-import.js";
import * as J from "../js/core/journal.js";
import * as B from "../js/core/backup.js";
import { moduleName, levelName, taskName, topicLabel, JOURNAL_ORDER, MODULE_ORDER, SESSION_TYPES } from "../js/data/catalog.js";
import { MOD_COLOR } from "../js/ui/practice-chart.js";
import * as DR from "../js/modules/scales/drill-core.js";
import { SCALES } from "../js/theory/scales.js";
import { APP_VERSION } from "../js/version.js";

const sample = (songs) => JSON.stringify({ app: "lesson-manager-practice", v: 1, exported: "2026-12-04T13:00:00Z", songs });
const blues = { id: "s1", title: "B♭ Jazz Blues", date: "2026-12-01", practice: [{ day: "2026-12-01", sec: 1200, n: 2 }, { day: "2026-12-03", sec: 900, n: 1 }] };

test("레슨 기록: 곡 × 날짜 1건, 연습시간 그대로, 완료 0회, 백업 검사 통과", () => {
  const p = LI.parseLessonExport(sample([blues, { id: "s2", title: "새 곡", date: "2026-12-04", practice: [] }]));
  assert.ok(p.ok);
  assert.equal(p.records.length, 2);
  assert.equal(p.songs, 1);
  const r = p.records[0];
  assert.equal(r.id, "lm-s1-2026-12-01");
  assert.equal(r.module, "free");
  assert.equal(r.activeSec, 1200);
  assert.equal(r.completedUnits, 0);
  assert.equal(r.options.n, 2);
  assert.deepEqual(r.topics, ["B♭ Jazz Blues"]);
  for (const x of p.records) assert.equal(B.validateRecord(x), null);
  // FRET LAB 백업으로 내보냈다가 다시 읽어도 그대로
  const back = B.parseBackup(JSON.stringify(B.buildBackup(p.records, {}, Date.now())));
  assert.equal(back.records.length, 2);
});

test("레슨 기록: 다시 가져오면 덮어씀(중복 없음), 늘어난 시간만 더해짐", () => {
  const first = LI.parseLessonExport(sample([blues])).records;
  assert.deepEqual(LI.lessonPlan([], first), { added: 2, changed: 0, same: 0, addSec: 2100 });
  assert.deepEqual(LI.lessonPlan(first, first), { added: 0, changed: 0, same: 2, addSec: 0 });
  const more = LI.parseLessonExport(sample([{ ...blues, practice: [{ day: "2026-12-01", sec: 1200, n: 2 }, { day: "2026-12-03", sec: 1500, n: 2 }, { day: "2026-12-04", sec: 300, n: 1 }] }])).records;
  assert.deepEqual(LI.lessonPlan(first, more), { added: 1, changed: 1, same: 1, addSec: 900 });
  // 저장소처럼 id로 합치면 3건, 합계 3000초
  const merged = new Map([...first, ...more].map(r => [r.id, r]));
  assert.equal([...merged.values()].reduce((a, r) => a + r.activeSec, 0), 3000);
});

test("레슨 기록: 잘못된 입력은 거절", () => {
  assert.equal(LI.parseLessonExport("아무 글").ok, false);
  assert.equal(LI.parseLessonExport(JSON.stringify({ app: "fret-lab", sessions: [] })).ok, false);
  assert.equal(LI.parseLessonExport(sample([{ id: "x", title: "t", practice: [{ day: "2026-13", sec: 100 }, { day: "2026-12-01", sec: 0 }] }])).ok, false);
});

test("Free practice: 학습일지·홈 그래프·이름·색", () => {
  const recs = LI.parseLessonExport(sample([blues])).records;
  assert.ok(J.CHART_MODULES.includes("free"));
  assert.ok(MOD_COLOR.free);
  assert.deepEqual(JOURNAL_ORDER, [...MODULE_ORDER, "free"]);
  assert.ok(!MODULE_ORDER.includes("free"));   // 메뉴에는 없음
  const pts = J.practiceSeries(recs, "2026-12-04", "week");
  assert.equal(pts.reduce((a, p) => a + p.free, 0), 35);
  assert.equal(pts.reduce((a, p) => a + p.total, 0), 35);
  const day = J.summarizeDay(recs, "2026-12-01");
  assert.equal(day.modules.free.sec, 1200);
  assert.equal(moduleName("free"), "Free practice");
  assert.equal(levelName("free", "lesson"), "레슨 과제");
  assert.equal(taskName("free", "lesson", "lesson-song"), "레슨 매니저 곡 연습");
  assert.equal(topicLabel("free", "lesson", "lesson-song", ["B♭ Jazz Blues"]), "B♭ Jazz Blues");
  assert.ok(SESSION_TYPES.free);
  assert.ok(fs.readFileSync("css/app.css", "utf8").includes("--m-free"));
});

test("스케일 문제 문구 = 실제 정답 모양의 프렛 범위(스케일 전부 × 근음 12 × 구간 6)", () => {
  let n = 0;
  for (const id of Object.keys(SCALES)) for (const [rid] of DR.REGIONS.filter(r => r[0] !== "random")) {
    for (const p of DR.rootDeck({ scaleId: id, order: "chromatic", startPc: 0, regionId: rid })) {
      assert.ok(p.sub.startsWith(`${p.lo}~${p.hi}프렛에서`), `${id} ${rid} ${p.sub}`);
      n++;
    }
  }
  assert.ok(n >= 1440, String(n));
  const modes = ["ionian", "dorian", "phrygian", "lydian", "mixolydian", "aeolian", "locrian"].filter(m => SCALES[m]);
  for (const p of DR.modeDeck({ rootPc: 9, modes, regionId: "5-9" })) assert.ok(p.sub.startsWith(`${p.lo}~${p.hi}프렛에서`), p.sub);
});

// 코드 정리 ①: 앱이 쓰는 js·css·vendor 파일이 모두 서비스 워커 목록에 있어야 오프라인에서 열림
test("서비스 워커 ASSETS: js·css·vendor 파일 전부 등록", () => {
  const sw = fs.readFileSync("sw.js", "utf8");
  const listed = new Set([...sw.matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]));
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const need = [...walk("js"), ...walk("css"), ...walk("vendor")].filter(f => /\.(js|mjs|css)$/.test(f)).map(f => f.split(path.sep).join("/"));
  const missing = need.filter(f => !listed.has(f));
  assert.deepEqual(missing, []);
  for (const f of listed) if (f && !f.endsWith("/")) assert.ok(fs.existsSync(f), `목록에 있지만 파일 없음: ${f}`);
});

// 코드 정리 ③: 버전은 js/version.js 한 곳, sw.js CACHE는 tools/bump-version.mjs가 맞춤
test("버전 한 곳: app.js는 version.js를 읽고 sw.js CACHE와 일치", () => {
  const app = fs.readFileSync("js/app.js", "utf8");
  assert.ok(!/const APP_VERSION\s*=/.test(app));
  assert.ok(app.includes('from "./version.js"'));
  assert.ok(fs.readFileSync("sw.js", "utf8").includes(`const CACHE = "fretlab-v${APP_VERSION}"`));
});
