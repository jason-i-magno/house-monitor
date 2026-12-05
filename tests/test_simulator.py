import dataclasses
import datetime
import statistics
import threading
import time
import unittest

from housemon import example_house
from housemon import house as houses
from housemon.readings import ElectricMeter, LitterBox, Plan, Purifier
from housemon.simulator import (
    LITTER_CYCLE, LITTER_INSIDE, LITTER_WAIT, METER_FROM, PURIFIER_FILTER_DAYS, SimulatedSource, _local, _visits, ecobee_names,
    electric_meter_at, litter_box_at, purifier_at, reading_at,
)

HOUSE = example_house.HOUSE
# Every house file's rooms, for the checks that hold of any: the example's, and your own if it's there.
EVERY_ROOM = list(HOUSE) + (list(houses.load(houses.PRIVATE).HOUSE) if houses.PRIVATE.exists() else [])


def local_time(hour: float, days_ago: int = 1) -> float:
    """A Unix time at `hour` o'clock local time, a day or more in the past: that hour on the clock, as _local places it,
    on a day the clocks change too, where midnight and that many hours would come an hour off."""
    return _local(datetime.date.fromtimestamp(time.time() - days_ago * 86400), hour)


def fahrenheit(celsius: float) -> float:
    return celsius * 9 / 5 + 32


ROOMS = {room.sensor.name: room for room in HOUSE}


def day_mean_f(name: str) -> float:
    return statistics.mean(fahrenheit(reading_at(ROOMS[name], local_time(h / 4)).temperature_c) for h in range(24 * 4))


class ReadingAtTest(unittest.TestCase):
    def test_is_a_pure_function_of_room_and_time(self):
        t = local_time(14.5)
        for room in EVERY_ROOM:
            self.assertEqual(reading_at(room, t), reading_at(room, t))
            self.assertTrue(reading_at(room, t).simulated)  # and says it's made up

    def test_values_stay_plausible_all_day(self):
        for room in EVERY_ROOM:
            # Unheated spaces, like a garage, stay above freezing; outside needn't.
            coldest = 55 if room.sensor.heated else -20 if room.sensor.outside else 32
            for minute in range(0, 24 * 60, 5):
                reading = reading_at(room, local_time(minute / 60))
                self.assertTrue(coldest <= fahrenheit(reading.temperature_c) <= 80, (room.sensor.name, minute, reading))
                wettest = 80 if room.showers or room.sensor.outside else 60
                self.assertTrue(10 <= reading.humidity <= wettest, (room.sensor.name, minute, reading))

    def test_reports_at_sensor_resolution(self):
        reading = reading_at(HOUSE[0], local_time(9.25))
        self.assertEqual(reading.temperature_c, round(reading.temperature_c, 1))
        self.assertEqual(reading.humidity, round(reading.humidity, 1))

    def test_basement_runs_colder_than_upstairs(self):
        self.assertLess(day_mean_f("Family room"), day_mean_f("Living room"))
        self.assertLess(day_mean_f("Living room"), day_mean_f("Upstairs bedroom"))

    def test_the_garage_runs_between_the_rooms_and_outside(self):
        unheated = [name for name, room in ROOMS.items() if not room.sensor.heated and not room.sensor.outside]
        self.assertEqual(unheated, ["Garage"])
        coldest_heated = min(day_mean_f(name) for name, room in ROOMS.items() if room.sensor.heated)
        self.assertLess(day_mean_f("Garage"), coldest_heated)
        self.assertLess(day_mean_f("Outside"), day_mean_f("Garage"))

    def test_space_heater_warms_the_office_during_the_day(self):
        """The office runs as the family room does but for its heater, on through the work day, so its lead over the
        family room is more than a degree greater in the afternoon than at night. Each an hour's mean: at night the two
        are within a reading's noise of each other, so comparing one reading of each failed on about one night in ten
        (at least 1.25 °C more on every day of a year, in any time zone)."""

        def lead(hour: float) -> float:  # the office's over the family room, °C, a reading a minute for the hour
            start = local_time(hour)
            office, family = ROOMS["Office"], ROOMS["Family room"]
            return statistics.mean(
                reading_at(office, start + 60 * m).temperature_c - reading_at(family, start + 60 * m).temperature_c for m in range(60)
            )

        self.assertGreater(lead(14) - lead(2), 1.0)

    def test_showers_steam_up_the_bathroom_for_a_while(self):
        room = ROOMS["Bathroom"]
        during, later = (reading_at(room, local_time(room.showers[0] + h)).humidity for h in (0, 1.5))
        self.assertGreater(during - later, 20)

    def test_a_ceiling_drops_only_to_a_wall(self):
        with self.assertRaises(ValueError):
            Plan(0, 0, 10, 10, drop=("rear", 2))

    def test_a_room_can_show_its_ecobee_sensor_beside_its_govee(self):
        kitchen = ROOMS["Kitchen"]
        backup = dataclasses.replace(kitchen, ecobee="Kitchen", govee="GVH5075_1A2B")
        both = dataclasses.replace(backup, ecobee_beside="SmartSensor")
        beside = both.beside()
        self.assertIsNone(backup.beside())
        self.assertEqual(
            (beside.id, beside.name, beside.floor, beside.plan, beside.heated, beside.beside),
            (f"{kitchen.sensor.id}-ecobee", "SmartSensor", kitchen.sensor.floor, None, kitchen.sensor.heated, kitchen.sensor.id),
        )
        # Its ecobee's readings are for the sensor beside, not the room's, which its Govee reads.
        self.assertEqual(ecobee_names((both,)), {"Kitchen": beside.id})
        self.assertEqual(ecobee_names((backup,)), {"Kitchen": kitchen.sensor.id})
        with self.assertRaisesRegex(ValueError, "names both"):
            dataclasses.replace(kitchen, ecobee="Kitchen", ecobee_beside="SmartSensor")
        rooms = tuple(both if room is kitchen else room for room in HOUSE)
        source = SimulatedSource(rooms)
        self.assertEqual([s.id for s in source.sensors], [room.sensor.id for room in rooms] + [beside.id])  # rooms keep their order
        self.assertNotIn(beside.id, {r.sensor_id for r in source.backfill(0, 120, 60)})  # never simulated

    def test_a_room_can_name_a_govee_sensor_beside_an_ecobee_one(self):
        kitchen = ROOMS["Kitchen"]
        both = dataclasses.replace(kitchen, ecobee="Kitchen", govee="GVH5075_1A2B")
        self.assertEqual((both.ecobee, both.govee), ("Kitchen", "GVH5075_1A2B"))
        dataclasses.replace(ROOMS["Outside"], ecobee_weather="Hallway", govee="GVH5075_1A2B")
        with self.assertRaisesRegex(ValueError, "not both"):
            dataclasses.replace(kitchen, ecobee="Kitchen", ecobee_weather="Hallway")


