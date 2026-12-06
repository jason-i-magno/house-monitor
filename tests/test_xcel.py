"""The Xcel meter, read over the home's network (housemon/xcel.py), against a fake meter that speaks TLS as the real
one does and answers only a certificate it's been given, and a fake mDNS responder."""

import contextlib
import io
import os
import shutil
import socket
import ssl
import struct
import subprocess
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from housemon import xcel
from housemon.readings import ElectricMeter

OPENSSL = shutil.which("openssl")
NAME = "Electric meter"
CERTIFICATES: dict[str, tuple[str, str]] = {}  # made once: this server's, another device's, and the meter's


def setUpModule():
    if OPENSSL:
        for who in ("server", "stranger", "meter"):
            CERTIFICATES[who] = xcel.make_certificate()


READING = """<Reading xmlns="urn:ieee:std:2030.5:ns" href="{path}">
    <qualityFlags>01</qualityFlags>
    <timePeriod>
        <duration>1</duration>
        <start>{start}</start>
    </timePeriod>
    <value>{value}</value>
</Reading>"""
READING_TYPE = """<ReadingType xmlns="urn:ieee:std:2030.5:ns" href="{path}">
    <accumulationBehaviour>{accumulation}</accumulationBehaviour>
    <commodity>1</commodity>
    <flowDirection>{flow}</flowDirection>
    <powerOfTenMultiplier>{power}</powerOfTenMultiplier>
    <uom>{uom}</uom>
</ReadingType>"""
# As a meter lists its readings, newest first, with more than these
LISTING = """<MeterReadingList xmlns="urn:ieee:std:2030.5:ns" href="/upt/1/mr" subscribable="0" all="4" results="4">
    <MeterReading href="/upt/1/mr/4">
        <mRID>BBBB04000000000000000000000004D1</mRID>
        <description>VAh Received</description>
        <ReadingLink href="/upt/1/mr/4/r"/>
        <ReadingTypeLink href="/rt/4"/>
    </MeterReading>
    <MeterReading href="/upt/1/mr/3">
        <mRID>BBBB03000000000000000000000004D1</mRID>
        <description>Current Summation Delivered</description>
        <ReadingLink href="/upt/1/mr/3/r"/>
        <ReadingSetListLink href="/upt/1/mr/3/rs" all="1"/>
        <ReadingTypeLink href="/rt/3"/>
    </MeterReading>
    <MeterReading href="/upt/1/mr/2">
        <mRID>BBBB02000000000000000000000004D1</mRID>
        <description>Current Summation Received</description>
        <ReadingLink href="/upt/1/mr/2/r"/>
        <ReadingSetListLink href="/upt/1/mr/2/rs" all="1"/>
        <ReadingTypeLink href="/rt/2"/>
    </MeterReading>
    <MeterReading href="/upt/1/mr/1">
        <mRID>BBBB01000000000000000000000004D1</mRID>
        <description>Instantaneous Demand</description>
        <ReadingLink href="/upt/1/mr/1/r"/>
        <ReadingTypeLink href="/rt/1"/>
    </MeterReading>
</MeterReadingList>"""


def _files(folder: str, pair: tuple[str, str], name: str) -> tuple[str, str]:
    key, certificate = Path(folder, f"{name}-key.pem"), Path(folder, f"{name}-cert.pem")
    key.write_text(pair[0])
    certificate.write_text(pair[1])
    return str(certificate), str(key)


