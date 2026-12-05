"""An Xcel Energy smart meter's power and energy, read from the meter itself, over the home's network.

Xcel's Itron meters join a home's Wi-Fi through Launchpad, in the owner's Xcel account, and then answer on the home's
network, over HTTPS, as IEEE 2030.5 has a meter answer, the devices the owner has added in Launchpad, each known by its
LFDI: the first 160 bits of its certificate's SHA-256 digest. This server is one of those devices. Signing in
(sign_in_interactively) makes it a key and a self-signed certificate, with openssl, gives its LFDI to add in
Launchpad, and finds the meter on the network by mDNS, as `_smartenergy._tcp`, or as told where it is; it keeps the
key, the certificate and where the meter is in a file of its own (data/xcel.json unless told otherwise), readable only
by its owner. Nothing goes through Xcel's cloud.

The meter speaks TLS 1.2 with one cipher suite, ECDHE-ECDSA-AES128-CCM8, as the community's clients have found
(xcel_itron2mqtt, Apache-2.0, and xcelsior, MIT), and its own certificate is signed by a CA of its maker's this
doesn't have, so it isn't checked: on the home's network, what's at stake is only what the meter reads. Its readings
are its list of MeterReadings at /upt/1/mr, each by its description: "Instantaneous Demand", the power the house draws
now, in W, and "Current Summation Delivered" and "Received", the energy delivered to the house and sent back, all told,
in Wh, each scaled by its ReadingType's power of ten.
"""

import contextlib
import hashlib
import http.client
import json
import os
import secrets
import select
import socket
import ssl
import struct
import subprocess
import sys
import tempfile
import threading
import time
import xml.etree.ElementTree as ET
from collections.abc import Callable, Iterator
from pathlib import Path

from .polling import poll_gently
from .readings import ElectricMeter

SERVICE = "_smartenergy._tcp.local"  # what the meter offers, as mDNS names it
MDNS = ("224.0.0.251", 5353)
PORT = 8081  # the meter's, unless mDNS says another
CIPHERS = "ECDHE-ECDSA-AES128-CCM8:@SECLEVEL=0"  # the one suite the meter speaks
TIMEOUT = 15.0  # seconds, for each request
POLL = 10.0  # seconds between readings
LIST = 3600.0  # seconds between looks at the meter's list of its readings, for where each is
FIND_AGAIN = 300.0  # seconds between looks for the meter on the network while it can't be reached
NS = "{urn:ieee:std:2030.5:ns}"
# The readings wanted, by their descriptions in the meter's list of them
READINGS = {"watts": "Instantaneous Demand", "delivered": "Current Summation Delivered", "received": "Current Summation Received"}
# Where they are on the meters the community has read, for one that won't list them
KNOWN = {"watts": "/upt/1/mr/1/r", "received": "/upt/1/mr/2/rs/1/r/1", "delivered": "/upt/1/mr/3/rs/1/r/1"}
# The certificate: an elliptic curve key on P-256, as IEEE 2030.5 has a device's, good for 20 years, as the
# community's clients make theirs
SUBJECT = "/CN=house-monitor"
POLICY = "1.3.6.1.4.1.40732.2.2"
DAYS = 7300


class XcelError(Exception):
    """Something went wrong reading the meter."""


class SignInNeeded(XcelError):
    """There's no saved sign-in, or it has no key or certificate: sign in again."""


class Unreachable(XcelError):
    """Nothing answers where the meter was: its address has changed, say, or it's off the network."""


class Refused(XcelError):
    """The meter won't take this server's certificate: Launchpad hasn't its LFDI, or hasn't passed it on yet."""


class NotFound(XcelError):
    """The meter has nothing at a path."""


# --- The certificate --------------------------------------------------------


