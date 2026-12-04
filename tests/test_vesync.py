import hashlib
import io
import json
import stat
import tempfile
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

from housemon import vesync
from housemon.readings import Purifier

EMAIL, PASSWORD = "cat@example.com", "purr"


def device(name: str = "Air purifier", kind: str = "LAP-C401S-WUSR", cid: str = "vsaq1234") -> dict:
    """A device as VeSync lists it."""
    return {
        "deviceName": name, "deviceType": kind, "cid": cid, "uuid": "u-" + cid, "configModule": "WFON_AP_LAP-C401S-WUSR_US",
        "type": "wifi-air", "connectionStatus": "online", "deviceStatus": "on", "deviceRegion": "US", "isOwner": True,
    }


class FakeVesync:
    """Answers as VeSync's cloud answers its app: signing in in two steps, at the region the account is kept in, listing
    the account's devices, and a Core purifier's status and the commands pyvesync sends one."""

    def __init__(self, devices: list[dict] | None = None, region: str = "US"):
        self.region = region  # where the account is kept
        self.devices = [device()] if devices is None else devices
        self.calls: list[tuple[str, dict, dict]] = []  # (URL, body, headers)
        self.token = "T1"
        self.lapsed = False  # the token no longer taken
        self.offline: set[str] = set()  # cids VeSync can't reach
        self.commands: list[tuple[str, str, dict]] = []  # (cid, method, data), each taken
        self.status = {
            d["cid"]: {
                "enabled": True, "filter_life": 92, "mode": "auto", "level": 2, "levelNew": 0, "air_quality": 2,
                "air_quality_value": 14, "display": True, "child_lock": False, "device_error_code": 0,
                "configuration": {"display": True, "display_forever": True, "auto_preference": {"type": "default", "room_size": 0}},
            }
            for d in self.devices
        }

    def open(self, request, timeout=None):
        headers = {k.lower(): v for k, v in request.header_items()}
        body = json.loads(request.data)
        self.calls.append((request.full_url, body, headers))
        region = next(r for r, base in vesync.API.items() if request.full_url.startswith(base))
        path = request.full_url.removeprefix(vesync.API[region])
        answer = {
            "/globalPlatform/api/accountAuth/v1/authByPWDOrOTM": self.authorize,
            "/user/api/accountManage/v1/loginByAuthorizeCode4Vesync": self.login,
            "/cloud/v1/deviceManaged/devices": self.list_devices,
            "/cloud/v2/deviceManaged/bypassV2": self.bypass,
        }[path](body, region)
        return io.BytesIO(json.dumps({"traceId": body.get("traceId"), "msg": "request success", **answer}).encode())

    def authorize(self, body, region):
        if body["email"] != EMAIL or body["password"] != hashlib.md5(PASSWORD.encode()).hexdigest():
            return {"code": -11201022, "msg": "password error", "result": None}
        return {"code": 0, "result": {"accountID": "1234", "authorizeCode": "AC1"}}

    def login(self, body, region):
        if body["authorizeCode"] != "AC1":
            return {"code": -11000000, "msg": "bad code", "result": None}
        if region != self.region:  # kept in the other region: VeSync says where, and gives a token to move there with
            country = "DE" if self.region == "EU" else "US"
            return {"code": -11260022, "msg": "cross region", "result": {
                "accountID": "1234", "acceptLanguage": "en", "countryCode": country, "token": "", "bizToken": "BT", "currentRegion": self.region,
            }}
        if body["userCountryCode"] not in vesync.NON_EU and region == "EU" and body.get("bizToken") not in (None, "BT"):
            return {"code": -11000000, "msg": "bad biz token", "result": None}
        return {"code": 0, "result": {"accountID": "1234", "acceptLanguage": "en", "countryCode": body["userCountryCode"], "token": self.token}}

    def _taken(self, body) -> bool:
        return not self.lapsed and body.get("token") == self.token and body.get("accountID") == "1234"

    def list_devices(self, body, region):
        if not self._taken(body):
            return {"code": -11001000, "msg": "token expired", "result": None}
        return {"code": 0, "result": {"total": len(self.devices), "pageSize": 100, "pageNo": 1, "list": self.devices}}

    def bypass(self, body, region):
        if not self._taken(body):
            return {"code": -11001000, "msg": "token expired", "result": None}
        cid, payload = body["cid"], body["payload"]
        if cid in self.offline:
            return {"code": -11300030, "msg": "device offline", "result": None}
        if (body["deviceId"], body["configModel"]) != (cid, body["configModule"]) or payload["source"] != "APP":
            return {"code": -11000000, "msg": "bad request", "result": None}
        status, method, data = self.status[cid], payload["method"], payload["data"]
        if method == "getPurifierStatus":
            return {"code": 0, "result": {"code": 0, "result": status}}
        if method == "setSwitch" and isinstance(data.get("enabled"), bool) and data.get("id") == 0:
            status["enabled"] = data["enabled"]
        elif method == "setPurifierMode" and data.get("mode") in ("auto", "sleep"):
            status["mode"] = data["mode"]
        elif method == "setLevel" and data.get("type") == "wind" and data.get("level") in (1, 2, 3, 4) and data.get("id") == 0:
            status.update(mode="manual", level=data["level"])
        else:
            return {"code": 0, "result": {"code": -1, "result": None}}
        self.commands.append((cid, method, data))
        return {"code": 0, "result": {"code": 0, "result": {}}}


