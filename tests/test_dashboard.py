"""Functional browser checks. Run: python3 -m unittest discover -s tests -v"""
import functools
import json
import os
from pathlib import Path
import threading
import time
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CITY = {"name": "Cedar Springs", "admin1": "Michigan", "country": "United States", "latitude": 43.22, "longitude": -85.55}
FORECAST = {"current": {"temperature_2m": 32, "apparent_temperature": 23, "weather_code": 73, "is_day": 1}, "daily": {"temperature_2m_max": [41], "temperature_2m_min": [14]}}
NEWS = {"status": "ok", "feed": {"title": "Test News"}, "items": [{"title": f"Test headline {i}", "link": f"https://news.example/{i}", "thumbnail": "https://images.example/missing.jpg", "pubDate": "2026-12-19 12:00:00"} for i in range(1, 4)]}
QUOTE = {"status": "OK", "resultsCount": 1, "results": [{"o": 100, "c": 105, "t": 1797604200000}]}
WORD = {"word": "perspective", "definitions": [{"partOfSpeech": "noun", "text": "A way of considering something."}]}

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

class DashboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
        cls.server.daemon_threads = True
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.origin = f"http://127.0.0.1:{cls.server.server_port}"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(headless=True, executable_path=os.environ.get("DAY2DAY_CHROMIUM_PATH") or None)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = self.browser.new_context(viewport={"width": 1440, "height": 1000})
        self.page = self.context.new_page()
        self.page.set_default_timeout(5000)
        self.errors, self.calls, self.pending = [], [], []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.handlers = {"news": lambda q: NEWS, "weather": lambda q: FORECAST, "city": lambda q: {"results": [CITY]}, "stock": lambda q: QUOTE, "word": lambda q: WORD}
        self.page.route("**/*", self.route)

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [], "Unexpected browser error")

    def route(self, route):
        url = urlparse(route.request.url)
        if route.request.url.startswith(self.origin):
            route.continue_()
            return
        service = {"api.rss2json.com": "news", "api.open-meteo.com": "weather", "geocoding-api.open-meteo.com": "city", "api.polygon.io": "stock", "api.wordnik.com": "word"}.get(url.netloc)
        if service:
            self.calls.append(service)
            data = self.handlers[service](parse_qs(url.query))
            if data is None:
                self.pending.append(route)
            elif isinstance(data, int):
                route.fulfill(status=data, json={"error": True})
            elif isinstance(data, str):
                route.fulfill(content_type="application/json", body=data)
            else:
                route.fulfill(json=data)
        elif route.request.resource_type == "stylesheet": route.fulfill(body="")
        else: route.abort()

    def open(self, geo="denied", storage=None, block_storage=False):
        init = ""
        if storage:
            init += "const seed=" + json.dumps(storage) + ";for(const [k,v] of Object.entries(seed))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));"
        if geo == "success":
            handler = "success({coords:{latitude:43.22,longitude:-85.55}})"
        elif geo == "late": handler = "window.finishLocation=success"
        else: handler = "error({code:" + ("3" if geo == "timeout" else "1") + "})"
        init += "Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(success,error){" + handler + ";}}});"
        if block_storage: init += "Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}});"
        self.page.add_init_script(init)
        self.page.goto(self.origin, wait_until="domcontentloaded")
        expect(self.page.locator("#newsRefresh")).to_be_enabled()
        expect(self.page.locator("#wordRefresh")).to_be_enabled()

    def search_city(self, name="Cedar Springs, Michigan"):
        self.page.locator("#weatherCity").fill(name)
        self.page.locator("#weatherSearch button").click()

    def test_complete_dashboard_and_correct_weather_high_low(self):
        self.open(geo="success")
        expect(self.page.locator("#title3")).to_have_text("Test headline 3")
        expect(self.page.locator("#temp")).to_have_text("32°F")
        expect(self.page.locator("#tempMax")).to_have_text("41°F")
        expect(self.page.locator("#tempMin")).to_have_text("14°F")
        expect(self.page.locator("#aaplClose")).to_have_text("$105.00")
        expect(self.page.locator("#aaplChange")).to_have_text("+5.00%")
        expect(self.page.locator("#word")).to_have_text("perspective")
        expect(self.page.locator("#newsLoading")).to_be_hidden()
        expect(self.page.locator("#weatherIconUse")).to_have_attribute("href", "#i-snow")
        expect(self.page.locator("#thumbnail1")).to_have_attribute("src", self.origin + "/assets/images/news-placeholder.svg")

    def test_dark_theme_and_keyboard_toggle_persist(self):
        self.open()
        self.page.get_by_role("button", name="Switch to dark mode").focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("html")).to_have_attribute("data-theme", "dark")
        self.page.reload()
        expect(self.page.locator("html")).to_have_attribute("data-theme", "dark")
        self.page.get_by_role("button", name="Switch to light mode").click()
        expect(self.page.locator("html")).to_have_attribute("data-theme", "light")

    def test_units_convert_existing_forecast_without_api_request_and_persist(self):
        self.open(geo="success")
        expect(self.page.locator("#temp")).to_have_text("32°F")
        before = self.calls.count("weather")
        self.page.get_by_role("button", name="Use Celsius").click()
        expect(self.page.locator("#temp")).to_have_text("0°C")
        expect(self.page.locator("#tempMax")).to_have_text("5°C")
        expect(self.page.locator("#tempMin")).to_have_text("-10°C")
        self.assertEqual(self.calls.count("weather"), before)
        self.page.reload()
        expect(self.page.locator("#temp")).to_have_text("0°C")

    def test_location_denied_and_city_search_save_location(self):
        self.open()
        expect(self.page.locator("#weatherStatus")).to_contain_text("permission was denied")
        self.search_city()
        expect(self.page.locator("#current-weather")).to_have_text("Cedar Springs, Michigan, United States")
        expect(self.page.locator("#weatherDetails")).to_be_visible()
        self.page.reload()
        expect(self.page.locator("#temp")).to_have_text("32°F")
        expect(self.page.locator("#current-weather")).to_contain_text("Cedar Springs")

    def test_unknown_city_and_bad_forecast_show_helpful_status(self):
        self.handlers["city"] = lambda q: {"results": []}
        self.open()
        self.search_city("Unknown City")
        expect(self.page.locator("#weatherStatus")).to_contain_text("City not found")
        self.handlers["city"] = lambda q: {"results": [CITY]}
        self.handlers["weather"] = lambda q: {"current": {"temperature_2m": None}}
        self.search_city()
        expect(self.page.locator("#weatherStatus")).to_contain_text("temporarily unavailable")
        expect(self.page.locator("#weatherDetails")).to_be_hidden()

    def test_manual_city_wins_over_late_location_callback(self):
        self.open(geo="late")
        self.search_city()
        expect(self.page.locator("#temp")).to_have_text("32°F")
        self.page.evaluate("finishLocation({coords:{latitude:0,longitude:0}})")
        expect(self.page.locator("#current-weather")).to_contain_text("Cedar Springs")
        self.assertEqual(self.calls.count("weather"), 1)

    def test_short_feed_rejects_unsafe_links_and_hides_missing_cards(self):
        self.handlers["news"] = lambda q: {"status": "ok", "items": [None, {"title": "Unsafe", "link": "javascript:alert(1)"}, *NEWS["items"][:1], *NEWS["items"][:1]]}
        self.open()
        self.assertEqual(self.page.locator("[data-news-card]:visible").count(), 1)
        expect(self.page.locator("#newsEmpty")).to_be_hidden()
        expect(self.page.locator("#source1")).to_have_text("News")

    def test_empty_primary_feed_uses_npr(self):
        self.handlers["news"] = lambda q: {"status": "ok", "items": []} if "bbci" in q["rss_url"][0] else NEWS
        self.open()
        expect(self.page.locator("#title3")).to_have_text("Test headline 3")
        self.assertEqual(self.calls.count("news"), 2)

    def test_news_failure_recovers_on_refresh(self):
        self.handlers["news"] = lambda q: 503
        self.open()
        expect(self.page.locator("#newsEmpty")).to_be_visible()
        expect(self.page.locator("#newsStatus")).to_contain_text("temporarily unavailable")
        self.handlers["news"] = lambda q: NEWS
        self.page.get_by_role("button", name="Refresh news", exact=True).click()
        expect(self.page.locator("#title3")).to_have_text("Test headline 3")
        expect(self.page.locator("#newsEmpty")).to_be_hidden()

    def test_cached_news_is_labeled_when_provider_fails(self):
        cache = {"fetchedAt": int(time.time() * 1000) - 3600000, "articles": [{"title": "Saved headline", "url": "https://news.example/saved"}]}
        self.handlers["news"] = lambda q: 429
        self.open(storage={"day2day.news.v1": cache})
        expect(self.page.locator("#title1")).to_have_text("Saved headline")
        expect(self.page.locator("#newsStatus")).to_contain_text("Showing saved headlines from")

    def test_legacy_ticker_is_restored_and_can_be_removed(self):
        self.open(storage={"stock1": "NVDA"})
        expect(self.page.locator("#yourStockName1")).to_have_text("NVDA")
        expect(self.page.locator("#yourClose1")).to_have_text("$105.00")
        expect(self.page.locator("#watchlistCount")).to_have_text("1 / 3")
        self.page.get_by_role("button", name="Remove stock 1", exact=True).click()
        expect(self.page.locator("#yourPrices1")).to_be_hidden()
        expect(self.page.locator("#watchlistCount")).to_have_text("0 / 3")
        self.assertIsNone(self.page.evaluate("localStorage.getItem('stock1')"))

    def test_enter_key_tracks_stock_and_invalid_ticker_does_not_fetch(self):
        self.open()
        before = self.calls.count("stock")
        self.page.locator("#input1").fill("bad symbol!")
        self.page.locator("#input1").press("Enter")
        expect(self.page.locator("#yourStatus1")).to_contain_text("valid ticker")
        self.assertEqual(self.calls.count("stock"), before)
        self.page.locator("#input1").fill("nvda")
        self.page.locator("#input1").press("Enter")
        expect(self.page.locator("#yourClose1")).to_have_text("$105.00")
        self.assertEqual(self.page.evaluate("localStorage.getItem('stock1')"), "NVDA")

    def test_removed_pending_ticker_is_not_restored_by_late_response(self):
        self.open()
        self.handlers["stock"] = lambda q: None
        self.page.locator("#input1").fill("NVDA")
        self.page.locator("#input1").press("Enter")
        expect(self.page.get_by_role("button", name="Remove stock 1", exact=True)).to_be_visible()
        self.page.get_by_role("button", name="Remove stock 1", exact=True).click()
        self.assertEqual(len(self.pending), 1)
        self.pending[0].fulfill(json=QUOTE)
        expect(self.page.locator("#yourStockName1")).to_have_text("Add a ticker")
        self.assertIsNone(self.page.evaluate("localStorage.getItem('stock1')"))

    def test_api_failures_do_not_leave_refresh_controls_disabled(self):
        self.open(geo="success")
        expect(self.page.locator("#temp")).to_have_text("32°F")
        for service in self.handlers: self.handlers[service] = lambda q: 503
        self.page.get_by_role("button", name="Refresh dashboard").click()
        expect(self.page.locator("#refreshAll")).to_be_enabled()
        expect(self.page.locator("#marketsRefresh")).to_be_enabled()
        expect(self.page.locator("#wordRefresh")).to_be_enabled()
        expect(self.page.locator("#weatherStatus")).to_contain_text("temporarily unavailable")
        expect(self.page.locator("#aaplStatus")).to_contain_text("Quote unavailable")
        expect(self.page.locator("#wordStatus")).to_contain_text("Couldn't refresh")

    def test_blocked_storage_does_not_break_features(self):
        self.open(geo="success", block_storage=True)
        expect(self.page.locator("#temp")).to_have_text("32°F")
        expect(self.page.locator("#aaplClose")).to_have_text("$105.00")
        self.page.get_by_role("button", name="Switch to dark mode").click()
        expect(self.page.locator("html")).to_have_attribute("data-theme", "dark")

    def test_layout_no_horizontal_overflow_and_unique_ids(self):
        self.open(geo="success")
        expect(self.page.locator("#temp")).to_have_text("32°F")
        for width in [320, 375, 768, 1024, 1440, 1920]:
            with self.subTest(width=width):
                self.page.set_viewport_size({"width": width, "height": 1000})
                self.assertFalse(self.page.evaluate("document.documentElement.scrollWidth > innerWidth"))
        self.assertTrue(self.page.evaluate("(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return new Set(ids).size===ids.length})()"))
        self.page.get_by_role("link", name="Markets", exact=True).click()
        self.assertTrue(self.page.url.endswith("#tech-stocks"))

if __name__ == "__main__": unittest.main()