def make_certificate(openssl: str = "openssl") -> tuple[str, str]:
    """A new key and a self-signed certificate for it, each as PEM, made by openssl."""
    with tempfile.TemporaryDirectory() as folder:  # readable only by its owner
        key, certificate = Path(folder, "key.pem"), Path(folder, "certificate.pem")
        try:
            subprocess.run(
                [
                    openssl, "req", "-x509", "-nodes", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1",
                    "-sha256", "-days", str(DAYS), "-subj", SUBJECT, "-addext", "keyUsage=digitalSignature",
                    "-addext", f"certificatePolicies={POLICY}", "-keyout", str(key), "-out", str(certificate),
                ],
                check=True, capture_output=True, text=True, timeout=60,
            )
        except FileNotFoundError:
            raise XcelError("making a certificate takes openssl, which isn't installed") from None
        except subprocess.CalledProcessError as e:
            raise XcelError(f"openssl couldn't make a certificate: {e.stderr.strip()[-300:]}") from None
        return key.read_text(), certificate.read_text()


def lfdi(certificate: str) -> str:
    """A certificate's LFDI, as Launchpad takes it: the first 160 bits of its SHA-256 digest, in hex."""
    return hashlib.sha256(ssl.PEM_cert_to_DER_cert(certificate.strip())).hexdigest()[:40].upper()


# --- Finding the meter ------------------------------------------------------


def _name(name: str) -> bytes:
    return b"".join(bytes([len(label)]) + label for label in (part.encode() for part in name.split("."))) + b"\0"


def _query(name: str, kind: int) -> bytes:
    """An mDNS question, asking for its answer to come straight back."""
    return struct.pack("!6H", secrets.randbits(16), 0, 1, 0, 0, 0) + _name(name) + struct.pack("!2H", kind, 0x8001)


def _read_name(data: bytes, at: int) -> tuple[str, int]:
    """A name in a DNS message, following its pointers, and where what follows it starts."""
    labels: list[str] = []
    end = None
    for _ in range(128):
        length = data[at]
        if length & 0xC0 == 0xC0:  # a pointer to the rest of it, earlier in the message
            end = at + 2 if end is None else end
            at = (length & 0x3F) << 8 | data[at + 1]
            continue
        if length == 0:
            return ".".join(labels).casefold(), at + 1 if end is None else end
        labels.append(data[at + 1:at + 1 + length].decode(errors="replace"))
        at += 1 + length
    raise ValueError("a name that never ends")


def _records(data: bytes) -> list[tuple[str, int, int, int]]:
    """Every record in a DNS message, as (its name, its type, where its data starts, how long that is)."""
    questions, *counts = struct.unpack_from("!4H", data, 4)
    at = 12
    for _ in range(questions):
        at = _read_name(data, at)[1] + 4
    records = []
    for _ in range(sum(counts)):
        name, at = _read_name(data, at)
        kind, _, _, length = struct.unpack_from("!HHIH", data, at)
        records.append((name, kind, at + 10, length))
        at += 10 + length
    return records


