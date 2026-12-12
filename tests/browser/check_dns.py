"""Exercise the sealed DNS browser assets against a loopback preview fixture."""

import argparse
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

from fixture import APPROVED_RECORDS, ARCHIVE_V4, ARCHIVE_V6, MOUNT, NEW_V6, OTHER, SERVER, WILDCARD, Preview, Provider, serve

WIDE = {"width": 1100, "height": 780}
COMPACT = {"width": 360, "height": 420}
TABLET = {"width": 1032, "height": 1376}
WILD_NAME = WILDCARD["name"]


def action(page, name):
    return page.locator(f'[data-action="{name}"]:visible')


def navigate(page, name, *, touch=False):
    if touch:
        action(page, "drawer").tap()
    target = page.get_by_test_id("sidebar").get_by_test_id(f"nav-{name}")
    if touch:
        target.tap()
    else:
        target.click()
    expect(page.get_by_role("heading", name=name.title(), exact=True)).to_be_visible()


def row(page, record, address=None):
    return page.locator(f'#name-rows [data-record="{record["name"]}|{address or record["address"]}"]')


def tab_to(page, control):
    for _ in range(24):
        if control.evaluate("(element) => element === document.activeElement"):
            return
        page.keyboard.press("Tab")
    expect(control).to_be_focused()


def check_access(page, url, _fixture):
    state = "?view=all%20names#list"
    with page.expect_response(lambda response: re.fullmatch(re.escape(url) + r"/assets/[^/]+\.css", response.url) and response.ok):
        page.goto(url + state)
    expect(page).to_have_url(url + "/" + state)
    expect(row(page, WILDCARD)).to_be_visible()
    expect(page.locator("input[type=password]")).to_have_count(0)
    tab_to(page, row(page, WILDCARD))
    row(page, WILDCARD).press("Enter")
    expect(page.get_by_test_id("record-detail")).to_contain_text(WILD_NAME)
    page.reload()
    expect(row(page, OTHER)).to_be_visible()