def sunday(hour: float, weeks: int = 0) -> float:
    """A Unix time at `hour` o'clock local time on the Sunday of a week in the past, as local_time places it: in much of
    the world the clocks change on a Sunday."""
    day = datetime.date.fromtimestamp(time.time() - (8 + 7 * weeks) * 86400)
    return _local(day + datetime.timedelta(days=(6 - day.weekday()) % 7), hour)


class PurifierAtTest(unittest.TestCase):
    def at(self, hour: float, day: int = 0) -> Purifier:
        return purifier_at("Air purifier", sunday(hour) + day * 86400)

    def test_is_a_pure_function_of_its_name_and_the_time(self):
        self.assertEqual(self.at(15), self.at(15))
        self.assertTrue(self.at(15).simulated)

    def test_runs_on_auto_by_day_and_sleeps_at_night(self):
        self.assertEqual((self.at(15).mode, self.at(15).on), ("auto", True))
        self.assertEqual((self.at(3).mode, self.at(3).level), ("sleep", 1))
        self.assertEqual(self.at(23).mode, "sleep")

    def test_cooking_clouds_the_air_and_its_fan_follows(self):
        clear, cooking = self.at(15), self.at(18.25)
        self.assertLess(clear.pm25, 6)
        self.assertGreater(cooking.pm25, 12)
        self.assertGreater(cooking.air_quality, clear.air_quality)
        self.assertEqual((clear.level, cooking.level), (clear.air_quality, cooking.air_quality))

    def test_its_filter_wears_out_and_is_replaced(self):
        lives = [self.at(12, day).filter for day in range(PURIFIER_FILTER_DAYS + 1)]
        self.assertTrue(all(0 <= life <= 100 for life in lives))
        drops = [a - b for a, b in zip(lives, lives[1:])]
        self.assertEqual(sum(1 for d in drops if d < 0), 1)  # replaced once in its life
        self.assertTrue(all(d <= 1 for d in drops))


