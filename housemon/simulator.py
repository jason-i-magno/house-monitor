"""Simulated sensors, so the app runs before real ones exist.

Every value is a pure function of the room and the time, so the history the
simulator backfills matches what it later reports live. Each room runs on the
main floor's thermostat, offset from it (upstairs warm, a basement cold), or
holds near 68 °F on its own; follows a share of the weather outside; and can
have a space heater, cooking or showers. The rooms themselves are a house
file's HOUSE: example_house.py, or your own. A litter box the house file
names a Litter-Robot for is simulated too, until Whisker reads it: a cat
uses it four times a day, and its drawer is emptied on Sunday mornings. So
is an air purifier it names a Levoit purifier for, until VeSync reads it: on
auto by day, its fan following the air, which cooking clouds morning and
evening, and asleep at night, its filter wearing out over six months. So is
the electric meter it says is the Xcel meter, until the meter's read: the
house drawing a few hundred watts, more for lights, cooking, the dishes, the
furnace's blower on a cold morning and the laundry on Saturdays.
"""

import datetime
import functools
import math
import random
import threading
import time
from collections.abc import Callable, Iterator
from dataclasses import dataclass

from .details import Details
from .readings import Area, ElectricMeter, LitterBox, Purifier, Reading, Sensor

LITTER_VISITS = (7.0, 12.5, 18.0, 22.5)  # about when, in hours, a cat uses a simulated litter box each day
LITTER_INSIDE = 2 * 60  # seconds the cat is in it, interrupting its cat sensor
LITTER_WAIT = 7 * 60  # seconds it waits after the cat sensor clears, as a Litter-Robot 3 does unless set otherwise
LITTER_CYCLE = 150  # seconds a clean cycle takes
LITTER_CAPACITY = 30  # cycles its waste drawer holds, as a Litter-Robot 3 first estimates
LITTER_EMPTIED = 10.0  # the hour on Sunday its drawer is emptied
PURIFIER_SLEEP = (22.5, 6.5)  # the hours a simulated air purifier goes to sleep and wakes
PURIFIER_COOKING = (7.5, 18.0)  # the hours its air clouds over, as from cooking
PURIFIER_FILTER_DAYS = 180  # how long its filter lasts, replaced as it runs out
# The PM2.5 in µg/m³ up to which the simulator calls the air very good, good and moderate, as the EPA's index does;
# poor past that. (A real purifier says itself.)
PURIFIER_QUALITY = (12, 35, 55)
METER_FROM = datetime.date(2026, 1, 1)  # the day a simulated electric meter counts from, its count seeded from its name


@dataclass(frozen=True)
class SimulatedRoom:
    sensor: Sensor
    offset_f: float  # steady difference from the thermostat setpoint
    outdoor_gain: float  # share of the outdoor temperature swing that reaches the room
    sun_f: float  # afternoon warming from the sun, at its peak
    humidity: float  # typical relative humidity, percent
    cooking: bool = False  # humidity spikes at breakfast and dinner
    showers: tuple[float, ...] = ()  # hours someone showers: humidity spikes, then the fan clears it
    radiator: bool = False  # a space heater runs during the work day
    thermostat: bool = True  # on the main thermostat's schedule; if not, it holds near 68°F plus offset_f
    battery: int = 100
    rssi: int = -70
    # The name of the ecobee sensor in the room, as the ecobee app shows it: signed in to ecobee, the room's readings
    # come from it instead (ecobee.py).
    ecobee: str | None = None
    # For the outside, the name of an ecobee thermostat: signed in, its readings come from the weather ecobee reports
    # where the thermostat is instead.
    ecobee_weather: str | None = None
    # The name a Govee H5075 in the room broadcasts, as python3 -m housemon --govee-scan lists it: with bleak installed,
    # the room's readings come from it instead (govee.py). Beside an ecobee sensor or thermostat's weather, the Govee's
    # readings come while it's heard, and the ecobee's fill in while it isn't (govee.unless_heard).
    govee: str | None = None
    # Naming both an ecobee sensor and a Govee, the name to show the ecobee's readings by beside the Govee's, as
    # "SmartSensor": a sensor of its own in the room (`beside()`), on its card and a line of its own in the charts,
    # rather than filling in while the Govee is quiet.
    ecobee_beside: str | None = None

    def __post_init__(self):
        if self.ecobee and self.ecobee_weather:
            raise ValueError(f"{self.sensor.name} reads an ecobee sensor or a thermostat's weather, not both")
        if self.ecobee_beside and not (self.ecobee and self.govee):
            raise ValueError(f"{self.sensor.name} shows an ecobee sensor beside a Govee, so it names both")

    def beside(self) -> Sensor | None:
        """The room's ecobee sensor, shown beside its Govee, or None."""
        if not self.ecobee_beside:
            return None
        s = self.sensor
        return Sensor(f"{s.id}-ecobee", self.ecobee_beside, s.floor, None, s.heated, s.outside, beside=s.id)