class SignInTest(unittest.TestCase):
    def test_signs_in_with_the_passwords_digest_for_a_token(self):
        fake = FakeVesync()
        saved = vesync.sign_in(EMAIL, PASSWORD, "us", fake)
        self.assertEqual((saved["token"], saved["account_id"], saved["country"], saved["region"]), ("T1", "1234", "US", "US"))
        self.assertTrue(saved["terminal_id"].startswith("2"))
        self.assertEqual([url.rsplit("/", 1)[1] for url, _, _ in fake.calls], ["authByPWDOrOTM", "loginByAuthorizeCode4Vesync"])
        self.assertTrue(all(url.startswith(vesync.API["US"]) for url, _, _ in fake.calls))
        self.assertFalse(any(PASSWORD in json.dumps(body) for _, body, _ in fake.calls))
        self.assertEqual(fake.calls[0][2]["user-agent"], vesync.AGENT)

    def test_signs_in_where_the_account_is_kept(self):
        fake = FakeVesync(region="EU")
        saved = vesync.sign_in(EMAIL, PASSWORD, "US", fake)
        self.assertEqual((saved["country"], saved["region"], saved["token"]), ("DE", "EU", "T1"))
        last = fake.calls[-1]
        self.assertTrue(last[0].startswith(vesync.API["EU"]))
        self.assertEqual((last[1]["bizToken"], last[1]["regionChange"], last[1]["userCountryCode"]), ("BT", "lastRegion", "DE"))

    def test_says_what_it_wouldnt_take(self):
        with self.assertRaisesRegex(vesync.VesyncError, "didn't take that email and password"):
            vesync.sign_in(EMAIL, "wrong", "US", FakeVesync())

    def test_reads_its_error_codes_by_their_thousands(self):
        self.assertEqual(vesync._kind(-11001000), "token")
        self.assertEqual(vesync._kind(-11001022), "token")
        self.assertEqual(vesync._kind(-11300030), "offline")
        self.assertEqual(vesync._kind(4041004), "offline")
        self.assertIsNone(vesync._kind(-11999999))
        self.assertIsNone(vesync._kind("not a code"))

    def test_knows_the_core_purifiers_fan_speeds(self):
        for kind, speeds in [("Core200S", 3), ("LAP-C202S-WUSR", 3), ("Core300S", 3), ("LAP-C302S-WUSB", 3), ("Core400S", 4),
                             ("LAP-C401S-WUSR", 4), ("LAP-C401S-WAAA", 4), ("Core600S", 4), ("LAP-C601S-WEU", 4)]:
            with self.subTest(kind=kind):
                self.assertEqual(vesync.levels(kind), speeds)
        for kind in ("LV-PUR131S", "LAP-V201S-AUSR", "ESL100", ""):
            self.assertIsNone(vesync.levels(kind))