class ElectricMeterAtTest(unittest.TestCase):
    def at(self, hour: float, day: int = 0) -> ElectricMeter:
        return electric_meter_at("Electric meter", sunday(hour) + day * 86400)

    def test_is_a_pure_function_of_its_name_and_the_time(self):
        self.assertEqual(self.at(15), self.at(15))
        self.assertTrue(self.at(15).simulated)
        self.assertNotEqual(self.at(15).delivered, electric_meter_at("Other meter", sunday(15)).delivered)

    def test_draws_more_for_cooking_and_the_laundry_than_overnight(self):
        night = self.at(3).watts
        self.assertLess(night, 1000)
        self.assertGreater(self.at(17.75).watts, night + 1500)  # cooking dinner
        self.assertGreater(self.at(11.5, day=-1).watts, night + 2000)  # the dryer, on Saturday

    def test_its_count_only_climbs_and_today_starts_at_midnight(self):
        times = [sunday(0) + 600 * i for i in range(-6 * 24, 6 * 24)]  # Saturday and Sunday, every 10 minutes
        meters = [electric_meter_at("Electric meter", t) for t in times]
        counts = [m.delivered for m in meters]
        self.assertEqual(counts, sorted(counts))
        before, after = electric_meter_at("Electric meter", sunday(0) - 1), electric_meter_at("Electric meter", sunday(0) + 1)
        self.assertAlmostEqual(after.delivered - before.delivered, 0, places=2)
        self.assertEqual((after.since, round(after.today, 2)), (sunday(0), 0))
        self.assertGreater(before.today, 10)  # a day's use
        self.assertAlmostEqual(before.today, before.delivered - electric_meter_at("Electric meter", before.since).delivered, places=2)
        # The same before the day its count starts from as after
        start = _local(METER_FROM, 0)
        around = [electric_meter_at("Electric meter", start + dt).delivered for dt in (-3600, -1, 1, 3600)]
        self.assertEqual(around, sorted(around))
        self.assertAlmostEqual(around[1], around[2], places=2)


class LitterBoxAtTest(unittest.TestCase):
    def test_is_a_pure_function_of_its_name_and_the_time(self):
        t = sunday(15)
        self.assertEqual(litter_box_at("Litter-Robot", t), litter_box_at("Litter-Robot", t))
        self.assertTrue(litter_box_at("Litter-Robot", t).simulated)

    def test_its_drawer_fills_through_the_week_and_is_emptied_on_sunday_morning(self):
        before, after = litter_box_at("Litter-Robot", sunday(9.99)), litter_box_at("Litter-Robot", sunday(10.01))
        self.assertEqual((before.cycles, before.status), (28, "DF1"))  # four a day, and it's almost full
        self.assertAlmostEqual(before.drawer, 93.3)
        self.assertEqual((after.cycles, after.drawer, after.status), (0, 0.0, "RDY"))
        week = [litter_box_at("Litter-Robot", sunday(10.01) + day * 86400).cycles for day in range(1, 7)]
        self.assertEqual(week, sorted(week))
        self.assertTrue(all(0 < cycles < 28 for cycles in week))

    def test_a_visit_interrupts_its_cat_sensor_then_it_waits_and_cleans(self):
        t = sunday(12)
        visit = next(v for v in _visits("Litter-Robot", datetime.date.fromtimestamp(t)) if v > t)
        statuses = [litter_box_at("Litter-Robot", visit + s).status for s in (-1, 1, LITTER_INSIDE + 1, LITTER_INSIDE + LITTER_WAIT + 1, 3600)]
        self.assertEqual(statuses, ["RDY", "CSI", "CST", "CCP", "RDY"])
        self.assertEqual(litter_box_at("Litter-Robot", visit + 3600).cycles, litter_box_at("Litter-Robot", visit - 1).cycles + 1)

    def test_knows_when_it_last_finished_cleaning(self):
        t = sunday(12)
        visit = next(v for v in _visits("Litter-Robot", datetime.date.fromtimestamp(t)) if v > t)
        done = visit + LITTER_INSIDE + LITTER_WAIT + LITTER_CYCLE
        self.assertLess(litter_box_at("Litter-Robot", visit + 60).last_clean, visit)  # the one before, while it's in use
        self.assertEqual(litter_box_at("Litter-Robot", done + 60).last_clean, done)
        self.assertEqual(litter_box_at("Litter-Robot", sunday(10.01)).last_clean, litter_box_at("Litter-Robot", sunday(9.99)).last_clean)

    def test_says_what_its_status_is(self):
        self.assertEqual(LitterBox("Litter box", 0, "CCP", 3, 10.0).to_json()["text"], "Cleaning")


