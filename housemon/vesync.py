"""A Levoit air purifier's state, from VeSync's cloud, and the commands its app sends it.

Levoit's purifiers are run from the VeSync app, which has no public API, so this signs in as its app does, as Home
Assistant's VeSync integration does through pyvesync: the account's email and its password's MD5 digest, as the app
sends it, for an authorization code, then that for a token. It keeps the token, in a file of its own (data/vesync.json
unless told otherwise), never the password. VeSync gives no refresh token, so once the token lapses, sign in again.
A purifier in the house file names the one it is by the name the VeSync app shows; its state is whether it's on, its
mode, its fan's speed, how much of its filter's life is left, and on one with an air quality sensor, as a Core 300S,
400S or 600S has, the PM2.5 it reads and the air quality its light ring shows. It can send a purifier the app's
commands too, as the page's buttons ask: to turn it on or off, to set its mode, and to set its fan's speed.
"""

import hashlib
import itertools
import json
import os
import re
import secrets
import sys
import threading
import time
from collections.abc import Callable
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import OpenerDirector, Request, build_opener

from .polling import poll_gently
from .readings import Purifier

# The VeSync app's, as pyvesync has them
API = {"US": "https://smartapi.vesync.com", "EU": "https://smartapi.vesync.eu"}  # by the region an account is in
NON_EU = ("US", "CA", "MX", "JP")  # the countries whose accounts are in the US region; the rest are in the EU's
APP_VERSION = "5.6.60"
APP_ID = "eldodkfj"  # eight letters the app makes up; any will do
AGENT = "okhttp/3.12.1"
BRAND = "housemon"  # the phone's, as the app says it's on
OS = "Android"
TIMEOUT = 30.0  # seconds, for each request
POLL = 60.0  # seconds between polls
LIST = 3600.0  # seconds between listings of the account's devices, for their ids and names
RELIST = 300.0  # seconds after which a name not among them lists them again, as after it's renamed in the app
RECHECK = (2.0, 10.0)  # seconds after a command to poll again, so what it did shows without waiting for the next poll
MODES = ("auto", "sleep", "manual")  # the modes a Core purifier is set to

# What VeSync's error codes mean, those this tells apart, each looked up as it is, else by its thousands, as the app
# looks them up
CODES = {
    -11001000: "token",  # the token has lapsed
    -11260022: "region",  # the account is in another region: sign in again there
    -11201000: "password",
    -11202000: "account",  # no account by that email
    -11300000: "offline",
    -11300027: "offline",
    11: "offline",
    4041004: "offline",
}


class VesyncError(Exception):
    """Something went wrong talking to VeSync."""


class SignInNeeded(VesyncError):
    """The saved sign-in is gone or no longer good: sign in again."""


class Offline(VesyncError):
    """VeSync can't reach the device: it has no power or no connection."""