class SignInInteractivelyTest(unittest.TestCase):
    def test_asks_signs_in_saves_and_lists_the_devices_to_name(self):
        fake = FakeVesync([device(), device("Fan", "LTF-F422S-WUS", "fan1"), device("Bedroom", "Core200S", "c2")])
        fake.status["c2"].pop("air_quality_value")
        fake.offline.add("c2")
        asked, out = [], io.StringIO()
        with tempfile.TemporaryDirectory() as folder, unittest.mock.patch("sys.stdout", out):
            path = Path(folder) / "vesync.json"
            vesync.sign_in_interactively(path, lambda q: asked.append(q) or ("" if "country" in q else EMAIL), lambda q: PASSWORD, fake)
            self.assertEqual(json.loads(path.read_text())["token"], "T1")
        self.assertEqual(len(asked), 2)  # the country, US unless given, and the email; the password hidden
        said = out.getvalue()
        self.assertIn("'Air purifier': a LAP-C401S-WUSR, auto, fan 2, PM2.5 14 µg/m³, filter 92% left", said)
        self.assertIn("'Fan': a LTF-F422S-WUS, not a Levoit Core purifier", said)
        self.assertIn("'Bedroom': a Core200S, offline", said)
        self.assertIn('vesync="<name>"', said)


class AccountTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = Path(self.dir.name) / "data" / "vesync.json"
        self.fake = FakeVesync()
        self.account = vesync.Account(self.path, self.fake)
        self.account.save(vesync.sign_in(EMAIL, PASSWORD, "US", self.fake))

    def tearDown(self):
        self.dir.cleanup()

    def test_keeps_its_sign_in_readable_only_by_its_owner_and_not_the_password(self):
        self.assertEqual(stat.S_IMODE(self.path.stat().st_mode), 0o600)
        saved = json.loads(self.path.read_text())
        self.assertEqual(saved["token"], "T1")
        self.assertNotIn(PASSWORD, self.path.read_text())
        self.assertNotIn(hashlib.md5(PASSWORD.encode()).hexdigest(), self.path.read_text())

    def test_lists_its_devices_and_asks_a_purifier_its_status(self):
        [found] = self.account.devices()
        self.assertEqual(found["deviceName"], "Air purifier")
        status = self.account.status(found)
        self.assertEqual((status["mode"], status["air_quality_value"]), ("auto", 14))
        url, body, _ = self.fake.calls[-1]
        self.assertEqual(url, vesync.API["US"] + "/cloud/v2/deviceManaged/bypassV2")
        self.assertEqual(body["payload"], {"method": "getPurifierStatus", "source": "APP", "data": {}})

    def test_a_purifier_it_cant_reach_is_offline(self):
        self.fake.offline.add("vsaq1234")
        with self.assertRaises(vesync.Offline):
            self.account.status(device())

    def test_a_lapsed_token_says_to_sign_in_again(self):
        self.fake.lapsed = True
        with self.assertRaises(vesync.SignInNeeded):
            self.account.devices()
        with self.assertRaises(vesync.SignInNeeded):
            vesync.Account(Path(self.dir.name) / "none.json", self.fake).devices()


