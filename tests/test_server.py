import http.client
import json
import queue
import tempfile
import threading
import time
import unittest
import xml.etree.ElementTree as ET
from dataclasses import asdict, replace
from pathlib import Path

from housemon.details import Details, Finish, Fixture, Opening, Roof
from housemon.garden import Garden, Plans
from housemon.hub import Hub
from housemon.layout import house_layout
from housemon import vesync
from housemon.readings import Area, ElectricMeter, LitterBox, Plan, Purifier, Reading, Sensor, Vacuum
from housemon.server import HouseServer, house_json
from housemon.example_house import HOUSE
from housemon.store import Store
from housemon.whisker import SignInNeeded, WhiskerError


class FakeLitter:
    """Stands in for whisker.WhiskerSource's act: records what it's asked, and does it, or raises `error`."""

    def __init__(self, error: Exception | None = None):
        self.error = error
        self.calls: list[tuple[str, str]] = []

    def act(self, box: str, action: str) -> str:
        self.calls.append((box, action))
        if self.error:
            raise self.error
        return "Started a clean cycle"


class FakePurifiers:
    """Stands in for vesync.VesyncSource's act: records what it's asked, and does it, or raises `error`."""

    def __init__(self, error: Exception | None = None):
        self.error = error
        self.calls: list[tuple[str, str, object]] = []

    def act(self, purifier: str, action: str, value) -> str:
        self.calls.append((purifier, action, value))
        if self.error:
            raise self.error
        return "Set its fan to 3"


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.dir.name) / "test.sqlite3")
        self.hub = Hub(self.store)
        self.sensors = [room.sensor for room in HOUSE]
        self.areas = [Area("Porch", "Main", (Plan(0, 46, 14, 6), Plan(14, 44, 6, 8)))]
        self.details = Details(
            lot=((-10, -10), (70, -10), (70, 60), (-10, 60)),
            grade=-0.5,
            finishes={"Office": Finish("carpet")},
            roofs=(Roof("Roof", 0, 0, 60, 50, eave=9, peak=14, ridge="x"),),
            openings=(Opening("Office door", "door", "Office", "front", 1, 3, 6.67),),
            fixtures=(
                Fixture("Litter box", "litter box", "Office", 1, 1, 2, 2.25, 2.5, whisker="Litter-Robot"),
                Fixture("Purifier", "air purifier", "Office", 4, 1, 0.9, 0.9, 1.71, vesync="Air purifier"),
                Fixture("Meter", "electric meter", None, -0.75, 5, 0.75, 0.9, 1.2, lift=4, xcel=True),
            ),
        )
        self.server = HouseServer(("127.0.0.1", 0), self.hub, self.store, self.sensors, self.areas, self.details)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.store.close()
        self.dir.cleanup()

    def get(self, path: str) -> tuple[int, str, bytes]:
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request("GET", path)
        response = conn.getresponse()
        result = response.status, response.getheader("Content-Type"), response.read()
        conn.close()
        return result

    def test_serves_the_page_and_its_assets(self):
        assets = [
            ("/", "text/html"), ("/app.js", "text/javascript"), ("/model.js", "text/javascript"), ("/corners.js", "text/javascript"), ("/style.css", "text/css"),
            ("/garden.html", "text/html"), ("/garden.js", "text/javascript"), ("/plants.json", "application/json"),
            ("/logo.svg", "image/svg+xml"), ("/apple-touch-icon.png", "image/png"),
        ]
        for path, kind in assets:
            status, content_type, body = self.get(path)
            self.assertEqual(status, 200, path)
            self.assertTrue(content_type.startswith(kind), content_type)
            self.assertGreater(len(body), 100)

    def test_a_browser_may_keep_the_page_but_not_the_readings(self):
        # Firefox shows a bookmark no icon if the icon came no-store.
        for path, cache in [("/", "no-cache"), ("/logo.svg", "no-cache"), ("/api/sensors", "no-store")]:
            conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
            conn.request("GET", path)
            response = conn.getresponse()
            response.read()
            conn.close()
            self.assertEqual(response.getheader("Cache-Control"), cache, path)

    def test_the_logo_is_well_formed(self):
        # A browser reads an SVG image as XML, strictly: one that isn't well formed, as with "--" in a comment, shows
        # nothing at all.
        self.assertEqual(ET.fromstring(self.get("/logo.svg")[2]).tag, "{http://www.w3.org/2000/svg}svg")
        self.assertTrue(self.get("/apple-touch-icon.png")[2].startswith(b"\x89PNG\r\n\x1a\n"))

    def test_unknown_paths_are_not_found(self):
        self.assertEqual(self.get("/../housemon/server.py")[0], 404)
        self.assertEqual(self.get("/api/nothing")[0], 404)

    def test_sensors_include_the_latest_reading(self):
        reading = Reading(self.sensors[0].id, time.time(), 21.3, 36.5, 90, -60)
        self.hub.publish(reading)
        body = json.loads(self.get("/api/sensors")[2])
        sensors = body["sensors"]
        self.assertEqual([s["name"] for s in sensors], [s.name for s in self.sensors])
        self.assertEqual(sensors[0]["reading"], reading.to_json())
        self.assertIsNone(sensors[1]["reading"])
        # Each plan with its share of the wall on each side (layout.py): this one's outer walls, and half of one shared.
        self.assertEqual(sensors[0]["plan"], {**asdict(self.sensors[0].plan), "sides": {"back": 1, "front": 0.5, "left": 1, "right": 1}})
        self.assertEqual([s["heated"] for s in sensors], [s.heated for s in self.sensors])
        self.assertEqual([s["outside"] for s in sensors], [s.outside for s in self.sensors])
        family_room = next(s for s in self.sensors if s.name == "Family room")  # in pieces: a list of plans
        plans = sensors[self.sensors.index(family_room)]["plan"]
        self.assertEqual([{k: v for k, v in p.items() if k != "sides"} for p in plans], [asdict(plan) for plan in family_room.plan])
        self.assertEqual(body["areas"][0]["name"], "Porch")
        self.assertIsNone(body["areas"][0]["part_of"])
        self.assertEqual([{k: v for k, v in p.items() if k != "sides"} for p in body["areas"][0]["plan"]], [asdict(p) for p in self.areas[0].plan])
        self.assertEqual(body["wall"], 0.33)
        details = body["details"]
        self.assertEqual((details["lot"], details["grade"]), ([[-10, -10], [70, -10], [70, 60], [-10, 60]], -0.5))
        self.assertEqual(details["finishes"], {"Office": {"floor": "carpet", "walls": "paint"}})
        self.assertEqual(details["roofs"][0]["ridge"], "x")
        self.assertEqual(details["openings"][0]["room"], "Office")
        self.assertEqual(details["trees"], [])

    def test_a_sensor_beside_a_rooms_own_has_no_plan_and_names_the_room(self):
        room = self.sensors[0]
        beside = Sensor(f"{room.id}-ecobee", "SmartSensor", room.floor, None, room.heated, beside=room.id)
        sent = house_json(self.sensors + [beside], self.areas, self.details)["sensors"]
        self.assertIsNone(sent[0]["beside"])
        self.assertEqual((sent[-1]["name"], sent[-1]["plan"], sent[-1]["beside"]), ("SmartSensor", None, room.id))

    def test_a_sensor_sends_the_temperature_its_card_warns_below(self):
        sensors = [replace(self.sensors[0], warn_below_c=10.0), *self.sensors[1:]]
        sent = house_json(sensors, self.areas, self.details)["sensors"]
        self.assertEqual([s["warn_below_c"] for s in sent], [10.0] + [None] * (len(sensors) - 1))

    def test_sensors_include_each_litter_boxs_latest_state(self):
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["litter_boxes"], {"Litter box": None})
        state = LitterBox("Litter box", time.time(), "DF1", 28, 93.3)
        self.hub.publish(state)
        self.hub.publish(LitterBox("Gone", time.time(), "RDY", 0, 0.0))  # from before the house file changed
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["litter_boxes"], {"Litter box": state.to_json()})
        self.assertEqual(state.to_json()["text"], "Drawer almost full, 2 cycles left")
        self.assertEqual(self.store.latest(), {})  # only readings are stored

    def test_sensors_include_each_air_purifiers_latest_state(self):
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["purifiers"], {"Purifier": None})
        state = Purifier("Purifier", time.time(), True, True, "auto", 2, 4, 80, 14, 2)
        self.hub.publish(state)
        self.hub.publish(Purifier("Gone", time.time(), True, False, "auto", 0, 4))  # from before the house file changed
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["purifiers"], {"Purifier": state.to_json()})
        self.assertEqual(self.store.latest(), {})  # only readings are stored

    def test_sensors_include_the_electric_meters_latest_reading_which_is_stored(self):
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["electric_meters"], {"Meter": None})
        now = time.time()
        reading = ElectricMeter("Meter", now, 1234.5, 23456.789, None, 8.4, now - 3600)
        self.hub.publish(reading)
        self.hub.publish(ElectricMeter("Gone", now, 100, 5.0))  # from before the house file changed
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["electric_meters"], {"Meter": reading.to_json()})
        self.assertEqual(self.store.first_electric("Meter", now - 60), (now, 23456.789))  # for the day's use
        self.assertEqual(self.store.latest(), {})  # not a room's reading

    def test_details_place_things_against_walls(self):
        office = next(s for s in self.sensors if s.name == "Office")
        details = replace(self.details, fixtures=(Fixture("Desk", "appliance", "Office", 4, 4, 3, 2, 2.5, against=("right",)),),
                          openings=(Opening("Opening", "opening", "Office", "back", None, None, 7),))
        body = house_json(self.sensors, self.areas, details)
        (desk,) = body["details"]["fixtures"]
        layout = house_layout(self.sensors, self.areas, details)
        self.assertAlmostEqual(desk["x"], office.plan.width - layout.inward(office.plan, "right") - 3)
        (opening,) = body["details"]["openings"]
        self.assertAlmostEqual(opening["offset"], layout.inward(office.plan, "left"))
        self.assertAlmostEqual(opening["offset"] + opening["width"], office.plan.width - layout.inward(office.plan, "right"))

    def test_the_house_is_refreshed_before_it_is_sent(self):
        calls = []
        server = HouseServer(("127.0.0.1", 0), self.hub, self.store, self.sensors, refresh=lambda: calls.append(1))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            conn = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
            conn.request("GET", "/api/sensors")
            conn.getresponse().read()
            conn.close()
            self.assertEqual(calls, [1])
        finally:
            server.shutdown()
            server.server_close()

    def test_the_house_says_where_its_garden_is(self):
        self.assertIsNone(json.loads(self.get("/api/sensors")[2])["garden"])  # unless the house file says
        site = Garden(latitude=40, facing=0, last_frost=(4, 30), first_frost=(10, 15))
        self.server.garden = site
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["garden"], {"latitude": 40, "facing": 0, "last_frost": [4, 30], "first_frost": [10, 15]})
        self.assertEqual(house_json(self.sensors, self.areas, self.details, garden=site)["garden"]["facing"], 0)

    def test_the_gardens_plans_are_kept_a_bed_at_a_time(self):
        self.assertEqual(self.get("/api/garden")[0], 404)  # a server given nowhere to keep them has none
        self.server.plans = Plans(Path(self.dir.name) / "garden.json")
        self.assertEqual(json.loads(self.get("/api/garden")[2]), {"beds": {}})
        tomato = [{"plant": "tomato", "x": 0, "y": 0}]
        status, body = self.put("/api/garden", json.dumps({"bed": "North bed", "plants": tomato}).encode())
        self.assertEqual((status, json.loads(body)), (200, {"beds": {"North bed": tomato}}))
        status, _ = self.put("/api/garden", json.dumps({"bed": "South bed", "plants": [{"plant": "carrot", "x": 1, "y": 1}]}).encode())
        self.assertEqual(json.loads(self.get("/api/garden")[2])["beds"]["North bed"], tomato)  # the other bed stays
        for bad in (b"not json", b"[]", b'{"bed": "North bed"}', json.dumps({"bed": "North bed", "plants": [{"plant": "\u00e9", "x": 0, "y": 0}]}).encode()):
            with self.subTest(bad=bad):
                self.assertEqual(self.put("/api/garden", bad)[0], 400)
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.putrequest("PUT", "/api/garden")
        conn.putheader("Content-Type", "application/json")
        conn.putheader("Content-Length", "300000")  # said, not sent: it's refused before it's read
        conn.endheaders()
        self.assertEqual(conn.getresponse().status, 413)
        conn.close()
        self.assertEqual(json.loads(self.get("/api/garden")[2])["beds"]["North bed"], tomato)
        self.assertEqual(self.put("/api/sensors", b"{}")[0], 404)

    def test_the_gardens_plans_refuse_other_sites_and_forms(self):
        self.server.plans = Plans(Path(self.dir.name) / "garden.json")
        body = json.dumps({"bed": "North bed", "plants": [{"plant": "tomato", "x": 0, "y": 0}]}).encode()
        for headers, status in [({"Origin": "https://evil.example"}, 403), ({"Host": "evil.example"}, 403), ({"Content-Type": "text/plain"}, 415)]:
            with self.subTest(headers=headers):
                self.assertEqual(self.request("PUT", "/api/garden", body, headers)[0], status)
        self.assertEqual(self.request("GET", "/api/garden", None, {"Host": "evil.example:8000"})[0], 403)  # DNS rebinding
        self.assertEqual(json.loads(self.get("/api/garden")[2]), {"beds": {}})  # nothing refused was saved
        own = {"Origin": f"http://127.0.0.1:{self.server.server_port}"}
        self.assertEqual(self.request("PUT", "/api/garden", body, own)[0], 200)

    def test_litter_box_commands_go_to_its_robot(self):
        command = json.dumps({"box": "Litter box", "action": "clean"}).encode()
        self.assertEqual(self.request("POST", "/api/litter-box", command, {})[0], 404)  # not signed in to Whisker
        self.assertFalse(json.loads(self.get("/api/sensors")[2])["litter_commands"])
        self.server.litter = litter = FakeLitter()
        self.assertTrue(json.loads(self.get("/api/sensors")[2])["litter_commands"])
        status, body = self.request("POST", "/api/litter-box", command, {})
        self.assertEqual((status, json.loads(body)), (200, {"done": "Started a clean cycle"}))
        self.assertEqual(litter.calls, [("Litter box", "clean")])

    def test_air_purifier_commands_go_to_its_purifier(self):
        command = json.dumps({"purifier": "Purifier", "action": "level", "value": 3}).encode()
        self.assertEqual(self.request("POST", "/api/purifier", command, {})[0], 404)  # not signed in to VeSync
        self.assertFalse(json.loads(self.get("/api/sensors")[2])["purifier_commands"])
        self.server.purifiers = purifiers = FakePurifiers()
        self.assertTrue(json.loads(self.get("/api/sensors")[2])["purifier_commands"])
        status, body = self.request("POST", "/api/purifier", command, {})
        self.assertEqual((status, json.loads(body)), (200, {"done": "Set its fan to 3"}))
        self.assertEqual(purifiers.calls, [("Purifier", "level", 3)])

    def test_air_purifier_commands_refuse_other_sites_and_forms_and_say_why_they_fail(self):
        self.server.purifiers = purifiers = FakePurifiers()
        command = json.dumps({"purifier": "Purifier", "action": "power", "value": False}).encode()
        for headers, status in [({"Origin": "https://evil.example"}, 403), ({"Host": "evil.example"}, 403), ({"Content-Type": "text/plain"}, 415)]:
            with self.subTest(headers=headers):
                self.assertEqual(self.request("POST", "/api/purifier", command, headers)[0], status)
        self.assertEqual(purifiers.calls, [])
        for error, status, said in [
            (LookupError("no air purifier 'Purifier' names a Levoit purifier"), 404, "names a Levoit purifier"),
            (ValueError("a mode is auto, sleep, manual"), 400, "a mode is"),
            (vesync.VesyncError("Purifier is off: turn it on first"), 502, "Couldn't: Purifier is off: turn it on first."),
            (vesync.SignInNeeded("VeSync no longer takes the saved sign-in"), 502, "--vesync-sign-in"),
            (OSError("network is down"), 502, "network is down"),
        ]:
            with self.subTest(error=error):
                self.server.purifiers = FakePurifiers(error)
                status_got, body = self.request("POST", "/api/purifier", command, {})
                self.assertEqual(status_got, status)
                self.assertIn(said, json.loads(body)["error"])
        self.server.purifiers = FakePurifiers()
        for body in (b"[]", b"not json", json.dumps({"purifier": "Purifier"}).encode()):
            with self.subTest(body=body):
                self.assertEqual(self.request("POST", "/api/purifier", body, {})[0], 400)

    def test_litter_box_commands_refuse_other_sites_and_forms(self):
        self.server.litter = litter = FakeLitter()
        command = json.dumps({"box": "Litter box", "action": "clean"}).encode()
        for headers, status in [({"Origin": "https://evil.example"}, 403), ({"Host": "evil.example"}, 403), ({"Content-Type": "text/plain"}, 415)]:
            with self.subTest(headers=headers):
                self.assertEqual(self.request("POST", "/api/litter-box", command, headers)[0], status)
        self.assertEqual(litter.calls, [])

    def test_a_litter_box_command_that_fails_says_why(self):
        command = json.dumps({"box": "Litter box", "action": "clean"}).encode()
        for error, status, said in [
            (LookupError("no litter box 'Litter box' names a Litter-Robot"), 404, "names a Litter-Robot"),
            (ValueError("no action 'clean'"), 400, "no action"),
            (WhiskerError("Litter box is offline"), 502, "Couldn't: Litter box is offline."),
            (SignInNeeded("Whisker no longer takes the saved sign-in"), 502, "--whisker-sign-in"),
            (OSError("network is down"), 502, "network is down"),
        ]:
            with self.subTest(error=error):
                self.server.litter = FakeLitter(error)
                status_got, body = self.request("POST", "/api/litter-box", command, {})
                self.assertEqual(status_got, status)
                self.assertIn(said, json.loads(body)["error"])
        self.server.litter = FakeLitter()
        for body in (b"[]", b"not json", json.dumps({"box": "Litter box"}).encode()):
            with self.subTest(body=body):
                self.assertEqual(self.request("POST", "/api/litter-box", body, {})[0], 400)

    def request(self, method: str, path: str, body: bytes | None, headers: dict[str, str]) -> tuple[int, bytes]:
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request(method, path, body, {"Content-Type": "application/json", **headers})
        response = conn.getresponse()
        result = response.status, response.read()
        conn.close()
        return result

    def put(self, path: str, body: bytes) -> tuple[int, bytes]:
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request("PUT", path, body, {"Content-Type": "application/json"})
        response = conn.getresponse()
        result = response.status, response.read()
        conn.close()
        return result

    def test_details_are_null_for_a_source_without_them(self):
        server = HouseServer(("127.0.0.1", 0), self.hub, self.store, self.sensors)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            conn = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
            conn.request("GET", "/api/sensors")
            self.assertIsNone(json.loads(conn.getresponse().read())["details"])
            conn.close()
        finally:
            server.shutdown()
            server.server_close()

    def test_history_returns_bucketed_series(self):
        now = time.time()
        self.store.add_many(Reading("sim-office", now - 60 * i, 18.0, 40.0) for i in range(30))
        history = json.loads(self.get("/api/history?hours=6")[2])
        self.assertEqual(history["bucket"], 60)
        self.assertEqual(len(history["series"]["sim-office"]), 30)
        self.assertEqual(json.loads(self.get("/api/history?hours=720")[2])["bucket"], 87 * 60)  # 500 points

    def test_history_can_leave_simulated_readings_out(self):
        now = time.time()
        self.store.add_many(Reading("sim-office", now - 60 * i, 18.0, 40.0, simulated=i >= 10) for i in range(30))
        self.assertEqual(len(json.loads(self.get("/api/history?hours=6")[2])["series"]["sim-office"]), 30)
        self.assertEqual(len(json.loads(self.get("/api/history?hours=6&simulated=0")[2])["series"]["sim-office"]), 10)

    def test_history_rejects_bad_ranges(self):
        for hours in ["0", "-1", "nan", "inf", "lots", str(24 * 400)]:
            self.assertEqual(self.get(f"/api/history?hours={hours}")[0], 400, hours)

    def test_stream_pushes_each_new_reading(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request("GET", "/api/stream")
        response = conn.getresponse()
        self.assertEqual(response.getheader("Content-Type"), "text/event-stream")
        self.assertEqual(response.readline(), b"retry: 3000\n")
        reading = Reading(self.sensors[2].id, time.time(), 20.1, 33.0, 100, -72)
        self.hub.publish(reading)
        lines = [response.readline() for _ in range(2)]
        self.assertEqual(lines[1], b"data: " + json.dumps(reading.to_json()).encode() + b"\n")
        state = LitterBox("Litter box", time.time(), "CCP", 4, 13.3)
        self.hub.publish(state)
        lines = [response.readline() for _ in range(3)]
        self.assertEqual(lines[1:], [b"event: litter-box\n", b"data: " + json.dumps(state.to_json()).encode() + b"\n"])
        conn.close()

    def test_stream_pushes_each_air_purifiers_state(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request("GET", "/api/stream")
        response = conn.getresponse()
        self.assertEqual(response.readline(), b"retry: 3000\n")
        state = Purifier("Purifier", time.time(), True, True, "sleep", 1, 4, 80, 3, 1)
        self.hub.publish(state)
        lines = [response.readline() for _ in range(3)]
        self.assertEqual(lines[1:], [b"event: purifier\n", b"data: " + json.dumps(state.to_json()).encode() + b"\n"])
        conn.close()

    def test_stream_pushes_the_electric_meters_reading(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request("GET", "/api/stream")
        response = conn.getresponse()
        self.assertEqual(response.readline(), b"retry: 3000\n")
        reading = ElectricMeter("Meter", time.time(), -350, 100.0, 4.5, simulated=True)
        self.hub.publish(reading)
        lines = [response.readline() for _ in range(3)]
        self.assertEqual(lines[1:], [b"event: electric-meter\n", b"data: " + json.dumps(reading.to_json()).encode() + b"\n"])
        conn.close()

    def test_vacuums_come_with_the_house_and_down_the_stream(self):
        self.assertEqual(json.loads(self.get("/api/sensors")[2])["vacuums"], [])
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        conn.request("GET", "/api/stream")
        response = conn.getresponse()
        self.assertEqual(response.readline(), b"retry: 3000\n")
        vacuum = Vacuum("mova-1", "P10 Pro Ultra", "Charging", 87, time.time())
        self.hub.publish_vacuum(vacuum)
        lines = [response.readline() for _ in range(3)]
        self.assertEqual(lines[1:], [b"event: vacuum\n", b"data: " + json.dumps(vacuum.to_json()).encode() + b"\n"])
        conn.close()
        self.hub.publish_vacuum(Vacuum("mova-1", "P10 Pro Ultra", "Vacuuming", 80, time.time()))
        self.assertEqual([(v["name"], v["state"]) for v in json.loads(self.get("/api/sensors")[2])["vacuums"]], [("P10 Pro Ultra", "Vacuuming")])


class HubTest(unittest.TestCase):
    def test_a_stalled_client_does_not_block_the_others(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp) / "test.sqlite3")
            hub = Hub(store)
            stalled, healthy = hub.subscribe(maxsize=1), hub.subscribe()
            for i in range(3):
                hub.publish(Reading("a", 1000 + 60 * i, 20.0, 35.0))
            self.assertEqual(stalled.qsize(), 1)
            self.assertEqual(healthy.qsize(), 3)
            hub.unsubscribe(healthy)
            hub.publish(Reading("a", 2000, 20.0, 35.0))
            self.assertEqual(healthy.qsize(), 3)
            self.assertEqual(hub.latest()["a"].ts, 2000)
            store.close()


if __name__ == "__main__":
    unittest.main()
