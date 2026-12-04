// 레슨 매니저(lesson manager) 연습 기록 가져오기 (순수 함수)
// 레슨 매니저 설정 → "FRET LAB으로 연습 기록 보내기"(복사·파일)로 만든 JSON을 읽어 Free practice 기록으로 바꿈
// - 곡 × 날짜마다 기록 1건. id = lm-곡id-날짜 → 다시 가져오면 같은 기록을 덮어써서 시간이 두 번 더해지지 않음
// - 연습시간은 그대로(activeSec = sec), 완료 0회, 연습 횟수 n은 options.n
// - 시작·종료 시각은 그날 정오로 채움(날짜별 합계만 있어 실제 시각을 알 수 없음)
import { SCHEMA_VERSION, localIso } from "./clock.js";

export const LESSON_APP = "lesson-manager-practice";
export const FREE = { module: "free", level: "lesson", task: "lesson-song" };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function lessonRecordId(songId, day) { return `lm-${songId}-${day}`; }

export function lessonRecords(data) {
  const out = [];
  for (const s of data.songs || []) {
    if (!s || typeof s.id !== "string" || !s.id) continue;
    const title = String(s.title || "레슨 곡").trim() || "레슨 곡";
    for (const p of s.practice || []) {
      const sec = Math.round(Number(p && p.sec) || 0);
      if (!p || !DAY.test(p.day) || sec <= 0) continue;
      const [y, m, d] = p.day.split("-").map(Number);
      const noon = new Date(y, m - 1, d, 12, 0, 0).getTime();
      out.push({
        schema: SCHEMA_VERSION,
        id: lessonRecordId(s.id, p.day),
        date: p.day,
        ...FREE,
        type: "free",
        options: { source: "lesson-manager", songId: s.id, title, lessonDate: DAY.test(s.date) ? s.date : "", n: Math.max(0, Math.round(Number(p.n) || 0)) },
        topics: [title],
        startedAt: localIso(noon), endedAt: localIso(noon + sec * 1000),
        startedAtMs: noon, endedAtMs: noon + sec * 1000,
        activeSec: sec, completedUnits: 0, pauses: []
      });
    }
  }
  return out;
}

// 붙여 넣은 글이나 파일 내용 → { ok, records, songs, error }
export function parseLessonExport(text) {
  let data;
  try { data = JSON.parse(String(text || "").trim()); } catch (_) { return { ok: false, error: "레슨 매니저 기록을 읽을 수 없음(복사한 글 전체를 붙여 넣었는지 확인)" }; }
  if (!data || data.app !== LESSON_APP || !Array.isArray(data.songs)) return { ok: false, error: "레슨 매니저에서 보낸 연습 기록이 아님" };
  if (typeof data.v === "number" && data.v > 1) return { ok: false, error: "더 새로운 레슨 매니저 형식이라 읽을 수 없음" };
  const records = lessonRecords(data);
  if (!records.length) return { ok: false, error: "가져올 연습 기록이 없음" };
  return { ok: true, records, songs: new Set(records.map(r => r.options.songId)).size, exported: data.exported || "" };
}

// 기존 기록과 비교: 새로 추가 / 바뀐 것(시간 변경) / 같은 것
export function lessonPlan(existing, incoming) {
  const byId = new Map(existing.map(r => [r.id, r]));
  let added = 0, changed = 0, same = 0, addSec = 0;
  for (const r of incoming) {
    const old = byId.get(r.id);
    if (!old) { added++; addSec += r.activeSec; }
    else if (old.activeSec !== r.activeSec || (old.options || {}).n !== r.options.n) { changed++; addSec += r.activeSec - (old.activeSec || 0); }
    else same++;
  }
  return { added, changed, same, addSec };
}