class VesyncSourceTest(unittest.TestCase):
    def source(self, warned: list | None = None, names=None, fake: FakeVesync | None = None):
        fake = fake or FakeVesync()
        account = vesync.Account(Path(tempfile.mkdtemp()) / "vesync.json", fake)
        account.save(vesync.sign_in(EMAIL, PASSWORD, "US", fake))
        names = names or {"air purifier": "Purifier"}
        warn = warned.append if warned is not None else (lambda message: None)
        return fake, vesync.VesyncSource(account, lambda: names, warn=warn)

    def test_reads_the_air_purifiers_named_for_its_purifiers(self):
        fake, source = self.source()
        [state] = source.poll(1000.0)
        self.assertEqual(state, Purifier("Purifier", 1000.0, True, True, "auto", 2, 4, 92, 14, 2))
        self.assertEqual(state.to_json()["text"], "Auto, fan 2")
        self.assertEqual(state.to_json()["quality"], "Good")

    def test_lists_its_devices_now_and_then_not_each_poll(self):
        fake, source = self.source()
        source.poll(1000.0)
        source.poll(1060.0)
        listed = lambda: sum(1 for url, _, _ in fake.calls if url.endswith("/devices"))
        self.assertEqual(listed(), 1)
        source.poll(1000.0 + vesync.LIST)
        self.assertEqual(listed(), 2)

    def test_an_offline_purifier_shows_offline(self):
        fake, source = self.source()
        fake.offline.add("vsaq1234")
        [state] = source.poll(1000.0)
        self.assertEqual((state.online, state.to_json()["text"], state.to_json()["attention"]), (False, "Offline", True))

    def test_warns_once_of_a_name_the_account_has_no_purifier_by_or_isnt_a_core(self):
        warned = []
        fake, source = self.source(warned, {"Bedroom": "Bedroom purifier", "Fan": "Fan"}, FakeVesync([device(), device("Fan", "LTF-F422S-WUS", "fan1")]))
        self.assertEqual(source.poll(1000.0), [])
        source.poll(1000.0 + vesync.RELIST)
        self.assertEqual(len(warned), 2)
        self.assertIn("no device named 'Bedroom'", warned[0])
        self.assertIn("'Air purifier'", warned[0])
        self.assertIn("'Fan' is a LTF-F422S-WUS, not a Levoit Core purifier", warned[1])

    def test_matches_a_name_whatever_its_case_and_the_spaces_round_it(self):
        warned = []
        fake, source = self.source(warned, {"  AIR PURIFIER": "Purifier"}, FakeVesync([device("Air purifier ")]))
        [state] = source.poll(1000.0)
        self.assertEqual((state.name, state.online, warned), ("Purifier", True, []))

    def test_lists_again_for_a_name_its_not_heard_of_but_not_every_poll(self):
        fake, source = self.source()
        source.poll(1000.0)
        fake.devices[0]["deviceName"] = "Renamed"
        source.purifiers = lambda: {"Renamed": "Purifier"}
        listed = lambda: sum(1 for url, _, _ in fake.calls if url.endswith("/devices"))
        self.assertEqual(source.poll(1060.0), [])  # listed too recently to list again
        self.assertEqual(len(source.poll(1000.0 + vesync.RELIST)), 1)
        self.assertEqual(listed(), 2)


class CommandTest(unittest.TestCase):
    def source(self):
        fake = FakeVesync()
        account = vesync.Account(Path(tempfile.mkdtemp()) / "vesync.json", fake)
        account.save(vesync.sign_in(EMAIL, PASSWORD, "US", fake))
        return fake, vesync.VesyncSource(account, lambda: {"Air purifier": "Purifier"})

    def test_turns_it_off_and_on(self):
        fake, source = self.source()
        self.assertEqual(source.act("Purifier", "power", False), "Turned it off")
        self.assertEqual(source.act("Purifier", "power", True), "Turned it on")
        self.assertEqual(fake.commands, [("vsaq1234", "setSwitch", {"enabled": False, "id": 0}), ("vsaq1234", "setSwitch", {"enabled": True, "id": 0})])

    def test_sets_its_mode_and_manual_is_its_fan_at_the_speed_its_at(self):
        fake, source = self.source()
        self.assertEqual(source.act("Purifier", "mode", "sleep"), "Set it to sleep")
        fake.status["vsaq1234"]["level"] = 3
        self.assertEqual(source.act("Purifier", "mode", "manual"), "Set it to manual")
        self.assertEqual(fake.commands, [
            ("vsaq1234", "setPurifierMode", {"mode": "sleep"}), ("vsaq1234", "setLevel", {"id": 0, "level": 3, "type": "wind"}),
        ])

    def test_sets_its_fans_speed(self):
        fake, source = self.source()
        self.assertEqual(source.act("Purifier", "level", 4), "Set its fan to 4")
        self.assertEqual(fake.commands, [("vsaq1234", "setLevel", {"id": 0, "level": 4, "type": "wind"})])
        self.assertEqual(source.poll(1000.0)[0].to_json()["text"], "Manual, fan 4")

    def test_refuses_what_it_cant_do(self):
        fake, source = self.source()
        for action, value, error in [
            ("dance", True, ValueError), ("power", "on", ValueError), ("mode", "turbo", ValueError), ("level", 5, ValueError),
            ("level", 0, ValueError), ("level", True, ValueError), ("level", 2.0, ValueError),
        ]:
            with self.subTest(action=action, value=value), self.assertRaises(error):
                source.act("Purifier", action, value)
        with self.assertRaises(LookupError):
            source.act("Kitchen purifier", "power", True)
        fake.status["vsaq1234"]["enabled"] = False
        with self.assertRaisesRegex(vesync.VesyncError, "Purifier is off: turn it on first"):
            source.act("Purifier", "level", 2)
        fake.offline.add("vsaq1234")
        with self.assertRaisesRegex(vesync.VesyncError, "Purifier is offline"):
            source.act("Purifier", "power", True)
        self.assertEqual(fake.commands, [])

    def test_polls_again_soon_after_a_command(self):
        fake, source = self.source()
        source.recheck = (0.0,)
        published, done = [], threading.Event()
        source.publish, source.stop = lambda state: (published.append(state), done.set()), threading.Event()
        source.act("Purifier", "level", 1)
        self.assertTrue(done.wait(5))
        self.assertEqual((published[0].name, published[0].level), ("Purifier", 1))