class SimulatedSourceTest(unittest.TestCase):
    def test_backfill_covers_each_room_at_each_step(self):
        source = SimulatedSource(HOUSE)
        since = 1_800_000_000
        readings = list(source.backfill(since, since + 600, 60))
        self.assertEqual(len(readings), 10 * len(HOUSE))
        self.assertEqual({r.ts for r in readings}, {since + 60 * i for i in range(10)})

    def test_rooms_another_source_reads_are_left_out(self):
        source = SimulatedSource(HOUSE, interval=0.06)
        source.skip = {HOUSE[0].sensor.id}
        since = 1_800_000_000
        self.assertNotIn(HOUSE[0].sensor.id, {r.sensor_id for r in source.backfill(since, since + 600, 60)})
        readings, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(readings.append, stop))
        worker.start()
        time.sleep(0.15)
        stop.set()
        worker.join(timeout=1)
        ids = {r.sensor_id for r in readings}
        self.assertNotIn(HOUSE[0].sensor.id, ids)
        self.assertIn(HOUSE[1].sensor.id, ids)
        self.assertEqual(len(source.sensors), len(HOUSE))  # the page still shows the room

    def test_run_publishes_every_room_in_turn_until_stopped(self):
        source = SimulatedSource(HOUSE, interval=0.06)
        readings, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(readings.append, stop))
        worker.start()
        time.sleep(0.2)
        stop.set()
        worker.join(timeout=1)
        self.assertFalse(worker.is_alive())
        ids = [r.sensor_id for r in readings]
        self.assertGreaterEqual(len(ids), 2 * len(HOUSE))
        self.assertEqual(ids[: len(HOUSE)], [room.sensor.id for room in HOUSE])

    def test_run_publishes_each_litter_box_that_names_a_robot_but_those_read_elsewhere(self):
        source = SimulatedSource(HOUSE[:1], interval=0.06, details=example_house.DETAILS)
        published, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(published.append, stop))
        worker.start()
        time.sleep(0.1)
        source.skip_boxes = {"Litter-Robot"}  # signed in to Whisker
        time.sleep(0.07)  # the round it was set in ends
        since = len(published)
        time.sleep(0.15)
        stop.set()
        worker.join(timeout=1)
        self.assertEqual({i.name for i in published[:since] if isinstance(i, LitterBox)}, {"Litter-Robot"})
        self.assertGreater(len(published), since)
        self.assertFalse(any(isinstance(i, LitterBox) for i in published[since:]))

    def test_run_publishes_each_air_purifier_that_names_one_but_those_read_elsewhere(self):
        source = SimulatedSource(HOUSE[:1], interval=0.06, details=example_house.DETAILS)
        published, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(published.append, stop))
        worker.start()
        time.sleep(0.1)
        source.skip_purifiers = {"Air purifier"}  # signed in to VeSync
        time.sleep(0.07)  # the round it was set in ends
        since = len(published)
        time.sleep(0.15)
        stop.set()
        worker.join(timeout=1)
        self.assertEqual({i.name for i in published[:since] if isinstance(i, Purifier)}, {"Air purifier"})
        self.assertGreater(len(published), since)
        self.assertFalse(any(isinstance(i, Purifier) for i in published[since:]))

    def test_run_publishes_the_electric_meter_but_while_its_read_elsewhere(self):
        source = SimulatedSource(HOUSE[:1], interval=0.06, details=example_house.DETAILS)
        published, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(published.append, stop))
        worker.start()
        time.sleep(0.1)
        source.skip_meters = {"Electric meter"}  # signed in to the Xcel meter
        time.sleep(0.07)  # the round it was set in ends
        since = len(published)
        time.sleep(0.15)
        stop.set()
        worker.join(timeout=1)
        self.assertEqual({i.name for i in published[:since] if isinstance(i, ElectricMeter)}, {"Electric meter"})
        self.assertGreater(len(published), since)
        self.assertFalse(any(isinstance(i, ElectricMeter) for i in published[since:]))

    def test_run_takes_up_rooms_swapped_in(self):
        source = SimulatedSource(HOUSE, interval=0.06)
        readings, stop = [], threading.Event()
        worker = threading.Thread(target=source.run, args=(readings.append, stop))
        worker.start()
        time.sleep(0.03)
        source.rooms = HOUSE[:1]  # as from a changed house file
        time.sleep(0.25)
        stop.set()
        worker.join(timeout=1)
        self.assertEqual({r.sensor_id for r in readings[-3:]}, {HOUSE[0].sensor.id})


if __name__ == "__main__":
    unittest.main()
