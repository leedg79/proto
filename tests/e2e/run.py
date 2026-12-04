# 화면 점검(Playwright, 아이폰 크기). 사용: python3 tests/e2e/run.py [FRET LAB 폴더] [레슨 매니저 폴더]
# 개수 기준값(릭 수·차트 모듈 수 등)은 앱 데이터 모듈을 페이지에서 직접 읽어 계산함 → 릭을 추가해도 이 파일은 안 고쳐도 됨
import sys, json, threading, functools, http.server, socketserver, os
from playwright.sync_api import sync_playwright

FL = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".")
LM = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(OUT, exist_ok=True)

def serve(root, port):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=root)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    s = socketserver.ThreadingTCPServer(("127.0.0.1", 0), h); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]

PF = serve(FL, 0)
PL = serve(LM, 0) if LM else None
ok = fail = 0
def check(cond, name):
    global ok, fail
    if cond: ok += 1
    else: fail += 1; print("FAIL", name)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, service_workers="block")
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))

    # 1) 레슨 매니저: 연습 기록을 넣고 "기록 복사"
    text = None
    if LM:
        pg.goto(f"http://127.0.0.1:{PL}/"); pg.wait_for_function("window.__lm")
        pg.evaluate("""async () => {
          await window.__lm.DB.putSong({ id: "t1", date: "2026-12-01", title: "B♭ Jazz Blues", files: [], created: 1, practice: [{ day: "2026-12-01", sec: 1260, n: 2 }, { day: "2026-12-03", sec: 600, n: 1 }] });
          await window.__lm.DB.putSong({ id: "t2", date: "2026-12-03", title: "Life is Better", files: [], created: 2, practice: [] });
        }""")
        pg.reload(); pg.wait_for_function("window.__lm")
        pg.click("[data-set]")
        check(pg.is_visible("[data-lcopy]") and pg.is_visible("[data-lfile]"), "LM 내보내기 버튼 2개")
        pg.screenshot(path=f"{OUT}/lm-settings.png")
        pg.click("[data-lcopy]"); pg.wait_for_timeout(300)
        text = pg.evaluate("navigator.clipboard.readText()")
        d = json.loads(text)
        check(d["app"] == "lesson-manager-practice" and len(d["songs"]) == 1 and len(d["songs"][0]["practice"]) == 2, "LM 복사 내용(연습한 곡만)")
        check("복사함" in pg.inner_text("#toast"), "LM 복사 안내")
    if not text:
        text = json.dumps({"app": "lesson-manager-practice", "v": 1, "songs": [{"id": "t1", "title": "B♭ Jazz Blues", "date": "2026-12-01", "practice": [{"day": "2026-12-01", "sec": 1260, "n": 2}, {"day": "2026-12-03", "sec": 600, "n": 1}]}]})

    # 2) FRET LAB: 데이터 관리 → 레슨 기록 가져오기
    pg.goto(f"http://127.0.0.1:{PF}/#/data"); pg.wait_for_selector("#lessonText")
    pg.fill("#lessonText", text); pg.click("#lessonPasteBtn")
    pg.wait_for_selector("#modal [data-k=go]")
    body = pg.inner_text("#modal")
    check("새 기록 2건" in body and "31분" in body, "가져오기 확인 창: 2건 31분")
    pg.screenshot(path=f"{OUT}/fl-import-confirm.png")
    pg.click("#modal [data-k=go]"); pg.wait_for_timeout(500)
    n = pg.evaluate("window.__fretlab.Store.getAllSessions().then(l => l.filter(r => r.module === 'free').length)")
    check(n == 2, f"가져온 기록 2건 (실제 {n})")
    # 다시 가져오기 → 중복 없음
    pg.goto(f"http://127.0.0.1:{PF}/#/data"); pg.wait_for_selector("#lessonText")
    pg.fill("#lessonText", text); pg.click("#lessonPasteBtn"); pg.wait_for_timeout(300)
    check("이미 모두 가져온" in pg.inner_text("body"), "다시 가져오기: 중복 없음 안내")
    pg.screenshot(path=f"{OUT}/fl-data.png", full_page=True)

    # 3) 홈 그래프: 칩 수 = CHART_MODULES 수(데이터에서 계산)
    pg.goto(f"http://127.0.0.1:{PF}/#/"); pg.wait_for_selector("#pcLegend .pc-chip")
    chart_n = pg.evaluate("import('./js/core/journal.js').then(m => m.CHART_MODULES.length)")
    check(pg.locator("#pcLegend [data-pcm]").count() == chart_n, f"홈 모듈 색상 칩 {chart_n}개(+ 총량)")
    check(pg.locator("#pcLegend [aria-label^='Free practice']").count() == 1, "Free practice 칩")
    pg.screenshot(path=f"{OUT}/fl-home.png")

    # 4) 학습일지 기록: Free practice 필터와 곡 이름
    pg.goto(f"http://127.0.0.1:{PF}/#/log/free"); pg.wait_for_selector(".log-item")
    t = pg.inner_text("#view")
    check(pg.locator(".log-item").count() == 2 and "B♭ Jazz Blues" in t and "레슨 과제" in t, "학습일지 Free practice 2건")
    pg.screenshot(path=f"{OUT}/fl-log.png")
    pg.goto(f"http://127.0.0.1:{PF}/#/journal/d/2026-12-01"); pg.wait_for_timeout(400)
    check("Free practice" in pg.inner_text("#view"), "일간 학습일지에 Free practice")

    # 5) 릭 개수: 전체 목록 수 = lick-core allLicks() 개수(데이터에서 계산, 내 릭 없음)
    pg.goto(f"http://127.0.0.1:{PF}/#/m/licks/all"); pg.wait_for_selector("#lkAllN")
    expect = pg.evaluate("import('./js/modules/licks/lick-core.js').then(m => m.allLicks().length)")
    check(pg.inner_text("#lkAllN") == f"{expect}개", f"전체 릭 목록 {expect}개")
    pg.goto(f"http://127.0.0.1:{PF}/#/m/licks"); pg.wait_for_timeout(400)
    check(f"{expect}개" in pg.inner_text("#view"), "릭 홈 개수 표시")
    check(not errs, "페이지 오류 없음: " + "; ".join(errs[:3]))
    b.close()

print(f"화면 점검 {ok}/{ok + fail}")
sys.exit(1 if fail else 0)