def find_meters(timeout: float = 5.0, group: tuple[str, int] = MDNS, listen: bool = True) -> list[tuple[str, int]]:
    """The meters on the network, as (address, port), found by mDNS: asking every second who offers SERVICE, and
    where each one that says it does is, until each has said or `timeout` is up. The answers come straight back, as
    asked, or with `listen`, to everyone, on mDNS's own port, if that can be listened on beside the computer's own
    mDNS."""
    asking = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sockets = [asking]
    with contextlib.ExitStack() as stack:
        stack.enter_context(asking)
        asking.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 255)
        asking.bind(("", 0))
        if listen:
            hearing = stack.enter_context(socket.socket(socket.AF_INET, socket.SOCK_DGRAM))
            try:
                hearing.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                if hasattr(socket, "SO_REUSEPORT"):
                    hearing.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEPORT, 1)
                hearing.bind(("", group[1]))
                hearing.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, socket.inet_aton(group[0]) + socket.inet_aton("0.0.0.0"))
                sockets.append(hearing)
            except OSError:
                pass  # answers still come straight back
        instances: dict[str, str] = {}  # each meter's name, as mDNS knows it, to who said it
        services: dict[str, tuple[str, int]] = {}  # each meter's name to its host's name and its port
        addresses: dict[str, str] = {}  # each host's name to its address
        deadline, asked = time.monotonic() + timeout, -1.0
        while (left := deadline - time.monotonic()) > 0:
            if time.monotonic() - asked >= 1:
                asking.sendto(_query(SERVICE, 12), group)
                for name in instances:
                    if name not in services:
                        asking.sendto(_query(name, 33), group)
                    elif services[name][0] not in addresses:
                        asking.sendto(_query(services[name][0], 1), group)
                asked = time.monotonic()
            ready, _, _ = select.select(sockets, [], [], max(0.0, min(left, asked + 1 - time.monotonic())))
            for sock in ready:
                data, sender = sock.recvfrom(9000)
                knew = (len(instances), len(services))
                try:
                    for name, kind, at, length in _records(data):
                        if kind == 12 and name == SERVICE.casefold():
                            instances.setdefault(_read_name(data, at)[0], sender[0])
                        elif kind == 33:
                            services[name] = (_read_name(data, at + 6)[0], struct.unpack_from("!H", data, at + 4)[0])
                        elif kind == 1 and length == 4:
                            addresses[name] = socket.inet_ntoa(data[at:at + 4])
                except (ValueError, IndexError, struct.error):
                    continue  # not a message this can read
                if (len(instances), len(services)) != knew:
                    asked = -1.0  # ask what's still to know at once
            if instances and all(name in services and services[name][0] in addresses for name in instances):
                break
    found = []
    for name, sender in sorted(instances.items()):
        host, port = services.get(name, ("", PORT))
        found.append((addresses.get(host, sender), port))
    return list(dict.fromkeys(found))


def address(text: str) -> tuple[str, int]:
    """Where a meter is, from "host" or "host:port", its port PORT unless it says."""
    host, _, port = text.strip().rpartition(":") if ":" in text else (text.strip(), "", "")
    if not host or ":" in host:
        raise ValueError(f"{text!r} isn't an address")
    try:
        return host, int(port) if port else PORT
    except ValueError:
        raise ValueError(f"{text!r} isn't an address") from None


# --- The meter ----------------------------------------------------------------


def _text(element: ET.Element, tag: str) -> str | None:
    """The text of the first element by a tag, in IEEE 2030.5's namespace or none, anywhere in another."""
    found = element.find(f".//{NS}{tag}")
    found = element.find(f".//{tag}") if found is None else found
    return None if found is None or found.text is None else found.text.strip()


def _int(element: ET.Element, tag: str) -> int | None:
    text = _text(element, tag)
    try:
        return None if text is None else int(text)
    except ValueError:
        return None