class FakeMeter:
    """An Xcel meter on the network, as Launchpad leaves it: HTTPS, TLS 1.2 with its one cipher suite, answering only
    the device whose certificate it knows, with IEEE 2030.5's XML. A newer one lists its readings; an older one
    doesn't, and keeps its sums in its first set of readings."""

    def __init__(self, knows: str = "server", listing: bool = True):
        self.watts, self.delivered, self.received = 1234, 23456789, 0  # W, Wh, Wh
        self.start = int(time.time()) - 5
        self.powers = {"1": 0, "2": 0, "3": 0}  # each reading's power of ten
        self.listing = listing
        self.requests: list[str] = []
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.maximum_version = ssl.TLSVersion.TLSv1_2
        context.set_ciphers(xcel.CIPHERS)
        with tempfile.TemporaryDirectory() as folder:
            context.load_cert_chain(*_files(folder, CERTIFICATES["meter"], "meter"))
        context.verify_mode = ssl.CERT_REQUIRED
        context.load_verify_locations(cadata=CERTIFICATES[knows][1])
        meter = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"
            disable_nagle_algorithm = True  # or each answer waits on the request's delayed ACK

            def do_GET(self):
                meter.requests.append(self.path)
                body = meter.answer(self.path)
                self.send_response(200 if body else 404)
                self.send_header("Content-Type", "application/sep+xml")
                self.send_header("Content-Length", str(len(body or b"")))
                self.end_headers()
                self.wfile.write(body or b"")

            def log_message(self, *args):
                pass

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.httpd.socket = context.wrap_socket(self.httpd.socket, server_side=True)
        self.httpd.handle_error = lambda request, address: None  # a device it doesn't know, say
        threading.Thread(target=self.httpd.serve_forever, args=(0.05,), daemon=True).start()

    @property
    def address(self) -> tuple[str, int]:
        return "127.0.0.1", self.httpd.server_address[1]

    def answer(self, path: str) -> bytes | None:
        if self.listing:
            readings = {"/upt/1/mr/1/r": self.watts, "/upt/1/mr/2/r": self.received, "/upt/1/mr/3/r": self.delivered}
            if path == "/upt/1/mr":
                return LISTING.encode()
            if path.startswith("/rt/") and path[4:] in self.powers:
                kind = path[4:]
                accumulation, flow, uom = {"1": (12, 1, 38), "2": (9, 19, 72), "3": (9, 1, 72)}[kind]
                return READING_TYPE.format(path=path, accumulation=accumulation, flow=flow, power=self.powers[kind], uom=uom).encode()
        else:
            readings = {"/upt/1/mr/1/r": self.watts, "/upt/1/mr/2/rs/1/r/1": self.received, "/upt/1/mr/3/rs/1/r/1": self.delivered}
        if path in readings:
            return READING.format(path=path, start=self.start, value=readings[path]).encode()
        return None

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


def nowhere() -> tuple[str, int]:
    """An address nothing answers at."""
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()


