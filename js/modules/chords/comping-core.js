// 장르별 컴핑 규칙 (순수 함수): 장르 → 진행·반주 스타일·리듬 패턴·운지 종류, 마디별 운지 고르기
import { PROGRESSIONS, parseRoman, chordName } from "../../audio/backing.js";
import { BACKING_GENRES } from "../../data/backing-genres.js";
import { closeTriads, dropVoicings, shellVoicings, barreVoicings, powerVoicings, tensionVoicings, openVoicingsOf, isPlayable } from "../../theory/voicings.js";

const mod = n => ((n % 12) + 12) % 12;
// 리듬: b = 박 위치(0~3.75), d = 길이(박), up = 업 스트럼, mute = 뮤트 커팅(x), acc = 강세
export const GENRES = {
  "blues-shuffle": { genre: "blues", name: "블루스 셔플", prog: "blues12", style: "shuffle", voicing: "ninth", pattern: [{ b: 1, d: 0.3, acc: 1 }, { b: 3, d: 0.3, acc: 1 }], tip: "2·4박을 짧게 끊어 치기(손바닥으로 바로 뮤트)" },
  "rock-8": { genre: "rock", name: "록 8비트", prog: "rock", style: "rock", voicing: "power", pattern: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map(b => ({ b, d: 0.4, acc: b % 2 === 0 ? 1 : 0 })), tip: "파워 코드 다운 피킹 8분음표, 팜뮤트로 살짝 눌러 치기" },
  "funk-16": { genre: "funk", name: "펑크 16비트", prog: "mixo-vamp", style: "funk", voicing: "ninth", compInst: "guitar", pattern: [{ b: 0, d: 0.2, acc: 1 }, { b: 0.75, d: 0.15 }, { b: 1.25, mute: 1 }, { b: 1.5, d: 0.2 }, { b: 2.25, mute: 1 }, { b: 2.5, d: 0.2, acc: 1 }, { b: 3.25, mute: 1 }, { b: 3.5, d: 0.15, up: 1 }], tip: "손목은 16분음표로 계속 움직이고, 표시된 칸만 줄에 닿게. x는 왼손을 살짝 떼어 '칙' 소리" },
  "jazz-charleston": { genre: "jazz", name: "재즈 스윙(찰스턴)", prog: "1625", style: "swing", voicing: "shell", pattern: [{ b: 0, d: 0.9 }, { b: 1.5, d: 0.35, acc: 1 }], tip: "1박 길게, 2박 뒷박 짧게. 셸 보이싱(근음·3음·7음)" },
  "jazz-4": { genre: "jazz", name: "재즈 포 투 더 바", prog: "major251", style: "swing", voicing: "shell", pattern: [0, 1, 2, 3].map(b => ({ b, d: 0.55, acc: b % 2 ? 1 : 0 })), tip: "4분음표마다 짧고 고르게(프레디 그린 스타일), 2·4박에 살짝 강세" },
  "bossa": { genre: "jazz", name: "보사노바", prog: "major251", style: "bossa", voicing: "drop2", pattern: [0, 0.75, 1.5, 2.5, 3.25].map(b => ({ b, d: 0.4 })), tip: "엄지는 베이스(1·3박), 나머지 손가락으로 표시된 칸에 코드" },
  "reggae": { genre: "pop", name: "레게 스캥크", prog: "pop", style: "reggae", voicing: "triad-high", compInst: "guitar", pattern: [{ b: 1, d: 0.18, acc: 1 }, { b: 3, d: 0.18, acc: 1 }], tip: "2·4박 뒤에 아주 짧게 업·다운 스캥크, 1·2번 줄 위주 트라이어드" },
  "pop-strum": { genre: "pop", name: "팝 스트럼", prog: "pop", style: "straight", voicing: "open", pattern: [{ b: 0, d: 0.9, acc: 1 }, { b: 1, d: 0.45 }, { b: 1.5, d: 0.45, up: 1 }, { b: 2.5, d: 0.45, up: 1 }, { b: 3, d: 0.45 }, { b: 3.5, d: 0.45, up: 1 }], tip: "다운·다운업·업다운업. 손은 8분음표로 계속 흔들고 2박 뒤·3박에서 헛스윙" },
  // v2.12.0 추가(장르별 백킹 묶음 기준)
  "pop-ballad": { genre: "pop", name: "팝 발라드(하프타임)", prog: "pop-1645", style: "half-time", voicing: "open", pattern: [{ b: 0, d: 1.8, acc: 1 }, { b: 2, d: 0.9 }, { b: 3, d: 0.45 }, { b: 3.5, d: 0.45, up: 1 }], tip: "1박을 길게 울리고 3박 스네어에 맞춰 다운, 4박 업으로 다음 코드 준비" },
  "rnb-groove": { genre: "rnb", name: "R&B 그루브", prog: "rnb-4-5-3-6", style: "rnb", voicing: "ninth", pattern: [{ b: 0, d: 0.9, acc: 1 }, { b: 1.75, d: 0.2 }, { b: 2.5, d: 0.6 }, { b: 3.75, d: 0.2, up: 1 }], tip: "1박은 길게, 2박 끝 16분과 4박 끝 16분은 짧게 당겨서. maj9·m9 보이싱" },
  "ns-laidback": { genre: "neosoul", name: "네오소울 레이드백", prog: "ns-4-3-6", style: "neo-soul", voicing: "ninth", pattern: [{ b: 0.25, d: 1.2, acc: 1 }, { b: 1.75, d: 0.3 }, { b: 2.25, d: 1.1 }, { b: 3.75, d: 0.2, up: 1 }], tip: "박보다 16분 하나 늦게 들어가 느긋하게(레이드백). 텐션 보이싱을 길게 울리기" },
  "funk-chop": { genre: "funk", name: "펑크 한 코드 촙", prog: "funk-i9", style: "funk", voicing: "ninth", compInst: "guitar", pattern: [{ b: 0, d: 0.15, acc: 1 }, { b: 0.5, mute: 1 }, { b: 0.75, d: 0.15 }, { b: 1.5, d: 0.15, acc: 1 }, { b: 2, mute: 1 }, { b: 2.25, d: 0.15 }, { b: 2.75, d: 0.15, up: 1 }, { b: 3.5, d: 0.15, acc: 1 }], tip: "9th 코드 하나로 16분 리듬만 바꿔 가며, 짧게 끊고 x는 뮤트 커팅" },
  "rock-minor-8": { genre: "rock", name: "록 마이너 8비트", prog: "rock-minor", style: "rock", voicing: "power", pattern: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map(b => ({ b, d: 0.4, acc: b % 1 === 0 ? 1 : 0 })), tip: "i–♭VII–♭VI–♭VII 파워 코드, 다운 피킹으로 고르게" },
  "metal-gallop": { genre: "metal", name: "메탈 갤럽", prog: "metal-aeolian", style: "metal", voicing: "power", compInst: "guitar", pattern: [0, 1, 2, 3].flatMap(b => [{ b, d: 0.4, acc: 1 }, { b: b + 0.5, d: 0.2 }, { b: b + 0.75, d: 0.2 }]), tip: "8분 + 16분 둘(다다닥) 갤럽, 팜뮤트로 짧게. 다운·다운·업 또는 전부 다운" },
  // v2.17.0 레슨 과제: Cheek To Cheek 컴핑 — 선생님 메모 "짧게(스타카토) 치고 넘어가야 그루브가 산다", 코드가 2박마다 바뀌어 2박마다 찰스턴
  "jazz-cheek": { genre: "jazz", name: "Cheek To Cheek (레슨)", prog: "cheek-to-cheek", style: "swing", voicing: "shell", pattern: [{ b: 0, d: 0.28, acc: 1 }, { b: 1.5, d: 0.2 }, { b: 2, d: 0.28, acc: 1 }, { b: 3.5, d: 0.2 }], tip: "레슨 메모: 스타카토처럼 짧게 끊고 넘어가야 그루브가 삶. 1·3박 짧게, 2·4박 앞 8분(&)에서 미리 다음 코드를 짧게" },
};
export const COMP_GENRE_ORDER = BACKING_GENRES.map(g => g.id);
// 장르 안에서 컴핑에 쓰는 진행(한 마디에 코드 하나인 진행만)
export function compProgs(genreId) {
  const g = BACKING_GENRES.find(x => x.id === genreId);
  return g ? g.progs.filter(id => PROGRESSIONS[id]) : [];   // v2.17.0 한 마디 두 코드도 코드마다 운지를 골라 침
}