class Meter:
    """The meter as signed in to: this server's key and certificate, which the meter knows it by, and where the meter
    is, kept in a file; or where it's been found since, if it's moved."""

    def __init__(self, path: Path):
        self.path = Path(path)
        self.saved: dict | None = None
        self.mtime = None
        self._context: ssl.SSLContext | None = None
        self.found: tuple[str, int] | None = None  # where it's been found, in place of where the file says
        self.lock = threading.Lock()  # one request at a time

    def save(self, saved: dict) -> None:
        """Keep the sign-in, readable only by its owner, replacing the file whole."""
        self.saved, self._context, self.found = saved, None, None
        self.path.parent.mkdir(parents=True, exist_ok=True)
        part = self.path.with_name(self.path.name + ".part")
        fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as file:
            json.dump(saved, file)
        os.replace(part, self.path)
        self.mtime = self.path.stat().st_mtime

    def load(self) -> dict:
        """The saved sign-in, read again whenever the file changes, as when signing in again while it runs."""
        try:
            mtime = self.path.stat().st_mtime
        except FileNotFoundError:
            raise SignInNeeded(f"no sign-in to an Xcel meter at {self.path}") from None
        if self.saved is None or mtime != self.mtime:
            try:
                self.saved = json.loads(self.path.read_text())
            except ValueError:
                raise SignInNeeded(f"the Xcel sign-in at {self.path} isn't JSON") from None
            self.mtime, self._context, self.found = mtime, None, None
        saved = self.saved
        if not isinstance(saved, dict) or not all(isinstance(saved.get(k), str) and "-----BEGIN" in saved[k] for k in ("key", "certificate")):
            raise SignInNeeded(f"the Xcel sign-in at {self.path} has no key and certificate")
        return saved

    def where(self) -> tuple[str, int] | None:
        """Where the meter is: where it's been found, else where the sign-in says, if it says."""
        saved = self.load()
        if self.found:
            return self.found
        return address(saved["meter"]) if isinstance(saved.get("meter"), str) and saved["meter"] else None

    def context(self) -> ssl.SSLContext:
        """TLS as the meter speaks it, with this server's key and certificate."""
        saved = self.load()
        if self._context is None:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE  # its certificate is signed by its maker's CA, which this doesn't have
            context.minimum_version = context.maximum_version = ssl.TLSVersion.TLSv1_2
            context.set_ciphers(CIPHERS)
            context.options |= getattr(ssl, "OP_LEGACY_SERVER_CONNECT", 0x4)  # it doesn't say it renegotiates safely
            # load_cert_chain reads only files: the key goes in one for the moment, in a folder only its owner reads
            with tempfile.TemporaryDirectory() as folder:
                pem = Path(folder, "client.pem")
                with os.fdopen(os.open(pem, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
                    file.write(saved["key"].strip() + "\n" + saved["certificate"].strip() + "\n")
                try:
                    context.load_cert_chain(pem)
                except ssl.SSLError as e:
                    raise SignInNeeded(f"the Xcel sign-in's key and certificate can't be used: {e}") from None
            self._context = context
        return self._context

    @contextlib.contextmanager
    def session(self) -> Iterator[Callable[[str], ET.Element]]:
        """A connection to the meter, as get(path), which gives what the meter answers, as XML, for one or more
        requests; Unreachable if nothing answers where it is, and Refused if it won't take this server's
        certificate."""
        where = self.where()
        if where is None:
            raise Unreachable("no meter has been found on the network yet")
        context = self.context()
        with self.lock:
            try:
                sock = socket.create_connection(where, TIMEOUT)
            except OSError as e:
                raise Unreachable(f"nothing answers at {where[0]}:{where[1]}: {e}") from None
            try:
                tls = context.wrap_socket(sock)
            except (ssl.SSLError, ConnectionError, TimeoutError) as e:
                sock.close()
                raise Refused(f"the meter at {where[0]}:{where[1]} won't take this server's certificate ({e})") from None
            connection = http.client.HTTPSConnection(*where, context=context, timeout=TIMEOUT)
            connection.sock = tls

            def get(path: str) -> ET.Element:
                try:
                    connection.request("GET", path, headers={"Accept": "application/sep+xml"})
                    response = connection.getresponse()
                    body = response.read()
                except (http.client.HTTPException, OSError) as e:
                    raise Unreachable(f"the meter stopped answering: {e}") from None
                if response.status in (401, 403):
                    raise Refused(f"the meter won't answer this server ({response.status})")
                if response.status == 404:
                    raise NotFound(f"the meter has nothing at {path}")
                if response.status != 200:
                    raise XcelError(f"the meter answered {response.status} to {path}")
                try:
                    return ET.fromstring(body)
                except ET.ParseError:
                    raise XcelError(f"the meter's answer to {path} isn't XML") from None

            try:
                yield get
            finally:
                connection.close()


def where_readings(get: Callable[[str], ET.Element]) -> dict[str, tuple[str, int]]:
    """Where each of READINGS is, and its power of ten: from the meter's list of its readings, by their descriptions,
    else where the community has found them."""
    found: dict[str, tuple[str, int]] = {}
    try:
        listing = get("/upt/1/mr")
    except NotFound:
        listing = ET.Element("MeterReadingList")
    for reading in [*listing.iter(f"{NS}MeterReading"), *listing.iter("MeterReading")]:
        description = (_text(reading, "description") or "").casefold()
        key = next((k for k, wanted in READINGS.items() if wanted.casefold() == description), None)
        if key is None or key in found:
            continue
        link = reading.find(f"{NS}ReadingLink")
        if link is not None and link.get("href"):
            path = str(link.get("href"))
        elif reading.get("href"):
            path = f"{reading.get('href')}/rs/1/r/1"  # in its first set of readings, as on older meters
        else:
            continue
        power = 0
        kind = reading.find(f"{NS}ReadingTypeLink")
        if kind is not None and kind.get("href"):
            with contextlib.suppress(NotFound):
                power = _int(get(str(kind.get("href"))), "powerOfTenMultiplier") or 0
        found[key] = (path, min(max(power, -9), 9))
    return {**{key: (path, 0) for key, path in KNOWN.items() if key != "received"}, **found}


def _value(get: Callable[[str], ET.Element], path: str, power: int) -> tuple[float, int | None]:
    """A reading's value, scaled by its power of ten, and when it was read, if it says, Unix time."""
    reading = get(path)
    value = _int(reading, "value")
    if value is None:
        raise XcelError(f"the meter's reading at {path} has no value")
    return value * 10.0**power, _int(reading, "start")


def _midnight(t: float) -> float:
    """The Unix time of the local midnight that starts t's day."""
    day = time.localtime(t)
    return time.mktime((day.tm_year, day.tm_mon, day.tm_mday, 0, 0, 0, 0, 0, -1))


class XcelSource:
    """The electric meter Launchpad connects, read every `interval` seconds. meters() gives the electric meters in the
    house file that are it, by name (one, as a rule), looked up each poll. Its use today is reckoned from the first
    reading of the day `first(name, midnight)` gives, as (its time, kWh delivered), as the store keeps them, so it
    carries on through a restart; or, without one, the first this source has had. When the meter can't be reached
    where it was, it's looked for on the network, every FIND_AGAIN at most, as after the router gives it a new
    address."""

    def __init__(
        self,
        meter: Meter,
        meters: Callable[[], list[str]],
        first: Callable[[str, float], tuple[float, float] | None] | None = None,
        interval: float = POLL,
        find: Callable[[], list[tuple[str, int]]] = find_meters,
        log: Callable[[str], None] | None = None,
    ):
        self.meter = meter
        self.meters = meters
        self.interval = interval
        self.find = find
        self.log = log or (lambda message: print(f"xcel: {message}", file=sys.stderr, flush=True))
        self.firsts: dict[tuple[str, float], tuple[float, float]] = {}
        self.first = first or (lambda name, midnight: self.firsts.get((name, midnight)))
        self.readings: dict[str, tuple[str, int]] | None = None
        self.listed: float | None = None
        self.looked: float | None = None  # when it last looked for the meter on the network

    def _read(self, now: float) -> tuple[float, float, float | None, int | None]:
        with self.meter.session() as get:
            if self.readings is None or self.listed is None or now - self.listed >= LIST:
                self.readings, self.listed = where_readings(get), now
            watts, at = _value(get, *self.readings["watts"])
            delivered = _value(get, *self.readings["delivered"])[0]
            received = _value(get, *self.readings["received"])[0] if "received" in self.readings else None
        return watts, delivered, received, at

    def _found_again(self, now: float) -> bool:
        """Looks for the meter on the network, if it's been FIND_AGAIN since it last did, and says whether it's
        somewhere new."""
        if self.looked is not None and now - self.looked < FIND_AGAIN:
            return False
        self.looked = now
        was = self.meter.where()
        found = self.find()
        if not found or found[0] == was:
            return False
        self.meter.found = found[0]
        self.log(f"found the meter at {found[0][0]}:{found[0][1]}")
        return True

    def poll(self, now: float) -> list[ElectricMeter]:
        names = self.meters()
        if not names:
            return []
        try:
            watts, delivered, received, at = self._read(now)
        except Unreachable:
            if not self._found_again(now):
                raise
            watts, delivered, received, at = self._read(now)
        # When the meter read it, as it says, so a meter whose readings have stopped coming shows as stale
        ts = min(float(at), now) if at is not None else now
        kwh = delivered / 1000
        midnight = _midnight(now)
        states = []
        for name in names:
            first = self.first(name, midnight)
            if first is None:
                first = self.firsts.setdefault((name, midnight), (ts, kwh))
            since, start = first
            states.append(ElectricMeter(
                name, ts, round(watts, 1), round(kwh, 3), None if received is None else round(received / 1000, 3),
                today=round(max(kwh - start, 0.0), 3), since=since,
            ))
        return states

    def run(self, publish: Callable[[ElectricMeter], None], stop: threading.Event) -> None:
        """Call publish(state) for each electric meter every poll until stop is set, gently (polling.py): backing off
        while the meter can't be read, and waiting while there's no sign-in until there's one."""
        poll_gently(
            self.poll, publish, stop, self.interval,
            sign_in=self.meter.path, lapsed=SignInNeeded, failed=(XcelError, OSError, ValueError),
            sign_in_again="python3 -m housemon --xcel-sign-in",
            log=self.log,
            describe=lambda e: str(e) if isinstance(e, XcelError) else f"couldn't read the meter: {e}",
            on_failure=lambda e: self.forget(),
        )

    def forget(self) -> None:
        """Looks at the meter's list of its readings again at the next poll, as after a failure."""
        self.readings = None


def sign_in_interactively(
    path: Path,
    ask: Callable[[str], str] = input,
    find: Callable[[], list[tuple[str, int]]] = find_meters,
    make: Callable[[], tuple[str, str]] = make_certificate,
) -> None:
    """Make this server a key and certificate, unless it has them, say what to add in Launchpad, find the meter on the
    network, or ask where it is, and save it all to path, then read the meter, to show it answers."""
    meter = Meter(path)
    try:
        saved = meter.load()
        print(f"This server's key and certificate are in {path}, readable only by you.")
    except SignInNeeded:
        key, certificate = make()
        saved = {"key": key, "certificate": certificate}
        meter.save(saved)
        print(f"Made this server a key and certificate, saved to {path}, readable only by you.")
    print(f"\nIts LFDI: {lfdi(saved['certificate'])}\n")
    print("In your Xcel Energy account, under Meters and Devices, enroll in Launchpad and connect your meter to your")
    print("Wi-Fi; its display shows HAnCOn once it's on. Then add a device, any name, with the LFDI above.")
    ask("Press Enter once it's added. ")
    typed = ""
    while True:
        if typed:
            try:
                where = address(typed)
            except ValueError as e:
                typed = ask(f"{e}. Where it is, as 192.168.1.50, or Enter to look again: ").strip()
                continue
        else:
            print("Looking for the meter on the network...")
            found = find()
            if not found:
                typed = ask("No meter answered. Where it is, as your router lists it (as 192.168.1.50), or Enter to look again: ").strip()
                continue
            where = found[0]
            print(f"Found it at {where[0]}:{where[1]}.")
        saved = {**saved, "meter": f"{where[0]}:{where[1]}"}
        meter.save(saved)
        try:
            with meter.session() as get:
                readings = where_readings(get)
                watts = _value(get, *readings["watts"])[0]
                delivered = _value(get, *readings["delivered"])[0]
        except Refused:
            print("It's there, but won't take this server's certificate yet: add the LFDI above in Launchpad if it isn't")
            print("there. Xcel can take a while to pass it on to the meter, even a few days; the server keeps trying.")
            break
        except Unreachable as e:
            typed = ask(f"{e}. Where it is, or Enter to look again: ").strip()
            continue
        print(f"It answers: {watts:,.0f} W now, {delivered / 1000:,.1f} kWh delivered all told.")
        break
    print("Give the electric meter in the house file xcel=True for its readings to come from this meter.")