def no_overflow(page):
    assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth
        && [...document.querySelectorAll('main, section, form')].every(element =>
             element.clientWidth === 0 || element.scrollWidth <= element.clientWidth + 1)""")


def check_compact(page, url, _fixture):
    page.goto(url + "/")
    assert page.evaluate("() => matchMedia('(prefers-color-scheme: dark)').matches")
    color = "() => getComputedStyle(document.body).backgroundColor"
    dark = page.evaluate(color)
    page.emulate_media(color_scheme="light")
    assert dark and dark != page.evaluate(color), "The app palette should respond to dark mode."
    page.emulate_media(color_scheme="dark")
    expect(page.locator("#names-count")).to_have_text("2 names, 2 addresses")
    expect(page.locator("#name-rows [data-record]")).to_have_count(2)
    assert row(page, WILDCARD).evaluate("(element) => element.getBoundingClientRect().top") < row(
        page, OTHER).evaluate("(element) => element.getBoundingClientRect().top")
    search = page.get_by_role("searchbox")
    search.tap()
    search.fill("HOST2")
    expect(page.locator("#names-count")).to_have_text("1 name, 1 address")
    expect(row(page, OTHER)).to_have_count(0)
    search.fill("db8::10")
    expect(row(page, OTHER)).to_be_visible()
    search.fill("missing.example.test")
    expect(page.get_by_text("No matching names", exact=True)).to_be_visible()
    expect(page.get_by_text("Nothing matches", exact=False)).to_contain_text("missing.example.test")
    search.fill("")
    expect(row(page, WILDCARD)).to_be_visible()
    no_overflow(page)

    row(page, WILDCARD).tap()
    detail = page.locator("#detail")
    expect(detail.get_by_role("heading", name=WILD_NAME)).to_be_visible()
    expect(detail.get_by_text(f"*.{WILD_NAME}", exact=True)).to_be_visible()
    no_overflow(page)
    action(page, "back").tap()
    expect(row(page, OTHER)).to_be_visible()
    navigate(page, "overview", touch=True)
    expect(page.get_by_test_id("service-status")).to_contain_text("DNS service unavailable")
    expect(page.locator("#primary").get_by_role("switch")).to_have_count(0)
    navigate(page, "log", touch=True)
    expect(page.locator("#primary")).to_contain_text(re.compile("log", re.I))
    navigate(page, "settings", touch=True)
    expect(page.locator("#setting-port input")).to_be_editable()
    no_overflow(page)


def check_responsive_focus(page, url, _fixture):
    tablet = {"width": 834, "height": 900}
    page.set_viewport_size(tablet)
    page.goto(url + "/")
    opener = page.get_by_test_id("sidebar-toggle")
    back = page.get_by_test_id("sidebar-close")
    title = page.get_by_test_id("sidebar").get_by_role("heading", name="DNS")

    opener.press("Enter")
    back.focus()
    expect(back).to_be_focused()
    page.keyboard.press("Enter")
    expect(opener).to_be_focused()
    page.set_viewport_size(TABLET)
    expect(title).to_be_focused()
    page.set_viewport_size(tablet)
    expect(opener).to_be_focused()

    opener.press("Enter")
    back.focus()
    expect(back).to_be_focused()
    page.set_viewport_size(TABLET)
    expect(title).to_be_focused()

    detail_title = page.get_by_test_id("record-title")
    detail_back = page.get_by_test_id("back-to-names")
    for close in ("Escape", "Enter"):
        page.set_viewport_size(tablet)
        row(page, WILDCARD).press("Enter")
        opener.press("Enter")
        page.set_viewport_size(COMPACT)
        back.press(close)
        expect(detail_title).to_be_focused()

        detail_back.focus()
        page.set_viewport_size(TABLET)
        expect(detail_title).to_be_focused()


def check_records(page, url, fixture):
    page.goto(url + "/")
    search = page.get_by_role("searchbox")
    search.fill("missing.example.test")
    # Escape on an untouched Add sheet closes it at once, without an uncaught error from the cleared form.
    action(page, "add").click()
    expect(page.get_by_test_id("record-name")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.get_by_test_id("record-form")).not_to_be_visible()
    action(page, "add").click()
    form = page.locator("#record-form")
    name = form.locator("#record-name")
    address = form.locator("#record-address")
    submit = form.get_by_role("button", name="Add", exact=True)
    expect(submit).to_be_disabled()
    name.fill(WILD_NAME.upper() + ".")
    address.fill("192.0.002.22")
    address.press("Enter")
    expect(form.get_by_role("alert")).to_contain_text("Not an IP address")
    expect(address).to_have_value("192.0.002.22")
    address.fill(WILDCARD["address"])
    submit.click()
    expect(form.get_by_role("alert")).to_contain_text("already held")
    expect(name).to_have_value(WILD_NAME.upper() + ".")
    expect(address).to_have_value(WILDCARD["address"])
    page.keyboard.press("Escape")
    action(page, "keep").click()
    expect(name).to_have_value(WILD_NAME.upper() + ".")
    expect(address).to_have_value(WILDCARD["address"])
    address.fill("2001:0db8:0:0:0:0:0:22")
    submit.click()

    detail = page.locator("#detail")
    expect(form).not_to_be_visible()
    expect(search).to_have_value("")
    expect(detail.get_by_role("heading", name=WILD_NAME)).to_be_visible()
    expect(detail.get_by_text(NEW_V6, exact=True)).to_be_visible()
    expect(page.locator("#names-count")).to_have_text("2 names, 3 addresses")
    expect(action(page, "delete")).to_have_text(re.compile("Delete This Address"))
    action(page, "delete").click()
    expect(row(page, WILDCARD, NEW_V6)).to_have_count(0)
    expect(row(page, WILDCARD)).to_be_visible()
    expect(action(page, "undo")).to_be_visible()
    page.keyboard.press("ControlOrMeta+z")
    expect(row(page, WILDCARD, NEW_V6)).to_have_count(1)
    expect(detail.get_by_text(NEW_V6, exact=True)).to_be_visible()
    assert ("DELETE", "/api/records") in fixture.requests


def check_other_addresses(page, url, fixture):
    page.goto(url)
    count = page.get_by_test_id("names-count")
    expect(count).to_have_text("5 names, 6 addresses")
    key4 = f'{ARCHIVE_V4["name"]}|{ARCHIVE_V4["address"]}'
    key6 = f'{ARCHIVE_V6["name"]}|{ARCHIVE_V6["address"]}'
    names = page.get_by_test_id("inventory")
    ipv4_row = names.get_by_test_id(f"name-record-{key4}").get_by_test_id("record-row")
    ipv6_row = names.get_by_test_id(f"name-record-{key6}").get_by_test_id("record-row")
    title = page.get_by_test_id("record-title")
    answers = page.get_by_test_id("record-answers")
    other_address = page.get_by_test_id(f"other-address-{key6}")
    compact = page.viewport_size == COMPACT
    activate = (lambda control: control.tap()) if compact else (lambda control: control.press("Enter"))

    activate(ipv4_row)
    expect(title).to_be_focused()
    expect(answers).to_contain_text(f'*.{ARCHIVE_V4["name"]}')
    expect(other_address).to_have_text(ARCHIVE_V6["address"])
    expect(page.get_by_test_id("delete-record")).to_have_text("Delete This Address")

    other_address.focus()
    with fixture.lock:
        assert fixture.add({"name": "updated.example.test", "address": "192.0.2.100"})[0] == 201
    expect(count).to_have_text("6 names, 7 addresses")
    expect(other_address).to_be_focused()
    activate(other_address)
    expect(title).to_be_focused()
    expect(answers).to_contain_text(ARCHIVE_V6["address"])
    expect(answers).not_to_contain_text(f'*.{ARCHIVE_V4["name"]}')
    expect(page.get_by_test_id(f"other-address-{key4}")).to_have_text(ARCHIVE_V4["address"])
    no_overflow(page)
    if compact:
        expect(names).to_be_hidden()
        page.get_by_test_id("back-to-names").tap()
        expect(ipv6_row).to_be_focused()
    else:
        expect(ipv6_row).to_have_attribute("aria-current", "true")


def check_settings(page, url, fixture):
    page.goto(url + "/")
    assert page.evaluate("() => matchMedia('(prefers-color-scheme: light)').matches")
    navigate(page, "overview")
    expect(page.locator("#primary")).to_contain_text(SERVER["problem"])
    expect(page.get_by_test_id("service-status")).to_contain_text("DNS service unavailable")
    expect(page.locator("#primary").get_by_role("switch")).to_have_count(0)
    navigate(page, "log")
    expect(page.locator("#primary")).to_contain_text(SERVER["problem"])
    navigate(page, "settings")
    port = page.locator("#setting-port input")
    upstream = page.locator("#setting-upstream input")
    port_form = page.locator('[data-setting="port"]')
    upstream_form = page.locator('[data-setting="upstream"]')
    port_save = port_form.get_by_role("button", name="Save")
    upstream_save = upstream_form.get_by_role("button", name="Save")
    expect(port).to_have_value("53")
    expect(port_save).to_be_disabled()
    port.fill("65536")
    port.press("Tab")
    expect(port_form.get_by_role("alert")).to_contain_text("1 to 65535")
    expect(port_save).to_be_disabled()

    upstream.fill("upstream.example.test")
    upstream.press("Tab")
    expect(upstream_form.get_by_role("alert")).to_contain_text("upstream.example.test")
    expect(upstream_save).to_be_disabled()
    expect(upstream).to_have_value("upstream.example.test")

    typed_upstream = "2001:0db8::53, 198.51.100.53 2001:db8::53"
    upstream.fill(typed_upstream)
    fixture.refuse_next_save("upstream")
    upstream_save.click()
    expect(upstream_form.get_by_role("alert")).to_contain_text("Settings are temporarily unavailable.")
    expect(upstream).to_have_value(typed_upstream)
    upstream_save.click()
    expect(upstream).to_have_value("2001:db8::53, 198.51.100.53")
    expect(port).to_have_value("65536")
    port_form.get_by_role("button", name="Revert").click()
    expect(port).to_have_value("53")
    port.fill("5353")
    port_save.click()
    expect(port_save).to_be_disabled()
    with page.expect_response(lambda response: response.url.endswith("/api/settings/log_every") and response.ok):
        page.locator("#log-every").check()
    expect(page.locator("#log-every")).to_be_checked()
    expect.poll if False else None
    page.reload()
    navigate(page, "settings")
    expect(port).to_have_value("5353")
    expect(upstream).to_have_value("2001:db8::53, 198.51.100.53")
    expect(page.locator("#log-every")).to_be_checked()
    assert {path for method, path in fixture.requests if method != "GET"} == {
        "/api/settings/port", "/api/settings/upstream", "/api/settings/log_every",
    }


def check_provider(page, url, fixture):
    """Provider-blocked states (NEOC-616) built against the fixture adapter that runs the server: the card's data."""
    page.goto(url + "/")
    sidebar_status = page.get_by_test_id("sidebar-status")
    expect(sidebar_status).to_have_text("Answering on port 53")
    expect(page.get_by_test_id("names-count")).to_have_text("5 names, 6 addresses")
    navigate(page, "overview")
    status = page.get_by_test_id("server-status")
    switch = page.get_by_test_id("server-switch")
    expect(status).to_have_text("Answering on port 53")
    expect(switch).to_have_attribute("aria-checked", "true")
    expect(page.get_by_test_id("glance-docker")).to_contain_text("This machine")
    switch.click()
    expect(status).to_have_text("Off")
    expect(sidebar_status).to_have_text("Off")
    expect(page.get_by_test_id("server-warning")).to_have_count(0)
    switch.focus()
    page.keyboard.press("Space")
    expect(status).to_have_text("Answering on port 53")

    # A server that keeps restarting elsewhere shows within the poll, with its reason and Retry (stories 006, 015).
    with fixture.lock:
        fixture.state.update(state="restarting", problem="Port 53 is already in use.")
    warning = page.get_by_test_id("server-warning")
    expect(warning).to_contain_text("The server keeps restarting", timeout=4000)
    expect(warning).to_contain_text("Port 53 is already in use.")
    expect(status).to_have_text("Restarting")
    page.get_by_test_id("server-retry").click()
    expect(warning).to_have_count(0)
    expect(status).to_have_text("Answering on port 53")

    navigate(page, "log")
    lines = page.get_by_test_id("log-lines")
    expect(lines).to_contain_text("dnsmasq: started, version 2.90")
    expect(lines).not_to_contain_text("query[A]")
    navigate(page, "settings")
    expect(page.get_by_test_id("docker-engine")).to_contain_text("dnsmasq 2.90")
    with page.expect_response(lambda response: response.url.endswith("/api/settings/log_every") and response.ok):
        page.locator("#log-every").check()
    navigate(page, "log")
    expect(lines).to_contain_text("query[A] archive.example.test from 192.0.2.52")

    # Docker that cannot be reached: Names and Settings are kept, and another Docker can be named (story 010).
    with fixture.lock:
        fixture.state.update(docker_reachable=False)
    navigate(page, "overview")
    expect(page.get_by_test_id("docker-status")).to_be_visible(timeout=4000)
    expect(sidebar_status).to_have_text("Docker unreachable")
    address = page.get_by_test_id("docker-address").locator("input")
    address.fill("not a docker address")
    address.press("Tab")
    form = page.get_by_test_id("docker-form")
    expect(form.get_by_role("alert")).to_have_text("The address is not one Docker can be reached at.")
    expect(page.get_by_test_id("docker-connect")).to_be_disabled()
    address.fill("tcp://docker.example.test:2375")
    page.get_by_test_id("docker-connect").click()
    expect(status).to_have_text("Answering on port 53")
    expect(page.get_by_test_id("glance-docker")).to_contain_text("tcp://docker.example.test:2375")
    no_overflow(page)
    changes = [(method, path) for method, path in fixture.requests if method != "GET"]
    assert changes == [("PUT", "/api/server"), ("PUT", "/api/server"), ("POST", "/api/server/retry"),
                       ("PUT", "/api/settings/log_every"), ("PUT", "/api/docker")], changes
    assert ("GET", "/api/log") in fixture.requests


