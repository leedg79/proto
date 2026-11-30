// 장르·기타리스트별 릭 (v2.10.0 자리 마련)
// 사용자가 구한 악보를 Claude가 아래 형식으로 옮겨 GENRE_LICK_ROWS에 한 줄씩 넣으면 메뉴에 바로 나타남
//
// ── 장르·기타리스트 추가 ──
//  GENRES의 players에 { id, name, short } 를 넣음(id는 영문 소문자·숫자·하이픈, 한 장르 안에서 겹치지 않게)
//
// ── 릭 한 줄 형식 ──
//  [번호, 장르 id, 기타리스트 id, 난이도(참고용 · v2.11.0부터 앱이 절대 기준으로 자동 계산), 스케일, 기준 키(pc), 용도, 리듬 느낌, 음 목록, 코드(선택), 이름(선택), 메모(선택)]
//  번호   : 장르·기타리스트 약자 + 일련번호 예) "SRV-01"  (전체 릭에서 겹치면 안 됨)
//  스케일 : minor-penta, major-penta, blues, mixed-blues, major, natural-minor, harmonic-minor, dorian, mixolydian, lydian, phrygian, altered 등
//  기준 키: 0=C 1=C# 2=D 3=Eb 4=E 5=F 6=F# 7=G 8=Ab 9=A 10=Bb 11=B
//  용도   : f 필인, i 인트로, c 클라이맥스, t 턴어라운드, e 엔딩, l 라인, r 리프, a 아르페지오
//  리듬   : straight, shuffle, triplet
//  음 목록·코드: 기본 릭(lick-data.js)과 같은 표기 — "줄-프렛:길이기법" 공백 구분, 동시음 "2-8+1-8", 쉼표 "-:q"
//    길이 w h q. q e. e s t(8분 셋잇단) · 기법 b1 b2 b3 r h p sl ~ c(경과음)
//  장르 릭은 4마디까지, 프렛 0~24까지 받음
//  메모   : 출처·참고(화면에는 작게 표시)

export const GENRES = [
  { id: "blues", name: "블루스", players: [
    { id: "srv", name: "Stevie Ray Vaughan", short: "SRV" },
    { id: "bbking", name: "B.B. King", short: "B.B. King" },
    { id: "freddieking", name: "Freddie King", short: "Freddie King" },
    { id: "clapton", name: "Eric Clapton", short: "Clapton" },
    { id: "mayer", name: "John Mayer", short: "John Mayer" }
  ] },
  { id: "neosoul", name: "네오소울", players: [
    { id: "soejima", name: "Toshiki Soejima", short: "Soejima" },
    { id: "sharkey", name: "Isaiah Sharkey", short: "Sharkey" },
    { id: "asato", name: "Mateus Asato", short: "Asato" },
    { id: "misch", name: "Tom Misch", short: "Tom Misch" },
    { id: "faye", name: "Melanie Faye", short: "Melanie Faye" }
  ] },
  { id: "rnb", name: "R&B", players: [
    { id: "mayfield", name: "Curtis Mayfield", short: "Mayfield" },
    { id: "cropper", name: "Steve Cropper", short: "Cropper" },
    { id: "dupree", name: "Cornell Dupree", short: "Dupree" },
    { id: "prince", name: "Prince", short: "Prince" }
  ] },
  { id: "pop", name: "팝", players: [
    { id: "knopfler", name: "Mark Knopfler", short: "Knopfler" },
    { id: "edge", name: "The Edge", short: "The Edge" },
    { id: "summers", name: "Andy Summers", short: "Summers" },
    { id: "harrison", name: "George Harrison", short: "Harrison" }
  ] },
  { id: "funk", name: "펑크", players: [
    { id: "rodgers", name: "Nile Rodgers", short: "Nile Rodgers" },
    { id: "nolen", name: "Jimmy Nolen", short: "Jimmy Nolen" },
    { id: "wong", name: "Cory Wong", short: "Cory Wong" },
    { id: "lettieri", name: "Mark Lettieri", short: "Lettieri" }
  ] },
  { id: "rock", name: "록", players: [
    { id: "hendrix", name: "Jimi Hendrix", short: "Hendrix" },
    { id: "page", name: "Jimmy Page", short: "Jimmy Page" },
    { id: "gilmour", name: "David Gilmour", short: "Gilmour" },
    { id: "slash", name: "Slash", short: "Slash" },
    { id: "evh", name: "Eddie Van Halen", short: "EVH" }
  ] },
  { id: "metal", name: "메탈", players: [
    { id: "iommi", name: "Tony Iommi", short: "Iommi" },
    { id: "rhoads", name: "Randy Rhoads", short: "Rhoads" },
    { id: "hammett", name: "Kirk Hammett", short: "Hammett" },
    { id: "dimebag", name: "Dimebag Darrell", short: "Dimebag" },
    { id: "petrucci", name: "John Petrucci", short: "Petrucci" }
  ] },
  { id: "jazz", name: "재즈", players: [
    { id: "wes", name: "Wes Montgomery", short: "Wes" },
    { id: "pass", name: "Joe Pass", short: "Joe Pass" },
    { id: "martino", name: "Pat Martino", short: "Martino" },
    { id: "green", name: "Grant Green", short: "Grant Green" },
    { id: "benson", name: "George Benson", short: "Benson" }
  ] }
];