@unittest.skipUnless(OPENSSL, "making certificates takes openssl")
class XcelSourceTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = Path(self.dir.name) / "xcel.json"
        self.fake = FakeMeter()
        self.meter = xcel.Meter(self.path)
        self.save(self.fake.address)
        self.logged: list[str] = []
        self.found: list[tuple[str, int]] = []
        self.looks = 0

    def tearDown(self):
        self.fake.close()
        self.dir.cleanup()

    def save(self, where: tuple[str, int], who: str = "server") -> None:
        key, certificate = CERTIFICATES[who]
        self.meter.save({"key": key, "certificate": certificate, "meter": f"{where[0]}:{where[1]}"})

    def find(self) -> list[tuple[str, int]]:
        self.looks += 1
        return self.found

    def source(self, **more) -> xcel.XcelSource:
        return xcel.XcelSource(self.meter, lambda: [NAME], find=self.find, log=self.logged.append, **more)

    def test_reads_the_power_now_and_the_energy_all_told_where_the_meter_lists_them(self):
        source = self.source()
        now = time.time()
        (reading,) = source.poll(now)
        self.assertEqual(reading, ElectricMeter(NAME, self.fake.start, 1234.0, 23456.789, 0.0, today=0.0, since=self.fake.start))
        self.assertEqual(self.fake.requests, ["/upt/1/mr", "/rt/3", "/rt/2", "/rt/1", "/upt/1/mr/1/r", "/upt/1/mr/3/r", "/upt/1/mr/2/r"])
        self.fake.requests.clear()
        self.fake.watts, self.fake.delivered, self.fake.start = -350, 23458000, self.fake.start + 10  # sending power back
        (reading,) = source.poll(now + 10)
        self.assertEqual((reading.watts, reading.delivered, reading.today), (-350.0, 23458.0, 1.211))
        self.assertEqual(self.fake.requests, ["/upt/1/mr/1/r", "/upt/1/mr/3/r", "/upt/1/mr/2/r"])  # its list, until LIST
        source.forget()  # as after a failure
        source.poll(now + 20)
        self.assertIn("/upt/1/mr", self.fake.requests)

    def test_scales_each_reading_by_its_power_of_ten(self):
        self.fake.powers.update({"1": 3, "3": -1})  # kW, and tenths of a Wh
        self.fake.watts, self.fake.delivered = 2, 234567890
        (reading,) = self.source().poll(time.time())
        self.assertEqual((reading.watts, reading.delivered), (2000.0, 23456.789))

    def test_reads_an_older_meter_where_the_community_found_them(self):
        self.fake.close()
        self.fake = FakeMeter(listing=False)
        self.save(self.fake.address)
        (reading,) = self.source().poll(time.time())
        self.assertEqual((reading.watts, reading.delivered, reading.received), (1234.0, 23456.789, None))
        self.assertEqual(self.fake.requests, ["/upt/1/mr", "/upt/1/mr/1/r", "/upt/1/mr/3/rs/1/r/1"])

    def test_reckons_today_from_the_first_reading_of_the_day_it_is_given(self):
        now = time.time()
        firsts = []

        def first(name, midnight):
            firsts.append((name, midnight))
            return midnight + 60, 23450.0

        (reading,) = self.source(first=first).poll(now)
        midnight = xcel._midnight(now)
        self.assertEqual(firsts, [(NAME, midnight)])
        self.assertEqual((reading.today, reading.since), (6.789, midnight + 60))

    def test_without_a_first_reading_it_counts_from_its_own_first_and_starts_again_each_day(self):
        source = self.source()
        now = time.time()
        source.poll(now)
        self.fake.delivered += 2500
        self.assertEqual(source.poll(now + 60)[0].today, 2.5)
        self.fake.delivered += 1000
        tomorrow = xcel._midnight(now) + 36 * 3600
        self.assertEqual(source.poll(tomorrow)[0].today, 0.0)

    def test_takes_the_time_the_meter_read_it_so_a_stuck_meter_shows_stale(self):
        now = time.time()
        self.fake.start = int(now) - 3600
        self.assertEqual(self.source().poll(now)[0].ts, self.fake.start)
        self.fake.start = int(now) + 3600  # its clock ahead
        self.assertEqual(self.source().poll(now)[0].ts, now)

    def test_with_no_electric_meter_in_the_house_file_asks_the_meter_nothing(self):
        self.assertEqual(xcel.XcelSource(self.meter, lambda: [], find=self.find).poll(time.time()), [])
        self.assertEqual(self.fake.requests, [])

    def test_a_meter_launchpad_hasnt_told_of_this_server_refuses_it(self):
        self.save(self.fake.address, who="stranger")
        with self.assertRaises(xcel.Refused):
            self.source().poll(time.time())

    def test_looks_for_the_meter_again_when_it_isnt_where_it_was(self):
        self.save(nowhere())
        self.found = [self.fake.address]
        source = self.source()
        now = time.time()
        (reading,) = source.poll(now)
        self.assertEqual(reading.watts, 1234.0)
        self.assertEqual(self.logged, [f"found the meter at 127.0.0.1:{self.fake.address[1]}"])
        self.assertEqual(self.meter.where(), self.fake.address)
        # Gone again, it isn't looked for again until FIND_AGAIN is up
        self.fake.close()
        with self.assertRaises(xcel.Unreachable):
            source.poll(now + 10)
        with self.assertRaises(xcel.Unreachable):
            source.poll(now + 20)
        self.assertEqual(self.looks, 1)
        self.fake = FakeMeter()
        self.found = [self.fake.address]
        self.assertEqual(source.poll(now + xcel.FIND_AGAIN)[0].watts, 1234.0)
        self.assertEqual(self.looks, 2)

    def test_found_nowhere_it_says_its_unreachable(self):
        self.save(nowhere())
        with self.assertRaises(xcel.Unreachable):
            self.source().poll(time.time())
        self.assertEqual(self.looks, 1)

    def test_without_a_sign_in_it_says_to_sign_in(self):
        for saved in (None, "not json", '{"meter": "192.0.2.5"}'):
            with self.subTest(saved=saved):
                path = Path(self.dir.name) / "other.json"
                path.unlink(missing_ok=True)
                if saved is not None:
                    path.write_text(saved)
                with self.assertRaises(xcel.SignInNeeded):
                    xcel.XcelSource(xcel.Meter(path), lambda: [NAME], find=self.find).poll(time.time())

    def test_the_sign_in_is_readable_only_by_its_owner(self):
        self.assertEqual(os.stat(self.path).st_mode & 0o777, 0o600)

    def test_run_publishes_until_stopped(self):
        source = self.source(interval=0.05)
        published, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(published.append, stop))
        worker.start()
        time.sleep(0.3)
        stop.set()
        worker.join(timeout=2)
        self.assertGreater(len(published), 1)
        self.assertTrue(all(isinstance(p, ElectricMeter) and p.name == NAME for p in published))