def run_case(browser, public, check, viewport, theme, records=None, *, mount=MOUNT):
    fixture = Provider() if check is check_provider else Preview() if records is None else Preview(records)
    with serve(public, fixture, mount) as url:
        context = browser.new_context(viewport=viewport, color_scheme=theme, has_touch=viewport == COMPACT,
                                      service_workers="block")
        page = context.new_page()
        blocked = []
        errors = []

        def limit_network(route):
            requested = route.request.url.split("?", 1)[0]
            if requested == url or requested.startswith(url + "/"):
                route.continue_()
            else:
                blocked.append(route.request.url)
                route.abort()

        context.route("**/*", limit_network)
        page.on("pageerror", lambda error: errors.append(str(error)))
        try:
            check(page, url, fixture)
            assert blocked == [], f"Requests outside the DNS mount: {blocked}"
            assert errors == [], f"Uncaught errors: {errors}"
            assert not any(path.startswith("/api/agent/") for _, path in fixture.requests)
            print(f"PASS {check.__name__} at {viewport['width']} × {viewport['height']}", flush=True)
        except Exception:
            print(f"FAIL {check.__name__}: blocked requests={blocked}; browser errors={errors}", flush=True)
            raise
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=("chromium", "webkit"), required=True)
    parser.add_argument("--public-dir", type=Path, required=True)
    parser.add_argument("--executable", type=Path, help="Use a locally installed browser executable.")
    args = parser.parse_args()
    if not (args.public_dir / "index.html").is_file():
        parser.error("--public-dir must point to the extracted app archive's public directory")
    with sync_playwright() as playwright:
        browser = getattr(playwright, args.browser).launch(executable_path=args.executable)
        try:
            for check in (check_access, check_compact, check_responsive_focus, check_records, check_settings):
                compact = check == check_compact
                run_case(browser, args.public_dir, check, COMPACT if compact else WIDE, "dark" if compact else "light")
            run_case(browser, args.public_dir, check_access, WIDE, "light", mount=MOUNT + "@preview")
            for viewport in (WIDE, TABLET, COMPACT):
                run_case(browser, args.public_dir, check_other_addresses, viewport, "light", APPROVED_RECORDS)
            run_case(browser, args.public_dir, check_provider, TABLET, "light")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