class StateTest(unittest.TestCase):
    def test_says_what_its_doing(self):
        base = Purifier("P", 0, True, True, "auto", 2, 4, 50, 5, 1)
        for changes, text in [({}, "Auto, fan 2"), ({"mode": "sleep", "level": 1}, "Sleep"), ({"mode": "manual", "level": 3}, "Manual, fan 3"),
                              ({"on": False}, "Off"), ({"online": False}, "Offline"), ({"level": 0}, "Auto")]:
            with self.subTest(changes=changes):
                self.assertEqual(Purifier(**{**base.__dict__, **changes}).to_json()["text"], text)

    def test_needs_seeing_to_offline_with_its_filter_low_or_in_poor_air(self):
        base = Purifier("P", 0, True, True, "auto", 2, 4, 50, 5, 1)
        self.assertFalse(base.to_json()["attention"])
        low = Purifier(**{**base.__dict__, "filter": 10}).to_json()
        self.assertEqual((low["filter_low"], low["attention"]), (True, True))
        self.assertTrue(Purifier(**{**base.__dict__, "air_quality": 4}).to_json()["attention"])
        self.assertEqual(Purifier(**{**base.__dict__, "air_quality": 4}).to_json()["quality"], "Poor")

    def test_a_status_with_no_sensor_has_no_air(self):
        state = vesync.state("P", device(kind="Core200S"), {"enabled": True, "mode": "manual", "level": 1, "filter_life": 70}, 0)
        self.assertEqual((state.levels, state.pm25, state.air_quality, state.filter), (3, None, None, 70))


class VesyncRunTest(unittest.TestCase):
    def test_a_lapsed_sign_in_is_left_alone_and_a_failure_backs_off(self):
        calls, waits, err = [], [], io.StringIO()
        answers = iter([vesync.VesyncError("VeSync answered 503 to listing its devices"), vesync.SignInNeeded("VeSync no longer takes the saved sign-in")])

        class Account:
            path = Path("/nonexistent/vesync.json")

            def devices(self):
                calls.append(1)
                raise next(answers)

        class Stop:  # waits for nothing, and stops after four
            def is_set(self):
                return len(waits) >= 4

            def wait(self, seconds):
                waits.append(seconds)
                return self.is_set()

        source = vesync.VesyncSource(Account(), lambda: {"Air purifier": "Purifier"})
        with unittest.mock.patch("sys.stderr", err):
            source.run(lambda state: None, Stop())
        self.assertEqual(len(calls), 2)  # none while the sign-in has lapsed
        self.assertEqual(waits, [120.0] + [10.0] * 3)  # backing off, then looking for a new sign-in
        self.assertIn("vesync: VeSync answered 503 to listing its devices; trying again in 2 min", err.getvalue())
        self.assertIn("sign in again with python3 -m housemon --vesync-sign-in, and until then it's left alone", err.getvalue())


if __name__ == "__main__":
    unittest.main()
