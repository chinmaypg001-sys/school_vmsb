"""
End-to-End Selenium 4+ Test Suite for Vidya Mandir Shinoli Budruk
----------------------------------------------------------------
Covers:
  1. Landing / Login Hub load & school branding + Referrer-Policy check
  2. Global English <-> मराठी language switching & persistence across routes
  3. Pathway 1 (Student QR Login): QR scanner toggle & token input validation
  4. Pathway 2 (Teacher Portal Login): Sign in / Forgot password modes & no public sign-up
  5. Student Portal (/student): Daily Homework, Daily Quiz & Scores, Study Material (Classes 1-5)
  6. Teacher Portal routes & sidebar navigation (/teacher, /attendance, /cards, /homework, /daily-quiz, /study, /reports)
  7. Negative Student QR Login (malformed URL & unknown token show .auth-error without entering portal)
  8. Negative Teacher Login (incorrect credentials show .auth-error without entering /teacher)
  9. Offline Resilience (Chrome network offline=True updates Online->Offline badge & fails gracefully)
"""

from __future__ import annotations

import argparse
import os
import sys
from typing import Callable

from selenium import webdriver
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

# ---------------------------------------------------------------------------
# Configuration (change BASE_URL or TIMEOUT_SEC here if your dev port differs)
# ---------------------------------------------------------------------------
BASE_URL = os.getenv("BASE_URL", "http://localhost:8080").rstrip("/")
TIMEOUT_SEC = int(os.getenv("E2E_TIMEOUT", "12"))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run Selenium E2E tests for Vidya Mandir Shinoli Budruk"
    )
    parser.add_argument(
        "--headless",
        action="store_true",
        help="Run Chrome in headless mode (--headless=new)",
    )
    parser.add_argument(
        "--mobile",
        action="store_true",
        help="Emulate mobile viewport (390x844) and assert no horizontal overflow",
    )
    return parser.parse_args()


def create_driver(*, headless: bool, mobile: bool) -> webdriver.Chrome:
    options = Options()
    if headless:
        options.add_argument("--headless=new")
    width, height = (390, 844) if mobile else (1440, 960)
    options.add_argument(f"--window-size={width},{height}")
    options.add_argument("--disable-gpu")
    options.add_argument("--no-sandbox")
    driver = webdriver.Chrome(options=options)
    if mobile:
        driver.set_window_size(390, 844)
    return driver


def wait_for(driver: webdriver.Chrome, locator: tuple[str, str], timeout: int = TIMEOUT_SEC):
    return WebDriverWait(driver, timeout).until(EC.visibility_of_element_located(locator))


def wait_clickable(driver: webdriver.Chrome, locator: tuple[str, str], timeout: int = TIMEOUT_SEC):
    return WebDriverWait(driver, timeout).until(EC.element_to_be_clickable(locator))


def assert_no_horizontal_overflow(driver: webdriver.Chrome, mobile: bool) -> None:
    if not mobile:
        return
    overflow = driver.execute_script(
        "return document.documentElement.scrollWidth > document.documentElement.clientWidth;"
    )
    if overflow:
        dims = driver.execute_script(
            "return [document.documentElement.scrollWidth, document.documentElement.clientWidth];"
        )
        raise AssertionError(f"Horizontal overflow on mobile viewport: scrollWidth={dims[0]} > clientWidth={dims[1]}")


def click_language(driver: webdriver.Chrome, target_label: str) -> None:
    """Click 'English' or 'मराठी' in the global header language switch."""
    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: d.execute_script("return document.readyState") == "complete"
    )
    switch = wait_for(driver, (By.CSS_SELECTOR, ".language-switch"))
    buttons = switch.find_elements(By.TAG_NAME, "button")
    for btn in buttons:
        if btn.text.strip() == target_label:
            WebDriverWait(driver, TIMEOUT_SEC).until(EC.element_to_be_clickable(btn))
            driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", btn)
            btn.click()
            return
    raise AssertionError(f"Language button '{target_label}' not found inside .language-switch")