def _kind(code) -> str | None:
    """What one of VeSync's error codes means, as CODES has it, if it's one this tells apart."""
    try:
        code = int(code)
    except (TypeError, ValueError):
        return None
    base = -(-code // 1000 * 1000) if code < 0 else code // 1000 * 1000  # its thousands, toward zero
    return CODES.get(code, CODES.get(base))


def levels(device_type: str) -> int | None:
    """How many fan speeds a Levoit Core purifier of a type, as VeSync lists it, has: three for a Core 200S or 300S,
    four for a 400S or 600S, as "Core400S" or "LAP-C401S-WUSR"; None for another device."""
    match = re.match(r"(?:Core|LAP-C)([2346])0[0-9]?S\b", str(device_type or ""))
    return None if match is None else 3 if match[1] in "23" else 4


def local_zone() -> str:
    """This computer's time zone, by its tz database name, as the app sends its phone's; America/New_York, as pyvesync
    sends, if it can't tell."""
    zone = os.environ.get("TZ", "").lstrip(":")
    if "/" in zone and not zone.startswith("/"):
        return zone
    link = os.path.realpath("/etc/localtime")
    return link.split("zoneinfo/", 1)[1] if "zoneinfo/" in link else "America/New_York"


_calls = itertools.count(1)


def _trace(terminal: str) -> str:
    """A request's trace id, as the app makes one up."""
    return f"APP{terminal[-5:-1]}{int(time.time())}-{next(_calls) % 100000:05}"


def _post(opener: OpenerDirector, region: str, path: str, body: dict, what: str) -> dict:
    """VeSync's answer to a request, as JSON, whatever code it carries; a VesyncError if there's no answer to read."""
    request = Request(
        API.get(region, API["US"]) + path,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json; charset=UTF-8", "User-Agent": AGENT},
    )
    try:
        with opener.open(request, timeout=TIMEOUT) as response:
            answer = json.load(response)
    except HTTPError as e:
        e.close()
        raise VesyncError(f"VeSync answered {e.code} to {what}") from None
    except ValueError:
        raise VesyncError(f"VeSync's answer to {what} isn't JSON") from None
    if not isinstance(answer, dict):
        raise VesyncError(f"VeSync's answer to {what} isn't what it should be")
    return answer


def _failed(answer: dict, what: str) -> VesyncError:
    said = str(answer.get("msg") or "")[:200]
    return VesyncError(f"VeSync answered {answer.get('code')} to {what}" + (f": {said}" if said else ""))


# --- Signing in ------------------------------------------------------------


def sign_in(email: str, password: str, country: str = "US", opener: OpenerDirector | None = None) -> dict:
    """Sign in to a VeSync account, as its app does, and return what to keep: the token, the account's id, its country
    and region, the made-up id of the terminal it signed in as, and the time zone it said it was in. The password is
    sent as its MD5 digest, as the app sends it, and isn't kept. country is where the account was made, as "US"; an
    account VeSync keeps in the other region is signed in to there."""
    opener = opener or build_opener()
    country = country.strip().upper() or "US"
    region = "US" if country in NON_EU else "EU"
    terminal, zone = "2" + secrets.token_hex(16), local_zone()
    common = {
        "acceptLanguage": "en", "accountID": "", "clientInfo": BRAND, "clientType": "vesyncApp",
        "clientVersion": f"VeSync {APP_VERSION}", "debugMode": False, "osInfo": OS, "terminalId": terminal,
        "timeZone": zone, "token": "", "userCountryCode": country,
    }
    answer = _post(opener, region, "/globalPlatform/api/accountAuth/v1/authByPWDOrOTM", {
        **common, "email": email, "method": "authByPWDOrOTM", "password": hashlib.md5(password.encode()).hexdigest(),
        "authProtocolType": "generic", "appID": APP_ID, "sourceAppID": APP_ID, "traceId": _trace(terminal),
    }, "signing in")
    if answer.get("code") != 0:
        if _kind(answer.get("code")) in ("password", "account"):
            raise VesyncError("VeSync didn't take that email and password")
        raise _failed(answer, "signing in")
    try:
        code = str(answer["result"]["authorizeCode"])
    except (KeyError, TypeError):
        raise VesyncError("VeSync's sign-in gave no authorization code") from None
    login = {
        **common, "method": "loginByAuthorizeCode4Vesync", "authorizeCode": code, "emailSubscriptions": False,
        "traceId": _trace(terminal),
    }
    for attempt in (1, 2):
        answer = _post(opener, region, "/user/api/accountManage/v1/loginByAuthorizeCode4Vesync", login, "signing in")
        result = answer.get("result") if isinstance(answer.get("result"), dict) else {}
        if answer.get("code") == 0:
            break
        if _kind(answer.get("code")) == "region" and attempt == 1:
            # Kept in the other region: sign in there, with the token VeSync gives for moving to it
            country = str(result.get("countryCode") or country).upper()
            region = str(result.get("currentRegion") or ("EU" if region == "US" else "US")).upper()
            login = {
                **login, "userCountryCode": country, "bizToken": result.get("bizToken"), "regionChange": "lastRegion",
                "traceId": _trace(terminal),
            }
            continue
        raise _failed(answer, "signing in")
    if not result.get("token") or not result.get("accountID"):
        raise VesyncError("VeSync's sign-in gave no token")
    return {
        "token": str(result["token"]), "account_id": str(result["accountID"]),
        "country": str(result.get("countryCode") or country).upper(), "region": region if region in API else "US",
        "terminal_id": terminal, "time_zone": zone,
    }


# --- The account and its purifiers ------------------------------------------


class Account:
    """A signed-in VeSync account: its token, kept in a file, and its devices."""

    def __init__(self, path: Path, opener: OpenerDirector | None = None):
        self.path = Path(path)
        self.opener = opener or build_opener()
        self.saved: dict | None = None
        self.mtime = None
        self.lock = threading.Lock()  # one request at a time, as the poller's thread and the server's share it

    def save(self, saved: dict) -> None:
        """Keep the sign-in, readable only by its owner, replacing the file whole."""
        self.saved = saved
        self.path.parent.mkdir(parents=True, exist_ok=True)
        part = self.path.with_name(self.path.name + ".part")
        fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as file:
            json.dump(saved, file)
        os.replace(part, self.path)
        self.mtime = self.path.stat().st_mtime

    def _load(self) -> dict:
        """The saved sign-in, read again whenever the file changes, as when signing in again while it runs."""
        try:
            mtime = self.path.stat().st_mtime
        except FileNotFoundError:
            raise SignInNeeded(f"no VeSync sign-in at {self.path}") from None
        if self.saved is None or mtime != self.mtime:
            self.saved, self.mtime = json.loads(self.path.read_text()), mtime
        if not isinstance(self.saved, dict) or not self.saved.get("token") or not self.saved.get("account_id"):
            raise SignInNeeded(f"the VeSync sign-in at {self.path} has no token")
        return self.saved

    def _request(self, path: str, body: Callable[[dict], dict], what: str) -> dict:
        """VeSync's answer to a request whose body is made from the saved sign-in; SignInNeeded when VeSync no longer
        takes its token."""
        with self.lock:
            saved = self._load()
            answer = _post(self.opener, saved.get("region", "US"), path, body(saved), what)
        if _kind(answer.get("code")) == "token":
            raise SignInNeeded("VeSync no longer takes the saved sign-in")
        return answer

    def devices(self) -> list[dict]:
        """The account's devices, as VeSync lists them: each its deviceName, deviceType, cid and configModule."""
        answer = self._request("/cloud/v1/deviceManaged/devices", lambda s: {
            "token": s["token"], "accountID": s["account_id"], "timeZone": s.get("time_zone", "America/New_York"),
            "method": "devices", "pageNo": 1, "pageSize": 100, "appVersion": APP_VERSION, "phoneBrand": BRAND,
            "phoneOS": OS, "acceptLanguage": "en", "traceId": str(int(time.time())),
        }, "listing its devices")
        if answer.get("code") != 0:
            raise _failed(answer, "listing its devices")
        result = answer.get("result")
        found = result.get("list") if isinstance(result, dict) else None
        return [d for d in found if isinstance(d, dict) and d.get("cid")] if isinstance(found, list) else []

    def bypass(self, device: dict, method: str, data: dict | None = None, what: str = "the request") -> dict:
        """Asks a device something, or has it do something, through VeSync, as the app does a Core purifier (its
        bypassV2 calls, as "getPurifierStatus"), and gives what it answers; Offline when VeSync can't reach it."""
        answer = self._request("/cloud/v2/deviceManaged/bypassV2", lambda s: {
            "acceptLanguage": "en", "appVersion": APP_VERSION, "phoneBrand": BRAND, "phoneOS": OS,
            "accountID": s["account_id"], "cid": device["cid"], "configModule": device.get("configModule", ""),
            "debugMode": False, "traceId": str(int(time.time())), "timeZone": s.get("time_zone", "America/New_York"),
            "token": s["token"], "userCountryCode": s.get("country", "US"), "configModel": device.get("configModule", ""),
            "deviceId": device["cid"], "method": "bypassV2", "payload": {"method": method, "source": "APP", "data": data or {}},
        }, what)
        outer = answer.get("result") if isinstance(answer.get("result"), dict) else {}
        code = answer.get("code") if answer.get("code") != 0 else outer.get("code", 0)
        if code != 0:
            if _kind(code) == "offline":
                raise Offline(f"{device_name(device)} is offline")
            raise _failed({"code": code, "msg": answer.get("msg") or outer.get("msg")}, what)
        inner = outer.get("result")
        return inner if isinstance(inner, dict) else {}

    def status(self, device: dict) -> dict:
        """A Core purifier's status, as it reports it: enabled, mode, level, filter_life, air_quality_value and the rest."""
        return self.bypass(device, "getPurifierStatus", what="its status")


def device_name(device: dict) -> str:
    """A device's name, as the VeSync app shows it, without the spaces round it the app keeps if they're typed."""
    return str(device.get("deviceName") or "").strip()


def _key(name: str) -> str:
    """A name as it's matched: whatever its case, and the spaces round it."""
    return name.strip().casefold()


def _number(value) -> int | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return int(value)


def state(name: str, device: dict, status: dict | None, now: float) -> Purifier:
    """A purifier's state as the air purifier `name`, from its status, or offline without one."""
    speeds = levels(device.get("deviceType", "")) or 4
    if status is None:
        return Purifier(name, now, online=False, on=False, mode="", level=0, levels=speeds)
    quality = _number(status.get("air_quality"))
    return Purifier(
        name, now, online=True, on=bool(status.get("enabled")), mode=str(status.get("mode") or ""),
        level=_number(status.get("level")) or 0, levels=speeds, filter=_number(status.get("filter_life")),
        pm25=_number(status.get("air_quality_value")), air_quality=quality if quality in (1, 2, 3, 4) else None,
    )


class VesyncSource:
    """The air purifiers Levoit purifiers are, polled every `interval` seconds. purifiers() maps each purifier's name,
    as the VeSync app shows it, to the air purifier in the house file it is; it's looked up each poll, so a changed
    house file takes effect, and a name matches whatever its case. A name the account has no purifier by is warned
    about, with the names it has, once until it's matched again, as is one that isn't a Levoit Core purifier."""

    def __init__(self, account: Account, purifiers: Callable[[], dict[str, str]], interval: float = POLL, warn: Callable[[str], None] | None = None):
        self.account = account
        self.purifiers = purifiers
        self.interval = interval
        self.warn = warn or (lambda message: print(f"vesync: {message}", file=sys.stderr, flush=True))
        self.devices: list[dict] = []
        self.listed: float | None = None  # when it last listed the account's devices
        self.unmatched: set[str] = set()  # the names warned about, as matched (_key)
        self.unknown: set[str] = set()  # the names warned about as not Core purifiers, as matched
        self.lock = threading.RLock()  # over those, as the polls after a command come on a thread of their own
        self.recheck = RECHECK
        self.publish: Callable[[Purifier], None] | None = None  # run's, for the polls after a command
        self.stop: threading.Event | None = None

    def _device(self, name: str, now: float) -> dict | None:
        """The account's device by a name, from its devices as last listed, listed again if that's over LIST ago, or
        over RELIST ago and the name isn't among them, as when it's been renamed in the app."""
        for again in (LIST, RELIST):
            with self.lock:
                if self.listed is None or now - self.listed >= again:
                    self.devices, self.listed = self.account.devices(), now
                device = next((d for d in self.devices if _key(device_name(d)) == _key(name)), None)
            if device is not None:
                return device
        return None

    def poll(self, now: float) -> list[Purifier]:
        names = self.purifiers()
        if not names:
            return []
        states = []
        for name, purifier in names.items():
            device = self._device(name, now)
            if device is None or levels(device.get("deviceType", "")) is None:
                continue
            try:
                status = self.account.status(device)
            except Offline:
                status = None
            states.append(state(purifier, device, status, now))
        with self.lock:
            self._warn(names)
        return states

    def _warn(self, names: dict[str, str]) -> None:
        has = {_key(device_name(d)): d for d in self.devices}
        missing = sorted((name for name in names if _key(name) not in has), key=_key)
        new = [name for name in missing if _key(name) not in self.unmatched]
        if new:
            listed = ", ".join(repr(device_name(d)) for d in self.devices) or "none"
            self.warn(f"no device named {', '.join(repr(name) for name in new)}, as the house file has; the account has {listed}")
        self.unmatched = {_key(name) for name in missing}
        unknown = sorted((name for name in names if _key(name) in has and levels(has[_key(name)].get("deviceType", "")) is None), key=_key)
        for name in unknown:
            if _key(name) not in self.unknown:
                self.warn(f"{name!r} is a {has[_key(name)].get('deviceType')}, not a Levoit Core purifier, which is all this reads")
        self.unknown = {_key(name) for name in unknown}

    def act(self, purifier: str, action: str, value) -> str:
        """Has the Levoit purifier that's the air purifier `purifier` turn on or off ("power", True or False), go to a
        mode ("mode": "auto", "sleep" or "manual", at the speed its fan's at) or run its fan at a speed ("level", from 1
        to as many as it has, which sets it to manual), as the VeSync app's buttons do, and says what it did; then polls
        again soon after (`recheck`), so what it does shows. Raises ValueError for another action or value, LookupError
        for an air purifier no purifier is, and VesyncError if it's offline, or off for a mode or speed, or VeSync
        won't."""
        if action not in ("power", "mode", "level"):
            raise ValueError(f"no action {action!r}: it's power, mode or level")
        name = next((name for name, named in self.purifiers().items() if named == purifier), None)
        if name is None:
            raise LookupError(f"no air purifier {purifier!r} names a Levoit purifier")
        device = self._device(name, time.time())
        if device is None:
            raise VesyncError(f"the account has no device named {name!r}")
        speeds = levels(device.get("deviceType", ""))
        if speeds is None:
            raise VesyncError(f"{name!r} isn't a Levoit Core purifier")
        if action == "power" and not isinstance(value, bool):
            raise ValueError("power is true or false")
        if action == "mode" and value not in MODES:
            raise ValueError(f"a mode is {', '.join(MODES)}")
        if action == "level" and (isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= speeds):
            raise ValueError(f"its fan's speed is 1 to {speeds}")
        try:
            status = self.account.status(device)
        except Offline:
            raise VesyncError(f"{purifier} is offline") from None
        if action != "power" and not status.get("enabled"):
            raise VesyncError(f"{purifier} is off: turn it on first")
        if action == "power":
            self.account.bypass(device, "setSwitch", {"enabled": value, "id": 0}, "turning it on" if value else "turning it off")
            done = "Turned it on" if value else "Turned it off"
        elif action == "mode" and value != "manual":
            self.account.bypass(device, "setPurifierMode", {"mode": value}, "setting its mode")
            done = f"Set it to {value}"
        else:
            # Manual is its fan at a speed: the one it's at, or the one asked for
            level = value if action == "level" else _number(status.get("level")) or 1
            self.account.bypass(device, "setLevel", {"id": 0, "level": min(max(level, 1), speeds), "type": "wind"}, "setting its fan's speed")
            done = f"Set its fan to {level}" if action == "level" else "Set it to manual"
        self.poll_soon()
        return done

    def poll_soon(self) -> None:
        """Polls again after each of `recheck`'s seconds, on a thread of its own, publishing as run does."""
        publish, stop = self.publish, self.stop
        if publish is None or stop is None:
            return

        def again() -> None:
            waited = 0.0
            for at in self.recheck:
                if stop.wait(max(at - waited, 0)):
                    return
                waited = at
                try:
                    for found in self.poll(time.time()):
                        publish(found)
                except (VesyncError, URLError, OSError, ValueError) as e:
                    print(f"vesync: after the command, couldn't get its purifiers: {e}", file=sys.stderr, flush=True)

        threading.Thread(target=again, name="vesync-again", daemon=True).start()

    def run(self, publish: Callable[[Purifier], None], stop: threading.Event) -> None:
        """Call publish(state) for each air purifier every poll until stop is set, gently (polling.py): backing off
        while polls fail, as in a network outage, and waiting while the sign-in has lapsed until it's signed in again,
        so neither stops the rest of the house."""
        self.publish, self.stop = publish, stop
        poll_gently(
            self.poll, publish, stop, self.interval,
            sign_in=self.account.path, lapsed=SignInNeeded, failed=(VesyncError, URLError, OSError, ValueError),
            sign_in_again="python3 -m housemon --vesync-sign-in",
            log=lambda message: print(f"vesync: {message}", file=sys.stderr, flush=True),
            describe=lambda e: str(e) if isinstance(e, VesyncError) else f"couldn't get its purifiers: {e}",
            on_failure=lambda e: self.forget(),
        )

    def forget(self) -> None:
        """Lists the account's devices again at the next poll, as after a failure, in case they've changed."""
        with self.lock:
            self.listed = None


def sign_in_interactively(
    path: Path, ask: Callable[[str], str] = input, ask_secret: Callable[[str], str] | None = None, opener: OpenerDirector | None = None,
) -> None:
    """Ask for the account's country, email and password, sign in, save the sign-in to path and list the account's
    devices, with each purifier's state, for naming them in the house file."""
    import getpass

    ask_secret = ask_secret or getpass.getpass
    country = ask("The country your VeSync account is in, as US or DE [US]: ").strip() or "US"
    email = ask("VeSync email: ").strip()
    password = ask_secret("VeSync password (not saved): ")
    account = Account(path, opener)
    account.save(sign_in(email, password, country, opener))
    print(f"Signed in; saved to {path}, readable only by you. Its devices:")
    devices = account.devices()
    for device in devices:
        name, kind = device_name(device), device.get("deviceType")
        if levels(str(kind or "")) is None:
            print(f"  {name!r}: a {kind}, not a Levoit Core purifier, which is all this reads")
            continue
        try:
            found = state(name, device, account.status(device), time.time()).to_json()
        except Offline:
            found = state(name, device, None, time.time()).to_json()
        more = [f"PM2.5 {found['pm25']} µg/m³"] if found["pm25"] is not None else []
        more += [f"filter {found['filter']}% left"] if found["filter"] is not None else []
        print(f"  {name!r}: a {kind}, {found['text'].lower()}" + "".join(f", {m}" for m in more))
    if not devices:
        print("  none")
    print('Give an air purifier in the house file vesync="<name>" for its state to come from that purifier.')
