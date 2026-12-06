# <img src="housemon/web/logo.svg" alt="" width="40" align="top"> house-monitor

[![CI](https://github.com/jason-i-magno/house-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/jason-i-magno/house-monitor/actions/workflows/ci.yml)

Live temperature and humidity for every room, in a web app you run at home.

For now the readings come from simulated sensors in a house: an example two-story house over a basement, with warm rooms upstairs, a cold basement, the thermostat on the main floor and a space heater in the office during the work day, or a house file of your own. Rooms with an ecobee thermostat or SmartSensor can read from it instead (see [ecobee sensors](#ecobee-sensors)), and rooms with a Govee H5075 Bluetooth thermo-hygrometer from that (see [Govee sensors](#govee-sensors)). A MOVA robot vacuum can show what it's doing and its battery (see [MOVA vacuums](#mova-vacuums)), a Litter-Robot 3 Connect its status and how full its drawer is, and be told to clean (see [Litter-Robot](#litter-robot)), a Levoit Core air purifier the air it reads and its filter's life, and be turned on or off, set to a mode or run at a speed (see [Levoit air purifiers](#levoit-air-purifiers)), and an Xcel Energy smart meter the power the house draws now and what it's used today, read from the meter itself (see [Xcel electric meter](#xcel-electric-meter)).

It uses only the Python standard library (Python 3.10 or newer) and plain HTML, CSS and JavaScript, with no build step. Hearing Govee sensors takes one more package, [bleak](https://github.com/hbldh/bleak); without it, everything else works.

## Running it

```sh
python3 -m housemon                  # then open http://127.0.0.1:8000/
python3 -m housemon --host 0.0.0.0   # also reachable from your phone on the home network
python3 -m unittest                  # tests
```

The first start fills an empty database with 24 hours of simulated history, so the charts have something to show. Readings are kept in `data/simulated.sqlite3` (gitignored); delete it to start over.

| Option | Default | |
|---|---|---|
| `--port` | 8000 | |
| `--host` | 127.0.0.1 | `0.0.0.0` serves the whole network. There is no login, so keep it off the internet. |
| `--db` | `data/<source>.sqlite3` | |
| `--house` | `private/house.py` if it's there, else the example | The house file the simulator models. |
| `--interval` | 10 | Seconds between simulated readings from each sensor. |
| `--store-every` | 60 | Seconds between stored readings per sensor. |
| `--backfill-hours` | 24 | Simulated history to create in a new database; 0 for none. |
| `--dump` | | Print the house as the page gets it, with its walls worked out, and exit. |
| `--ecobee` | `data/ecobee.json` | The saved ecobee sign-in. |
| `--ecobee-sign-in` | | Sign in to ecobee, save it to `--ecobee`, list its sensors, and exit. |
| `--mova` | `data/mova.json` | The saved MOVAhome sign-in. |
| `--mova-sign-in` | | Sign in to MOVAhome, save it to `--mova`, list its vacuums, and exit. |
| `--vesync` | `data/vesync.json` | The saved VeSync sign-in, for [Levoit air purifiers](#levoit-air-purifiers). |
| `--vesync-sign-in` | | Sign in to VeSync, save it to `--vesync`, list its devices, and exit. |
| `--xcel` | `data/xcel.json` | The saved sign-in to an Xcel smart meter, for the [Xcel electric meter](#xcel-electric-meter). |
| `--xcel-sign-in` | | Make a certificate for the meter, say what to add in Launchpad, find the meter, save it all to `--xcel`, and exit. |
| `--uplink` | `data/uplink.json` | The house in the [cloud service](#cloud-service) to send to, and its token. |
| `--uplink-sign-in` | | Set up the uplink, save it to `--uplink`, and exit. |
| `--garden` | `data/garden.json` | Where the garden planner keeps what's planted in each bed. |
| `--govee-scan` | | List the Govee sensors heard over Bluetooth, with their readings, and exit. |
| `--manual` | `data/manual.sqlite3` | The [home manual](#home-manual)'s database. |
| `--anthropic` | `data/anthropic.json` | The saved Anthropic API key, for Claude in the home manual. |
| `--anthropic-sign-in` | | Ask for an Anthropic API key, check it, save it to `--anthropic`, and exit. |
| `--allow-host` | | A name besides this computer's own the home manual and the garden's plans answer at, as one `tailscale serve` gives it. May be given more than once. |

### Keeping it running

On Linux it can run as a systemd user service, with `--host 0.0.0.0`, so it comes back after a crash or a reboot without a terminal left open:

```sh
make install-service    # install, enable at login, and (re)start, from this clone
journalctl --user -u house-monitor -f
```

It runs from the clone you install it from, with that clone's `data/` and house file, as `python3 -m housemon` run there does. Run it again after pulling changes; it reinstalls and restarts. It stops at logout unless lingering is on (`loginctl enable-linger`), which also starts it at boot. Stop it (`systemctl --user stop house-monitor`) before running `python3 -m housemon` yourself, as both want port 8000. For other options, add them with `systemctl --user edit house-monitor`. `make uninstall-service` removes it. Without `make`, copy `contrib/systemd/house-monitor.service` to `~/.config/systemd/user/` and replace `@DIR@` and `@PYTHON@` with the clone's path and python3's.

## ecobee sensors

A room with an ecobee thermostat or SmartSensor in it can show that sensor's readings in place of simulated ones. Sign in once; it asks for your ecobee email, password and, if your account has one, the code from your second factor:

```sh
python3 -m housemon --ecobee-sign-in
```

It saves only the refresh token ecobee gives, to `data/ecobee.json` (readable only by you, and gitignored), never your password, and lists the sensors it found. In your house file, give the room the sensor's name as the ecobee app shows it, as `SimulatedRoom(..., ecobee="Dining Room")`, and start the app. The outside can read the weather ecobee reports where a thermostat is, its area's temperature and humidity now from a weather service, rather than a sensor at your house: give it the thermostat's name, as `ecobee_weather="Hallway"`. It polls ecobee every three minutes. A SmartSensor reads temperature but not humidity, so that room shows no humidity. ecobee no longer gives out developer API keys, so this signs in as ecobee's own web app does, as Home Assistant's ecobee integration does; it isn't an official API, and could stop working if ecobee changes its sign-in. If the sign-in lapses, the terminal says so, and it stops asking until you sign in again, which it notices without a restart. If a poll fails, as when the internet is down, it waits longer before each try, up to 10 minutes, until one works. If a room names a sensor your account doesn't have, the terminal says that too, and lists the names it does have.

## Govee sensors

A room with a Govee H5075 in it can show that sensor's temperature, humidity, battery and signal. The H5075 keeps broadcasting its reading over Bluetooth, so there's no app, account or pairing: the app just listens, on the computer it runs on, which needs Bluetooth and to be in range of each sensor. Install bleak, turn Bluetooth on, and list the sensors it hears:

```sh
python3 -m pip install -r requirements.txt   # bleak
python3 -m housemon --govee-scan
```

Each is named `GVH5075_` and the last four characters of its Bluetooth address. To tell them apart, hold one in your hand for a minute and scan again: its temperature rises. In your house file, give the room its name, as `SimulatedRoom(..., govee="GVH5075_1A2B")`, and start the app. Each room takes its sensor's newest reading every 10 seconds. If a sensor isn't heard from for 5 minutes, the terminal says so, with the names it does hear; if Bluetooth is off, it says that, and tries again every minute; and if the adapter is unplugged or reset, it notices within 30 seconds and starts listening again. Without bleak, the terminal notes that those rooms stay simulated.

A room can have an ecobee SmartSensor beside its Govee, named as both `ecobee=` and `govee=`, say to keep the SmartSensor steering the thermostat while the Govee adds humidity. The room shows the Govee's readings, and the SmartSensor's only while the Govee goes unheard for 2 minutes, as with a dead battery or Bluetooth off. The outside can do the same with a thermostat's weather.

Or, to see both, give the room `ecobee_beside="SmartSensor"` too: its card shows the SmartSensor's temperature on a line under the Govee's reading, and the temperature chart gives it a dashed line of its own in the room's color. The map still colors the room by the Govee, and the SmartSensor no longer fills in for it.

## Simulated readings

The rest of the house stays simulated. The page's **Hide simulated** button, beside the connection status, leaves the simulator's readings out: their rooms' cards, their values on the map and their lines in the charts, along with the made-up past of a room that now reads from a real sensor, so you see only real readings.

## MOVA vacuums

A MOVA robot vacuum can have a card of its own on the page, with what it's doing (vacuuming, returning to its dock, charging, an error) and its battery; while it's cleaning, how far along it is, with how long it's been at it and how much it's cleaned; and what needs looking at: an error or warning in words, as "Wheels are suspended", what's wrong at its dock (its water tanks, dust bag and detergent), and the parts it counts down that are at 15% or less, the brushes, filter and mop pads to replace and the sensors and wheels to clean. Sign in once; it asks for your MOVAhome region (us, eu, cn, sg, ru or in), email and password:

```sh
python3 -m housemon --mova-sign-in
```

If you sign in to MOVAhome with Apple or Google, set a password in the app first. It saves only the refresh token MOVA gives, to `data/mova.json` (readable only by you, and gitignored), never your email or password, and lists the vacuums it found. Then start the app: it asks each vacuum on the account how it is every minute. MOVA has no public API, so this signs in as the MOVAhome app does, as the community [Dreame Vacuum integration](https://github.com/Tasshack/dreame-vacuum) for Home Assistant worked out, with the app's own client id and secret, which are the same for every MOVAhome user. It isn't official, and could stop working if MOVA changes its app; the newest apps connect in a way of their own, which this doesn't copy. If the sign-in lapses, the terminal says so, and it stops asking until you sign in again, which it notices without a restart. If a poll fails, as when the internet is down, it waits longer before each try, up to 10 minutes, until one works. A vacuum shows by the name you gave it in the MOVAhome app, else its model's; to show it by another, give it one in your house file's `VACUUM_NAMES` (see [Your own house](#your-own-house)).

## Litter-Robot

A litter box in your house file can name the Litter-Robot 3 Connect it is (`whisker="..."`, the name the Whisker app shows), and its card shows the robot's status, how full its drawer is, its cycles since you emptied it, and when it last cleaned. Sign in once; it asks for your Whisker email, password and any code:

```sh
python3 -m housemon --whisker-sign-in
```

It saves only the refresh token Whisker gives, to `data/whisker.json` (readable only by you, and gitignored), never your password, and lists the robots it found. Then start the app: it asks Whisker how each robot is every two minutes. Signed in, the card has two buttons, as the Whisker app does: **Clean now** starts a clean cycle (the robot's own cat sensor still stops one if a cat steps in), and **Reset drawer**, pressed twice, counts the drawer as emptied, so its gauge starts again from zero. The server has no login, so anyone who can open the page can press them; they're refused from other sites' pages, as the home manual's changes are. Whisker has no public API, so this signs in and sends commands as its app does, as Home Assistant's integration does through [pylitterbot](https://github.com/natekspencer/pylitterbot); it isn't official, and could stop working if Whisker changes its app.

## Home manual

`manual.html` (the Manual link at the top of the page) keeps the house's equipment: the furnace, the water heater, appliances, each with where it is, its brand, model and serial, photos of its label, its manuals as PDFs, and its maintenance, every so many months. Adding a piece of equipment can add its kind's usual maintenance (replacing a furnace's filter every 3 months, flushing a water heater every year, testing smoke alarms every month), and Coming up lists what's overdue, not done yet and due soon, each with its notes, as why Claude suggested it, and Done today. Tasks for the house as a whole, like the gutters, go under House tasks. It's all kept in `data/manual.sqlite3` (gitignored, and readable only by you, as the sign-ins are), photos and PDFs included, and never sent to the cloud service.

With Claude, adding equipment can start from a photo of its label, which Claude reads into the form for you to check; Suggest maintenance asks what else it needs, from its manual when it has one; and you can ask questions, about one piece of equipment (its manual and label go with the question) or the whole house. That takes the `anthropic` package and an API key from [platform.claude.com](https://platform.claude.com), saved once, readable only by you, as the sign-ins are:

```sh
pip install anthropic
python3 -m housemon --anthropic-sign-in   # asks for the key (hidden), checks it, saves it to data/anthropic.json
```

`ANTHROPIC_API_KEY`, when set, takes its place.

Without them everything else works, and the page says how to set Claude up. Only what you ask about is sent to Anthropic: a label's photo, or the question with the inventory and, for one piece of equipment, its manual and label.

The manual's API changes things, so it answers only at this computer's own names and addresses (localhost, its IP addresses, its host name) and refuses requests from other sites' pages; a name like a `tailscale serve` address needs `--allow-host`. The garden planner's saved plans (`/api/garden`) are guarded the same way.

## Levoit air purifiers

An air purifier in your house file can name the Levoit Core purifier it is (`vesync="..."`, the name the VeSync app shows: a Core 200S, 300S, 400S or 600S), and its card shows what it's doing, its mode and fan speed; the air it reads, on one with an air quality sensor (all but the 200S), the PM2.5 and the air quality its light ring shows; and how much of its filter's life is left, with a warning when the air is poor or the filter needs replacing. Sign in once; it asks for the country your VeSync account is in, your email and your password:

```sh
python3 -m housemon --vesync-sign-in
```

It saves only the token VeSync gives, to `data/vesync.json` (readable only by you, and gitignored), never your password, and lists the devices it found. Then start the app: it asks VeSync how each purifier is every minute. Signed in, the card has the VeSync app's controls: turn it on or off, set it to auto, sleep or manual, and run its fan at a speed, which sets it to manual. The server has no login, so anyone who can open the page can use them; they're refused from other sites' pages, as the home manual's changes are. VeSync has no public API, so this signs in and sends commands as its app does, as Home Assistant's integration does through [pyvesync](https://github.com/webdjoe/pyvesync); it isn't official, and could stop working if VeSync changes its app. VeSync gives no refresh token, so if the sign-in lapses, the terminal says so, and it stops asking until you sign in again, which it notices without a restart.

## Xcel electric meter

Xcel Energy's smart meters (Itron's) can join your Wi-Fi through Xcel's Launchpad, in your Xcel account, and then answer, on your own network, the devices you add there. This server can be one, and read the meter itself, with nothing going through Xcel's cloud: the power the house draws now, which it reads every 10 seconds, what it's used today, from midnight, and what the meter reads, all told, as its display shows it, and what it's sent back, if it has solar panels. Give the electric meter in your house file `xcel=True` (an `"electric meter"` fixture, outside on the house's wall), then:

```sh
python3 -m housemon --xcel-sign-in
```

It makes this server a key and a certificate, with `openssl`, and shows the certificate's LFDI, a 40-digit code. In your Xcel account, under Meters and Devices, enroll in Launchpad, connect the meter to your Wi-Fi (its display shows `HAnCOn` once it's on), and add a device, any name, with that LFDI. Then press Enter: it looks for the meter on your network by mDNS, or asks where it is (your router lists its address), and reads it, to show it answers. It saves the key, the certificate and where the meter is to `data/xcel.json` (readable only by you, and gitignored). Xcel can take a while to pass the LFDI on to the meter, even a few days; until it has, the meter won't answer, and the server keeps trying, after 2 and 5 minutes and then every 10, so it starts reading without a restart once it does. Run the sign-in again whenever you like: it keeps the same key, so the LFDI in Launchpad stays good. If the meter's address changes, the server looks for it again.

Today's use is reckoned from the first reading the server stored after midnight, so it carries on through a restart; started partway through the day, it counts from then, and the card says since when. Until you've signed in, the card shows a simulated meter. The meter's own interface is what the community has worked out (as in [xcel_itron2mqtt](https://github.com/zaknye/xcel_itron2mqtt)); it isn't something Xcel supports, and could change with the meter's firmware.

## Your own house

The simulator models a house file: `housemon/example_house.py` unless you give it your own. Copy the example to `private/house.py`, which this repo ignores, so you can keep your house in a private repo of its own there, and the app uses it in place of the example. `python3 -m unittest` runs the checks every house file must pass on it too, and any `test_*.py` you keep beside it. The server picks up changes to your house file when you reload the page, with no restart; if it doesn't load, the error goes to the terminal and the last version stays.

A house file has three parts, and two more if you like:

- `HOUSE`: the rooms, each a simulated sensor with how it runs (its offset from the thermostat, how much of the weather reaches it, showers, cooking, a space heater) and its `Plan`. A plan places the room in feet: x to the right, y toward the front, its floor's elevation above the main floor, and its height at the ceiling's highest, 8 ft unless given. A sloped ceiling also has a `drop`: the wall it slopes down to and how much lower it is there. A room that isn't a rectangle, like an L, has a tuple of plans, one per piece. A sensor can also have a temperature to warn below, `warn_below_c`, in °C (10.0 is 50 °F), as for a room with pipes and its heat off: while it's colder, its card says so.
- `AREAS`: the parts of the house with no sensor, which the map draws as outlines. One that's `part_of` a room, as a closet or half bath off it, the 3D view draws as part of that room.
- `DETAILS`: what the map's detailed view draws (`housemon/details.py`): the doors, windows, vents, appliances, plumbing, fireplaces and closets, the roof, and outside the lot's outline, porches, decks, steps, paving, beds, trees, sheds, fences and sprinklers, their heads and drip lines, each marked as known or a guess, and the house's own colors, and changes you're thinking of making (`proposals`), each shown in place of things as they are when you pick it under the map: for now, a sprinkler system of its own, as with a head turned into a drip line. A fixture or flight of steps can stand `against` the walls on sides of its room, and an opening can run from or to a wall (an offset or width of `None`), so they stay put against the walls wherever those end up.
- `VACUUM_NAMES`: names to show your MOVA vacuums by in place of MOVA's (see [MOVA vacuums](#mova-vacuums)), each vacuum's name as `--mova-sign-in` lists it, matched whatever its case, to the name to show, as `VACUUM_NAMES = {"Rover": "Robbie"}`. A vacuum it doesn't name keeps MOVA's, and if the account has no vacuum by a name it gives, the terminal says so, with the names it has.
- `GARDEN`: where your garden is, for the garden planner (`housemon/garden.py`): its latitude, the compass bearing your plan's front faces (0 for north, 90 for east), and the average dates of your last frost in spring and first in fall, as `GARDEN = Garden(latitude=40, facing=0, last_frost=(4, 30), first_frost=(10, 15))`. Without it the planner still plans your beds, but gives planting times in weeks from frost and can't work out their sun.

## How it works

```
source ──► Hub ──► Store (SQLite)
                └► every open page (Server-Sent Events)
```

- **Source** (`simulator.py`, with the house from `house.py`, beside `ecobee.py` and `govee.py` for the rooms with real sensors): anything with a `sensors` list and a `run(publish, stop)` method that calls `publish(reading)` for each reading until `stop` is set. Every simulated value is a pure function of the room and the time, so the backfilled history matches the live readings.
- **Hub** (`hub.py`): keeps the latest reading from each sensor, hands each one to the store, and pushes it to every connected page. A page that stops reading misses readings rather than holding up the others. It keeps what each robot vacuum, litter box and air purifier last said too, and pushes that to the pages, but doesn't store it; and the electric meter's latest reading, which it does store, for the day's use.
- **Store** (`store.py`): stores at most one reading per sensor per `--store-every` seconds, since sensors broadcast far more often than room temperatures change, and the electric meter's the same way, in a table of its own. History is averaged into buckets so a chart gets at most 500 points per room for any range.
- **Server** (`server.py`):
  - `GET /`: the page.
  - `GET /api/sensors`: each room, where it is in the house, and its latest reading, plus the parts of the house with no sensor and the details the map's detailed view draws, with where its walls stand (`layout.py`), and what each robot vacuum is doing.
  - `GET /api/history?hours=24`: bucketed history.
  - `GET /api/stream`: a Server-Sent Events stream with one JSON reading per message, and a `vacuum`, `litter-box`, `purifier` or `electric-meter` event with a robot vacuum's, litter box's, air purifier's or electric meter's state whenever it says.
  - `GET /api/garden`, `PUT /api/garden`: what's planted in each of the garden's beds, saved a bed at a time (`garden.py`).
  - `POST /api/litter-box`: has a litter box's Litter-Robot clean now or count its drawer as emptied (`whisker.py`).
  - `POST /api/purifier`: turns an air purifier on or off, sets its mode, or runs its fan at a speed (`vesync.py`).
- **Page** (`web/`):
  - Room cards grouped by floor, and a card for each robot vacuum, with its battery, what it's doing, how far along a clean is, and what needs looking at; for each litter box, with its robot's status and drawer; for each air purifier, with the air it reads, its filter and its controls; and for the electric meter, with the power the house draws now, what it's used today and what the meter reads. A card is flagged if its room, or vacuum, goes 5 minutes without a reading. A room's card warns while it's colder than its house file says it should get.
  - A house map: a floor plan of each level, or a 3D view of the house you can drag, or turn with shift and the arrow keys, to turn and tilt, from any side, above or below, whole or cut away to any level, with each room colored by its temperature on a gradient (blue colder, red warmer, through gray at a comfortable 68 °F) and the outside temperature in its corner and as the tint of its background. Its detailed view shows the house as it looks, with its doors, windows, vents, appliances, closets, roof and yard: whole from outside, or cut away to any level, as it is or with a change you're thinking of making, and zoomed with the scroll wheel, about the pointer, with the + and − keys, or in on whatever you double-click, and panned by dragging with shift or the right button held, or with two fingers on a touch screen. The button beside the views makes the map full screen.
  - A garden planner, on a page of its own (`garden.html`, linked from the top of the house page, and from each bed in the map's detailed view: click it, tap it twice, or press Enter on it), for each of your planted beds (in soil or mulch), drawn to scale a square foot at a time, with the beds beside it, as a vegetable garden's with paths between, drawn and planted together as they lie, from about 50 vegetables, herbs, fruits and flowers (`web/plants.json`): pick one and click, tap or drag across squares to plant it, drag a plant to move it, or use the arrow keys. It says how much room each plant takes, its height, the sun and water it needs, when to start, plant and harvest it from your frost dates, whether it's food, and which plants it grows well with or is best kept from. For the bed it notes neighbors that clash or help, plants getting less sun than they need, worked out from the shade your house, trees and fences cast in each month, tall plants shading short ones, plants that want very different water, and what water your sprinklers or drip line put on it. A calendar shows each plant's season, and a list what's coming up. Plans are saved on the server, so every device sees the same ones.
  - Temperature and humidity charts for 6 hours to 30 days, with a hover or keyboard readout and a table view. Unheated spaces like the garage get a temperature chart of their own. Click a room in a chart's legend to hide or show its line.
  - Light and dark mode follow the system setting.

Readings are stored in the sensors' own units (°C and percent relative humidity); the page converts to °F.

## Checking the page

The page's JavaScript is typed in JSDoc comments, so it runs as it's written, with no build, and TypeScript checks it, with Node:

```sh
npx -p typescript@7.0.2 tsc -p .   # type-check app.js, model.js, corners.js, garden.js and manual.js, as tsconfig.json sets
```

Two tools in `tools/` help check changes to the house map and the garden planner, with Node 22 or newer:

```sh
node tools/scan.mjs [house file]   # faces in the detailed view that would flicker against each other
node tools/scan.mjs --proposal NAME [house file]   # with a proposal shown in place of things as they are
node tools/shot.mjs --view detailed --level Main --top --room Kitchen kitchen.png  # a screenshot of a running server's map
node tools/shot.mjs --garden --bed "Vegetable bed" --sun Jun garden.png  # or of its garden planner's page
```

`scan.mjs` builds the detailed view without a browser or server. `shot.mjs` needs Chromium (`$CHROME`, or one on the PATH or from Playwright); its options are listed at the top of the file.

## Cloud service

A Go service in `cloud/` is the cloud side of house-monitor, in progress: a house sends it readings in batches, it keeps them in Postgres, and it serves each house's page, the same page as above, at `/houses/<id>/`. Sending a batch again stores nothing twice, so a house can retry until it hears back. It needs Go 1.27 or newer and Postgres:

```sh
podman run -d --name housecloud-db -e POSTGRES_PASSWORD=dev -p 127.0.0.1:5432:5432 docker.io/library/postgres:18-alpine
export DATABASE_URL=postgres://postgres:dev@127.0.0.1:5432/postgres
go run ./cloud/cmd/housecloud house add -id example -name "Example house" -public   # prints the house's token
go run ./cloud/cmd/housecloud serve -listen 127.0.0.1:8080 -default-house example
```

Then point the app at it. It asks for the house's URL, as `http://127.0.0.1:8080/houses/example`, and the token `house add` printed, checks the cloud service takes it, and saves both to `data/uplink.json` (readable only by you, and gitignored):

```sh
python3 -m housemon --uplink-sign-in
python3 -m housemon
```

While it runs, the app sends the house, and again whenever the house file changes, and every reading it stores, those it has already first, every 10 seconds. If the cloud service can't be reached, as when the internet is down, readings wait in the database at home, and the app tries again after 2, 5 and then every 10 minutes; nothing is lost, and nothing is counted twice. Only a house added with `-public` can be read, as there's no signing in yet.

Underneath, a house sends what `python3 -m housemon --dump` prints with `PUT /houses/<id>/api/house`, and its readings with `POST /houses/<id>/api/readings`, as `{"readings": [...]}`, each with `Authorization: Bearer <token>`.

### Container images

Two images, built from the repository's root with Podman or Docker: the cloud service, and the simulated example house sending its readings to it, as the public demo runs. Only the files they need go into them, never `private/` or `data/`, and both run as a user that isn't root, with a read-only root file system.

```sh
podman build -f cloud/housecloud.Containerfile -t housecloud .
podman build -f cloud/simulator.Containerfile -t housemon-simulator .

podman run --rm -e DATABASE_URL=postgres://… -p 8080:8080 housecloud serve -default-house example
podman run --rm -v ./uplink.json:/run/secrets/housemon/uplink.json:ro -v housemon:/var/lib/housemon housemon-simulator
```

The simulator models the example house, keeps its readings in the volume at `/var/lib/housemon`, and sends them to the house its `uplink.json` names, as `--uplink-sign-in` saves one; the file must be readable by its user, uid 10001.

## License

MIT. See [LICENSE](LICENSE).