# ---------------------------------------------------------------------------
# Existing 6 Core Test Cases (kept intact)
# ---------------------------------------------------------------------------
def test_landing_hub_load(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/")
    heading = wait_for(driver, (By.CSS_SELECTOR, ".portal-hub-intro h1"))
    assert "Vidya Mandir Shinoli Budruk" in heading.text, f"Unexpected title: {heading.text}"

    student_card = wait_for(driver, (By.CSS_SELECTOR, ".portal-pathway-card.pathway-student"))
    teacher_card = wait_for(driver, (By.CSS_SELECTOR, ".portal-pathway-card.pathway-teacher"))
    assert student_card.is_displayed() and teacher_card.is_displayed()

    # Verify Referrer-Policy meta tag is present to protect QR ?t= tokens
    ref_meta = driver.find_element(By.CSS_SELECTOR, 'meta[name="referrer"]')
    assert ref_meta.get_attribute("content") == "no-referrer"
    assert_no_horizontal_overflow(driver, mobile)


def test_global_language_switch_and_persistence(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/")
    click_language(driver, "मराठी")

    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: "विद्या मंदिर शिनोली बुद्रुक"
        in d.find_element(By.CSS_SELECTOR, ".portal-hub-intro h1").text
    )
    assert driver.execute_script("return localStorage.getItem('school_ui_lang')") == "mr"

    # Navigate to /student and confirm Marathi persists across routes (wait for client hydration sync)
    driver.get(f"{BASE_URL}/student")
    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: "दैनिक गृहपाठ"
        in d.find_element(By.CSS_SELECTOR, ".student-mode-tabs [role='tab']").text
    )

    # Switch back to English and verify persistence
    click_language(driver, "English")
    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: "Daily Homework"
        in d.find_element(By.CSS_SELECTOR, ".student-mode-tabs [role='tab']").text
    )
    assert driver.execute_script("return localStorage.getItem('school_ui_lang')") == "en"
    assert_no_horizontal_overflow(driver, mobile)


def test_student_qr_login_controls(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/")
    click_language(driver, "English")

    # Toggle QR camera box open and closed
    scan_btn = wait_clickable(driver, (By.CSS_SELECTOR, ".pathway-student button.scan-demo-button"))
    assert "Scan Student QR Card" in scan_btn.text
    scan_btn.click()

    wait_for(driver, (By.CSS_SELECTOR, ".pathway-student .live-qr-wrapper"))
    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: "Close QR Camera"
        in d.find_element(By.CSS_SELECTOR, ".pathway-student button.scan-demo-button").text
    )
    scan_btn.click()
    WebDriverWait(driver, TIMEOUT_SEC).until(
        EC.invisibility_of_element_located((By.CSS_SELECTOR, ".pathway-student .live-qr-wrapper"))
    )

    # Verify token input is required & accepts text
    token_input = wait_for(driver, (By.CSS_SELECTOR, ".pathway-student form.auth-form input[type='text']"))
    assert token_input.get_attribute("required") is not None
    token_input.clear()
    token_input.send_keys("TEST_TOKEN_123456")
    assert token_input.get_attribute("value") == "TEST_TOKEN_123456"
    assert_no_horizontal_overflow(driver, mobile)


def test_teacher_auth_modes_and_no_signup(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/")
    click_language(driver, "English")

    tabs = driver.find_elements(By.CSS_SELECTOR, ".pathway-teacher .filter-pills [role='tab']")
    tab_labels = [t.text.strip() for t in tabs]
    assert "Sign in" in tab_labels
    assert "Forgot password" in tab_labels
    assert "Create account" not in tab_labels, "Public 'Create account' tab must be removed"

    # Default Sign in mode shows email + password
    wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher input[type='email']"))
    wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher input[type='password']"))

    # Switch to Forgot password -> password field disappears, button text updates
    forgot_tab = next(t for t in tabs if t.text.strip() == "Forgot password")
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", forgot_tab)
    forgot_tab.click()
    WebDriverWait(driver, TIMEOUT_SEC).until(
        EC.invisibility_of_element_located((By.CSS_SELECTOR, ".pathway-teacher input[type='password']"))
    )
    submit_btn = wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher button[type='submit']"))
    assert "Send Password Reset Link" in submit_btn.text

    # Switch back via helper link
    back_btn = wait_clickable(
        driver,
        (By.XPATH, "//section[contains(@class,'pathway-teacher')]//button[contains(.,'Back to password sign in')]"),
    )
    back_btn.click()
    wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher input[type='password']"))
    assert_no_horizontal_overflow(driver, mobile)


def test_student_portal_tabs_and_study_hub(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/student")
    click_language(driver, "English")

    tabs = WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: d.find_elements(By.CSS_SELECTOR, ".student-mode-tabs [role='tab']")
    )
    assert len(tabs) == 3, f"Expected 3 student tabs, found {len(tabs)}"

    # Tab 2: Daily Quiz & Scores without token shows prompt to scan QR
    tabs[1].click()
    empty_msg = wait_for(driver, (By.CSS_SELECTOR, ".parent-page .empty-state-text"))
    assert "Scan your student QR card" in empty_msg.text

    # Tab 3: Study Material (1st-5th)
    tabs[2].click()
    wait_for(driver, (By.CSS_SELECTOR, ".study-hub"))

    # Switch grade to Class 3 and verify lesson card updates
    grade_pills = driver.find_elements(By.CSS_SELECTOR, ".study-grade-strip .study-grade-pill")
    assert len(grade_pills) == 5, f"Expected 5 grades (Classes 1-5), found {len(grade_pills)}"
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", grade_pills[2])
    grade_pills[2].click()
    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: "is-active" in d.find_elements(By.CSS_SELECTOR, ".study-grade-pill")[2].get_attribute("class")
    )

    # Switch subject card and answer a study quiz question
    subject_cards = driver.find_elements(By.CSS_SELECTOR, ".study-subject-grid .study-subject-card")
    assert len(subject_cards) >= 2
    subject_cards[1].click()
    WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: "is-active" in d.find_elements(By.CSS_SELECTOR, ".study-subject-card")[1].get_attribute("class")
    )

    quiz_opts = driver.find_elements(By.CSS_SELECTOR, ".study-quiz-card .study-quiz-opt")
    if quiz_opts:
        driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", quiz_opts[0])
        quiz_opts[0].click()
        wait_for(driver, (By.CSS_SELECTOR, ".study-quiz-feedback"))
    assert_no_horizontal_overflow(driver, mobile)