def ecobee_names(rooms: tuple[SimulatedRoom, ...]) -> dict[str, str]:
    """Each ecobee sensor's name the rooms give, and the sensor id its readings are for: the room's, or the sensor shown
    beside its Govee."""
    return {room.ecobee: (room.beside() or room.sensor).id for room in rooms if room.ecobee}


def _smoothstep(x: float) -> float:
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def setpoint_f(hour: float) -> float:
    """The main-floor thermostat: 68°F from 6 am to 10 pm, 64°F overnight."""
    if hour < 6:
        return 64.0
    if hour < 7:
        return 64.0 + 4.0 * _smoothstep(hour - 6)  # an hour to warm up
    if hour < 22:
        return 68.0
    return 68.0 - 4.0 * _smoothstep((hour - 22) / 2)  # two hours to cool down


def outdoor_f(hour: float) -> float:
    """A late-fall day: 26°F before dawn, 50°F mid-afternoon."""
    return 38.0 + 12.0 * math.sin(2 * math.pi * (hour - 9) / 24)


def radiator_f(hour: float, t: float) -> float:
    """The office space heater: on from 8 am to 6 pm, cycling on its own thermostat."""
    if hour < 8 or hour >= 19:
        return 0.0
    share = _smoothstep((hour - 8) / 0.75) if hour < 18 else 1 - _smoothstep(hour - 18)
    return share * (4.5 + 0.6 * math.sin(2 * math.pi * t / (35 * 60)))


@functools.cache
def _phases(sensor_id: str) -> tuple[float, ...]:
    rng = random.Random(sensor_id)
    return tuple(rng.uniform(0, 2 * math.pi) for _ in range(3))


def reading_at(room: SimulatedRoom, t: float) -> Reading:
    local = time.localtime(t)
    hour = local.tm_hour + local.tm_min / 60 + local.tm_sec / 3600
    phase = _phases(room.sensor.id)
    noise = random.Random(f"{room.sensor.id}:{int(t // 30)}")  # sensor noise, steady for 30 s

    temp_f = (
        (setpoint_f(hour) if room.thermostat else 68.0)
        + room.offset_f
        + room.outdoor_gain * (outdoor_f(hour) - 38.0)
        + 0.4 * math.sin(2 * math.pi * t / (3.3 * 3600) + phase[0])
        + 0.25 * math.sin(2 * math.pi * t / (7.9 * 3600) + phase[1])
        + noise.uniform(-0.1, 0.1)
    )
    if 10 <= hour <= 17:
        temp_f += room.sun_f * math.sin(math.pi * (hour - 10) / 7)
    if room.radiator:
        temp_f += radiator_f(hour, t)
    shower = sum(math.exp(-(((hour - h) / 0.3) ** 2)) for h in room.showers)  # about half an hour each
    temp_f += 1.5 * shower

    # Warming air without adding water lowers its relative humidity.
    humidity = (
        room.humidity
        - 1.2 * (temp_f - (68.0 + room.offset_f))
        + 1.0 * math.sin(2 * math.pi * t / (5.1 * 3600) + phase[2])
        + noise.uniform(-0.3, 0.3)
    )
    if room.cooking:
        humidity += 8 * math.exp(-(((hour - 7.5) / 0.5) ** 2)) + 10 * math.exp(-(((hour - 18.5) / 0.6) ** 2))
    humidity += 28 * shower

    return Reading(
        sensor_id=room.sensor.id,
        ts=t,
        temperature_c=round((temp_f - 32) * 5 / 9, 1),
        humidity=round(min(max(humidity, 5.0), 95.0), 1),
        battery=room.battery,
        rssi=room.rssi + round(noise.uniform(-4, 4)),
        simulated=True,
    )


def _local(day: datetime.date, hour: float) -> float:
    """The Unix time of an hour of a local day."""
    whole = int(hour)
    return time.mktime((day.year, day.month, day.day, whole, 0, 0, 0, 0, -1)) + (hour - whole) * 3600


def _visits(name: str, day: datetime.date) -> list[float]:
    """When a cat comes to the litter box `name` on a local day: about at LITTER_VISITS, each up to an hour off, as
    seeded from its name and the day."""
    rng = random.Random(f"{name}:{day.isoformat()}")
    return [_local(day, hour + rng.uniform(-1, 1)) for hour in LITTER_VISITS]