export const DIFF_NAMES = { 1: "초급", 2: "중급", 3: "고급" };

// 릭 (악보를 받는 대로 추가)
//  기법 추가(v2.10.1): g-1 = 한 프렛 아래에서 꾸밈음 슬라이드, k-2 = 두 프렛 아래 꾸밈음에서 해머(k2 = 위에서 풀), bq = ¼ 벤딩
//  길이 추가: x = 16분 셋잇단, u = 4분 셋잇단(12/8의 4분음표), y = 1틱(12/8 16분 셋잇단 근사), "t+h" = 이어지는 긴 음
//  12/8 블루스는 12/8 한 박(점4분)을 4분음표 한 박으로 옮겨 셋잇단 느낌(triplet)으로 둠
export const GENRE_LICK_ROWS = [
  // ── 블루스 · Stevie Ray Vaughan (2026-11-28 사용자 제공 악보 16개) ──
  ["SRV-01", "blues", "srv", 1, "mixed-blues", 4, "r", "straight", "2-3+3-4:q~g-1 2-3+3-4:q~ 2-3+3-4:q~ 2-3+3-4:q~ 2-5+3-6:q~g-1 2-5+3-6:q~ 2-5+3-6:q~ 2-5+3-6:q~ 2-8+3-9:q~g-1 2-8+3-9:q~ 2-8+3-9:q~ 2-8+3-9:q~ 2-8+3-9:q~ 2-8+3-9:q~ 2-8+3-9:q~ 2-8+3-9:q~", "", "2·3번 줄 더블 스톱 슬라이드", ""],
  ["SRV-02", "blues", "srv", 2, "mixolydian", 4, "r", "triplet", "1-11+2-11+3-12:tc 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t 1-12+2-12+3-13:e 1-12+2-12+3-13:e 1-12+2-12+3-13:t 1-10+2-10+3-11:tsl 1-10+2-10+3-11:t 1-10+2-10+3-11:e 1-10+2-10+3-11:e 1-10+2-10+3-11:t 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-12+2-12+3-13:t 1-11+2-11+3-12:tc 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t 1-12+2-12+3-13:e 1-12+2-12+3-13:e 1-12+2-12+3-13:t 1-10+2-10+3-11:tsl 1-10+2-10+3-11:t 1-10+2-10+3-11:e 1-10+2-10+3-11:e 1-11+2-11+3-12:tc 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t 1-11+2-11+3-12:tc 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t 1-11+2-11+3-12:tc 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t 1-11+2-11+3-12:tc 1-12+2-12+3-13:tsl 1-12+2-12+3-13:t", "", "트라이어드 셋잇단 (E–D)", ""],
  ["SRV-03", "blues", "srv", 2, "mixed-blues", 4, "l", "straight", "1-15:ebq 1-15:ebq 1-12:x 2-15:x 2-12:x 3-14:eg1 3-12:x 4-14:x 4-12:x 4-14:q~", "", "¼ 벤딩·16분 셋잇단 하강", ""],
  ["SRV-04", "blues", "srv", 3, "mixed-blues", 4, "l", "triplet", "-:e 3-6:eg-2 2-5:t 3-6:t 2-5:t 1-7:t 1-6:t 1-5:t 1-3:tbq 1-0:t 2-3:tbq 1-0:t 2-3:tbq 2-0:t 3-2:tg1 3-0:tp 4-2:t 3-0:t 3-1:th 1-0+2-0:t 4-2:t 4-0:tp 5-2:t 4-0:t 5-2:t 5-1:t 5-0:s 5-1:xh 5-0:xp 6-3:x 6-0:e+e.p -:q", "", "오픈 포지션 셋잇단 하강", ""],
  ["SRV-05", "blues", "srv", 3, "mixed-blues", 4, "l", "triplet", "-:h -:q -:e 3-7:e 3-8:thc 2-7:t 1-7:t 1-9:t 1-8:tpc 1-7:tp 2-10:e.b2 1-7:s 2-10:t 2-7:tp 3-9:t 3-6:tsl 2-5:t 1-5:t 1-7:t 1-6:tp 1-5:tp 2-8:tb2 1-5:t 2-8:t 3-2:tg5 3-0:tp 4-2:t 3-0:t 3-1:th 1-0+2-0:t -:h -:q", "", "포지션 이동 셋잇단 라인", ""],
  ["SRV-06", "blues", "srv", 2, "mixed-blues", 4, "t", "triplet", "-:q 3-4:tg-2 2-3:t 1-0:t 1-4:tg-2 1-0:t 2-0:t 3-2:tg1 3-0:tp 4-2:t 3-0:t 3-1:th 5-0:t 5-1:t 5-2:th 4-1+3-2:t+h~c", "", "오픈 포지션 턴어라운드 → B7", ""],
  ["SRV-07", "blues", "srv", 2, "mixed-blues", 4, "c", "triplet", "-:h -:q -:e 3-12:e 3-14:tb2 2-12:t 1-12:t 2-15:tb2 1-12:t 2-12:t 2-15:tb2 1-12:t 2-12:t 1-15:tb1 1-12:t 2-12:t 2-15:tb2 1-12:t 2-12:t 1-15:tb1 1-12:t 2-12:t 3-14:tg1 3-12:tp 4-14:t 2-12+3-12:q~", "", "12프렛 벤딩 셋잇단 A", "끝 화음은 원본에서 3번 줄 12·13 트릴(여기서는 비브라토)"],
  ["SRV-08", "blues", "srv", 2, "mixed-blues", 4, "c", "triplet", "-:h -:q -:e 3-12:e 3-14:tb2 2-12:t 1-12:t 2-15:tb2 1-12:t 2-12:t 2-15:tb2 1-12:t 2-12:t 1-15:tb1 1-12:t 2-12:t 1-15:tb1 1-12:t 2-12:t 1-15:tb1 1-12:t 2-12:t 1-15:tb1 1-12:t 2-12:t 1-15:qb1", "", "12프렛 벤딩 셋잇단 B", ""],
  ["SRV-09", "blues", "srv", 3, "mixed-blues", 4, "c", "straight", "1-17:eb2 1-17:er 1-15:s 1-16:sb1 1-16:er 2-17:q~ 2-17:q 1-15:s 2-17:x 2-15:xp 2-12:xsl 3-14:s 1-12:t 2-15:t 2-12:t 3-14:t 2-12:t 3-14+2-15:tb1c 3-14:tr 3-12:t 4-14:t 3-12:t 3-13:th 1-12+2-12:t -:h -:q", "", "하이 포지션 벤딩·릴리스", "원본의 프리벤드 ½·벤딩 후 릴리스는 벤딩과 릴리스 두 음으로 나눠 표기"],
  ["SRV-10", "blues", "srv", 3, "mixed-blues", 4, "l", "triplet", "-:h -:e 3-12:e 3-14:tb2 2-12:t 1-12:t 2-15:eb2 1-14:qk-2 1-14:ek-2 1-12:e 1-12:ek2 2-15:t 3-14:t 2-12:t 3-15:t 3-14:tsl 3-12:t 4-14:t 3-12:t 3-14:t 2-12:t 3-14:tg1 3-12:t 3-14+2-12:uk-2 3-12:t 4-14:q 3-3:t 3-4:tsl 2-3:t 1-0:u 2-3:t 3-2:tg1 3-0:tp 4-2:t 3-0:t 3-1:th 5-0:t 5-1:t 5-2:th 4-1+3-2:t+h~c", "", "12프렛에서 오픈으로 내려오는 5마디 라인", "2마디 리듬은 원본 악보를 4박에 맞춰 조금 단순화"],
  ["SRV-11", "blues", "srv", 1, "mixed-blues", 7, "f", "triplet", "1-8:qb2 1-6:x 2-8:x+t 1-6:t+qb1", "", "12/8 벤딩 필인 A", "원본 12/8 슬로 블루스 조각 · 12/8 한 박을 4분음표 한 박으로 옮김(16분 셋잇단은 근사)"],
  ["SRV-12", "blues", "srv", 3, "mixed-blues", 7, "f", "triplet", "-:e 1-3:x 2-6:x 2-3:xp 3-6:x 3-5:ysl 3-3:yp 4-5:x 3-3:x 3-5:tb2 1-3:x 3-3:q", "", "12/8 16분 하강 필인", "원본 12/8 슬로 블루스 조각 · 12/8 한 박을 4분음표 한 박으로 옮김(16분 셋잇단은 근사)"],
  ["SRV-13", "blues", "srv", 1, "mixed-blues", 7, "f", "triplet", "-:x 3-9:x 2-8:x 1-6:eb1 2-8:q", "", "12/8 짧은 필인", "원본 12/8 슬로 블루스 조각 · 12/8 한 박을 4분음표 한 박으로 옮김(16분 셋잇단은 근사)"],
  ["SRV-14", "blues", "srv", 2, "mixed-blues", 7, "f", "triplet", "2-15:xg-2 1-15:x 2-15:x 2-18:eb2 3-17:xb2c 3-17:xr 3-15:tp 6-18:t", "", "12/8 하이 포지션 벤딩 필인", "원본 12/8 슬로 블루스 조각 · 12/8 한 박을 4분음표 한 박으로 옮김(16분 셋잇단은 근사)"],
  ["SRV-15", "blues", "srv", 2, "mixed-blues", 7, "f", "triplet", "2-3:x 2-6:x 1-3:x 1-5:eh 1-4:yc 1-3:yp 2-6:x", "", "12/8 해머·풀 필인", "원본 12/8 슬로 블루스 조각 · 12/8 한 박을 4분음표 한 박으로 옮김(16분 셋잇단은 근사)"],
  ["SRV-16", "blues", "srv", 1, "mixed-blues", 7, "f", "triplet", "2-3:x 1-3:x 2-8:qg-2", "", "12/8 슬라이드 필인", "원본 12/8 슬로 블루스 조각 · 12/8 한 박을 4분음표 한 박으로 옮김(16분 셋잇단은 근사)"],
  ["SRV-17", "blues", "srv", 2, "mixed-blues", 9, "i", "triplet", "-:h -:q 3-7:tbq 2-5:t 1-5:t 2-8:h+ub2~ -:t -:u 2-5:tk-1 1-5:u 3-7:u 3-8:xh 3-7:xp 3-5:tp 4-7:u 4-5:t 4-7:q", "A7:0:9:mixed-blues", "오프닝 픽업 → 풀 벤딩 → 해머·풀 하강", "원본 12/8 A 셔플 솔로 1~3마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-18", "blues", "srv", 2, "mixed-blues", 9, "l", "triplet", "2-5+3-5:u 4-7:t 2-5+3-5:x 2-7+3-7:xh 2-5+3-5:u+qbq -:u 5-7:t 4-5:u 4-7:t 4-5:u 4-7:u+u 5-7:qX", "A7:0:9:mixed-blues", "2·3번 줄 더블 스톱 해머 → 4번 줄 응답·레이크", "원본 12/8 A 셔플 솔로 4~5마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-19", "blues", "srv", 2, "mixed-blues", 9, "l", "triplet", "-:q 3-7:tbq 2-5:t 1-5:t 2-8:ubq 1-5:t -:u 3-7:tbq 3-7:t 2-5:t 1-5:t 2-8:tbq 1-5:t 2-10:t+ug-2 -:t 2-10:ug-2 1-8:t", "D7:0:2:mixed-blues", "D7 ¼ 벤딩 셋잇단 · 마디 넘는 벤딩", "원본 12/8 A 셔플 솔로 6~7마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-20", "blues", "srv", 2, "mixed-blues", 9, "c", "triplet", "1-10:ub2 1-10:ub2 1-10:ub2 1-10:u+ub2 1-8:t 1-10:t 1-10:ubq 1-10:tb2 1-9:ub1 1-8:t 2-10:q 2-10:u 3-9:tg-2 1-8:t 2-10:x 2-8:xp 3-9:t 2-10:t 2-8:t 3-9:t 3-7:tsl 3-5:t 4-7:t 3-7:t 4-7:t 3-5:t", "A7:0:9:mixed-blues E7:96:4:mixed-blues", "1번 줄 10프렛 반복 풀 벤딩 → E7 셋잇단 하강", "원본 12/8 A 셔플 솔로 8~10마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-21", "blues", "srv", 2, "mixed-blues", 9, "t", "triplet", "3-7:tbq 2-5:t 1-5:t 2-8:t 3-7:t 2-5:t 3-7:tb1 3-7:x 3-5:xp 4-7:t 4-7:q 3-9:ug-2 2-8:t 3-7:u 3-5:t 3-7:u 3-5:tbq 4-7:u 5-7:t 4-5:ubq 5-7:t 4-5:ubq 5-7:u+u 5-7:qX", "D7:0:2:mixed-blues A7:48:9:mixed-blues E7:96:4:mixed-blues", "D7–A7–E7 턴어라운드 · 레이크 마무리", "원본 12/8 A 셔플 솔로 11~13마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-22", "blues", "srv", 2, "mixed-blues", 9, "r", "triplet", "2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 3-7:tg2 3-5:t 4-7:t 2-5+3-7:uk-2 2-5+3-7:uk-2 3-5:t 4-7:t 4-7:q 5-7:qX", "A7:0:9:mixed-blues", "8·9 더블 스톱 슬라이드와 해머 응답", "원본 12/8 A 셔플 솔로 14~15마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-23", "blues", "srv", 2, "mixed-blues", 9, "r", "triplet", "2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 2-10+3-11:tg-1 2-10+3-11:t 2-10+3-11:t 2-10+3-11:tg-1 2-10+3-11:t 2-10+3-11:t 2-10+3-11:tg-1 2-10+3-11:t 2-10+3-11:t 2-10+3-11:tg-1 2-10+3-11:t 2-10+3-11:t 2-13+3-14:tg-1 2-13+3-14:t 2-13+3-14:t 2-13+3-14:tg-1 2-13+3-14:t 2-13+3-14:t 2-13+3-14:tg-1 2-13+3-14:t 2-13+3-14:t 2-13+3-14:tg-1 2-13+3-14:t 2-13+3-14:t", "A7:0:9:mixed-blues D7:96:2:mixed-blues", "더블 스톱 슬라이드 상승 (8·9 → 10·11 → 13·14)", "원본 12/8 A 셔플 솔로 16~18마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-24", "blues", "srv", 2, "mixed-blues", 9, "c", "triplet", "2-13:tbq 1-12:t 1-14:t 2-13:tbq 1-12:t 1-14:t 2-13:tbq 1-12:t 1-14:t 2-13:tbq 1-12:t 1-14:t 1-17:u+u~ 1-15:t 2-17:t 2-15:tb1 2-15:x 2-13:xp 3-14:t 3-14:q 2-15:ub2 1-15+2-15:u 2-15:t 2-13:t 3-14:q 3-14:u 4-14:tg-2", "D7:0:2:mixed-blues A7:48:9:mixed-blues", "13프렛 ¼ 벤딩 반복 → 17프렛 비브라토 → 풀 벤딩", "원본 12/8 A 셔플 솔로 19~21마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-25", "blues", "srv", 2, "mixed-blues", 9, "l", "triplet", "2-13:t 3-14:x 3-12:xp 4-14:t 3-14:t 3-12:t 4-14:t 4-12:tsl 4-10:t 5-12:t 4-12:t 5-12:t 4-10:t 4-14:tg-2 3-12:t 3-14:t 4-12:t 4-10:t 5-12:t 4-12:uk-2 4-12:uk-2 4-10:t 5-12:t 5-12:u 5-7:tsl 3-5:t 4-7:x 4-5:xp 5-7:t 4-7:t 4-5:t 5-7:t 5-5:x 5-6:xh 5-5:xp 6-8:e 5-5:t 6-8:t 6-5:t 4-7:u 4-7:u+u 5-7:uX 4-7:t", "E7:0:4:mixed-blues D7:48:2:mixed-blues A7:96:9:mixed-blues E7:144:4:mixed-blues", "12포지션 마이너 펜타 하강 → 저음 줄 마무리", "원본 12/8 A 셔플 솔로 22~25마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-26", "blues", "srv", 2, "mixed-blues", 9, "r", "triplet", "2-5+3-6:uk-1 4-7:t 2-7+3-7:u 4-7:t 2-5+3-6:uk-1 4-7:t 2-7+3-7:u 4-7:t 2-8+3-9:qg-1 2-7+3-7:u 2-5+3-6:u+uk-1 3-7:u 4-7:t 2-5+3-6:tk-1 4-7:t 2-7+3-7:t 4-7:t 2-5+3-6:tk-1 4-7:t 2-7+3-7:t 4-7:t 2-5+3-6:tk-1 4-7:t 2-7+3-7:t 4-7:t 2-8+3-9:tg-1 2-8+3-9:t 2-8+3-9:t 3-7:t 3-5:t 4-7:t 4-7:q 4-7:q", "A7:0:9:mixed-blues", "A7 더블 스톱 해머 리프 (♭3→3)", "원본 12/8 A 셔플 솔로 26~29마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-27", "blues", "srv", 2, "mixed-blues", 9, "c", "triplet", "1-8:h+ub3 -:t 1-8:ub2 1-8:tbq 1-8:qbq 1-5:t 1-8:t 1-5:u+u 1-5:u 2-5:t", "D7:0:2:mixed-blues", "1½ 벤딩 · 벤딩 유지하며 마디 넘기", "원본 12/8 A 셔플 솔로 30~31마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-28", "blues", "srv", 2, "mixed-blues", 9, "l", "triplet", "1-8:tbq 1-5:t 2-5:t 1-8:tbq 1-5:t 2-5:t 1-8:tbq 1-5:t 2-5:t 1-5:t 2-8:t 2-5:t 3-7:tb1 3-7:x 3-5:xp 4-7:t 3-7:t 4-7:t 3-5:t 3-7:tbq 2-5:t 1-5:t 3-7:tb1 3-7:x 3-5:xp 4-7:t 4-7:q 3-6:tg-2 2-5:t 2-7:t 2-5:q 2-7:tg-2 1-5:t 1-7:t", "A7:0:9:mixed-blues E7:96:4:mixed-blues", "1번 줄 ¼ 벤딩 셋잇단 → 3번 줄 벤딩 → E7", "원본 12/8 A 셔플 솔로 32~34마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["SRV-29", "blues", "srv", 2, "mixed-blues", 9, "e", "triplet", "1-5:u 2-14:ug-2 1-12:t 1-14:t 2-12:u 2-10:u 2-10:u 1-7+2-7:ug2 1-7+2-7:ug2 1-7+2-7:ug2 1-7+2-7:ug2 3-5:t 4-7:u 5-7:t 4-5:ubq 5-7:t 4-5:ubq 5-7:u+u -:u -:t", "D7:0:2:mixed-blues A7:48:9:mixed-blues", "포지션 점프 → 더블 스톱 슬라이드 다운 → 엔딩", "원본 12/8 A 셔플 솔로 35~37마디 · 12/8 한 박을 4분음표 한 박으로 옮김"],
  ["JM-01", "blues", "mayer", 2, "major", 8, "l", "straight", "6-4:e. 6-4:s 3-5+2-4+4-5:s 3-6:sh 3-5:s 4-6:s 5-6:s 5-8:s 5-10:xsl 3-8+4-8:x 2-9+3-10:x 2-11+3-12:sg-2 2-9+3-10:ssl 2-8+3-8:sp 4-10:s 5-8:e. 4-10:s 2-9+3-8:s 2-8:s 3-10:s 4-10:s 5-9:s 5-11:ssl 5-13:s 3-11+4-11:s 5-4:s 5-6:ssl 5-8:s 3-6+4-6:s 6-4:e 6-6:s 6-8:ssl 4-6+5-6:h+q", "Ab:0:8:major Eb:24:3:mixolydian Fm7:48:5:natural-minor Gb:72:6:major Db:84:1:lydian Ab:96:8:major", "코드 사이를 잇는 3·6도 더블 스톱 라인", "원본 John Mayer 레슨 악보 · 3박 셋잇단 더블 스톱은 16분 셋잇단으로"],
  ["JM-02", "blues", "mayer", 2, "major", 8, "r", "straight", "1-4+2-4+3-5+4-6+5-6+6-4:e. 1-4+2-4+3-5:s 1-8+3-8:tg-2 1-6+3-6:t 1-4+3-5:t 5-6:e 5-8:s 5-10:ssl 3-8+4-10:sk-2 3-8+4-8:s 5-8:sg2 5-6:s 5-8:e. 4-10:s 2-9:x 2-11:xh 2-9:yp 3-8:y 4-10:s 5-8:s 5-4:esl 5-6:s 5-8:ssl 3-6+4-8:sk-2 3-6+4-6:s 5-8:s 5-6:ssl", "Ab:0:8:major Eb:24:3:mixolydian Fm7:48:5:natural-minor Db:72:1:lydian", "리듬 기타 사이 채움 (코드 + 6도 + 베이스 라인)", "원본 John Mayer 레슨 악보 (Rhythm guitar playing) · 32분음표 해머·풀은 16분 셋잇단 근사"],
  ["JM-03", "blues", "mayer", 3, "major", 9, "c", "straight", "-:h -:e 4-9:e 3-7:s 3-9:eb2 3-14:sT 3-13:eTsl 3-11:sp 3-9:s+q -:h", "Bm7:0:11:dorian E7:48:4:mixolydian", "풀 벤딩 → 태핑 슬라이드 → 풀오프", "원본 John Mayer 레슨 악보 (Bending and tapping) · 원본은 9프렛 풀 벤딩을 유지한 채 태핑, 앱은 오선의 소리 나는 음 높이 프렛으로 표기"],
  ["JM-04", "blues", "mayer", 2, "blues", 2, "l", "straight", "-:h -:e 3-12:sb2 2-10:s 2-13:s 2-10:s 3-12:sb1 3-12:s 3-10:q~ 4-12:x 4-10:xp 5-12:x -:e -:h", "Dm7:0:2:dorian", "Dm7 펜타토닉 꾸밈 벤딩 → 비브라토", "원본 John Mayer 레슨 악보 (Pentatonic lick) · 꾸밈음 벤딩은 앞 프렛에서 벤딩으로 표기"],
  ["JM-05", "blues", "mayer", 3, "major", 8, "l", "straight", "-:e 1-16+2-18:eg-5 1-16+2-16:e 2-16:s 3-18:s 2-16+3-17:sg-2 2-16+3-15:e. -:e 1-4+2-6:ek-2 1-4+2-4:e 2-4:s 3-6:s 2-4+3-5:sg-2 2-4+3-3:e. -:q 3-5:sk-2 2-4:s 3-3:sk2 3-1:s 3-1:h -:h", "Ab:0:8:major", "옥타브 점프 · 16프렛 6도 → 4프렛으로 같은 모양", "원본 John Mayer 레슨 악보 (Jumping octaves)"],
  ["JM-06", "blues", "mayer", 2, "minor-penta", 9, "c", "straight", "-:h -:q -:e 1-13:e+eb2c 1-10:s 1-12:s 1-10:x 1-12:xh 1-10:yp 2-13:y 2-10:s 3-12:s 2-10:e 2-13:eb2 -:q", "Am7:0:9:dorian", "1·2번 줄 꾸밈 풀 벤딩", "원본 John Mayer 레슨 악보 (Blues bends) · 꾸밈음 벤딩은 앞 프렛에서 벤딩으로 표기 · 32분음표는 16분 셋잇단 근사"],
  ["JM-07", "blues", "mayer", 2, "mixed-blues", 9, "c", "straight", "6-5:e 3-5+4-4:s 3-6+4-5:ssl 3-5+4-5:sX 3-5+4-5:sX 3-7:sb1 3-7:sr 3-5:q+e 4-5:s 5-7:s 5-5:s 5-3:s 6-5:s 6-3:s 4-7:qk-2 -:h", "A7:0:9:mixolydian", "♭3→3 더블 스톱 · 데드 노트 → ½ 벤딩·릴리스", "원본 John Mayer 레슨 악보 (Pentatonic bends) · 꾸밈음 벤딩은 앞 프렛에서 벤딩으로 표기"],
  ["JM-08", "blues", "mayer", 2, "minor-penta", 9, "f", "straight", "1-10:eb2 1-10:eb2 -:q -:e 2-10:s 2-10:s 1-8:e 1-10:eb2 1-9:e.b1c 1-8:s 2-10:q -:h", "Am7:0:9:dorian", "Albert King식 꾸밈 벤딩 (SRV 영향)", "원본 John Mayer 레슨 악보 (Inspired by SRV / Albert King) · 꾸밈음 벤딩은 앞 프렛에서 벤딩으로 표기"],
  ["JM-09", "blues", "mayer", 3, "mixed-blues", 4, "l", "straight", "6-12:e 2-14+3-14+4-14:s 3-13+2-12+4-12:s+sk-1 3-12:yX 4-12:xX 5-12:sk2 5-10:s 5-12:e 5-12:e 5-10:ebq 6-12:s 6-10:s 6-12:e 2-14+3-14+4-14:s 3-13+2-12+4-12:s+ek-1 3-9:e 4-12:yX 3-12:yX 2-15:s+y 2-14:esl 2-12:s 3-12:e.", "E7:0:4:mixolydian", "E7 코드 해머 → 레이크 → 하강 (버전 1)", "원본 John Mayer 레슨 악보 (Inspired by 'I Don't Need No Doctor' live) · 레이크는 데드 노트 두 개로"],
  ["JM-09b", "blues", "mayer", 3, "mixed-blues", 4, "l", "straight", "6-12:e 2-14+3-14+4-14:s 3-13+2-12+4-12:s+sk-1 3-12:yX 4-12:xX 5-12:sk2 5-10:s 5-12:e 5-12:e 5-10:ebq 6-12:s 6-10:s 6-12:e 2-14+3-14+4-14:s 3-13+2-12+4-12:s+sk-1 2-12:yX 3-12:xX 3-14:eb2 2-12:s 2-15:s 3-14:sb1 3-14:s 3-12:q", "E7:0:4:mixolydian", "E7 코드 해머 → 레이크 → 풀 벤딩 (버전 2)", "원본 John Mayer 레슨 악보 (Inspired by 'I Don't Need No Doctor' live) · 레이크는 데드 노트 두 개로 · 꾸밈음 벤딩은 앞 프렛에서 벤딩으로 표기"],
  ["JM-10", "blues", "mayer", 1, "major-penta", 0, "f", "straight", "5-3:e 5-5:s 5-7:ssl 3-5+4-7:sk-2 3-5+4-5:s 5-5:sk2 5-3:s+h", "C:0:0:major", "C 코드 꾸밈 (해머 더블 스톱)", "원본 John Mayer 레슨 악보 (Embellishing chords)"],
  ["SJ-01", "neosoul", "soejima", 3, "natural-minor", 9, "i", "straight", "-:h -:q 2-8:s 2-10:s 1-8:s 1-10:s 1-10+2-10+3-10+4-10:s 1-12:e.+hh 1-10:sg1 1-8:sp 1-10:e", "Dm7:48:2:dorian", "픽업 상행 → Dm7 긁기 해머", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · Dm7 긁기(레이크)는 화음으로 재생"],
  ["SJ-02", "neosoul", "soejima", 2, "minor-penta", 9, "r", "straight", "-:e 1-8+2-8:s 1-10+2-10:ssl 1-8+2-8:ssl -:s 2-8+3-7:s 2-10+3-9:ssl 2-8+3-7:ssl -:s 3-5+4-5:s 3-7+4-7:ssl 3-5+4-5:esl -:e", "", "4도 더블스톱 슬라이드 하강", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔"],
  ["SJ-03", "neosoul", "soejima", 2, "natural-minor", 9, "l", "straight", "-:q 4-5:s 4-7:s 3-5:s 4-7:s 3-9:ek-2 3-10:s 3-9:ek-2 3-7:sg1 3-5:sp 4-7:s 2-8:s 3-7:s 3-9:esl -:h -:q", "", "꾸밈 해머 E·F 라인", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 스타카토는 소리에 반영 안 함"],
  ["SJ-04", "neosoul", "soejima", 2, "natural-minor", 9, "l", "straight", "-:q 4-5:s 4-7:s 3-5:s 4-7:s 4-9:ek-2 4-10:s 4-9:ek-2 4-7:sg1 4-5:sp 5-7:s", "", "한 줄 아래 변형 (B·C)", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔"],
  ["SJ-05", "neosoul", "soejima", 2, "natural-minor", 9, "r", "straight", "3-5:s 3-5:s 4-7:s -:s 3-5:s -:s 4-7:s -:s 2-6+3-7:s 2-8+3-9:e.sl -:q", "", "팜뮤트 리듬 + 더블스톱 슬라이드", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 팜뮤트(P.M.)는 소리에 반영 안 함"],
  ["SJ-06", "neosoul", "soejima", 2, "natural-minor", 9, "a", "straight", "2-8+3-9+4-10+5-8:s 2-10:sh 1-8:s -:s 1-10+2-10+3-10+4-10:s 1-12:e.+hh", "FM7:0:5:lydian", "FM7 보이싱 해머 → Dm7 긁기", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 원본 코드 FM7 · Dm7 긁기는 화음으로 재생"],
  ["SJ-07", "neosoul", "soejima", 1, "minor-penta", 4, "a", "straight", "2-8+3-7+4-9+5-7:s 2-10:sh 1-7:s 1-10:s 1-10:sk-3 1-7:e.+h", "Em7:0:4:dorian", "Em7 보이싱 해머 라인", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 원본 32분음표 해머는 꾸밈 해머로 표기"],
  ["SJ-08", "neosoul", "soejima", 2, "natural-minor", 9, "c", "straight", "-:h 1-8:s 1-10:s 1-12:ssl 1-12:s 1-13:ssl 1-13:s 1-15:ssl 1-15:s 1-20:e 1-17:x 2-20:x 2-17:xp 3-19:xg1 3-17:xp 3-17:u -:h", "", "1번 줄 슬라이드 상행 → 셋잇단 하강", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 11마디 둘째 셋잇단은 박 길이에 맞춰 정리"],
  ["SJ-09", "neosoul", "soejima", 2, "minor-penta", 9, "l", "straight", "-:h -:q 2-10:sk-2 1-8:s 1-8:s 2-10:s 1-8:s 2-10:s 3-8:sc 3-9:sh 4-10:e -:e -:h", "", "픽업 해머 → D# 경과음 마무리", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 원본 32분음표 해머는 꾸밈 해머로 표기"],
  ["SJ-10", "neosoul", "soejima", 1, "natural-minor", 9, "e", "straight", "1-12:ek-2 1-13:e 1-12:ek-2 1-10:eg1 1-8:e~ -:e -:q", "", "E·F·E 스타카토 → C 비브라토 엔딩", "원본 Toshiki Soejima 솔로 악보 14마디를 프레이즈로 나눔 · 스타카토는 소리에 반영 안 함"]
];