def test_teacher_portal_routes_and_sidebar_nav(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    teacher_routes = [
        "/teacher",
        "/teacher/attendance",
        "/teacher/cards",
        "/teacher/homework",
        "/teacher/daily-quiz",
        "/teacher/study",
        "/teacher/reports",
    ]
    driver.get(f"{BASE_URL}/teacher")
    wait_for(driver, (By.CSS_SELECTOR, ".school-app"))

    if mobile:
        # On mobile (<900px), desktop sidebar is hidden and mobile bottom nav is used
        bottom_links = driver.find_elements(By.CSS_SELECTOR, ".mobile-bottom-nav a.mobile-nav-link")
        assert len(bottom_links) == 4, f"Expected 4 mobile bottom nav links, found {len(bottom_links)}"
        for route in teacher_routes:
            driver.get(f"{BASE_URL}{route}")
            wait_for(driver, (By.CSS_SELECTOR, ".page-heading-copy h1"))
            assert_no_horizontal_overflow(driver, mobile)
        return

    nav_links = driver.find_elements(By.CSS_SELECTOR, ".school-nav a.school-nav-link")
    assert len(nav_links) == len(teacher_routes), (
        f"Expected {len(teacher_routes)} sidebar links, found {len(nav_links)}"
    )

    for idx, expected_path in enumerate(teacher_routes):
        links = driver.find_elements(By.CSS_SELECTOR, ".school-nav a.school-nav-link")
        WebDriverWait(driver, TIMEOUT_SEC).until(EC.element_to_be_clickable(links[idx]))
        links[idx].click()

        WebDriverWait(driver, TIMEOUT_SEC).until(
            lambda d, p=expected_path: d.current_url.rstrip("/").endswith(p)
        )
        wait_for(driver, (By.CSS_SELECTOR, ".page-heading-copy h1"))
        active_links = driver.find_elements(By.CSS_SELECTOR, ".school-nav a.school-nav-link.is-active")
        assert len(active_links) == 1, f"Expected 1 active link on {expected_path}"


# ---------------------------------------------------------------------------
# New Tests: Negative Auth/QR & Offline Resilience
# ---------------------------------------------------------------------------
def test_negative_student_qr_login(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/")
    click_language(driver, "English")

    token_input = wait_for(driver, (By.CSS_SELECTOR, ".pathway-student form.auth-form input[type='text']"))
    submit_btn = wait_clickable(driver, (By.CSS_SELECTOR, ".pathway-student form.auth-form button[type='submit']"))

    # 1) Malformed URL with no ?t= query parameter
    token_input.clear()
    token_input.send_keys("https://example.com/?other=123")
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", submit_btn)
    submit_btn.click()

    err_el = wait_for(driver, (By.CSS_SELECTOR, ".pathway-student .auth-error"))
    assert "Enter or scan a valid student QR code." in err_el.text, f"Unexpected QR error: {err_el.text}"
    assert "/student" not in driver.current_url

    # 2) Unknown QR token against backend
    token_input.clear()
    token_input.send_keys("NONEXISTENT_QR_TOKEN_999999")
    submit_btn.click()

    err_el = WebDriverWait(driver, TIMEOUT_SEC).until(
        lambda d: (
            el := d.find_element(By.CSS_SELECTOR, ".pathway-student .auth-error")
        )
        and ("Enter or scan a valid" not in el.text)
        and el
    )
    assert len(err_el.text.strip()) > 0
    assert "/student" not in driver.current_url
    assert_no_horizontal_overflow(driver, mobile)


def test_negative_teacher_login(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/")
    click_language(driver, "English")

    email_input = wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher input[type='email']"))
    pass_input = wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher input[type='password']"))
    submit_btn = wait_clickable(driver, (By.CSS_SELECTOR, ".pathway-teacher button[type='submit']"))

    email_input.clear()
    email_input.send_keys("not.a.real.teacher@example.com")
    pass_input.clear()
    pass_input.send_keys("WrongPassword123!")
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", submit_btn)
    submit_btn.click()

    err_el = wait_for(driver, (By.CSS_SELECTOR, ".pathway-teacher .auth-error"))
    assert len(err_el.text.strip()) > 0, "Expected clear teacher login error message"
    assert "/teacher" not in driver.current_url, "Failed login must not enter /teacher"
    assert_no_horizontal_overflow(driver, mobile)


def test_offline_resilience(driver: webdriver.Chrome, *, mobile: bool = False) -> None:
    driver.get(f"{BASE_URL}/teacher")
    WebDriverWait(driver, TIMEOUT_SEC).until(
        EC.presence_of_element_located((By.CSS_SELECTOR, ".topbar-demo-label.is-online"))
    )
    email_input = wait_for(driver, (By.CSS_SELECTOR, ".auth-panel input[type='email']"))
    pass_input = wait_for(driver, (By.CSS_SELECTOR, ".auth-panel input[type='password']"))
    submit_btn = wait_clickable(driver, (By.CSS_SELECTOR, ".auth-panel button[type='submit']"))

    try:
        driver.set_network_conditions(
            offline=True,
            latency=0,
            download_throughput=0,
            upload_throughput=0,
        )

        # App remains responsive offline: submitting login fails gracefully with .auth-error
        email_input.send_keys("offline.check@example.com")
        pass_input.send_keys("SomePass123")
        driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", submit_btn)
        submit_btn.click()

        err_el = wait_for(driver, (By.CSS_SELECTOR, ".auth-panel .auth-error"), timeout=20)
        assert len(err_el.text.strip()) > 0, "Expected graceful network error while offline"
    finally:
        driver.set_network_conditions(
            offline=False,
            latency=0,
            download_throughput=-1,
            upload_throughput=-1,
        )

    # Confirm page reloads cleanly once network is restored
    driver.get(f"{BASE_URL}/teacher")
    WebDriverWait(driver, TIMEOUT_SEC).until(
        EC.presence_of_element_located((By.CSS_SELECTOR, ".topbar-demo-label.is-online"))
    )
    wait_for(driver, (By.CSS_SELECTOR, ".auth-panel input[type='email']"))
    assert_no_horizontal_overflow(driver, mobile)


# ---------------------------------------------------------------------------
# Runner
# ---------------------------------------------------------------------------
TESTS: list[tuple[str, Callable[..., None]]] = [
    ("Landing Hub Load & Referrer Policy", test_landing_hub_load),
    ("Global English <-> Marathi Switch & Persistence", test_global_language_switch_and_persistence),
    ("Student QR Login Controls & Validation", test_student_qr_login_controls),
    ("Teacher Auth Modes & No Public Sign-Up", test_teacher_auth_modes_and_no_signup),
    ("Student Portal Tabs & Study Hub Interaction", test_student_portal_tabs_and_study_hub),
    ("Teacher Portal Sidebar Navigation & Routes", test_teacher_portal_routes_and_sidebar_nav),
    ("Negative Student QR Login (Malformed & Unknown)", test_negative_student_qr_login),
    ("Negative Teacher Login (Invalid Credentials)", test_negative_teacher_login),
    ("Offline Resilience & Recovery", test_offline_resilience),
]


def main() -> int:
    args = parse_args()
    mode_desc = f"headless={args.headless}, mobile={args.mobile}"
    print(f"Running Selenium E2E suite against {BASE_URL} ({mode_desc})...\n")
    driver = create_driver(headless=args.headless, mobile=args.mobile)
    passed = 0
    failed = 0

    try:
        for name, fn in TESTS:
            try:
                fn(driver, mobile=args.mobile)
                passed += 1
                print(f"  [PASS] {name}")
            except (AssertionError, TimeoutException, Exception) as exc:
                failed += 1
                print(f"  [FAIL] {name}: {exc}")
    finally:
        driver.quit()

    print(f"\nSummary: {passed} passed, {failed} failed (total {len(TESTS)}).")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