def litter_box_at(name: str, t: float) -> LitterBox:
    """A simulated Litter-Robot's state at t: its cat sensor interrupted while a cat is in it, waiting to clean after
    it leaves, then cleaning, a cycle more in its drawer for each, and ready between, its drawer almost full when it
    has two cycles left or fewer; and when it last finished cleaning."""
    today = datetime.date.fromtimestamp(t)
    emptied_on = today - datetime.timedelta(days=(today.weekday() - 6) % 7)  # the last Sunday, or today
    emptied = _local(emptied_on, LITTER_EMPTIED)
    if emptied > t:
        emptied_on -= datetime.timedelta(days=7)
        emptied = _local(emptied_on, LITTER_EMPTIED)
    done = LITTER_INSIDE + LITTER_WAIT + LITTER_CYCLE  # from a visit to its cycle's end
    days = [emptied_on + datetime.timedelta(days=n) for n in range(-1, (today - emptied_on).days + 1)]
    visits = [v for day in days for v in _visits(name, day)]
    cycles = sum(1 for v in visits if emptied < v + done <= t)
    status = "RDY"
    if LITTER_CAPACITY - cycles <= 2:
        status = {2: "DF1", 1: "DF2"}.get(LITTER_CAPACITY - cycles, "DFS")
    for v in visits:
        if v <= t < v + done:
            status = "CSI" if t < v + LITTER_INSIDE else "CST" if t < v + LITTER_INSIDE + LITTER_WAIT else "CCP"
    drawer = round(min(cycles / LITTER_CAPACITY, 1) * 100, 1)
    last_clean = max((v + done for v in visits if v + done <= t), default=None)
    return LitterBox(name, t, status, cycles, drawer, seen=t, simulated=True, last_clean=last_clean)


def purifier_at(name: str, t: float) -> Purifier:
    """A simulated Levoit Core 400S's state at t: on auto, its fan at the speed the air calls for, its PM2.5 a few
    µg/m³ but for a cloud an hour or two long after each PURIFIER_COOKING; asleep from PURIFIER_SLEEP's first hour to
    its second, its fan at its slowest; and its filter wearing out over PURIFIER_FILTER_DAYS, from a day seeded from
    its name."""
    local = time.localtime(t)
    hour = local.tm_hour + local.tm_min / 60 + local.tm_sec / 3600
    pm25 = 3 + random.Random(f"{name}:{int(t // 60)}").uniform(0, 2)
    for at in PURIFIER_COOKING:
        since = (hour - at) % 24
        if since < 4:
            pm25 += 30 * math.exp(-since / 0.6) * min(since / 0.25, 1)  # rising over a quarter hour, then clearing
    pm25 = round(pm25)
    quality = 1 + sum(pm25 > limit for limit in PURIFIER_QUALITY)
    asleep = hour >= PURIFIER_SLEEP[0] or hour < PURIFIER_SLEEP[1]
    days = PURIFIER_FILTER_DAYS
    worn = (t / 86400 + random.Random(name).uniform(0, days)) % days
    return Purifier(
        name, t, online=True, on=True, mode="sleep" if asleep else "auto", level=1 if asleep else quality, levels=4,
        filter=round(100 * (1 - worn / days)), pm25=pm25, air_quality=quality, simulated=True,
    )


def _meter_watts(minute: int, weekday: int) -> float:
    """What a simulated house draws, W, through a minute of a local day, counted from its midnight: what's always on,
    a refrigerator cycling, lights in the morning and evening, cooking before each PURIFIER_COOKING, the dishwasher
    after dinner, the furnace's blower while it's cold out, as outdoor_f has it, and the laundry on Saturday mornings."""
    hour = minute / 60
    watts = 250.0
    watts += 150 if minute % 40 < 15 else 0
    watts += 350 if 6.5 <= hour < 8.5 or 17 <= hour < 23 else 0
    watts += 1800 if any(at - 0.5 <= hour < at for at in PURIFIER_COOKING) else 0
    watts += 1200 if 19.5 <= hour < 20.5 else 0
    cold = min(max((45 - outdoor_f(hour)) / 20, 0.0), 1.0)
    watts += 450 if minute % 30 < round(30 * cold) else 0
    if weekday == 5:
        watts += 500 if 10 <= hour < 11 else 2800 if 11 <= hour < 12 else 0  # the washer, then the dryer
    return watts


@functools.cache
def _meter_day(weekday: int) -> tuple[float, ...]:
    """The kWh a simulated house has used by the start of each minute of a local day, as long as 25 hours."""
    used = [0.0]
    for minute in range(25 * 60):
        used.append(used[-1] + _meter_watts(minute, weekday) / 60000)
    return tuple(used)


