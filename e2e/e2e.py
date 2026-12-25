"""End-to-end test in a real browser. Start the app first, then:
   pip install playwright && playwright install chromium
   ADMIN_EMAIL=... ADMIN_PASSWORD=... python e2e/e2e.py
"""
import os, sys, time
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE_URL", "http://localhost:5000")
SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
os.makedirs(SHOTS, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    errors = []

    def new_page(width, height):
        page = browser.new_context(viewport={"width": width, "height": height}).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        return page

    page = new_page(1280, 860)
    page.goto(BASE)
    expect(page.locator(".stop")).to_have_count(85)
    expect(page.locator(".scene canvas")).to_be_visible()
    time.sleep(3)
    page.screenshot(path=f"{SHOTS}/live.png")
    page.get_by_label("Station", exact=True).select_option(label="Indiranagar")
    expect(page.locator(".readout h2")).to_have_text("Indiranagar")
    time.sleep(7)
    page.screenshot(path=f"{SHOTS}/elevated.png")
    page.get_by_role("button", name="Cubbon Park").click()
    expect(page.locator(".readout")).to_contain_text("underground")
    print("PASS live dashboard with 3D stations and line map")

    page.get_by_role("button", name="Ask Metro Mitra").click()
    page.get_by_label("Message").fill("fare from Majestic to Indiranagar")
    page.get_by_role("button", name="Send").click()
    expect(page.locator(".log")).to_contain_text("₹53")
    page.screenshot(path=f"{SHOTS}/chat.png")
    page.keyboard.press("Escape")
    expect(page.locator(".chat")).to_have_count(0)
    print("PASS chatbot and keyboard events")

    page.goto(f"{BASE}/#account")
    page.get_by_role("button", name="New here? Register").click()
    page.get_by_role("button", name="Create account").click()
    expect(page.get_by_role("alert")).to_have_count(4)
    page.get_by_label("Full name").fill("Asha Rao")
    page.get_by_label("Email").fill(f"asha{int(time.time())}@example.com")
    page.get_by_label("Mobile number").fill("9876543210")
    page.get_by_label("Password").fill("Metro@2026")
    page.get_by_role("button", name="Create account").click()
    page.get_by_role("button", name="Book ticket").click()
    expect(page.locator("code")).to_have_count(1)
    code = page.locator("code").inner_text()
    page.screenshot(path=f"{SHOTS}/tickets.png")
    print("PASS regex validation, registration and booking")

    admin = new_page(1280, 860)
    admin.goto(f"{BASE}/#account")
    admin.get_by_label("Email").fill(os.environ["ADMIN_EMAIL"])
    admin.get_by_label("Password").fill(os.environ["ADMIN_PASSWORD"])
    admin.get_by_role("button", name="Sign in").click()
    expect(admin.get_by_role("heading", name="Plan and book")).to_be_visible()
    admin.goto(f"{BASE}/#support")
    admin.get_by_label("Message to all screens").fill("Platform 2 is closed for cleaning.")
    admin.get_by_role("button", name="Broadcast").click()
    expect(page.locator(".toast").filter(has_text="Platform 2")).to_be_visible()
    admin.get_by_label("Ticket code").fill(code)
    admin.get_by_role("button", name="Validate").click()
    expect(admin.locator(".toast").filter(has_text="Gate open")).to_be_visible()
    print("PASS admin broadcast reaches passenger in real time; gate validation")

    phone = new_page(390, 800)
    for route in ["live", "book", "support", "account"]:
        phone.goto(f"{BASE}/#{route}")
        time.sleep(1)
        overflow = phone.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert overflow <= 0, f"{route} overflows by {overflow}px"
    phone.goto(f"{BASE}/#live")
    time.sleep(3)
    phone.screenshot(path=f"{SHOTS}/phone.png")
    print("PASS no sideways scrolling on a phone screen")

    browser.close()
    real = [e for e in errors if "GPU stall" not in e]
    if real:
        print("Browser errors:", real)
        sys.exit(1)
    print("ALL END-TO-END CHECKS PASSED")
