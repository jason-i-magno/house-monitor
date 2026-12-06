"""The records every sensor source produces, a litter box's, air purifier's and electric meter's state, and what a robot
vacuum is doing."""

from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class Plan:
    """Where a room is in the house, in feet, for the house map.

    x and y place the room's back-left corner on one plan shared by every floor
    (x to the right, y toward the front), elevation is the height of its floor
    above the main floor's, and height is from its floor to its ceiling at the
    ceiling's highest. A sloped ceiling has a drop: the wall it slopes down to,
    and how much lower it is there. A room that isn't a rectangle, such as an
    L, has a tuple of plans, one per piece.
    """

    x: float
    y: float
    width: float
    depth: float
    elevation: float = 0.0
    height: float = 8.0
    drop: tuple[str, float] | None = None  # ("left", "right", "back" or "front", feet)

    def __post_init__(self):
        if self.drop and self.drop[0] not in ("left", "right", "back", "front"):
            raise ValueError(f"a ceiling drops to the left, right, back or front, not {self.drop[0]!r}")


@dataclass(frozen=True)
class Sensor:
    """A sensor and the room it sits in."""

    id: str
    name: str
    floor: str
    plan: Plan | tuple[Plan, ...] | None = None  # without one, the map lays the floor's rooms out in a row
    heated: bool = True  # False for a space like the garage, whose temperature the page charts apart
    outside: bool = False  # outdoors: no plan, and the map shows its reading apart from the rooms
    # A second sensor in a room, beside its own: the id of the room's sensor. It has no plan, the map leaves it out,
    # and its room's card shows its reading by its name, as "SmartSensor", and the charts a line of its own.
    beside: str | None = None
    # °C, the sensors' own units: below it, its room's card warns, as for a room with pipes that could freeze, its
    # heat off. 10.0 is 50 °F.
    warn_below_c: float | None = None


@dataclass(frozen=True)
class Area:
    """A part of the house with no sensor, such as the garage, drawn on the map so the house looks whole."""

    name: str
    floor: str
    plan: Plan | tuple[Plan, ...]
    # The room it's a part of, as a closet or half bath off it, which the 3D view draws it as: one shape with it,
    # colored by its reading. The floor plan and the detailed view still draw it on its own.
    part_of: str | None = None


@dataclass(frozen=True)
class Reading:
    """One measurement, in the units the sensors themselves report."""

    sensor_id: str
    ts: float  # Unix time, seconds
    temperature_c: float
    humidity: float | None  # relative humidity, percent; None from a sensor that reads only temperature
    battery: int | None = None  # percent
    rssi: int | None = None  # Bluetooth signal strength, dBm
    simulated: bool = False  # made up by the simulator, not read from a sensor

    def to_json(self) -> dict:
        return asdict(self)


# A Litter-Robot's status codes, as it reports them: what each says, and whether it needs someone to see to it.
LITTER_STATUSES = {
    "RDY": ("Ready", False),
    "CSI": ("Cat sensor interrupted", False),  # a cat in it, say
    "CD": ("Cat detected", False),
    "CST": ("Waiting to clean", False),  # timing the wait after the cat sensor clears
    "CCP": ("Cleaning", False),
    "CCC": ("Clean cycle complete", False),
    "EC": ("Empty cycle", False),
    "PWRU": ("Powering up", False),
    "PWRD": ("Powering down", False),
    "DF1": ("Drawer almost full, 2 cycles left", True),
    "DF2": ("Drawer almost full, 1 cycle left", True),
    "DFS": ("Drawer full", True),
    "SDF": ("Drawer full at startup", True),
    "BR": ("Bonnet removed", True),
    "P": ("Clean cycle paused", True),
    "PD": ("Pinch detected", True),
    "SPF": ("Pinch detected at startup", True),
    "CSF": ("Cat sensor fault", True),
    "SCF": ("Cat sensor fault at startup", True),
    "DPF": ("Dump position fault", True),
    "HPF": ("Home position fault", True),
    "DHF": ("Dump and home position fault", True),
    "OTF": ("Over torque fault", True),
    "OFF": ("Off", True),
    "OFFLINE": ("Offline", True),
}


@dataclass(frozen=True)
class LitterBox:
    """A self-cleaning litter box's latest state: a Litter-Robot's, as Whisker's cloud reports it, or the simulator's."""

    name: str  # the litter box in the house file's details it is
    ts: float  # Unix time, seconds, when it was read
    status: str  # its status code, as the robot reports it (LITTER_STATUSES)
    cycles: int  # clean cycles since its waste drawer was last emptied
    drawer: float  # how full its waste drawer is, percent, as the robot estimates from its cycles
    seen: float | None = None  # when the robot was last heard from, Unix time
    simulated: bool = False  # made up by the simulator, not read from a robot
    last_clean: float | None = None  # when it last finished a clean cycle, Unix time, if it's known

    def to_json(self) -> dict:
        """Its state, with what its status says and whether it needs seeing to."""
        text, attention = LITTER_STATUSES.get(self.status, (f"Unknown status {self.status or '(none)'}", True))
        return {**asdict(self), "text": text, "attention": attention}