// 진행 코드 종류 → 운지 엔진 코드 종류
const TYPE = { "": "maj", m: "m", "7": "7", maj7: "maj7", m7: "m7", "ø7": "m7b5", "7♭9": "7", "6": "6", o7: "dim7", "7♯11": "7" };

function candidates(rootPc, quality, kind) {
  const t = TYPE[quality] || "maj";
  const triadT = ["m", "m7", "m7b5"].includes(t) ? "m" : "maj";
  let list = [];
  if (kind === "power") list = powerVoicings(rootPc);
  else if (kind === "ninth") list = t === "7" ? [...tensionVoicings(rootPc, "9"), ...barreVoicings(rootPc, "7")] : t === "m7" || t === "m" ? [...tensionVoicings(rootPc, "m9"), ...barreVoicings(rootPc, "m7")] : t === "maj7" ? [...tensionVoicings(rootPc, "maj9"), ...barreVoicings(rootPc, "maj7")] : barreVoicings(rootPc, t);
  else if (kind === "shell" && t === "dim7") list = dropVoicings(rootPc, "dim7", { drop: 2 });   // 디미니시드7은 쉘(3·7) 대신 Drop 2
  else if (kind === "shell" && t === "6") list = shellVoicings(rootPc, "6");
  else if (kind === "shell") list = ["maj7", "7", "m7", "m7b5"].includes(t) ? shellVoicings(rootPc, t) : shellVoicings(rootPc, t === "m" ? "m7" : "maj7");
  else if (kind === "drop2") list = dropVoicings(rootPc, ["maj7", "7", "m7", "m7b5"].includes(t) ? t : t === "m" ? "m7" : "maj7", { drop: 2 });
  else if (kind === "triad-high") list = closeTriads(rootPc, triadT).filter(v => v.notes.every(n => n.s <= 3));
  else list = [...openVoicingsOf(rootPc, ["maj", "m", "7", "m7", "maj7"].includes(t) ? t : triadT), ...barreVoicings(rootPc, ["maj", "m", "7", "m7", "maj7"].includes(t) ? t : triadT)];
  return list.filter(v => v.notes.length >= 2 && isPlayable(v.frets) && Math.max(...v.notes.map(n => n.f)) <= 12);
}
const center = v => { const fr = v.notes.map(n => n.f).filter(f => f > 0); return fr.length ? (Math.min(...fr) + Math.max(...fr)) / 2 : 1.5; };