@unittest.skipUnless(OPENSSL, "making certificates takes openssl")
class SignInTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = Path(self.dir.name) / "xcel.json"
        self.fake = FakeMeter()
        self.made = 0

    def tearDown(self):
        self.fake.close()
        self.dir.cleanup()

    def make(self) -> tuple[str, str]:
        self.made += 1
        return CERTIFICATES["server"]

    def sign_in(self, answers: list[str], found: list[tuple[str, int]]) -> str:
        asked = iter(answers)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            xcel.sign_in_interactively(self.path, ask=lambda prompt: next(asked), find=lambda: found, make=self.make)
        return out.getvalue()

    def test_its_lfdi_is_the_first_160_bits_of_its_certificates_fingerprint(self):
        key, certificate = CERTIFICATES["server"]
        self.assertIn("-----BEGIN PRIVATE KEY-----", key)
        with tempfile.NamedTemporaryFile("w", suffix=".pem") as file:
            file.write(certificate)
            file.flush()
            said = subprocess.run([OPENSSL, "x509", "-in", file.name, "-noout", "-fingerprint", "-sha256"], capture_output=True, text=True, check=True).stdout
        self.assertEqual(xcel.lfdi(certificate), said.split("=", 1)[1].replace(":", "").strip()[:40])
        self.assertNotEqual(xcel.lfdi(certificate), xcel.lfdi(CERTIFICATES["stranger"][1]))

    def test_makes_a_certificate_finds_the_meter_and_reads_it(self):
        out = self.sign_in([""], [self.fake.address])
        self.assertIn(f"Its LFDI: {xcel.lfdi(CERTIFICATES['server'][1])}", out)
        self.assertIn(f"Found it at 127.0.0.1:{self.fake.address[1]}.", out)
        self.assertIn("It answers: 1,234 W now, 23,456.8 kWh delivered all told.", out)
        saved = xcel.Meter(self.path)
        self.assertEqual(saved.where(), self.fake.address)
        self.assertEqual(saved.load()["certificate"], CERTIFICATES["server"][1])
        self.assertEqual(os.stat(self.path).st_mode & 0o777, 0o600)
        # Again, it keeps the key and certificate Launchpad has the LFDI of
        out = self.sign_in([""], [self.fake.address])
        self.assertEqual(self.made, 1)
        self.assertIn("This server's key and certificate are in", out)

    def test_asks_where_the_meter_is_when_none_answers_on_the_network(self):
        where = f"127.0.0.1:{self.fake.address[1]}"
        out = self.sign_in(["", "not:an:address", "", where], [])
        self.assertIn("It answers: 1,234 W now", out)
        self.assertEqual(xcel.Meter(self.path).where(), self.fake.address)

    def test_says_when_the_meter_wont_take_its_certificate_yet(self):
        self.fake.close()
        self.fake = FakeMeter(knows="stranger")
        out = self.sign_in([""], [self.fake.address])
        self.assertIn("won't take this server's certificate yet", out)
        self.assertEqual(xcel.Meter(self.path).where(), self.fake.address)  # kept, for the server to keep trying


def _encode(name: str) -> bytes:
    return b"".join(bytes([len(part)]) + part.encode() for part in name.split(".")) + b"\0"