# The air quality a Levoit purifier's light ring shows, as it reports it, blue to red.
AIR_QUALITY = {1: "Very good", 2: "Good", 3: "Moderate", 4: "Poor"}
PURIFIER_MODES = {"auto": "Auto", "manual": "Manual", "sleep": "Sleep", "turbo": "Turbo", "pet": "Pet"}
FILTER_LOW = 10  # percent of a purifier's filter's life left at which it needs replacing soon


@dataclass(frozen=True)
class Purifier:
    """An air purifier's latest state: a Levoit purifier's, as VeSync's cloud reports it, or the simulator's. Not a
    reading of a room, so not stored."""

    name: str  # the air purifier in the house file's details it is
    ts: float  # Unix time, seconds, when it was read
    online: bool  # its cloud can reach it
    on: bool
    mode: str  # as "auto", "sleep" or "manual" (PURIFIER_MODES)
    level: int  # its fan's speed, from 1 to levels, as it runs now, auto setting it too; 0 if it doesn't say
    levels: int  # how many speeds its fan has
    filter: int | None = None  # percent of its filter's life left
    pm25: int | None = None  # µg/m³, from its air quality sensor, if it has one
    air_quality: int | None = None  # 1 to 4 (AIR_QUALITY), as its light ring shows, from its sensor
    simulated: bool = False  # made up by the simulator, not read from a purifier

    def to_json(self) -> dict:
        """Its state, with what it's doing in words, its air quality's, whether its filter needs replacing soon, and
        whether it needs seeing to: offline, its filter, or poor air."""
        if not self.online:
            text = "Offline"
        elif not self.on:
            text = "Off"
        else:
            mode = PURIFIER_MODES.get(self.mode, self.mode.capitalize() or "On")
            text = f"{mode}, fan {self.level}" if self.level and self.mode != "sleep" else mode
        filter_low = self.filter is not None and self.filter <= FILTER_LOW
        return {
            **asdict(self), "text": text, "quality": AIR_QUALITY.get(self.air_quality or 0), "filter_low": filter_low,
            "attention": not self.online or filter_low or self.air_quality == 4,
        }


@dataclass(frozen=True)
class ElectricMeter:
    """An electric meter's latest reading: an Xcel smart meter's, as it says over the home's network, or the
    simulator's. Kept as its latest, and stored too, for the day's use to be reckoned from (Store.add_electric)."""

    name: str  # the electric meter in the house file's details it is
    ts: float  # Unix time, seconds, when the meter read it
    watts: float  # the power the house draws now; below 0 while it sends power back, as from solar panels
    delivered: float  # kWh the grid has delivered, all told, as its display reads
    received: float | None = None  # kWh sent back to the grid, all told, if it counts that
    today: float | None = None  # kWh delivered since `since`
    since: float | None = None  # when today's count starts, Unix time: midnight, or the first reading after it
    simulated: bool = False  # made up by the simulator, not read from a meter

    def to_json(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class VacuumPart:
    """A part of a robot vacuum it counts down the life of: one to replace, as a brush, or to clean, as its sensors."""

    name: str  # as "filter" or "sensors"
    left: int  # percent of its life left
    replace: bool  # replaced when it runs out, else cleaned


@dataclass(frozen=True)
class VacuumClean:
    """How far along a robot vacuum's clean is, as far as it reports."""

    progress: int | None  # percent done
    minutes: int | None  # it's been cleaning
    area: float | None  # square meters cleaned


@dataclass(frozen=True)
class Vacuum:
    """What a robot vacuum is doing, as its maker's cloud last said: not a reading of a room, so not stored."""

    id: str
    name: str  # as its app shows it, or as the house file names it
    state: str  # what it's doing, as "Charging"; "Offline" when its cloud can't reach it
    battery: int | None  # percent
    ts: float  # Unix time, seconds
    error: bool = False  # stopped by a problem
    problem: str | None = None  # the problem, or a warning, in words, as "Wheels are suspended"
    dock: tuple[str, ...] = ()  # what's wrong at its dock, in words, as "Clean water tank is low"
    parts: tuple[VacuumPart, ...] = ()  # the parts it counts down, those it reports
    clean: VacuumClean | None = None  # its clean underway, if there is one, paused or not

    def to_json(self) -> dict:
        return asdict(self)