def _meter_used(day: datetime.date) -> float:
    """The kWh a simulated house uses over a whole local day, a day of 23 or 25 hours as long as it is."""
    minutes = round((_local(day + datetime.timedelta(days=1), 0) - _local(day, 0)) / 60)
    return _meter_day(day.weekday())[minutes]


def electric_meter_at(name: str, t: float) -> ElectricMeter:
    """A simulated electric meter's reading at t: what the house draws then (_meter_watts), give or take, and its
    count of kWh delivered, all told, from a start seeded from its name on METER_FROM, adding up each day's use, so it
    only climbs; and today's, from midnight."""
    day = datetime.date.fromtimestamp(t)
    midnight = _local(day, 0)
    minutes = (t - midnight) / 60
    whole = min(int(minutes), 25 * 60 - 1)
    watts = _meter_watts(whole, day.weekday())
    today = _meter_day(day.weekday())[whole] + (minutes - whole) * watts / 60000
    days = (day - METER_FROM).days
    between = (METER_FROM + datetime.timedelta(days=n) for n in range(min(days, 0), max(days, 0)))
    before = sum(_meter_used(d) for d in between) * (1 if days >= 0 else -1)
    start = random.Random(name).uniform(20000, 40000)
    noise = random.Random(f"{name}:{int(t // 30)}").uniform(-30, 30)
    return ElectricMeter(
        name, t, round(watts + noise), round(start + before + today, 3), today=round(today, 3), since=midnight, simulated=True,
    )


class SimulatedSource:
    """Reports each room every `interval` seconds, staggered like real broadcasts, but the rooms whose sensor ids are
    in `skip`, which another source reads."""

    def __init__(
        self,
        rooms: tuple[SimulatedRoom, ...],
        interval: float = 10.0,
        areas: tuple[Area, ...] = (),
        details: Details | None = None,
    ):
        self.rooms = rooms
        self.interval = interval
        self.areas = list(areas)
        self.details = details
        self.skip: set[str] = set()
        self.skip_boxes: set[str] = set()  # the litter boxes another source reads, by name
        self.skip_purifiers: set[str] = set()  # the air purifiers another source reads, by name
        self.skip_meters: set[str] = set()  # the electric meters another source reads, by name

    @property
    def sensors(self) -> list[Sensor]:
        """Each room's sensor, in order, and then those shown beside rooms' own, so the rooms keep their colors."""
        rooms = [room.sensor for room in self.rooms]
        return rooms + [beside for room in self.rooms if (beside := room.beside())]

    def simulated(self) -> list[SimulatedRoom]:
        """The rooms it reports, all but those another source reads."""
        return [room for room in self.rooms if room.sensor.id not in self.skip]

    def litter_boxes(self) -> list[str]:
        """The litter boxes it reports, by name: those naming a Litter-Robot, but those another source reads."""
        names = self.details.litter_robots().values() if self.details else ()
        return [name for name in names if name not in self.skip_boxes]

    def purifiers(self) -> list[str]:
        """The air purifiers it reports, by name: those naming a Levoit purifier, but those another source reads."""
        names = self.details.purifiers().values() if self.details else ()
        return [name for name in names if name not in self.skip_purifiers]

    def electric_meters(self) -> list[str]:
        """The electric meters it reports, by name: the one that's the Xcel meter, unless another source reads it."""
        names = self.details.electric_meters() if self.details else ()
        return [name for name in names if name not in self.skip_meters]

    def backfill(self, since: float, until: float, step: float) -> Iterator[Reading]:
        """The readings the simulator would have stored had it been running."""
        rooms = self.simulated()
        t = math.ceil(since / step) * step
        while t < until:
            for room in rooms:
                yield reading_at(room, t)
            t += step

    def run(self, publish: Callable[[Reading | LitterBox | Purifier | ElectricMeter], None], stop: threading.Event) -> None:
        """Call publish(reading) for every new reading, and publish(state) for each litter box's, air purifier's and
        electric meter's state once a round, until stop is set. Each round goes through the rooms as they are then, so rooms swapped in
        while it runs, from a changed house file, get their turns."""
        due = time.time()
        while True:
            for name in self.litter_boxes():
                publish(litter_box_at(name, time.time()))
            for name in self.purifiers():
                publish(purifier_at(name, time.time()))
            for name in self.electric_meters():
                publish(electric_meter_at(name, time.time()))
            rooms = self.simulated()
            step = self.interval / max(1, len(rooms))
            for room in rooms:
                if stop.wait(max(0.0, due - time.time())):
                    return
                publish(reading_at(room, time.time()))
                # After a suspend, carry on from now rather than catching up in a burst.
                due = max(due + step, time.time())
            if not rooms and stop.wait(self.interval):
                return