class FakeResponder:
    """A meter's mDNS responder, answering straight back: with where it is all at once (`everything`), or only what's
    asked, or only who it is (`ptr`)."""

    def __init__(self, answers: str = "everything"):
        self.answers = answers
        self.asked: list[tuple[str, int]] = []
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.bind(("127.0.0.1", 0))
        self.sock.settimeout(0.1)
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self.serve, daemon=True)
        self.thread.start()

    @property
    def address(self) -> tuple[str, int]:
        return self.sock.getsockname()

    def serve(self):
        instance = b"\x0dxcel-meter-01\xc0\x0c"  # its name, the service's after a pointer to the question
        srv = lambda: struct.pack("!3H", 0, 0, 8081) + _encode("xcel-meter.local")
        a = socket.inet_aton("192.0.2.57")
        while not self.stop.is_set():
            try:
                query, sender = self.sock.recvfrom(9000)
            except socket.timeout:
                continue
            name, at = xcel._read_name(query, 12)
            kind = struct.unpack_from("!H", query, at)[0]
            self.asked.append((name, kind))
            question = query[12:at + 4]
            record = lambda owner, rtype, data: owner + struct.pack("!HHIH", rtype, 0x8001, 120, len(data)) + data
            if kind == 12:
                answers = [record(b"\xc0\x0c", 12, instance)]
                more = [record(_encode("xcel-meter-01._smartenergy._tcp.local"), 33, srv()), record(_encode("xcel-meter.local"), 1, a)]
                more = more if self.answers == "everything" else []
            elif kind == 33 and self.answers != "ptr":
                answers, more = [record(b"\xc0\x0c", 33, srv())], []
            elif kind == 1 and self.answers != "ptr":
                answers, more = [record(b"\xc0\x0c", 1, a)], []
            else:
                continue
            header = query[:2] + struct.pack("!5H", 0x8400, 1, len(answers), 0, len(more))
            self.sock.sendto(header + question + b"".join(answers + more), sender)

    def close(self):
        self.stop.set()
        self.thread.join()
        self.sock.close()


class FindTest(unittest.TestCase):
    def find(self, answers: str, timeout: float = 5.0) -> tuple[list[tuple[str, int]], list[tuple[str, int]], float]:
        responder = FakeResponder(answers)
        try:
            began = time.monotonic()
            found = xcel.find_meters(timeout, group=responder.address, listen=False)
            return found, responder.asked, time.monotonic() - began
        finally:
            responder.close()

    def test_finds_a_meter_that_says_where_it_is_all_at_once(self):
        found, asked, took = self.find("everything")
        self.assertEqual(found, [("192.0.2.57", 8081)])
        self.assertEqual(asked, [("_smartenergy._tcp.local", 12)])
        self.assertLess(took, 1)

    def test_asks_a_meter_where_it_is_as_it_says_who_it_is(self):
        found, asked, took = self.find("asked")
        self.assertEqual(found, [("192.0.2.57", 8081)])
        self.assertEqual(list(dict.fromkeys(asked)), [("_smartenergy._tcp.local", 12), ("xcel-meter-01._smartenergy._tcp.local", 33), ("xcel-meter.local", 1)])
        self.assertLess(took, 1)

    def test_a_meter_that_wont_say_where_it_is_is_where_it_answered_from(self):
        found, _, _ = self.find("ptr", timeout=1.2)
        self.assertEqual(found, [("127.0.0.1", xcel.PORT)])

    def test_finds_nothing_where_nothing_answers(self):
        self.assertEqual(xcel.find_meters(0.3, group=nowhere(), listen=False), [])

    def test_an_address_is_its_host_and_port(self):
        self.assertEqual(xcel.address("192.0.2.57"), ("192.0.2.57", 8081))
        self.assertEqual(xcel.address(" 192.0.2.57:9000 "), ("192.0.2.57", 9000))
        for wrong in ("", ":8081", "192.0.2.57:port", "not:an:address"):
            with self.subTest(wrong=wrong), self.assertRaises(ValueError):
                xcel.address(wrong)


if __name__ == "__main__":
    unittest.main()