// 진행 전체 운지: 앞 코드와 손 위치가 가까운 운지를 고름(시작은 3~8프렛 근처)
export function progVoicings(progId, key, kind) {
  // 한 마디 두 코드("iim7|V7")는 코드마다 운지(segs), bars[i]는 첫 코드 기준 + 이름은 "Dm7 / G7"
  const seg = tok => { const c = parseRoman(tok); return { tok, rootPc: mod(key + c.root), quality: c.quality, name: chordName(key, tok) }; };
  const flat = [];
  const bars = PROGRESSIONS[progId].bars.map((tok, i) => { const segs = tok.split("|").map(seg); segs.forEach((x, k) => flat.push({ ...x, bar: i, k })); return { ...segs[0], tok, segs, name: segs.map(x => x.name).join(" / ") }; });
  let hand = kind === "open" ? 2 : 5.5;
  const out = [];
  const cache = new Map();
  const segV = bars.map(() => []);
  for (const b of flat) {
    if (cache.has(b.name)) { segV[b.bar][b.k] = cache.get(b.name); continue; }
    const list = candidates(b.rootPc, b.quality, kind);
    const pick = list.sort((x, y) => Math.abs(center(x) - hand) - Math.abs(center(y) - hand))[0] || null;
    if (pick) hand = center(pick);
    cache.set(b.name, pick);
    segV[b.bar][b.k] = pick;
  }
  return { bars, voicings: segV.map(v => v[0]), segVoicings: segV };
}
export function compVoicings(genreId, key) {
  const g = GENRES[genreId];
  return progVoicings(g.prog, key, g.voicing);
}
