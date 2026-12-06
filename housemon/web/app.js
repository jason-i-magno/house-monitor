// @ts-check
"use strict";

// How long a room can go without a reading before its card says so. Real
// sensors report about once a minute, so this allows a few missed broadcasts.
const STALE_AFTER = 5 * 60;
// The percent of a robot vacuum part's life left at which its card says to replace or clean it.
const PART_LOW = 15;
const SQUARE_FEET = 10.7639; // in a square meter, as a vacuum reports the area it's cleaned
const LITTER_CONFIRM_MS = 5000; // how long Reset drawer waits for its second press
const SAID_MS = 30000; // how long a litter box's or air purifier's card says what came of a command
const RANGES = [
  { label: "6 h", hours: 6 },
  { label: "24 h", hours: 24 },
  { label: "7 d", hours: 24 * 7 },
  { label: "30 d", hours: 24 * 30 },
];
/** @type {Metric} */
const TEMPERATURE = { unit: "°F", index: 1, value: (c) => c * 9 / 5 + 32, digits: 1, minSpan: 4 };
/** @type {Metric} */
const HUMIDITY = { unit: "%", index: 2, value: (h) => h, digits: 0, minSpan: 10 };
// Each chart's measure and rooms. Unheated spaces, like the garage, and the
// outside get their own temperature chart, since their range would flatten the
// rooms' lines.
// A chart with no rooms is hidden. A room whose sensor reads only temperature,
// its latest reading with no humidity, is left out of the humidity chart.
/** @type {{title: string, metric: Metric, rooms: (sensor: Room) => boolean}[]} */
const CHARTS = [
  { title: "Temperature", metric: TEMPERATURE, rooms: (sensor) => sensor.heated },
  { title: "Temperature outside and in unheated spaces", metric: TEMPERATURE, rooms: (sensor) => !sensor.heated },
  { title: "Humidity", metric: HUMIDITY, rooms: (sensor) => sensor.reading?.humidity !== null },
];
const SERIES_SLOTS = 8; // rooms past the eighth share a gray rather than reuse a color
// The gray rooms are told apart by dash pattern, solid first. Each is the
// visible lengths of dash and gap, a dash of 0 being a dot: solid, dashed,
// dotted, dash-dot, dash-dot-dot, long dashes and dashes in pairs, each short
// enough to show in a 20px line key. Past seven, they repeat.
const OTHER_DASHES = [[], [5, 3], [0, 3], [7, 3, 0, 3], [5, 2.4, 0, 2.4, 0, 2.4], [9, 3], [4, 2.4, 4, 6]];
// A sensor shown beside a room's own, as an ecobee SmartSensor beside a Govee, takes its room's color, dashed, the
// first of these unlike its room's pattern.
const BESIDE_DASHES = [[4, 3], [0, 3]];
const SVG_NS = "http://www.w3.org/2000/svg";
const HIDDEN_ROOMS_KEY = "house-monitor-hidden-rooms"; // {chart title: [sensor id]}, for this viewer
const CHART_HEIGHT = 260;
// The house map colors each room by temperature, in °F, on a gradient through
// the --temp-0 to --temp-6 colors placed at these temperatures: a comfortable
// gray near the thermostat's 68 °F, shading to blue colder and red warmer,
// and holding past either end.
const TEMP_STOPS = [59.5, 62.5, 65.5, 68.5, 71.5, 74.5, 77.5];
const TEMP_TICKS = [60, 64, 68, 72, 76];
// The two inks for a label on a room's color, sRGB from 0 to 1: white and near-black.
const INKS = { "#ffffff": [1, 1, 1], "#0b0b0b": [11 / 255, 11 / 255, 11 / 255] };
/** @type {{id: MapView, label: string}[]} */
const MAP_VIEWS = [
  { id: "plan", label: "Floor plan" },
  { id: "3d", label: "3D" },
  { id: "model", label: "Detailed" }, // in model.js
];
const ROOM_HEIGHT = 8; // feet, floor to ceiling, for rooms without a plan, as in Plan
const MAP_HOME = { angle: 35, tilt: 30 }; // the 3D view's first angle, and where Reset goes back to
const MAP_KEY_TURN = 15; // degrees the 3D view turns or tilts for a press of shift and an arrow key
const MAP_KEY_ZOOM = 1.25; // times the detailed view zooms in, or out, for a press of plus or minus
const MAP_OPEN_WAIT = 300; // ms a click on a planted bed waits to open it, for a second click, to zoom in on it instead
// What a planted bed's readout says to do to open it in the garden planner, by what the map was last used with.
const MAP_OPEN_HINT = { mouse: "Click to plan it in the garden planner", touch: "Tap again to plan it in the garden planner", key: "Enter to plan it in the garden planner" };
// Where to try a room's label on a face of its box, as fractions across it: the middle first.
const LABEL_SPOTS = [[0.5, 0.5], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];

// --- Types: the page's own (the house as the server sends it is in model.js) ---

/**
 * A sensor, its newest reading and its card, its color slot and dash pattern, and for one beside a room's own, the
 * name it came by (its `name` then its room's and that), its card its room's.
 * @typedef {Sensor & {latest: Reading | null, card: HTMLElement, slot: number, pattern: number[], label: string}} Room
 */
/**
 * A litter box: its latest state, its card, and while a command to its robot is on its way, busy, and after it, what
 * came of it, for a while.
 * @typedef {{name: string, where: string | null, latest: LitterBoxState | null, card: HTMLElement, busy?: boolean,
 *   said?: {text: string, error: boolean} | null, saidTimer?: number}} LitterBox
 */
/**
 * An air purifier: its latest state, its card, and while a command to it is on its way, busy, and after it, what came
 * of it, for a while.
 * @typedef {{name: string, where: string | null, latest: PurifierState | null, card: HTMLElement, busy?: boolean,
 *   said?: {text: string, error: boolean} | null, saidTimer?: number}} PurifierCard
 */
/**
 * An electric meter: its latest reading and its card.
 * @typedef {{name: string, latest: ElectricMeterState | null, card: HTMLElement}} ElectricMeterCard
 */
/** @typedef {Vacuum & {card: HTMLElement}} VacuumCard */
/** @typedef {[number, number, number | null]} HistoryPoint a bucket's time, temperature in °C and humidity */
/**
 * Every room's history, from /api/history: its range, its buckets' length in seconds, and each room's points.
 * @typedef {{since: number, until: number, bucket: number, series: Record<string, HistoryPoint[]>}} HistoryData
 */
/**
 * A chart's measure: its unit, its place in a history point, and its value from the sensors' own units.
 * @typedef {{unit: string, index: 1 | 2, value: (v: number) => number, digits: number, minSpan: number}} Metric
 */
/** @typedef {[number, number]} ChartPoint a time and a value */
/**
 * @typedef {{sensor: Room, color: string, dash: string, points: ChartPoint[], gap: number}} ChartSeries
 */
/**
 * What a chart last drew, for its readout.
 * @typedef {{
 *   since: number, until: number, x: (t: number) => number, y: (v: number) => number,
 *   m: {top: number, right: number, bottom: number, left: number}, width: number, series: ChartSeries[],
 *   crosshair: SVGLineElement, hoverDots: SVGGElement,
 * }} ChartLayout
 */
/**
 * @typedef {{
 *   title: string, metric: Metric, figure: HTMLElement, svg: SVGSVGElement, plot: HTMLDivElement,
 *   tooltip: HTMLDivElement, legend: HTMLUListElement, details: HTMLDetailsElement, tableWrap: HTMLDivElement,
 *   rooms: (sensor: Room) => boolean, hidden: Set<string>, layout: ChartLayout | null, hoverTime: number | null,
 * }} Chart
 */
/** @typedef {{x: number, y: number, width: number, height: number}} MapRect in px on the map */
/** @typedef {[number, number]} Spot a point on the map, in px */
/**
 * A room's or area's box on the map, one piece of its plan, in feet: without plans, a made-up one in a row.
 * @typedef {{
 *   place: Room | Area, sensor: Room | null, name: string, floor: string, x: number, y: number, width: number,
 *   depth: number, elevation: number, height: number, drop?: [Side, number] | null, sides?: Record<Side, number>,
 * }} HouseBox
 */
/** @typedef {(x: number, y: number, z: number) => Spot} Project a point in feet, onto the map */
/**
 * A face of a room's box in the 3D view: its corners on the map, its middle in feet, how squarely it faces the viewer,
 * how much darker it's shaded, and its edges to draw, each from one spot to another on the map: all of them but where
 * it runs on into a face of another of its place's boxes, so a place in pieces looks like one.
 * @typedef {{points: Spot[], center: [number, number, number], facing: number, shade: number, edges: Spot[][]}} Face
 */
/**
 * A place's first box, the spots on the map for its label, best first, and its top's middle.
 * @typedef {[HouseBox, Spot[], Spot]} LabelSpots
 */
/** @typedef {[HouseBox & {sensor: Room}, Spot[], Spot]} RoomSpots a room's, as opposed to an area's */
/**
 * The floor plan's or 3D view's layout: its height, where each room is for its readout, and its focus outline, and
 * for the 3D view, the rooms it shows, which the arrow keys step through: those left when it's cut away to a level.
 * @typedef {{
 *   height: number, anchors: Record<string, MapRect>, outlines: Record<string, string[]>, focus: SVGGElement,
 *   keys?: string[], item?: undefined, highlight?: undefined, centerOf?: undefined, pick?: undefined,
 *   anchorOf?: undefined,
 * }} RoomsLayout
 */
/**
 * The layout the map last drew: the floor plan's or 3D view's, or the detailed view's (drawModel, in model.js).
 * @typedef {RoomsLayout | (ModelLayout & {anchors?: undefined, outlines?: undefined, focus?: undefined})} MapLayout
 */
/**
 * The detailed view's layout once it's drawn, not a note in its place, as it is once a part's been picked or anchored.
 * @typedef {ModelLayout & Required<Pick<ModelLayout, "item" | "centerOf">>} DrawnModelLayout
 */
/** @typedef {{x: number, y: number, apart: number}} Fingers two pointers' middle, and how far apart */
/**
 * A drag on the map: two fingers panning and pinching, or one pointer turning and tilting it, or panning it; and for
 * a press on a planted bed already focused, its key, to open it in the garden planner if it's let go without moving.
 * @typedef {{fingers: Fingers, moved: boolean} | {
 *   fingers?: undefined, x: number, y: number, last: {x: number, y: number}, angle: number, tilt: number,
 *   touch: boolean, pan: boolean, moved: boolean, open: string | null,
 * }} MapDrag
 */
/**
 * The house map's elements, the layout it last drew, a drag on it, and the detailed view's WebGL, camera and the
 * part under the pointer; what it was last used with, for what its readout says to do; and a bed about to open.
 * @typedef {{
 *   figure: HTMLElement, svg: SVGSVGElement, canvas: HTMLCanvasElement, note: HTMLParagraphElement,
 *   plot: HTMLDivElement, tooltip: HTMLDivElement, outside: HTMLDivElement, views: HTMLDivElement,
 *   full: HTMLButtonElement, cuts: HTMLDivElement, coverage: HTMLDivElement, turns: HTMLDivElement,
 *   list: HTMLDetailsElement, listWrap: HTMLDivElement, layout: MapLayout | null,
 *   drag: MapDrag | null, pointers: Map<number, {x: number, y: number}>, gl?: ReturnType<typeof modelGL>,
 *   camera?: ReturnType<typeof modelCamera> & {base: number}, pointer?: {key: string, x: number, y: number} | null,
 *   input: "mouse" | "touch" | "key", opening: number,
 * }} HouseMap
 */
/** @typedef {"plan" | "3d" | "model"} MapView */
/**
 * @typedef {{
 *   sensors: Room[], hideSimulated: boolean, litterBoxes: LitterBox[], litterCommands: boolean,
 *   purifiers: PurifierCard[], purifierCommands: boolean, electricMeters: ElectricMeterCard[], vacuums: VacuumCard[],
 *   areas: Area[],
 *   details: Details | null, wall: number | null, hours: number, history: HistoryData | null, charts: Chart[],
 *   historyRequest: number, map: HouseMap, mapView: MapView, mapAngle: number, mapFull: boolean, mapTilt: number,
 *   mapFocus: string | null, modelCut: string, modelTrees: boolean, modelSeason: Season,
 *   modelCoverage: boolean, modelCoverageBy: Measure, modelProposal: string,
 *   modelScene: ReturnType<typeof modelScene> | null, modelZoom: number | null, modelTarget: number[] | null,
 *   tempStops: number[][] | null,
 * }} State
 */

/** @type {State} */
const state = {
  // [{id, name, floor, plan, latest, reading, card}], in house order; a plan is a list of pieces for an L. latest is
  // the newest reading, and reading the one shown: null while it's the simulator's and those are hidden.
  sensors: [],
  hideSimulated: false, // the simulator's readings left out, for this viewer
  // [{name, where, latest, card}]: the litter boxes that name a Litter-Robot, in house order, where each is, and its
  // latest state, or null before the first
  litterBoxes: [],
  litterCommands: false, // whether the server sends the litter boxes' robots commands (signed in to Whisker)
  // [{name, where, latest, card}]: the air purifiers that name a Levoit purifier, as the litter boxes are
  purifiers: [],
  purifierCommands: false, // whether the server sends them commands (signed in to VeSync)
  // [{name, latest, card}]: the electric meter that's the Xcel meter, and its latest reading, or null before the first
  electricMeters: [],
  vacuums: [], // [{id, name, state, battery, ts, error, card}]: what each robot vacuum is doing, if the server has any
  areas: [], // [{name, floor, plan, part_of}]: parts of the house with no sensor
  details: null, // the doors, windows, roof, yard and more for the detailed view (housemon/details.py), if any
  wall: null, // how thick every wall is, in feet (housemon/layout.py)
  hours: 24,
  history: null, // {since, until, bucket, series: {sensor_id: [[ts, temperature_c, humidity], ...]}}
  charts: [],
  historyRequest: 0,
  map: /** @type {HouseMap} */ (/** @type {unknown} */ (null)), // the house map's elements, and the layout it last drew
  mapView: "plan",
  mapAngle: MAP_HOME.angle, // degrees the 3D view is turned, from looking at the front
  mapFull: false, // the map filling the screen
  mapTilt: MAP_HOME.tilt, // degrees the 3D view looks down from level, -90 (from below) to 90 (from above)
  mapFocus: null, // the sensor id the map's readout shows, or in the detailed view any part's key
  modelCut: "outside", // the detailed view's whole house, or the level it's cut away to
  modelTrees: true, // whether the detailed view's whole house shows its trees
  modelSeason: seasonOf(new Date()), // the season they're shown in, today's when the page loads
  modelCoverage: false, // the detailed view's lawn and beds shaded by how many sprinkler heads reach them
  modelCoverageBy: "heads", // or by how much water they put on each spot, "water"
  modelProposal: "", // the proposal it shows in place of things as they are, by name, or "" for none; not kept
  modelScene: null, // what the detailed view draws, built from the sensors and details when first needed
  modelZoom: null, // how far the detailed view is zoomed in, 1 showing the whole lot, or null to frame the house
  modelTarget: null, // the point in feet the zoomed-in view centers on, or null for the middle
  tempStops: null, // the scale's colors in OKLab, read from the theme when first needed
};

// --- DOM helpers ---------------------------------------------------------

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag @param {Record<string, string | number>} [attrs] @param {...(Node | string)} children
 */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

/** @template {keyof SVGElementTagNameMap} K @param {K} tag @param {Record<string, string | number>} [attrs] */
function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

/** @param {Room} sensor */
function seriesColor(sensor) {
  return sensor.slot < SERIES_SLOTS ? `var(--series-${sensor.slot + 1})` : "var(--series-other)";
}

// The stroke-dasharray for a sensor's line at this width. Round caps add half
// the width to each end of a dash, so dashes are drawn that much shorter and
// gaps that much longer.
/** @param {Room} sensor @param {number} width */
function seriesDash(sensor, width) {
  const pattern = sensor.pattern;
  if (!pattern.length) return "none";
  return pattern.map((v, k) => (k % 2 ? v + width : Math.max(v - width, 0.01))).join(" ");
}

/** @param {Room} sensor */
function lineKey(sensor) {
  const key = svg("svg", { class: "key", width: 20, height: 3, "aria-hidden": "true" });
  key.append(svg("line", {
    x1: 1.5,
    y1: 1.5,
    x2: 18.5,
    y2: 1.5,
    stroke: seriesColor(sensor),
    "stroke-width": 3,
    "stroke-linecap": "round",
    "stroke-dasharray": seriesDash(sensor, 3),
  }));
  return key;
}

/** @param {number} celsius */
function fahrenheit(celsius) {
  return celsius * 9 / 5 + 32;
}

/** @param {number} seconds */
function ago(seconds) {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86400)} d ago`;
}

// A moment in words, as near as it is: its time today, yesterday's with "yesterday", its weekday's within the week,
// else its date; and how long ago: as ["5:17 AM", "15 h ago"].
/** @param {number} t Unix time @param {number} now @returns {[string, string]} */
function whenText(t, now) {
  const d = new Date(t * 1000);
  const days = Math.round((new Date(now * 1000).setHours(0, 0, 0, 0) - new Date(t * 1000).setHours(0, 0, 0, 0)) / 86400000);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const when = days <= 0 ? time
    : days === 1 ? `yesterday ${time}`
    : days < 7 ? `${d.toLocaleDateString([], { weekday: "short" })} ${time}`
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
  return [when, ago(now - t)];
}

/** @param {number} seconds */
function duration(seconds) {
  return ago(seconds).replace(" ago", "");
}

// --- Room cards ----------------------------------------------------------

// Whether a room is hidden: its newest reading made up by the simulator, while those are hidden. A room read from
// a sensor stays, its history without what the simulator made up before.
/** @param {Room} sensor */
function hiddenRoom(sensor) {
  return state.hideSimulated && Boolean(sensor.latest?.simulated);
}

/** @param {Room} sensor */
function showReading(sensor) {
  sensor.reading = hiddenRoom(sensor) ? null : sensor.latest ?? null;
}

// Hide or show the simulator's readings: their rooms' cards, values on the map, lines and history in the charts.
/** @param {boolean} hide */
function setHideSimulated(hide) {
  state.hideSimulated = hide;
  try {
    localStorage.setItem("house-monitor-hide-simulated", String(hide));
  } catch {}
  renderSimulatedToggle();
  state.sensors.forEach(showReading);
  updateRooms();
  state.charts.forEach(renderLegend);
  drawMap();
  loadHistory();
}

function renderSimulatedToggle() {
  const button = /** @type {HTMLButtonElement} */ (document.getElementById("simulated"));
  button.setAttribute("aria-pressed", String(state.hideSimulated));
  button.onclick = () => setHideSimulated(!state.hideSimulated);
}

function renderRooms() {
  const root = /** @type {HTMLElement} */ (document.getElementById("rooms"));
  root.replaceChildren();
  const rooms = state.sensors.filter((s) => !s.beside); // one beside a room's own is on its room's card
  for (const floor of new Set(rooms.map((s) => s.floor))) {
    const grid = el("div", { class: "room-grid" });
    for (const sensor of rooms) if (sensor.floor === floor) grid.append(roomCard(sensor));
    const outside = state.sensors.every((s) => s.floor !== floor || s.outside); // not a level
    root.append(el("section", { class: "floor" }, el("h2", {}, outside ? floor : `${floor} level`), grid));
  }
  if (state.litterBoxes.length) {
    const grid = el("div", { class: "room-grid" }, ...state.litterBoxes.map(litterBoxCard));
    root.append(el("section", { class: "floor" }, el("h2", {}, state.litterBoxes.length > 1 ? "Litter boxes" : "Litter box"), grid));
  }
  if (state.purifiers.length) {
    const grid = el("div", { class: "room-grid" }, ...state.purifiers.map(purifierCard));
    root.append(el("section", { class: "floor" }, el("h2", {}, state.purifiers.length > 1 ? "Air purifiers" : "Air purifier"), grid));
  }
  if (state.electricMeters.length) {
    const grid = el("div", { class: "room-grid" }, ...state.electricMeters.map(electricMeterCard));
    root.append(el("section", { class: "floor" }, el("h2", {}, state.electricMeters.length > 1 ? "Electric meters" : "Electric meter"), grid));
  }
  if (state.vacuums.length) {
    const grid = el("div", { class: "room-grid" }, ...state.vacuums.map(vacuumCard));
    root.append(el("section", { class: "floor" }, el("h2", {}, state.vacuums.length > 1 ? "Vacuums" : "Vacuum"), grid));
  }
  updateRooms();
}

// A robot vacuum's card: its battery, what it's doing, its notes, and when the server last heard. Not a room, so no
// line key.
/** @param {VacuumCard} vacuum */
function vacuumCard(vacuum) {
  vacuum.card = el(
    "article",
    { class: "room vacuum" },
    el("h3", {}, vacuum.name),
    el("p", { class: "temp" }, el("span", { class: "value" }, "–"), el("span", { class: "unit" }, "% battery")),
    el("p", { class: "humidity doing" }),
    el("p", { class: "meta progress", hidden: "" }),
    el("div", { class: "gauge", "aria-hidden": "true", hidden: "" }, el("span")),
    el("ul", { class: "notes" }),
    el("p", { class: "meta updated-at" }),
    el("p", { class: "stale", hidden: "" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), el("span")),
  );
  return vacuum.card;
}

// What a vacuum's card says to look at: its error or warning, what's wrong at its dock, and its parts running low,
// the lowest first.
/** @param {Vacuum} vacuum */
function vacuumNotes(vacuum) {
  const parts = (vacuum.parts ?? [])
    .filter((part) => part.left <= PART_LOW)
    .sort((a, b) => a.left - b.left)
    .map(({ name, left, replace }) => replace
      ? `Replace the ${name}${left > 0 ? " soon" : ""} (${left}% left)`
      : `Clean the ${name} (${left}% left)`);
  return [...(vacuum.problem ? [vacuum.problem] : []), ...(vacuum.dock ?? []), ...parts];
}

/** @param {number} now */
function updateVacuums(now) {
  for (const vacuum of state.vacuums) {
    const [value, unit, doing, notes, updatedAt, stale] = /** @type {HTMLElement[]} */ (
      [".value", ".unit", ".doing", ".notes", ".updated-at", ".stale"].map((s) => vacuum.card.querySelector(s))
    );
    value.textContent = String(vacuum.battery ?? "–");
    unit.hidden = vacuum.battery == null;
    // An error says so in words, with the warning icon beside them, as does each note.
    doing.replaceChildren(...(vacuum.error ? [el("span", { class: "icon", "aria-hidden": "true" }, "⚠")] : []), vacuum.state);
    // A clean underway: how far along, in words and a gauge, how long and how much it's cleaned, as far as it says.
    const [progress, gauge] = /** @type {HTMLElement[]} */ (
      [".progress", ".gauge"].map((s) => vacuum.card.querySelector(s))
    );
    const clean = vacuum.clean;
    const done = clean ? [
      ...(clean.progress != null ? [`${clean.progress}% done`] : []),
      ...(clean.minutes != null ? [`${clean.minutes} min`] : []),
      ...(clean.area != null ? [`${Math.round(clean.area * SQUARE_FEET)} sq ft`] : []),
    ] : [];
    progress.hidden = !clean;
    progress.replaceChildren(...(clean && !done.length ? ["Cleaning"] : done)
      .flatMap((text, i) => [i ? " · " : "", el("span", { class: "nowrap" }, text)]));
    gauge.hidden = clean?.progress == null;
    /** @type {HTMLElement} */ (gauge.firstElementChild).style.width = `${Math.min(100, Math.max(0, clean?.progress ?? 0))}%`;
    const said = vacuumNotes(vacuum);
    if (notes.dataset.said !== said.join("\n")) { // only when they change, as this runs every second
      notes.dataset.said = said.join("\n");
      notes.replaceChildren(...said.map((text) => el("li", {}, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), text)));
    }
    notes.hidden = !said.length;
    const age = now - vacuum.ts;
    updatedAt.textContent = `Updated ${ago(age)}`;
    const isStale = age > STALE_AFTER;
    vacuum.card.classList.toggle("is-stale", isStale);
    stale.hidden = !isStale;
    /** @type {Element} */ (stale.lastElementChild).textContent = `No update for ${duration(age)}`;
  }
}

/** @param {Vacuum} vacuum */
function onVacuum(vacuum) {
  const known = state.vacuums.find((v) => v.id === vacuum.id);
  if (!known) {
    state.vacuums.push(/** @type {VacuumCard} */ (vacuum)); // its card made just below
    renderRooms();
    return;
  }
  if (known.name !== vacuum.name) /** @type {HTMLElement} */ (known.card.querySelector("h3")).textContent = vacuum.name;
  Object.assign(known, vacuum);
  updateRooms();
  known.card.classList.remove("updated");
  void known.card.offsetWidth; // restart the arrival animation
  known.card.classList.add("updated");
}

// Each room's color slot, in the order the server lists them, and dash pattern: solid, or past the eighth, the gray
// rooms' patterns. A sensor beside a room's own takes its room's slot and a pattern of its own, and its room's name
// before its own, as "Front bedroom (SmartSensor)".
function colorSensors() {
  const rooms = state.sensors.filter((s) => !s.beside);
  rooms.forEach((s, i) => {
    s.slot = i;
    s.pattern = i < SERIES_SLOTS ? [] : OTHER_DASHES[(i - SERIES_SLOTS) % OTHER_DASHES.length];
  });
  for (const sensor of state.sensors) {
    if (!sensor.beside) continue;
    const room = rooms.find((r) => r.id === sensor.beside);
    sensor.label = sensor.name;
    sensor.name = room ? `${room.name} (${sensor.name})` : sensor.name;
    sensor.slot = room?.slot ?? rooms.length;
    sensor.pattern = BESIDE_DASHES.find((d) => String(d) !== String(room?.pattern ?? [])) ?? BESIDE_DASHES[0];
  }
}

// The line on a room's card for each sensor beside its own: its line key, name and temperature, its humidity if it
// reads it, and how old it is once it's stale.
/** @param {HTMLElement} line @param {Room} room @param {number} now */
function showBeside(line, room, now) {
  const besides = state.sensors.filter((s) => s.beside === room.id);
  line.hidden = !besides.length;
  line.replaceChildren(...besides.flatMap((sensor, i) => {
    const r = sensor.reading;
    let text = `${sensor.label} ${r ? `${fahrenheit(r.temperature_c).toFixed(1)}°F` : "–"}`;
    if (r && r.humidity != null) text += `, ${Math.round(r.humidity)}%`;
    if (r && now - r.ts > STALE_AFTER) text += ` (${ago(now - r.ts)})`;
    return [i ? " · " : "", el("span", { class: "beside-entry" }, lineKey(sensor), text)]; // its key and text together
  }));
}

/** @param {Room} sensor */
function roomCard(sensor) {
  sensor.card = el(
    "article",
    { class: "room" },
    el("h3", {}, lineKey(sensor), sensor.name),
    el("p", { class: "temp" }, el("span", { class: "value" }, "–"), el("span", { class: "unit" }, "°F")),
    el("p", { class: "humidity" }),
    el("p", { class: "cold", hidden: "" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), el("span")),
    el("p", { class: "beside", hidden: "" }),
    el("p", { class: "meta updated-at" }),
    el("p", { class: "meta device" }),
    el("p", { class: "stale", hidden: "" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), el("span")),
  );
  return sensor.card;
}

function updateRooms() {
  const now = Date.now() / 1000;
  for (const sensor of state.sensors) {
    if (sensor.beside) continue; // on its room's card
    const card = sensor.card;
    const reading = sensor.reading;
    card.hidden = hiddenRoom(sensor);
    const [value, humidity, cold, beside, updatedAt, device, stale] = /** @type {HTMLElement[]} */ (
      [".value", ".humidity", ".cold", ".beside", ".updated-at", ".device", ".stale"].map((s) => card.querySelector(s))
    );
    showBeside(beside, sensor, now);
    cold.hidden = true;
    if (!reading) {
      humidity.textContent = "No readings yet";
      continue;
    }
    const age = now - reading.ts;
    value.textContent = fahrenheit(reading.temperature_c).toFixed(1);
    humidity.textContent = reading.humidity == null ? "Reads temperature only" : `${Math.round(reading.humidity)}% humidity`;
    // Below the room's warning, as the card shows it, to a tenth, so a reading shown as 50.0°F isn't below 50°F.
    if (sensor.warn_below_c != null) {
      const below = Number(fahrenheit(sensor.warn_below_c).toFixed(1));
      cold.hidden = !(Number(value.textContent) < below);
      /** @type {Element} */ (cold.lastElementChild).textContent = `Below ${below}°F`;
    }
    updatedAt.textContent = `Updated ${ago(age)}`;
    // Each detail stays whole, so a narrow card wraps between them. A made-up reading says so, in place of a
    // battery and signal that are made up too.
    const details = [];
    if (reading.simulated) details.push("Simulated");
    else if (reading.battery != null) details.push(`Battery ${reading.battery}%`);
    if (!reading.simulated && reading.rssi != null) details.push(`Signal ${String(reading.rssi).replace("-", "−")} dBm`);
    device.replaceChildren(...details.flatMap((text, i) => [i ? " · " : "", el("span", { class: "nowrap" }, text)]));
    const isStale = age > STALE_AFTER;
    card.classList.toggle("is-stale", isStale);
    stale.hidden = !isStale;
    /** @type {Element} */ (stale.lastElementChild).textContent = `No reading for ${duration(age)}`;
  }
  updateLitterBoxes(now);
  updatePurifiers(now);
  updateElectricMeters(now);
  updateVacuums(now);
  // A level whose rooms are all hidden goes too, and the toggle shows only while there's something to hide.
  for (const section of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("#rooms .floor"))) {
    section.hidden = [.../** @type {NodeListOf<HTMLElement>} */ (section.querySelectorAll(".room"))]
      .every((card) => card.hidden);
  }
  /** @type {HTMLElement} */ (document.getElementById("simulated")).hidden =
    ![...state.sensors, ...state.litterBoxes, ...state.purifiers, ...state.electricMeters].some((s) => s.latest?.simulated);
}

// --- Litter boxes --------------------------------------------------------

// Whether a litter box is hidden: its latest state made up by the simulator, while those are hidden.
/** @param {LitterBox} box */
function hiddenLitterBox(box) {
  return state.hideSimulated && Boolean(box.latest?.simulated);
}

/** @param {LitterBox} box */
function litterBoxCard(box) {
  const clean = el("button", { type: "button", class: "toggle" }, "Clean now");
  clean.addEventListener("click", () => litterCommand(box, "clean"));
  // Reset drawer asks again first, since it forgets the drawer's count, and forgets it was asked a few seconds on
  const reset = el("button", { type: "button", class: "toggle" }, "Reset drawer");
  /** @type {number | undefined} */
  let armed;
  const disarm = () => {
    clearTimeout(armed);
    armed = undefined;
    reset.textContent = "Reset drawer";
  };
  reset.addEventListener("click", () => {
    if (armed !== undefined) {
      disarm();
      litterCommand(box, "reset-drawer");
    } else {
      reset.textContent = "Sure? Reset";
      armed = setTimeout(disarm, LITTER_CONFIRM_MS);
    }
  });
  reset.addEventListener("blur", disarm);
  box.card = el(
    "article",
    { class: "room litter-box" },
    el("h3", {}, box.name),
    el("p", { class: "status" }, el("span", { class: "icon", "aria-hidden": "true", hidden: "" }, "⚠"), el("span", { class: "text" }, "–")),
    el("p", { class: "drawer" }),
    el("div", { class: "gauge", "aria-hidden": "true", hidden: "" }, el("span")),
    el("p", { class: "meta cycles" }),
    el("p", { class: "meta last-clean", hidden: "" }),
    el("p", { class: "meta updated-at" }),
    el("p", { class: "meta device" }),
    el("p", { class: "stale", hidden: "" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), el("span")),
    el("div", { class: "litter-actions", hidden: "" }, clean, reset),
    el("p", { class: "meta said", role: "status" }),
  );
  return box.card;
}

// Has a litter box's robot clean now ("clean") or count its drawer as emptied ("reset-drawer"), through the server,
// and says on its card what came of it. The robot's new state comes as the server polls it again just after.
/** @param {LitterBox} box @param {string} action */
async function litterCommand(box, action) {
  box.busy = true;
  box.said = { text: "Sending…", error: false };
  clearTimeout(box.saidTimer);
  updateLitterBoxes(Date.now() / 1000);
  try {
    const response = await fetch("api/litter-box", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ box: box.name, action }),
    });
    /** @type {{done?: string, error?: string}} */
    const answer = await response.json().catch(() => ({}));
    box.said = response.ok && answer.done
      ? { text: `${answer.done}.`, error: false }
      : { text: answer.error || `Couldn't: the house monitor answered ${response.status}.`, error: true };
  } catch {
    box.said = { text: "Couldn't reach the house monitor.", error: true };
  }
  box.busy = false;
  box.saidTimer = setTimeout(() => {
    box.said = null;
    updateLitterBoxes(Date.now() / 1000);
  }, SAID_MS);
  updateLitterBoxes(Date.now() / 1000);
}

// Each litter box's card: its status, with a warning sign when it needs seeing to, how full its drawer is, in words
// and a gauge, and how old its state is.
/** @param {number} now */
function updateLitterBoxes(now) {
  for (const box of state.litterBoxes) {
    const card = box.card;
    const litter = box.latest;
    card.hidden = hiddenLitterBox(box);
    const [icon, text, drawer, gauge, cycles, lastClean, updatedAt, device, stale, actions, said] = /** @type {HTMLElement[]} */ (
      [".status .icon", ".status .text", ".drawer", ".gauge", ".cycles", ".last-clean", ".updated-at", ".device", ".stale", ".litter-actions", ".said"]
        .map((s) => card.querySelector(s))
    );
    // Its robot's buttons, where the server can send it commands and its state is the robot's, not made up
    actions.hidden = !(state.litterCommands && litter && !litter.simulated);
    const offline = litter?.status === "OFFLINE";
    for (const button of actions.querySelectorAll("button")) {
      button.disabled = Boolean(box.busy) || offline;
      button.title = offline ? `${box.name} is offline` : "";
    }
    said.hidden = !box.said;
    said.replaceChildren(...(box.said
      ? [...(box.said.error ? [el("span", { class: "icon", "aria-hidden": "true" }, "⚠ ")] : []), box.said.text]
      : []));
    if (!litter) {
      text.textContent = "No state yet";
      continue;
    }
    icon.hidden = !litter.attention;
    text.textContent = litter.text;
    drawer.textContent = `Drawer ${Math.round(litter.drawer)}% full`;
    gauge.hidden = false;
    /** @type {HTMLElement} */ (gauge.firstElementChild).style.width = `${Math.min(Math.max(litter.drawer, 0), 100)}%`;
    const age = now - litter.ts;
    updatedAt.textContent = litter.status === "OFFLINE" && litter.seen ? `Last seen ${ago(now - litter.seen)}` : `Updated ${ago(age)}`;
    cycles.textContent = `${litter.cycles} ${litter.cycles === 1 ? "cycle" : "cycles"} since emptied`;
    lastClean.hidden = !litter.last_clean;
    const [when, since] = litter.last_clean ? whenText(litter.last_clean, now) : ["", ""];
    lastClean.replaceChildren(...(litter.last_clean ? ["Last cycle ", el("span", { class: "nowrap" }, when), ", ", el("span", { class: "nowrap" }, since)] : []));
    const details = box.where ? [box.where] : [];
    if (litter.simulated) details.push("Simulated");
    device.replaceChildren(...details.flatMap((text, i) => [i ? " · " : "", el("span", { class: "nowrap" }, text)]));
    const isStale = age > STALE_AFTER;
    card.classList.toggle("is-stale", isStale);
    stale.hidden = !isStale;
    /** @type {Element} */ (stale.lastElementChild).textContent = `No update for ${duration(age)}`;
  }
}

// A litter box's readout, below its name and kind in the detailed view's: its status, drawer and cycles, and how old
// they are.
/** @param {LitterBox} box */
function litterBoxReadout(box) {
  const litter = hiddenLitterBox(box) ? null : box.latest;
  if (!litter) return [el("div", { class: "time" }, "No state yet")];
  const now = Date.now() / 1000;
  const rows = [
    el("div", { class: "row" }, ...(litter.attention ? [el("span", { class: "warning", "aria-hidden": "true" }, "⚠")] : []), el("strong", {}, litter.text)),
    el("div", { class: "row" }, el("strong", {}, `${Math.round(litter.drawer)}%`), el("span", { class: "name" }, "Drawer full")),
    el("div", { class: "row" }, el("strong", {}, String(litter.cycles)), el("span", { class: "name" }, "Cycles since emptied")),
    ...(litter.last_clean ? [el("div", { class: "row" }, el("span", { class: "name" }, `Last cycle ${whenText(litter.last_clean, now).join(", ")}`))] : []),
    el("div", { class: "time" }, litter.status === "OFFLINE" && litter.seen ? `Last seen ${ago(now - litter.seen)}` : `Updated ${ago(now - litter.ts)}`),
  ];
  if (now - litter.ts > STALE_AFTER) {
    rows.push(el("div", { class: "stale" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), `No update for ${duration(now - litter.ts)}`));
  }
  return rows;
}

/** @param {LitterBoxState} litter */
function onLitterBox(litter) {
  const box = state.litterBoxes.find((b) => b.name === litter.name);
  if (!box) return;
  box.latest = litter;
  updateRooms();
  drawMapSoon(); // its readout
}

// --- Air purifiers ---------------------------------------------------------

// Whether an air purifier is hidden: its latest state made up by the simulator, while those are hidden.
/** @param {PurifierCard} purifier */
function hiddenPurifier(purifier) {
  return state.hideSimulated && Boolean(purifier.latest?.simulated);
}

// An air purifier's card: what it's doing, the air its sensor reads, its filter, and its buttons, as the VeSync app's:
// on or off, its mode, and its fan's speed, the speeds made as its state says how many it has (updatePurifiers).
/** @param {PurifierCard} purifier */
function purifierCard(purifier) {
  const power = el("button", { type: "button", class: "toggle power" }, "Turn off");
  power.addEventListener("click", () => purifierCommand(purifier, "power", !purifier.latest?.on));
  const modes = el("div", { class: "segmented modes", role: "group", "aria-label": "Mode" }, ...["auto", "sleep", "manual"].map((mode) => {
    const button = el("button", { type: "button", "data-mode": mode }, mode[0].toUpperCase() + mode.slice(1));
    button.addEventListener("click", () => purifierCommand(purifier, "mode", mode));
    return button;
  }));
  purifier.card = el(
    "article",
    { class: "room purifier" },
    el("h3", {}, purifier.name),
    el("p", { class: "status" }, el("span", { class: "icon", "aria-hidden": "true", hidden: "" }, "⚠"), el("span", { class: "text" }, "–")),
    el("p", { class: "air", hidden: "" }),
    el("p", { class: "filter", hidden: "" }),
    el("div", { class: "gauge", "aria-hidden": "true", hidden: "" }, el("span")),
    el("p", { class: "meta updated-at" }),
    el("p", { class: "meta device" }),
    el("p", { class: "stale", hidden: "" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), el("span")),
    el(
      "div",
      { class: "purifier-actions", hidden: "" },
      el("span", { class: "meta", "aria-hidden": "true" }, "Power"), power,
      el("span", { class: "meta", "aria-hidden": "true" }, "Mode"), modes,
      el("span", { class: "meta", "aria-hidden": "true" }, "Fan"), el("div", { class: "segmented fan", role: "group", "aria-label": "Fan speed" }),
    ),
    el("p", { class: "meta said", role: "status" }),
  );
  return purifier.card;
}

// Has an air purifier turn on or off ("power", true or false), go to a mode ("mode") or run its fan at a speed
// ("level"), through the server, and says on its card what came of it. Its new state comes as the server polls it
// again just after.
/** @param {PurifierCard} purifier @param {string} action @param {boolean | string | number} value */
async function purifierCommand(purifier, action, value) {
  purifier.busy = true;
  purifier.said = { text: "Sending…", error: false };
  clearTimeout(purifier.saidTimer);
  updatePurifiers(Date.now() / 1000);
  try {
    const response = await fetch("api/purifier", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ purifier: purifier.name, action, value }),
    });
    /** @type {{done?: string, error?: string}} */
    const answer = await response.json().catch(() => ({}));
    purifier.said = response.ok && answer.done
      ? { text: `${answer.done}.`, error: false }
      : { text: answer.error || `Couldn't: the house monitor answered ${response.status}.`, error: true };
  } catch {
    purifier.said = { text: "Couldn't reach the house monitor.", error: true };
  }
  purifier.busy = false;
  purifier.saidTimer = setTimeout(() => {
    purifier.said = null;
    updatePurifiers(Date.now() / 1000);
  }, SAID_MS);
  updatePurifiers(Date.now() / 1000);
}

// The air an air purifier's sensor reads, in words: its PM2.5 and the air quality its light ring shows, as far as it
// says.
/** @param {PurifierState} p */
function airText(p) {
  return [p.pm25 != null ? `PM2.5 ${p.pm25} µg/m³` : "", p.quality ?? ""].filter(Boolean).join(" · ");
}

// Each air purifier's card: what it's doing, with a warning sign when it needs seeing to, the air, with one beside poor
// air, its filter's life left, in words and a gauge, how old its state is, and its buttons, each showing which is set.
/** @param {number} now */
function updatePurifiers(now) {
  for (const purifier of state.purifiers) {
    const card = purifier.card;
    const p = purifier.latest;
    card.hidden = hiddenPurifier(purifier);
    const [icon, text, air, filter, gauge, updatedAt, device, stale, actions, power, modes, fan, said] = /** @type {HTMLElement[]} */ (
      [".status .icon", ".status .text", ".air", ".filter", ".gauge", ".updated-at", ".device", ".stale", ".purifier-actions", ".power", ".modes", ".fan", ".said"]
        .map((s) => card.querySelector(s))
    );
    // Its buttons, where the server can send it commands and its state is the purifier's, not made up
    actions.hidden = !(state.purifierCommands && p && !p.simulated);
    said.hidden = !purifier.said;
    said.replaceChildren(...(purifier.said
      ? [...(purifier.said.error ? [el("span", { class: "icon", "aria-hidden": "true" }, "⚠ ")] : []), purifier.said.text]
      : []));
    if (!p) {
      text.textContent = "No state yet";
      continue;
    }
    if (fan.childElementCount !== p.levels) {
      fan.replaceChildren(...Array.from({ length: p.levels }, (_, i) => {
        const button = el("button", { type: "button", "aria-label": `Fan speed ${i + 1}` }, String(i + 1));
        button.addEventListener("click", () => purifierCommand(purifier, "level", i + 1));
        return button;
      }));
    }
    // Off, only its power button works; offline, none do; and none while a command's on its way.
    power.textContent = p.on ? "Turn off" : "Turn on";
    /** @type {HTMLButtonElement} */ (power).disabled = Boolean(purifier.busy) || !p.online;
    for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (modes.querySelectorAll("button"))) {
      button.setAttribute("aria-pressed", String(p.on && p.mode === button.dataset.mode));
      button.disabled = Boolean(purifier.busy) || !p.online || !p.on;
    }
    [...fan.children].forEach((button, i) => {
      button.setAttribute("aria-pressed", String(p.on && p.mode === "manual" && p.level === i + 1));
      /** @type {HTMLButtonElement} */ (button).disabled = Boolean(purifier.busy) || !p.online || !p.on;
    });
    for (const button of actions.querySelectorAll("button")) button.title = !p.online ? `${purifier.name} is offline` : "";
    icon.hidden = p.online; // its air and filter have their own
    text.textContent = p.text;
    air.hidden = !airText(p);
    air.replaceChildren(...(p.air_quality === 4 ? [el("span", { class: "icon", "aria-hidden": "true" }, "⚠")] : []), airText(p));
    filter.hidden = gauge.hidden = p.filter == null;
    filter.replaceChildren(...(p.filter_low ? [el("span", { class: "icon", "aria-hidden": "true" }, "⚠")] : []),
      p.filter == null ? "" : `Filter ${p.filter}% left${p.filter_low ? ": replace it soon" : ""}`);
    /** @type {HTMLElement} */ (gauge.firstElementChild).style.width = `${Math.min(Math.max(p.filter ?? 0, 0), 100)}%`;
    const age = now - p.ts;
    updatedAt.textContent = `Updated ${ago(age)}`;
    const details = purifier.where ? [purifier.where] : [];
    if (p.simulated) details.push("Simulated");
    device.replaceChildren(...details.flatMap((text, i) => [i ? " · " : "", el("span", { class: "nowrap" }, text)]));
    const isStale = age > STALE_AFTER;
    card.classList.toggle("is-stale", isStale);
    stale.hidden = !isStale;
    /** @type {Element} */ (stale.lastElementChild).textContent = `No update for ${duration(age)}`;
  }
}

// An air purifier's readout, below its name and kind in the detailed view's: what it's doing, the air, its filter, and
// how old they are.
/** @param {PurifierCard} purifier */
function purifierReadout(purifier) {
  const p = hiddenPurifier(purifier) ? null : purifier.latest;
  if (!p) return [el("div", { class: "time" }, "No state yet")];
  const now = Date.now() / 1000;
  const rows = [
    el("div", { class: "row" }, ...(!p.online ? [el("span", { class: "warning", "aria-hidden": "true" }, "⚠")] : []), el("strong", {}, p.text)),
    ...(p.pm25 != null ? [el("div", { class: "row" }, el("strong", {}, `${p.pm25} µg/m³`), el("span", { class: "name" }, "PM2.5"))] : []),
    ...(p.quality ? [el("div", { class: "row" }, ...(p.air_quality === 4 ? [el("span", { class: "warning", "aria-hidden": "true" }, "⚠")] : []), el("span", { class: "name" }, `Air ${p.quality.toLowerCase()}`))] : []),
    ...(p.filter != null ? [el("div", { class: "row" }, ...(p.filter_low ? [el("span", { class: "warning", "aria-hidden": "true" }, "⚠")] : []), el("strong", {}, `${p.filter}%`), el("span", { class: "name" }, "Filter left"))] : []),
    el("div", { class: "time" }, `Updated ${ago(now - p.ts)}`),
  ];
  if (now - p.ts > STALE_AFTER) {
    rows.push(el("div", { class: "stale" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), `No update for ${duration(now - p.ts)}`));
  }
  return rows;
}

/** @param {PurifierState} latest */
function onPurifier(latest) {
  const purifier = state.purifiers.find((p) => p.name === latest.name);
  if (!purifier) return;
  purifier.latest = latest;
  updateRooms();
  drawMapSoon(); // its readout
}

// --- Electric meters -------------------------------------------------------

// Whether an electric meter is hidden: its latest reading made up by the simulator, while those are hidden.
/** @param {ElectricMeterCard} meter */
function hiddenElectricMeter(meter) {
  return state.hideSimulated && Boolean(meter.latest?.simulated);
}

// Power in its units: watts under a kilowatt, else kilowatts, to a hundredth, as ["1.24", "kW"].
/** @param {number} watts @returns {[string, string]} */
function powerText(watts) {
  const sign = watts < 0 ? "−" : "";
  const w = Math.abs(watts);
  return w < 1000 ? [`${sign}${Math.round(w)}`, "W"] : [`${sign}${(w / 1000).toFixed(2)}`, "kW"];
}

// What an electric meter's used today, in words: its kWh, and from when, unless that's midnight, or near it.
/** @param {ElectricMeterState} m @param {number} now */
function todayText(m, now) {
  if (m.today == null) return "";
  const midnight = new Date(now * 1000).setHours(0, 0, 0, 0) / 1000;
  const late = m.since != null && m.since - midnight > 10 * 60;
  return `${m.today.toFixed(1)} kWh today${late ? ` since ${whenText(/** @type {number} */ (m.since), now)[0]}` : ""}`;
}

// What an electric meter reads, all told, as its display shows it, and what it's sent back, if it counts that.
/** @param {ElectricMeterState} m */
function readsText(m) {
  const kwh = (/** @type {number} */ v) => `${Math.floor(v).toLocaleString()} kWh`;
  return `Reads ${kwh(m.delivered)}${m.received ? ` · ${kwh(m.received)} sent back` : ""}`;
}

// An electric meter's card: the power the house draws now, what it's used today, what the meter reads, all told, and
// how old that is.
/** @param {ElectricMeterCard} meter */
function electricMeterCard(meter) {
  meter.card = el(
    "article",
    { class: "room electric-meter" },
    el("h3", {}, meter.name),
    el("p", { class: "temp" }, el("span", { class: "value" }, "–"), el("span", { class: "unit" }, "W")),
    el("p", { class: "humidity today" }),
    el("p", { class: "meta reads" }),
    el("p", { class: "meta updated-at" }),
    el("p", { class: "meta device" }),
    el("p", { class: "stale", hidden: "" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), el("span")),
  );
  return meter.card;
}

/** @param {number} now */
function updateElectricMeters(now) {
  for (const meter of state.electricMeters) {
    const card = meter.card;
    const m = meter.latest;
    card.hidden = hiddenElectricMeter(meter);
    const [value, unit, today, reads, updatedAt, device, stale] = /** @type {HTMLElement[]} */ (
      [".value", ".unit", ".today", ".reads", ".updated-at", ".device", ".stale"].map((s) => card.querySelector(s))
    );
    if (!m) {
      today.textContent = "No reading yet";
      continue;
    }
    [value.textContent, unit.textContent] = powerText(m.watts);
    today.textContent = (m.watts < 0 ? "Sending back now · " : "") + todayText(m, now);
    reads.textContent = readsText(m);
    const age = now - m.ts;
    updatedAt.textContent = `Updated ${ago(age)}`;
    device.hidden = !m.simulated;
    device.textContent = m.simulated ? "Simulated" : "";
    const isStale = age > STALE_AFTER;
    card.classList.toggle("is-stale", isStale);
    stale.hidden = !isStale;
    /** @type {Element} */ (stale.lastElementChild).textContent = `No reading for ${duration(age)}`;
  }
}

// An electric meter's readout, below its name and kind in the detailed view's: the power now, today's use, what it
// reads, and how old they are.
/** @param {ElectricMeterCard} meter */
function electricMeterReadout(meter) {
  const m = hiddenElectricMeter(meter) ? null : meter.latest;
  if (!m) return [el("div", { class: "time" }, "No reading yet")];
  const now = Date.now() / 1000;
  const rows = [
    el("div", { class: "row" }, el("strong", {}, powerText(m.watts).join(" ")), el("span", { class: "name" }, m.watts < 0 ? "Sending back" : "Now")),
    ...(m.today != null ? [el("div", { class: "row" }, el("span", { class: "name" }, todayText(m, now)))] : []),
    el("div", { class: "row" }, el("span", { class: "name" }, readsText(m))),
    el("div", { class: "time" }, `Updated ${ago(now - m.ts)}`),
  ];
  if (now - m.ts > STALE_AFTER) {
    rows.push(el("div", { class: "stale" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), `No reading for ${duration(now - m.ts)}`));
  }
  return rows;
}

/** @param {ElectricMeterState} latest */
function onElectricMeter(latest) {
  const meter = state.electricMeters.find((m) => m.name === latest.name);
  if (!meter) return;
  meter.latest = latest;
  updateRooms();
  drawMapSoon(); // its readout
}

// --- Charts --------------------------------------------------------------

/** @param {(typeof CHARTS)[number]} chart */
function createChart({ title, metric, rooms }) {
  const plot = el("div", { class: "plot" });
  const tooltip = el("div", { class: "tooltip", hidden: "" });
  const legend = el("ul", { class: "legend", "aria-label": "Rooms. Press one to hide or show its line." });
  const tableWrap = el("div", { class: "table-wrap" });
  const details = el("details", { class: "table-view" }, el("summary", {}, "Show as table"), tableWrap);
  const figure = el(
    "figure",
    { class: "chart" },
    el("figcaption", {}, el("h2", {}, title), el("span", { class: "unit" }, metric.unit)),
    legend,
    plot,
    details,
  );
  const root = svg("svg", {
    height: CHART_HEIGHT,
    tabindex: 0,
    role: "img",
    "aria-label": `${title} by room. Arrow keys step through the readings; the table below lists them all.`,
  });
  plot.append(root, tooltip);
  /** @type {string[]} */
  let hidden = [];
  try {
    hidden = JSON.parse(localStorage.getItem(HIDDEN_ROOMS_KEY) ?? "{}")?.[title] ?? [];
  } catch {}
  /** @type {Chart} */
  const chart = {
    title, metric, figure, svg: root, plot, tooltip, legend, details, tableWrap,
    rooms: (sensor) => rooms(sensor) && !hiddenRoom(sensor), // but rooms whose made-up readings are hidden
    hidden: new Set(hidden), // the sensor ids whose lines are hidden
    layout: null,
    hoverTime: null,
  };
  root.addEventListener("focus", () => {
    if (chart.layout) setHover(chart, chart.hoverTime ?? snap(chart.layout, chart.layout.until));
  });
  root.addEventListener("blur", () => setHover(chart, null));
  root.addEventListener("keydown", (event) => keyHover(chart, event));
  details.addEventListener("toggle", () => details.open && renderTable(chart));
  plot.addEventListener("pointermove", (event) => pointerHover(chart, event));
  plot.addEventListener("pointerdown", (event) => pointerHover(chart, event)); // a tap on a phone
  plot.addEventListener("pointerleave", () => {
    if (document.activeElement !== chart.svg) setHover(chart, null);
  });
  return chart;
}

// Whether a room's line is drawn in a chart: the chart has it, and it isn't hidden.
/** @param {Chart} chart @param {Room} sensor */
function shown(chart, sensor) {
  return chart.rooms(sensor) && !chart.hidden.has(sensor.id);
}

// Each room keeps its house-wide color, whichever charts it's in. Its legend
// entry is a button that hides or shows its line, and the last button hides
// or shows them all, so one room can be followed alone.
/** @param {Chart} chart */
function renderLegend(chart) {
  chart.figure.hidden = !state.sensors.some(chart.rooms);
  const entries = state.sensors.flatMap((sensor) => {
    if (!chart.rooms(sensor)) return [];
    const button = el("button", { type: "button", "data-sensor": sensor.id }, lineKey(sensor), sensor.name);
    button.addEventListener("click", () => hideRooms(chart, [sensor.id], shown(chart, sensor)));
    return [el("li", {}, button)];
  });
  const all = el("button", { type: "button", class: "all" });
  all.addEventListener("click", () => {
    const ids = state.sensors.filter(chart.rooms).map((s) => s.id);
    hideRooms(chart, ids, ids.every((id) => !chart.hidden.has(id)));
  });
  chart.legend.replaceChildren(...entries, el("li", {}, all));
  updateLegend(chart);
}

// Updated in place, so a button keeps its focus.
/** @param {Chart} chart */
function updateLegend(chart) {
  for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (chart.legend.querySelectorAll("button[data-sensor]"))) {
    button.setAttribute("aria-pressed", String(!chart.hidden.has(/** @type {string} */ (button.dataset.sensor))));
  }
  const anyHidden = state.sensors.some((s) => chart.rooms(s) && chart.hidden.has(s.id));
  /** @type {HTMLButtonElement} */ (chart.legend.querySelector(".all")).textContent = anyHidden ? "Show all" : "Hide all";
}

/** @param {Chart} chart @param {string[]} ids @param {boolean} hide */
function hideRooms(chart, ids, hide) {
  for (const id of ids) {
    if (hide) chart.hidden.add(id);
    else chart.hidden.delete(id);
  }
  try {
    localStorage.setItem(HIDDEN_ROOMS_KEY, JSON.stringify(Object.fromEntries(state.charts.map((c) => [c.title, [...c.hidden]]))));
  } catch {}
  updateLegend(chart);
  drawChart(chart);
  if (chart.details.open) renderTable(chart);
}

// A clean axis covering [min, max], at least minSpan wide: [low, high, step].
/** @param {number} min @param {number} max @param {number} minSpan */
function niceScale(min, max, minSpan) {
  if (max - min < minSpan) {
    const middle = (min + max) / 2;
    [min, max] = [middle - minSpan / 2, middle + minSpan / 2];
  }
  const rough = (max - min) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = /** @type {number} */ ([1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)); // 10 × power always is
  return [Math.floor(min / step) * step, Math.ceil(max / step) * step, step];
}

// Time ticks on local clock boundaries, as many as fit about 64px apart.
// Midnight ticks show the date; weekly ticks fall on Mondays.
/** @param {number} since @param {number} until @param {number} plotWidth */
function timeTicks(since, until, plotWidth) {
  const spanHours = (until - since) / 3600;
  const stepHours = [1, 2, 3, 6, 12, 24, 48, 168].find((h) => spanHours / h <= plotWidth / 64) ?? 168;
  /** @param {Date} d */
  const onStep = (d) => {
    if (stepHours < 24) return d.getHours() % stepHours === 0;
    if (d.getHours() !== 0) return false;
    return stepHours === 24 || (stepHours === 48 ? d.getDate() % 2 === 1 : d.getDay() === 1);
  };
  /** @type {[number, string][]} */
  const ticks = [];
  const d = new Date(since * 1000);
  d.setMinutes(0, 0, 0);
  for (; d.getTime() / 1000 <= until; d.setHours(d.getHours() + 1)) {
    if (d.getTime() / 1000 < since || !onStep(d)) continue;
    const label = d.getHours() === 0
      ? d.toLocaleDateString([], { month: "short", day: "numeric" })
      : d.toLocaleTimeString([], { hour: "numeric" });
    ticks.push([d.getTime() / 1000, label]);
  }
  return ticks;
}

// How long a room's line can go between points before it breaks: three of its usual steps between them (their
// median), so it breaks where two readings in a row are missing, or three buckets if that's longer. A room read less
// often than the history's bucket, as ecobee's are every 180 s or so, has points further apart than one.
/** @param {ChartPoint[]} points @param {number} bucket */
function lineGap(points, bucket) {
  const steps = points.slice(1).map((p, i) => p[0] - points[i][0]).sort((a, b) => a - b);
  return 3 * Math.max(bucket, steps[steps.length >> 1] ?? 0);
}

// A run of points, in pixels and in time order, as a smooth curve through every one that never bends past one, so
// a peak or dip drawn is one read: cubic Béziers with Steffen's monotone tangents, as d3's curveMonotoneX draws. Two
// points are a straight line, and one draws nothing, as a line through it would.
/** @param {Spot[]} points */
function smoothPath(points) {
  /** @param {Spot} point */
  const at = ([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`;
  const n = points.length;
  if (n < 3) return points.map((p, i) => (i ? "L" : "M") + at(p)).join("");
  const h = points.slice(1).map((p, i) => p[0] - points[i][0]);
  const slope = h.map((dx, i) => (dx ? (points[i + 1][1] - points[i][1]) / dx : 0));
  /** @type {number[]} */
  const m = new Array(n).fill(0); // each point's tangent
  for (let i = 1; i < n - 1; i++) {
    const p = (slope[i - 1] * h[i] + slope[i] * h[i - 1]) / (h[i - 1] + h[i] || 1);
    m[i] = (Math.sign(slope[i - 1]) + Math.sign(slope[i])) * Math.min(Math.abs(slope[i - 1]), Math.abs(slope[i]), 0.5 * Math.abs(p)) || 0;
  }
  m[0] = (3 * slope[0] - m[1]) / 2;
  m[n - 1] = (3 * slope[n - 2] - m[n - 2]) / 2;
  let d = "M" + at(points[0]);
  for (let i = 0; i < n - 1; i++) {
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const dx = (x1 - x0) / 3;
    d += `C${at([x0 + dx, y0 + m[i] * dx])} ${at([x1 - dx, y1 - m[i + 1] * dx])} ${at([x1, y1])}`;
  }
  return d;
}

/** @param {Chart} chart */
function drawChart(chart) {
  const width = chart.plot.clientWidth;
  if (!width || !state.history) return;
  const { metric, svg: root } = chart;
  const height = CHART_HEIGHT;
  const m = { top: 12, right: 16, bottom: 28, left: 44 };
  const until = Date.now() / 1000;
  const since = until - state.hours * 3600;
  const series = state.sensors.map((sensor) => {
    const points = (/** @type {HistoryData} */ (state.history).series[sensor.id] || [])
      .filter((p) => p[0] >= since && p[metric.index] != null) // a sensor that reads only temperature has no humidity
      .map((p) => /** @type {ChartPoint} */ ([p[0], metric.value(/** @type {number} */ (p[metric.index]))]));
    const gap = lineGap(points, /** @type {HistoryData} */ (state.history).bucket); // a longer silence breaks the line
    return { sensor, color: seriesColor(sensor), dash: seriesDash(sensor, 2), points, gap };
  }).filter((s) => shown(chart, s.sensor)); // the scale fits the rooms shown
  const values = series.flatMap((s) => s.points.map((p) => p[1]));
  root.setAttribute("viewBox", `0 0 ${width} ${height}`);
  root.replaceChildren();

  if (!values.length) {
    chart.layout = null;
    chart.tooltip.hidden = true;
    const empty = svg("text", { x: width / 2, y: height / 2, "text-anchor": "middle", class: "empty" });
    empty.textContent = series.length ? "No readings in this range yet" : "Every room is hidden";
    root.append(empty);
    return;
  }

  const [low, high, step] = niceScale(Math.min(...values), Math.max(...values), metric.minSpan);
  /** @param {number} t */
  const x = (t) => m.left + ((t - since) / (until - since)) * (width - m.left - m.right);
  /** @param {number} v */
  const y = (v) => m.top + ((high - v) / (high - low)) * (height - m.top - m.bottom);

  for (let k = 0; low + k * step <= high + step / 2; k++) {
    const v = low + k * step;
    const stroke = k === 0 ? "var(--axis)" : "var(--grid)"; // the bottom line is the baseline
    root.append(svg("line", { x1: m.left, x2: width - m.right, y1: y(v), y2: y(v), stroke, "stroke-width": 1 }));
    const label = svg("text", { x: m.left - 8, y: y(v), dy: "0.32em", "text-anchor": "end", class: "tick" });
    label.textContent = Number.isInteger(step) ? v.toFixed(0) : v.toFixed(1);
    root.append(label);
  }
  for (const [t, text] of timeTicks(since, until, width - m.left - m.right)) {
    const label = svg("text", { x: x(t), y: height - 8, "text-anchor": "middle", class: "tick" });
    label.textContent = text;
    root.append(label);
  }

  for (const s of series) {
    // Each run of points between gaps, as a smooth curve through them.
    /** @type {Spot[][]} */
    const runs = [];
    s.points.forEach(([t, v], i) => {
      if (i === 0 || t - s.points[i - 1][0] > s.gap) runs.push([]);
      runs[runs.length - 1].push([x(t), y(v)]);
    });
    const d = runs.map(smoothPath).join("");
    root.append(svg("path", {
      d,
      fill: "none",
      stroke: s.color,
      "stroke-width": 2,
      "stroke-dasharray": s.dash,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
    }));
  }
  for (const s of series) {
    const last = s.points[s.points.length - 1];
    if (last) root.append(dot(x(last[0]), y(last[1]), s.color));
  }

  const crosshair = svg("line", { y1: m.top, y2: height - m.bottom, stroke: "var(--axis)", "stroke-width": 1 });
  const hoverDots = svg("g");
  crosshair.style.display = "none";
  root.append(crosshair, hoverDots);
  chart.layout = { since, until, x, y, m, width, series, crosshair, hoverDots };
  if (chart.hoverTime != null) setHover(chart, snap(chart.layout, chart.hoverTime));
}

/** @param {number} cx @param {number} cy @param {string} color */
function dot(cx, cy, color) {
  // The surface-colored ring keeps a dot legible where it sits on other lines.
  return svg("circle", { cx, cy, r: 4, fill: color, stroke: "var(--surface)", "stroke-width": 2 });
}

// --- Hover and keyboard readout ------------------------------------------

/** @param {ChartPoint[]} points @param {number} t */
function nearest(points, t) {
  let [lo, hi] = [0, points.length - 1];
  if (hi < 0) return null;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] < t) lo = mid + 1;
    else hi = mid;
  }
  const before = points[lo - 1];
  return before && t - before[0] < points[lo][0] - t ? before : points[lo];
}

// The data time nearest to t, across every room.
/** @param {ChartLayout} layout @param {number} t */
function snap(layout, t) {
  /** @type {number | null} */
  let best = null;
  for (const s of layout.series) {
    const p = nearest(s.points, t);
    if (p && (best == null || Math.abs(p[0] - t) < Math.abs(best - t))) best = p[0];
  }
  return best;
}

/** @param {Chart} chart @param {PointerEvent} event */
function pointerHover(chart, event) {
  const layout = chart.layout;
  if (!layout) return;
  const px = event.clientX - chart.svg.getBoundingClientRect().left;
  const { m, width, since, until } = layout;
  if (px < m.left || px > width - m.right) return setHover(chart, null);
  setHover(chart, snap(layout, since + ((px - m.left) / (width - m.left - m.right)) * (until - since)));
}

/** @param {Chart} chart @param {KeyboardEvent} event */
function keyHover(chart, event) {
  const layout = chart.layout;
  if (!layout || chart.hoverTime == null) return;
  /** @type {Record<string, number>} */
  const moves = { ArrowLeft: -1, ArrowRight: 1 };
  if (event.key === "Escape") return setHover(chart, null);
  if (!(event.key in moves)) return;
  event.preventDefault();
  const step = /** @type {HistoryData} */ (state.history).bucket * moves[event.key]; // drawn, so there's history
  // Step one bucket, then snap; jump ahead if snapping lands back where we were.
  let t = snap(layout, chart.hoverTime + step);
  if (t === chart.hoverTime) t = snap(layout, chart.hoverTime + 2 * step);
  setHover(chart, t);
}

/** @param {Chart} chart @param {number | null} t */
function setHover(chart, t) {
  chart.hoverTime = t;
  const { layout, tooltip } = chart;
  if (!layout) {
    tooltip.hidden = true;
    return;
  }
  const { crosshair, hoverDots } = layout;
  hoverDots.replaceChildren();
  if (t == null) {
    crosshair.style.display = "none";
    tooltip.hidden = true;
    return;
  }
  const cx = layout.x(t);
  crosshair.setAttribute("x1", String(cx));
  crosshair.setAttribute("x2", String(cx));
  crosshair.style.display = "";

  /** @type {HTMLDivElement[]} */
  const rows = [];
  layout.series.forEach((s) => {
    const p = nearest(s.points, t);
    const value = p && Math.abs(p[0] - t) <= s.gap / 2 ? p[1] : null;
    if (value != null) hoverDots.append(dot(layout.x(/** @type {ChartPoint} */ (p)[0]), layout.y(value), s.color));
    rows.push(el(
      "div",
      { class: "row" },
      lineKey(s.sensor),
      el("strong", {}, value == null ? "–" : `${value.toFixed(chart.metric.digits)}${chart.metric.unit}`),
      el("span", { class: "name" }, s.sensor.name),
    ));
  });
  const when = new Date(t * 1000).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  tooltip.replaceChildren(el("div", { class: "time" }, when), ...rows);
  tooltip.hidden = false;
  const maxLeft = layout.width - tooltip.offsetWidth - 4;
  tooltip.style.left = `${cx + 16 <= maxLeft ? cx + 16 : Math.max(0, cx - tooltip.offsetWidth - 16)}px`;
}

// --- Table view: every charted value, without hovering --------------------

/** @param {Chart} chart */
function renderTable(chart) {
  const { metric } = chart;
  if (!state.history) return;
  const bucket = state.history.bucket;
  const since = Date.now() / 1000 - state.hours * 3600;
  const sensors = state.sensors.filter((sensor) => shown(chart, sensor));
  /** @typedef {{t: number, values: Record<string, number>}} TableRow a bucket's time, and each room's value in it */
  /** @type {Map<number, TableRow>} */
  const rows = new Map();
  for (const sensor of sensors) {
    for (const p of state.history.series[sensor.id] || []) {
      if (p[0] < since || p[metric.index] == null) continue;
      const key = Math.floor(p[0] / bucket);
      if (!rows.has(key)) rows.set(key, { t: p[0], values: {} });
      /** @type {TableRow} */ (rows.get(key)).values[sensor.id] = metric.value(/** @type {number} */ (p[metric.index]));
    }
  }
  const head = el("tr", {}, el("th", {}, "Time"), ...sensors.map((s) => el("th", {}, s.name)));
  const body = [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, row]) => el(
      "tr",
      {},
      el("td", {}, new Date(row.t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })),
      ...sensors.map((s) => el("td", {}, row.values[s.id] == null ? "–" : row.values[s.id].toFixed(metric.digits))),
    ));
  chart.tableWrap.replaceChildren(el("table", {}, el("thead", {}, head), el("tbody", {}, ...body)));
}

// --- House map: each room colored by its latest temperature ---------------

function createMap() {
  const views = el("div", { class: "segmented", role: "group", "aria-label": "Map view" });
  const plot = el("div", { class: "plot" });
  const tooltip = el("div", { class: "tooltip", hidden: "" });
  // Each with the keys that do the same on the map, a step at a time, in its tooltip (mapKey).
  /**
   * @param {string} label @param {string} text @param {number | null} turn @param {number | null} tilt
   * @param {string} [keys]
   */
  const button = (label, text, turn, tilt, keys) => {
    const node = el("button", { type: "button", "aria-label": label, title: keys ? `${label} (${keys})` : label }, text);
    node.addEventListener("click", () => moveMap(turn, tilt));
    return node;
  };
  // A touch drags only sideways, since up and down it scrolls the page, so a phone tilts with the buttons.
  // The detailed view also pans, dragged with shift or the right button, or with two fingers, and zooms: in on a
  // part by double-clicking it, about the pointer with the wheel or by pinching, or with the buttons.
  const hint = el(
    "span",
    { class: "hint" },
    "Drag to turn",
    el("span", { class: "with-mouse" }, " and tilt"),
    el("span", { class: "model-only" }, ", ", el("span", { class: "with-wheel" }, "shift-drag to pan, scroll or "), "double-click to zoom"),
  );
  /** @param {string} label @param {string} text @param {number} factor @param {string} key */
  const zoom = (label, text, factor, key) => {
    const node = el("button", { type: "button", class: "model-only", "aria-label": label, title: `${label} (${key})` }, text);
    node.addEventListener("click", () => zoomModel(factor));
    return node;
  };
  const turns = el(
    "div",
    { class: "turns" },
    hint,
    button("Turn left", "⟲", -45, 0, "Shift+←"),
    button("Turn right", "⟳", 45, 0, "Shift+→"),
    button("Look from higher", "↑", 0, 30, "Shift+↑"),
    button("Look from lower", "↓", 0, -30, "Shift+↓"),
    zoom("Zoom out", "−", 1 / 1.5, "−"),
    zoom("Zoom in", "+", 1.5, "+"),
    button("Reset the view", "Reset", null, null),
  );
  const root = svg("svg", { tabindex: 0, role: "img" });
  // The detailed view draws on a canvas, with a note in its place if it can't.
  const canvas = el("canvas", { tabindex: 0, role: "img" });
  const note = el("p", { class: "note", hidden: "" });
  const outside = el("div", { class: "outside" });
  plot.append(root, canvas, note, outside, tooltip);
  const trees = el("input", { type: "checkbox" });
  trees.addEventListener("change", () => {
    state.modelTrees = trees.checked;
    try {
      localStorage.setItem("house-monitor-model-trees", String(trees.checked));
    } catch {}
    drawMap();
  });
  // The levels in a row, and under them whether the trees show, and in which season, and the proposals, if any.
  const cuts = el(
    "div",
    { class: "cuts" },
    el(
      "div",
      { class: "levels" },
      el("span", { class: "hint" }, "Show"),
      el("div", { class: "segmented", role: "group", "aria-label": "Show the house whole, or cut away to a level" }),
    ),
    el(
      "div",
      { class: "tree-options" },
      el("label", { class: "trees" }, trees, "Trees"),
      el("div", { class: "segmented seasons", role: "group", "aria-label": "The trees' season" }),
    ),
    el(
      "div",
      { class: "proposals", hidden: "" },
      el("div", { class: "segmented", role: "group", "aria-label": "Show the house as it is, or with a change being thought about" }),
    ),
  );
  const coverage = el("div", { class: "coverage", hidden: "" });
  const listWrap = el("div", { class: "table-wrap" });
  const full = el("button", { type: "button", class: "full" });
  full.addEventListener("click", () => setMapFull(!state.mapFull));
  const list = el("details", { class: "table-view" }, el("summary", {}, "Everything in the detailed view, known or guessed"), listWrap);
  const figure = el(
    "figure",
    { class: "chart map" },
    el("figcaption", {}, el("h2", {}, "House map"), el("span", { class: "unit" }, "°F"), el("div", { class: "map-actions" }, views, full)),
    plot,
    el("div", { class: "map-foot" }, scaleLegend(), cuts, coverage, turns),
    list,
  );
  /** @type {HouseMap} */
  const map = { figure, svg: root, canvas, note, plot, tooltip, outside, views, full, cuts, coverage, turns, list, listWrap, layout: null, drag: null, pointers: new Map(), input: /** @type {HouseMap["input"]} */ ("mouse"), opening: 0 };
  for (const surface of /** @type {(GlobalEventHandlers & Element)[]} */ ([root, canvas])) {
    surface.addEventListener("focus", () => setMapFocus(state.mapFocus ?? map.layout?.keys?.[0] ?? indoors()[0]?.id ?? null));
    surface.addEventListener("blur", () => setMapFocus(null));
    surface.addEventListener("keydown", mapKey);
    // A drag turns and tilts the 3D and detailed views. In the detailed view, one with the right or middle button,
    // or with shift, pans it instead, and two fingers pan it and pinch to zoom it.
    surface.addEventListener("pointerdown", (event) => {
      map.input = event.pointerType === "touch" ? "touch" : "mouse";
      clearTimeout(map.opening); // the second press of a double-click
      // A press on a planted bed already focused, by the pointer over it or a tap before, may open it.
      const focused = state.mapFocus;
      mapPointerHover(event); // a tap on a phone
      if (state.mapView === "plan") return;
      const { clientX: x, clientY: y, pointerType, pointerId } = event;
      map.pointers.set(pointerId, { x, y });
      try {
        surface.setPointerCapture(pointerId);
      } catch {} // a pointer already gone
      const model = state.mapView === "model";
      if (model && map.pointers.size === 2) {
        map.drag = { fingers: /** @type {Fingers} */ (fingers(map.pointers)), moved: true };
        return;
      }
      if (map.pointers.size > 1) return;
      const pan = model && (event.button === 1 || event.button === 2 || event.shiftKey);
      // A touch drags only sideways, as up and down scrolls the page, but for full screen, where there's none to scroll.
      const open = event.button === 0 && !pan && focused === state.mapFocus && plantedBed(focused) ? focused : null;
      map.drag = { x, y, last: { x, y }, angle: state.mapAngle, tilt: state.mapTilt, touch: pointerType === "touch" && !state.mapFull, pan, moved: false, open };
    });
    surface.addEventListener("pointermove", (event) => {
      const drag = map.drag;
      if (!drag) map.input = event.pointerType === "touch" ? "touch" : "mouse";
      if (map.pointers.has(event.pointerId)) map.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (drag?.fingers) { // panning as far as their middle moves, zooming about it as far as they spread
        const now = fingers(map.pointers);
        if (!now) return;
        panModel(now.x - drag.fingers.x, now.y - drag.fingers.y);
        const box = canvas.getBoundingClientRect();
        if (drag.fingers.apart > 0) zoomModelAt(now.apart / drag.fingers.apart, now.x - box.left, now.y - box.top);
        drag.fingers = now;
        return;
      }
      const [dx, dy] = drag ? [event.clientX - drag.x, drag.touch ? 0 : event.clientY - drag.y] : [0, 0];
      if (drag && (drag.moved || Math.hypot(dx, dy) > 4)) {
        drag.moved = true;
        if (drag.pan) {
          panModel(event.clientX - drag.last.x, event.clientY - drag.last.y);
          drag.last = { x: event.clientX, y: event.clientY };
          return;
        }
        state.mapAngle = drag.angle - dx * 0.5;
        state.mapTilt = clampTilt(drag.tilt + dy * 0.5); // dragging down shows more of the top
        drawMapSoon();
      } else {
        mapPointerHover(event);
      }
    });
    // Lifting a finger of two ends their gesture; the one left does nothing until it's lifted too.
    /** @param {PointerEvent} event */
    const lift = (event) => {
      map.pointers.delete(event.pointerId);
      const drag = map.drag;
      const moved = drag?.moved;
      if (drag?.fingers || !map.pointers.size) map.drag = null;
      // A planted bed pressed and let go without moving opens in the garden planner, unless a second press follows.
      const open = event.type === "pointerup" && !map.pointers.size && drag && !drag.fingers && !drag.moved ? drag.open : null;
      if (open) map.opening = setTimeout(() => openBed(open), MAP_OPEN_WAIT);
      if (moved && !map.pointers.size) renderMapTooltip(); // back, beside the room's new place
    };
    surface.addEventListener("pointerup", lift);
    surface.addEventListener("pointercancel", lift);
    // A pointer leaving lets go of what it was over, but not a finger lifted, which leaves as it lifts: a tap shows
    // the readout of what it tapped (and only after it does the browser focus the map, from the mouse events it makes
    // up for the tap, which would otherwise find nothing focused and fall back on the first room).
    surface.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "touch" && !map.drag && document.activeElement !== surface) setMapFocus(null);
    });
  }
  canvas.addEventListener("contextmenu", (event) => event.preventDefault()); // the right button pans
  canvas.addEventListener("dblclick", (event) => {
    clearTimeout(map.opening); // a double-click on a planted bed zooms in on it, rather than opening it
    const box = canvas.getBoundingClientRect();
    const key = map.layout?.pick?.(event.clientX - box.left, event.clientY - box.top);
    zoomModel(key ? 1.75 : 0, key && /** @type {DrawnModelLayout} */ (map.layout).centerOf(key)); // on nothing, back out to the whole scene
  });
  // The wheel zooms about the pointer, as does a pinch on a trackpad (a wheel with ctrl), until the end of the
  // zoom, past which the wheel scrolls the page again, so the map doesn't trap it.
  canvas.addEventListener("wheel", (event) => {
    const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? canvas.clientHeight : 1; // lines or pages, in px
    const step = event.ctrlKey ? 100 : 700; // a pinch's steps are fine; a wheel's notches, 100 px or so, each 1.15x
    const box = canvas.getBoundingClientRect();
    const zoomed = zoomModelAt(Math.exp((-event.deltaY * unit) / step), event.clientX - box.left, event.clientY - box.top);
    if (zoomed || event.ctrlKey) event.preventDefault(); // a pinch never zooms the page
  }, { passive: false });
  // A lost WebGL context is made again when the browser gives it back.
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    map.gl = null;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    map.gl = undefined;
    drawMapSoon();
  });
  return map;
}

// The map filling the screen: the browser's own full screen where it has one for the page, else fixed over the
// page, which stops scrolling under it, as on a phone. Its views grow to fill what its caption and controls leave.
/** @param {boolean} on */
async function setMapFull(on) {
  const figure = state.map.figure;
  if (on && document.fullscreenEnabled && figure.requestFullscreen) {
    try {
      return await figure.requestFullscreen(); // fullscreenchange takes it from there
    } catch {} // refused, so over the page instead
  }
  if (!on && document.fullscreenElement) return document.exitFullscreen();
  showMapFull(on);
}

/** @param {boolean} on */
function showMapFull(on) {
  const map = state.map;
  state.mapFull = on;
  map.figure.classList.toggle("is-full", on);
  document.documentElement.classList.toggle("map-full", on && !document.fullscreenElement);
  const label = on ? "Exit full screen" : "Full screen";
  map.full.setAttribute("aria-label", label);
  map.full.setAttribute("title", label);
  map.full.setAttribute("aria-pressed", String(on));
  // Corners pointing out, or back in.
  const d = on ? "M7 3v4H3M13 3v4h4M17 13h-4v4M3 13h4v4" : "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4";
  const icon = svg("svg", { width: 20, height: 20, viewBox: "0 0 20 20", "aria-hidden": "true" });
  icon.append(svg("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 1.75, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  map.full.replaceChildren(icon);
  drawMapSoon();
}

// Two pointers' middle and how far apart they are, or null for fewer.
/** @param {HouseMap["pointers"]} pointers @returns {Fingers | null} */
function fingers(pointers) {
  const [a, b] = [...pointers.values()];
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) } : null;
}

function renderMapViews() {
  state.map.views.replaceChildren(...MAP_VIEWS.map(({ id, label }) => {
    const button = el("button", { type: "button", "aria-pressed": String(id === state.mapView) }, label);
    button.addEventListener("click", () => {
      state.mapView = id;
      try {
        localStorage.setItem("house-monitor-map-view", id);
      } catch {}
      renderMapViews();
      drawMap();
    });
    return button;
  }));
}

// The scale, coldest to warmest: the gradient the rooms are colored from
// (drawn by the stylesheet), with temperatures below it.
function scaleLegend() {
  const [low, high] = [TEMP_STOPS[0], /** @type {number} */ (TEMP_STOPS.at(-1))];
  const ticks = TEMP_TICKS.map((t) => el("span", { style: `left: ${((t - low) / (high - low)) * 100}%` }, String(t)));
  return el(
    "div",
    { class: "scale" },
    el("span", { class: "end" }, "Colder"),
    el("div", { class: "bar" }, el("div", { class: "gradient" }), el("div", { class: "ticks" }, ...ticks)),
    el("span", { class: "end" }, "Warmer"),
  );
}

// A reading's color on the scale, from its value as shown, to a tenth: a
// blend of the two nearest stops in OKLab, as the legend's gradient blends
// them. With it, the ink with more APCA contrast on it, for its label.
/** @param {Reading} reading */
function tempColor(reading) {
  const stops = (state.tempStops ??= TEMP_STOPS.map((_, i) => {
    return oklab(getComputedStyle(document.documentElement).getPropertyValue(`--temp-${i}`).trim());
  }));
  const f = Math.round(fahrenheit(reading.temperature_c) * 10) / 10;
  const at = Math.min(Math.max((f - TEMP_STOPS[0]) / (TEMP_STOPS[1] - TEMP_STOPS[0]), 0), stops.length - 1);
  const i = Math.min(Math.floor(at), stops.length - 2);
  const rgb = srgb(stops[i].map((v, k) => v + (stops[i + 1][k] - v) * (at - i)));
  const [ink] = Object.entries(INKS).sort(([, a], [, b]) => Math.abs(apca(b, rgb)) - Math.abs(apca(a, rgb)))[0];
  return { fill: `#${rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("")}`, ink };
}

/** @template {string | null} E @param {Room} sensor @param {E} empty @returns {string | E} */
function roomFill(sensor, empty) {
  return sensor.reading ? tempColor(sensor.reading).fill : empty;
}

// From "#rrggbb" to OKLab [L, a, b] (Björn Ottosson's matrices).
/** @param {string} hex */
function oklab(hex) {
  /** @param {number} c */
  const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const [l, m, s] = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// From OKLab back to sRGB, each channel from 0 to 1.
/** @param {number[]} lab */
function srgb([L, a, b]) {
  const [l, m, s] = [
    L + 0.3963377774 * a + 0.2158037573 * b,
    L - 0.1055613458 * a - 0.0638541728 * b,
    L - 0.0894841775 * a - 1.291485548 * b,
  ].map((v) => v ** 3);
  /** @param {number} c */
  const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, gamma(c))));
}

// APCA 0.0.98G lightness contrast (Lc) of text on a background, both sRGB
// from 0 to 1. Negative means light text on a dark background.
/** @param {number[]} text @param {number[]} background */
function apca(text, background) {
  /** @param {number[]} rgb */
  const y = ([r, g, b]) => {
    const v = 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
    return v >= 0.022 ? v : v + (0.022 - v) ** 1.414;
  };
  const [t, bg] = [y(text), y(background)];
  if (Math.abs(bg - t) < 0.0005) return 0;
  const c = 1.14 * (bg > t ? bg ** 0.56 - t ** 0.57 : bg ** 0.65 - t ** 0.62);
  return Math.abs(c) < 0.1 ? 0 : (c - Math.sign(c) * 0.027) * 100;
}

/** @param {Reading} reading */
function isStale(reading) {
  return Date.now() / 1000 - reading.ts > STALE_AFTER;
}

// The sensors in the house, as opposed to outside.
function indoors() {
  return state.sensors.filter((s) => !s.outside && !s.beside);
}

// Each room's boxes in the house, in feet, one per piece of its plan, then
// each area's (with no sensor). Unless every room has a plan, each floor's
// rooms go in a row instead, with the floors stacked in house order, and areas
// are left out.
/** @returns {HouseBox[]} */
function houseBoxes() {
  /**
   * @type {(place: Room | Area, sensor: Room | null) =>
   *   (plan: Omit<HouseBox, "place" | "sensor" | "name" | "floor">) => HouseBox}
   */
  const box = (place, sensor) => (plan) => ({ place, sensor, name: place.name, floor: place.floor, ...plan });
  const rooms = indoors();
  if (rooms.every((s) => s.plan)) {
    return [
      ...rooms.flatMap((s) => [/** @type {Plans} */ (s.plan)].flat().map(box(s, s))), // every room has one
      ...state.areas.flatMap((a) => [a.plan].flat().map(box(a, null))),
    ];
  }
  const floors = [...new Set(rooms.map((s) => s.floor))];
  /** @type {Record<string, number>} */
  const placed = {};
  return rooms.map((sensor) => {
    const k = (placed[sensor.floor] = (placed[sensor.floor] ?? -1) + 1);
    const elevation = (floors.length - 1 - floors.indexOf(sensor.floor)) * (ROOM_HEIGHT + 1);
    return box(sensor, sensor)({ x: k * 14, y: 0, width: 14, depth: 14, elevation, height: ROOM_HEIGHT });
  });
}

// The levels, highest first, each at its highest floor's elevation, as the
// detailed view has them: a place's floor is its first box's, and a garage a
// step down is on the main floor's level.
/** @param {HouseBox[]} boxes @returns {[string, number][]} */
function boxLevels(boxes) {
  /** @type {Map<Room | Area, HouseBox>} */
  const first = new Map();
  for (const r of boxes) if (!first.has(r.place)) first.set(r.place, r);
  /** @type {Map<string, number>} */
  const levels = new Map();
  for (const r of first.values()) levels.set(r.floor, Math.max(levels.get(r.floor) ?? -Infinity, r.elevation));
  return [...levels].sort((a, b) => b[1] - a[1]);
}

// The boxes cut away to a level, as the detailed view cuts the house: the
// places on the levels above come off, and each box left stops MODEL_CUT ft
// above its floor, a sloped ceiling sloping down from there to its low wall if
// that's lower, but for one under a box still shown, as a lower level under an
// upper one, which stands whole up to it. "outside", the whole house.
/** @param {HouseBox[]} boxes @param {string} cut @returns {HouseBox[]} */
function cutBoxes(boxes, cut) {
  const level = boxLevels(boxes).find(([floor]) => floor === cut)?.[1];
  if (level == null) return boxes;
  /** @type {Map<Room | Area, number>} */
  const floors = new Map();
  for (const r of boxes) if (!floors.has(r.place)) floors.set(r.place, r.elevation);
  const shown = boxes.filter((r) => /** @type {number} */ (floors.get(r.place)) <= level + 1e-6);
  return shown.map((r) => {
    const [top, cap] = [r.elevation + r.height, r.elevation + MODEL_CUT];
    const under = shown.some((o) => o.place !== r.place && o.elevation >= top - 1e-6
      && o.x < r.x + r.width - 1e-6 && r.x < o.x + o.width - 1e-6 && o.y < r.y + r.depth - 1e-6 && r.y < o.y + o.depth - 1e-6);
    if (under || top <= cap) return r;
    const low = r.height - (r.drop?.[1] ?? 0); // the ceiling's height at its low wall
    /** @type {Plan["drop"]} */
    const drop = r.drop && low < MODEL_CUT ? [r.drop[0], MODEL_CUT - low] : null;
    return { ...r, height: MODEL_CUT, drop };
  });
}

// For the 3D view, each area that's part of a room, as a closet or half bath
// off it (Area.part_of), as more boxes of that room: one shape with it,
// colored by its reading, and labeled, focused and stepped to as it is.
/** @param {HouseBox[]} boxes @returns {HouseBox[]} */
function joinParts(boxes) {
  const rooms = new Map(indoors().map((s) => [s.name, s]));
  return boxes.map((r) => {
    const room = r.sensor ? null : rooms.get(/** @type {Area} */ (r.place).part_of ?? ""); // none from an older house
    return room ? { ...r, place: room, sensor: room, name: room.name, floor: room.floor } : r;
  });
}

// The outline of boxes from above, grown by d, as loops of [x, y] corners:
// the edges between covered and uncovered cells of the grid their sides
// make, each loop going clockwise on screen.
/** @param {Rect[]} boxes @param {number} [d] */
function unionOutline(boxes, d = 0) {
  const rects = boxes.map((r) => [r.x - d, r.y - d, r.x + r.width + d, r.y + r.depth + d]);
  const xs = [...new Set(rects.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b);
  const ys = [...new Set(rects.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
  /** @param {number} i @param {number} j */
  const covered = (i, j) => {
    const [x, y] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2]; // NaN, so uncovered, off the grid
    return rects.some(([x0, y0, x1, y1]) => x0 < x && x < x1 && y0 < y && y < y1);
  };
  /** @type {Map<string, number[][]>} */
  const edges = new Map(); // from each grid corner, the outline edges leaving it
  /** @param {number[]} from @param {number[]} to */
  const edge = (from, to) => edges.set(from.join(), [...(edges.get(from.join()) ?? []), to]);
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      if (!covered(i, j)) continue;
      if (!covered(i, j - 1)) edge([i, j], [i + 1, j]);
      if (!covered(i + 1, j)) edge([i + 1, j], [i + 1, j + 1]);
      if (!covered(i, j + 1)) edge([i + 1, j + 1], [i, j + 1]);
      if (!covered(i - 1, j)) edge([i, j + 1], [i, j]);
    }
  }
  // Every corner an edge leads to has one leaving it, as each loop closes.
  const loops = [];
  for (const start of edges.keys()) {
    const loop = [];
    for (let at = start; /** @type {number[][]} */ (edges.get(at)).length; ) {
      const [i, j] = at.split(",").map(Number);
      loop.push([xs[i], ys[j]]);
      at = /** @type {number[]} */ (/** @type {number[][]} */ (edges.get(at)).pop()).join();
    }
    if (loop.length) loops.push(loop);
  }
  return loops;
}

let mapPending = false;

function drawMapSoon() {
  if (mapPending) return;
  mapPending = true;
  requestAnimationFrame(() => {
    mapPending = false;
    drawMap();
  });
}

function drawMap() {
  const map = state.map;
  const width = map.plot.clientWidth;
  if (!width || !state.sensors.length) return;
  // Full screen, each view fills the height its plot has; else it takes the height it needs at this width.
  const fill = state.mapFull && map.plot.clientHeight > 120 ? map.plot.clientHeight : null;
  const view = state.mapView;
  const model = view === "model";
  map.figure.classList.toggle("is-model", model);
  map.turns.hidden = map.cuts.hidden = view === "plan";
  map.list.hidden = map.coverage.hidden = !model;
  map.svg.style.display = model ? "none" : "";
  if (model) {
    map.layout = drawModel(width, fill);
    // drawModel has built the scene.
    const scene = /** @type {Scene | NoScene} */ (state.modelScene);
    const reach = modelDrips(scene) ? "how many sprinkler heads and drip lines reach them" : "how many sprinkler heads reach them";
    const by = state.modelCoverageBy === "water" ? "how much water the sprinklers put on them in an hour of each zone" : reach;
    const coverage = modelCoverageShown(scene) ? ` The lawn and beds are shaded by ${by}, as the key below says.` : "";
    const proposal = modelProposal();
    const shown = proposal ? ` It shows ${proposal.name}, a change being thought about, in place of things as they are.` : "";
    map.canvas.setAttribute("aria-label", "The house in 3D with its doors, windows, vents, appliances, closets, roof and yard. "
      + `Arrow keys step through its parts, and with shift turn and tilt it; plus and minus zoom it; the list below the map names each one.${shown}${coverage}`);
  } else {
    map.canvas.style.display = "none";
    map.note.hidden = true;
    map.svg.replaceChildren();
    // The 3D view has the detailed view's levels, but none of its other choices.
    for (const row of /** @type {NodeListOf<HTMLElement>} */ (map.cuts.querySelectorAll(".tree-options, .proposals"))) row.hidden = true;
    const cut = view === "3d" ? renderModelLevels(boxLevels(houseBoxes())) : "outside";
    map.svg.setAttribute("aria-label", `House map${view === "3d" ? " in 3D" : ""}${cut === "outside" ? "" : `, cut away to the ${cut} level`}, `
      + `each room colored by its temperature. Arrow keys step through the rooms${view === "3d" ? ", and with shift turn and tilt it" : ""}; `
      + "the room cards above list every reading.");
    map.layout = view === "3d" ? draw3d(map.svg, width, fill, cut) : drawPlan(map.svg, width, fill);
    map.svg.setAttribute("viewBox", `0 0 ${width} ${map.layout.height}`);
    map.svg.setAttribute("height", String(map.layout.height));
  }
  renderOutside();
  drawMapFocus();
}

// Readings from outside, which have no room to color: in the map's top-right
// corner, in every view, with the swatch of their temperature on the scale
// but in the detailed view, which has no temperature colors. The floor plan
// and 3D view's background takes that color too, faded into the surface, so
// the rooms, at full strength, and the labels on it stand out.
function renderOutside() {
  const weather = state.mapView !== "model" && state.sensors.find((s) => s.outside && !s.beside && s.reading);
  state.map.svg.style.background = weather
    ? `color-mix(in oklab, ${tempColor(/** @type {Reading} */ (weather.reading)).fill} 30%, var(--surface))`
    : "";
  state.map.outside.replaceChildren(...state.sensors.filter((s) => s.outside && !s.beside).map((sensor) => {
    const reading = sensor.reading;
    return el(
      "div",
      {},
      el("span", { class: "swatch", style: `background: ${roomFill(sensor, "transparent")}`, "aria-hidden": "true" }),
      sensor.name,
      el("strong", {}, reading ? `${fahrenheit(reading.temperature_c).toFixed(1)}°F` : "–"),
      reading?.humidity != null ? `${Math.round(reading.humidity)}%` : "",
      reading && isStale(reading) ? el("span", { class: "chip-stale", title: "No recent reading" }, "⚠") : "",
    );
  }));
}

// The focused room's outline and readout. Drawn apart from the rooms, so
// focusing one (a tap included) leaves the elements under the pointer alone.
function drawMapFocus() {
  const { focus, outlines, highlight } = /** @type {MapLayout} */ (state.map.layout); // once drawn
  if (highlight) {
    highlight(state.mapFocus); // the detailed view, which draws the focused part lit up
    renderMapTooltip();
    return;
  }
  focus.replaceChildren(...(state.mapFocus === null ? [] : outlines[state.mapFocus] ?? []).map(/** @param {string} points */ (points) => svg("polygon", {
    points,
    fill: "none",
    stroke: "var(--text-primary)",
    "stroke-width": 2,
    "stroke-linejoin": "round",
  })));
  renderMapTooltip();
}

// One plan per floor, side by side when they fit, all at the same scale,
// inset from the edges of the map's background.
/** @param {SVGSVGElement} root @param {number} width @param {number | null} [fill] @returns {RoomsLayout} */
function drawPlan(root, width, fill = null) {
  const boxes = houseBoxes();
  const house = extent(boxes);
  const floors = [...new Set(boxes.map((r) => r.floor))];
  const [gap, head, pad] = [24, 24, 12];
  // The floors in columns, as many as fit at 240 px or more each, each no taller than 300 px; or filling a height,
  // in however many columns show them largest, each centered in its place.
  /** @param {number} columns */
  const layout = (columns) => {
    const rows = Math.ceil(floors.length / columns);
    const cell = (width - 2 * pad - gap * (columns - 1)) / columns;
    const tall = fill ? (fill - 2 * pad - rows * head - (rows - 1) * gap) / rows : 300;
    return { columns, rows, cell, scale: Math.max(0, Math.min(cell / house.width, tall / house.depth)) };
  };
  const { columns, rows, cell, scale } = fill
    ? floors.map((_, i) => layout(i + 1)).reduce((best, next) => (next.scale > best.scale ? next : best))
    : layout(Math.max(1, Math.min(floors.length, Math.floor((width - 2 * pad + gap) / (240 + gap)))));
  const needed = 2 * pad + rows * (head + house.depth * scale) + (rows - 1) * gap;
  const height = fill ?? needed;
  const [inset, drop] = fill ? [(cell - house.width * scale) / 2, (fill - needed) / 2] : [0, 0];
  /** @type {[Record<string, MapRect>, Record<string, string[]>]} */
  const [anchors, outlines] = [{}, {}];

  floors.forEach((floor, f) => {
    const left = pad + (f % columns) * (cell + gap) + inset;
    const top = pad + Math.floor(f / columns) * (head + house.depth * scale + gap) + head + drop;
    /** @param {HouseBox} r @returns {MapRect} */
    const place = (r) => ({
      x: left + (r.x - house.x) * scale,
      y: top + (r.y - house.y) * scale,
      width: r.width * scale,
      height: r.depth * scale,
    });
    const title = svg("text", { x: left, y: top - 8, class: "map-floor" });
    title.textContent = `${floor} level`;
    // The whole house's outline, so each plan shows where its floor sits:
    // every room's edge, filled over so only the outside edge shows.
    const outline = svg("g", { "aria-hidden": "true" });
    /** @param {MapRect} box @param {number} d */
    const grow = (box, d) => ({ x: box.x - d, y: box.y - d, width: box.width + 2 * d, height: box.height + 2 * d });
    for (const r of boxes) outline.append(svg("rect", { ...grow(place(r), 0.5), fill: "none", stroke: "var(--axis)", "stroke-width": 2 }));
    for (const r of boxes) outline.append(svg("rect", { ...grow(place(r), 0.5), fill: "var(--surface)" }));
    root.append(title, outline);

    // The areas, then the rooms. A room's pieces are filled a little past
    // their edges, so no seam shows between them, and each room or area is
    // walled as one shape and labeled in its largest piece.
    /** @param {number[]} point */
    const corner = ([x, y]) => `${left + (x - house.x) * scale},${top + (y - house.y) * scale}`;
    /** @param {HouseBox[]} pieces @param {number} [d] */
    const shape = (pieces, d = 0) => unionOutline(pieces, d / scale).map((loop) => loop.map(corner).join(" "));
    const onFloor = boxes.filter((r) => r.floor === floor);
    for (const p of new Set([...onFloor.filter((r) => !r.sensor), ...onFloor.filter((r) => r.sensor)].map((r) => r.place))) {
      const pieces = onFloor.filter((r) => r.place === p);
      const sensor = pieces[0].sensor;
      const box = place(pieces.reduce((a, b) => (b.width * b.depth > a.width * a.depth ? b : a)));
      const group = svg("g", sensor ? { "data-sensor": sensor.id } : {});
      if (sensor) group.append(...pieces.map((r) => svg("rect", { ...grow(place(r), 0.5), fill: roomFill(sensor, "var(--surface)") })));
      group.append(...shape(pieces).map((points) => svg("polygon", { points, fill: "none", stroke: "var(--wall)", "stroke-width": 1 })));
      root.append(group);
      if (!sensor) {
        areaLabel(root, p.name, [box.x + box.width / 2, box.y + box.height / 2], box.width - 8);
        continue;
      }
      roomLabel(group, sensor, box);
      anchors[sensor.id] = box;
      outlines[sensor.id] = shape(pieces, 2);
    }
  });
  const focus = svg("g", { "pointer-events": "none" });
  root.append(focus);
  return { height, anchors, outlines, focus };
}

// The room's name, temperature and humidity, as many as fit inside it.
/** @param {SVGGElement} group @param {Room} sensor @param {MapRect} box */
function roomLabel(group, sensor, box) {
  const reading = sensor.reading;
  const room = box.width - 8;
  const name = sensor.name + (reading && isStale(reading) ? " ⚠" : "");
  const lines = [
    ...nameLines(group, name, room).map((text) => ({ kind: "name", text, size: 12, weight: 600 })),
    { kind: "value", text: reading ? `${fahrenheit(reading.temperature_c).toFixed(1)}°` : "–", size: 20, weight: 600 },
    { kind: "humidity", text: reading?.humidity != null ? `${Math.round(reading.humidity)}%` : "", size: 12, weight: 400 },
  ];
  /** @param {{size: number}} line */
  const lead = (line) => Math.round(line.size * 1.3);
  /** @param {{size: number}[]} shown */
  const total = (shown) => shown.reduce((sum, line) => sum + lead(line), 0);
  let shown = lines.filter((line) => line.text);
  /** @param {unknown[]} shown */
  const padding = (shown) => (shown.length > 1 ? 12 : 4); // a line alone can sit closer to the walls
  for (const kind of ["humidity", "name", "value"]) {
    if (total(shown) + padding(shown) <= box.height) break;
    shown = shown.filter((line) => line.kind !== kind); // humidity goes first, then the name
  }
  const ink = reading ? tempColor(reading).ink : "var(--text-secondary)";
  let y = box.y + (box.height - total(shown)) / 2;
  for (const line of shown) {
    const text = svg("text", {
      x: box.x + box.width / 2,
      y: y + lead(line) / 2,
      dy: "0.35em",
      "text-anchor": "middle",
      fill: ink,
      "font-size": line.size,
      "font-weight": line.weight,
    });
    text.textContent = line.text;
    group.append(text);
    // A name shrinks a size or two to fit a narrow room; past that, the readout still has it.
    for (let size = line.size; text.getComputedTextLength() > room; size--) {
      if (line.kind === "value" || size <= 10) {
        text.remove();
        break;
      }
      text.setAttribute("font-size", String(size - 1));
    }
    y += lead(line);
  }
}

// A room's name on one line if it fits, shrunk as far as 10px. Or else on
// two lines, broken between words where the wider half is narrowest, if both
// halves fit, shrunk as far too; roomLabel shrinks each line only as it needs.
/** @param {SVGGElement} group @param {string} name @param {number} room */
function nameLines(group, name, room) {
  /** @param {string} text @param {number} [size] */
  const width = (text, size = 12) => {
    const node = svg("text", { "font-size": size, "font-weight": 600 });
    node.textContent = text;
    group.append(node);
    const length = node.getComputedTextLength();
    node.remove();
    return length;
  };
  if (width(name, 10) <= room) return [name];
  const words = name.split(" ");
  const [best] = words.slice(1)
    .map((_, k) => [words.slice(0, k + 1).join(" "), words.slice(k + 1).join(" ")])
    .map((halves) => /** @type {[string[], number]} */ ([halves, Math.max(...halves.map((half) => width(half, 10)))]))
    .sort((a, b) => a[1] - b[1]);
  return best && best[1] <= room ? best[0] : [name];
}

// The house seen from any direction, each room a box: turned by
// state.mapAngle, and tilted by state.mapTilt from straight below to straight
// above, whole or cut away to a level (cutBoxes), placed and sized as the
// whole house either way, so a cut doesn't move it.
/**
 * @param {SVGSVGElement} root @param {number} width @param {number | null} [fill] @param {string} [cut]
 * @returns {RoomsLayout}
 */
function draw3d(root, width, fill = null, cut = "outside") {
  const all = joinParts(houseBoxes());
  const house = extent(all);
  const boxes = cutBoxes(all, cut);
  const [cx, cy, cz] = [house.x + house.width / 2, house.y + house.depth / 2, (house.low + house.high) / 2];
  const [turn, tilt] = [state.mapAngle, state.mapTilt].map((degrees) => (degrees * Math.PI) / 180);
  const toward = [Math.sin(turn), Math.cos(turn)]; // the viewer's direction across the plan
  const [cosTilt, sinTilt] = [Math.cos(tilt), Math.sin(tilt)];
  const view = [toward[0] * cosTilt, toward[1] * cosTilt, sinTilt]; // from the house toward the viewer
  // Sized to the house's bounding sphere, so turning or tilting it neither
  // zooms it nor changes the map's height and moves the page; full screen, as
  // large as fits the height to fill.
  const radius = Math.hypot(house.width, house.depth, house.high - house.low) / 2;
  const pad = 22;
  const scale = Math.min(width - 2 * pad, fill ? fill - 2 * pad : 480) / (2 * radius);
  const height = fill ?? Math.ceil(2 * radius * scale + 2 * pad);
  const [ox, oy] = [width / 2, height / 2];
  /** @type {Project} */
  const project = (x, y, z) => {
    const [dx, dy, dz] = [x - cx, y - cy, z - cz];
    const across = dx * toward[1] - dy * toward[0];
    const near = dx * toward[0] + dy * toward[1];
    return [ox + across * scale, oy + (near * sinTilt - dz * cosTilt) * scale];
  };

  const order = paintOrder(boxes, view);
  const faces = new Map(order.map((r) => [r, boxFaces(r, project, view, boxes.filter((o) => o.place === r.place && o !== r))]));
  /** @param {Spot[]} points */
  const pointList = (points) => points.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");
  /** @param {Spot[][]} edges */
  const edgePath = (edges) => edges.map((e) => `M${pointList(e).replace(" ", "L")}`).join("");
  for (const r of order) {
    const group = svg("g", r.sensor ? { "data-sensor": r.sensor.id } : {});
    const fill = r.sensor && roomFill(r.sensor, null);
    for (const face of /** @type {Face[]} */ (faces.get(r))) {
      const polygon = svg("polygon", { points: pointList(face.points), "stroke-linejoin": "round" });
      // Its edges apart from it, as those it shares with another of its place's boxes aren't drawn.
      const edges = svg("path", { d: edgePath(face.edges), fill: "none", "stroke-linecap": "round" });
      if (fill) {
        // Walls are shaded darker the more they turn away to the right. Stroked in their own color as wide as the
        // edges, so where two of a place's faces meet with no edge drawn between them, they leave no seam, nor any of
        // an edge of a face they hide on the line; elsewhere, the faces' own edges are drawn over it.
        const color = face.shade ? `color-mix(in oklab, ${fill} ${100 - face.shade}%, black)` : fill;
        polygon.style.fill = polygon.style.stroke = color;
        polygon.setAttribute("stroke-width", "1.5");
        edges.setAttribute("stroke", "var(--surface)");
        edges.setAttribute("stroke-width", "1.5");
      } else {
        // No sensor, or no reading yet: an empty frame, not a color on the scale.
        polygon.setAttribute("fill", "none");
        polygon.setAttribute("pointer-events", "visible");
        edges.setAttribute("stroke", "var(--wall)");
      }
      group.append(polygon, edges);
    }
    root.append(group);
  }
  // The focus outline goes over every room, so a hidden room shows through, but under the labels: the edges drawn.
  const focus = svg("g", { "pointer-events": "none" });
  root.append(focus);
  /** @type {Record<string, string[]>} */
  const outlines = {};
  for (const r of order.filter((r) => r.sensor)) (outlines[/** @type {Room} */ (r.sensor).id] ??= [])
    .push(.../** @type {Face[]} */ (faces.get(r)).flatMap((face) => face.edges.map(pointList)));

  // Each label goes on the first part of the room nothing in front hides: the
  // middle of a top, then of the wall facing the viewer most, then nearer
  // their edges. A room hidden from this angle gets no label.
  /** @type {Map<Room | Area, [HouseBox, {facing: number, at: Spot}[], Spot]>} */
  const candidates = new Map(); // for each room or area: [its first box, [{facing, at}], its top's middle]
  order.forEach((r, k) => {
    const hiding = order.slice(k + 1).flatMap((other) => /** @type {Face[]} */ (faces.get(other)).map((face) => face.points));
    // A box may show no face, as one in a place in pieces seen level from where another of its boxes stands.
    const z = state.mapTilt < 0 ? r.elevation : ceilingOf(r)(r.x + r.width / 2, r.y + r.depth / 2);
    const entry = candidates.get(r.place) ?? [r, [], project(r.x + r.width / 2, r.y + r.depth / 2, z)];
    entry[1].push(.../** @type {Face[]} */ (faces.get(r))
      .flatMap((face) => LABEL_SPOTS.map(([u, v]) => ({ facing: face.facing, at: along(face.points, u, v) })))
      .filter(({ at }) => !hiding.some((polygon) => inside(at, polygon))));
    candidates.set(r.place, entry);
  });
  /** @type {LabelSpots[]} */
  const spots = [...candidates.values()].map(([r, visible, top]) => [r, visible.sort((a, b) => b.facing - a.facing).map(({ at }) => at), top]);
  const rooms = order.filter((r) => r.sensor).flatMap((r) => /** @type {Face[]} */ (faces.get(r)).map((face) => face.points));
  // Compact, every room gets an anchor, so none is null.
  const anchors = placeChips(root, spots, rooms, false)
    ?? /** @type {Record<string, MapRect>} */ (placeChips(root, spots.reverse(), rooms, true));
  const keys = indoors().map((s) => s.id).filter((id) => boxes.some((r) => r.sensor?.id === id)); // a cut's rooms
  return { height, anchors, outlines, focus, keys };
}

// Full labels if none collide. Otherwise just temperatures, front rooms first,
// leaving out any that still collide: the readout and room cards have them.
// Area names go last, only beside full labels, at the first of their visible
// spots clear of the rooms and the other labels.
/**
 * @param {SVGSVGElement} root @param {LabelSpots[]} spots @param {Spot[][]} rooms @param {boolean} compact
 * @returns {Record<string, MapRect> | null}
 */
function placeChips(root, spots, rooms, compact) {
  const layer = svg("g");
  root.append(layer);
  /** @type {[Record<string, MapRect>, MapRect[]]} */
  const [anchors, placed] = [{}, []];
  /** @param {MapRect} a @param {MapRect} b */
  const apart = (a, b) => a.x + a.width + 4 <= b.x || b.x + b.width + 4 <= a.x
    || a.y + a.height + 4 <= b.y || b.y + b.height + 4 <= a.y;
  for (const [{ sensor }, [spot], top] of /** @type {RoomSpots[]} */ (spots.filter(([r]) => r.sensor))) {
    /** @param {Spot} p @returns {MapRect} */
    const point = (p) => ({ x: p[0] - 1, y: p[1] - 1, width: 2, height: 2 });
    if (!spot) {
      anchors[sensor.id] = point(top); // the readout still points at it
      continue;
    }
    const [chip, box] = roomChip(layer, sensor, spot, compact);
    if (placed.every((other) => apart(box, other))) {
      placed.push(box);
      anchors[sensor.id] = box;
    } else if (compact) {
      chip.remove();
      anchors[sensor.id] = point(spot);
    } else {
      layer.remove();
      return null;
    }
  }
  /** @param {MapRect} box */
  const clear = (box) => [0, 0.5, 1].every((u) => [0, 0.5, 1].every((v) => {
    return !rooms.some((polygon) => inside([box.x + u * box.width, box.y + v * box.height], polygon));
  }));
  for (const [area, visible] of compact ? [] : spots.filter(([r]) => !r.sensor)) {
    if (!visible.length) continue;
    const [label, box] = /** @type {[SVGTextElement, MapRect]} */ (areaLabel(layer, area.name, [0, 0])); // with room to spare
    /** @param {Spot} point */
    const at = ([x, y]) => ({ ...box, x: box.x + x, y: box.y + y });
    const spot = visible.find((p) => clear(at(p)) && placed.every((other) => apart(at(p), other)));
    if (!spot) {
      label.remove();
      continue;
    }
    label.setAttribute("x", String(spot[0]));
    label.setAttribute("y", String(spot[1]));
    placed.push(at(spot));
  }
  return anchors;
}

// The name of a part of the house with no sensor, in muted text; none if it won't fit.
/**
 * @param {SVGElement} root @param {string} name @param {Spot} at @param {number} [room]
 * @returns {[SVGTextElement, MapRect] | [null, null]}
 */
function areaLabel(root, name, [x, y], room = Infinity) {
  const text = svg("text", { x, y, dy: "0.35em", "text-anchor": "middle", class: "area-name" });
  text.textContent = name;
  root.append(text);
  const width = text.getComputedTextLength();
  if (width > room) {
    text.remove();
    return [null, null];
  }
  return [text, { x: x - width / 2 - 2, y: y - 8, width: width + 4, height: 16 }];
}

// Back to front. Each axis that separates two boxes says which is nearer: the
// one on the viewer's side along it, so the higher one from above and the
// lower from below. If two axes disagree, the boxes can't overlap on screen,
// so their order doesn't matter, and ordering them anyway could make a cycle.
/** @param {HouseBox[]} boxes @param {number[]} view */
function paintOrder(boxes, view) {
  /** @param {HouseBox} a @param {HouseBox} b */
  const behind = (a, b) => {
    /** @type {boolean[]} */
    const votes = [];
    /** @param {number} lo1 @param {number} hi1 @param {number} lo2 @param {number} hi2 @param {number} viewer */
    const axis = (lo1, hi1, lo2, hi2, viewer) => {
      if (viewer && hi1 <= lo2) votes.push(viewer > 0);
      else if (viewer && hi2 <= lo1) votes.push(viewer < 0);
    };
    axis(a.x, a.x + a.width, b.x, b.x + b.width, view[0]);
    axis(a.y, a.y + a.depth, b.y, b.y + b.depth, view[1]);
    axis(a.elevation, a.elevation + a.height, b.elevation, b.elevation + b.height, view[2]);
    return votes.length > 0 && votes.every((v) => v);
  };
  const left = [...boxes];
  const order = [];
  while (left.length) {
    const k = left.findIndex((a) => left.every((b) => b === a || !behind(b, a)));
    order.push(...left.splice(Math.max(k, 0), 1)); // k is -1 only for a cycle, which simple plans don't make
  }
  return order;
}

// The faces of a room's box the viewer can see: the walls facing them, and
// its top from above or its floor from below. A ceiling with a drop slopes
// down to that wall, from its full height at the wall across from it. A place
// in pieces looks like one: a wall another of its boxes stands against, floor
// to ceiling, is inside it, so it's left out, and an edge where a face runs on
// into one of another of its boxes in the same plane isn't drawn, as where
// two tops meet at one height or two walls in line meet end to end.
/** @param {HouseBox} r @param {Project} project @param {number[]} view @param {HouseBox[]} [group] its place's other boxes */
function boxFaces(r, project, view, group = []) {
  const [x0, x1, y0, y1] = [r.x, r.x + r.width, r.y, r.y + r.depth];
  const z0 = r.elevation;
  const z1 = ceilingOf(r);
  const [fallX, fallY] = [z1(x0, y0) - z1(x0 + 1, y0), z1(x0, y0) - z1(x0, y0 + 1)]; // per foot
  /** @param {number} a @param {number} b */
  const level = (a, b) => Math.abs(a - b) < 1e-6;
  // Each side by its outward normal: the line it's on, the axis it runs along, and its corners as a wall's go.
  const sides = [
    { normal: [0, -1], ends: [[x1, y0], [x0, y0]] },
    { normal: [1, 0], ends: [[x1, y1], [x1, y0]] },
    { normal: [0, 1], ends: [[x0, y1], [x1, y1]] },
    { normal: [-1, 0], ends: [[x0, y0], [x0, y1]] },
  ].map(({ normal, ends: [a, b] }) => {
    const axis = normal[0] ? 1 : 0; // the side runs along y, or x
    /** @param {number} u @returns {[number, number]} a point on the side's line */
    const at = (u) => (axis ? [a[0], u] : [u, a[1]]);
    return { normal, a, b, axis, at, line: a[1 - axis], lo: Math.min(a[axis], b[axis]), hi: Math.max(a[axis], b[axis]) };
  });
  /** @param {HouseBox} o @param {number[]} normal @returns {number} the line o's side facing that way is on */
  const sideOf = (o, [nx, ny]) => (nx ? (nx > 0 ? o.x + o.width : o.x) : ny > 0 ? o.y + o.depth : o.y);
  /**
   * The stretches of a side another of the boxes touches across it, where `same` holds at both ends.
   * @param {(typeof sides)[number]} side @param {(o: HouseBox, x: number, y: number) => boolean} same
   * @returns {[number, number][]}
   */
  const shared = (side, same) => group.flatMap((o) => {
    if (!level(sideOf(o, side.normal.map((n) => -n)), side.line)) return [];
    const [s, e] = [Math.max(side.lo, side.axis ? o.y : o.x), Math.min(side.hi, side.axis ? o.y + o.depth : o.x + o.width)];
    return e - s > 1e-6 && same(o, ...side.at(s)) && same(o, ...side.at(e)) ? [/** @type {[number, number]} */ ([s, e])] : [];
  });
  /**
   * Whether the side, at u, an end of it, runs on into the same side of another of the boxes, in line with it, where
   * `same` holds, as opposed to turning a corner or meeting one standing against it.
   * @param {(typeof sides)[number]} side @param {number} u @param {(o: HouseBox, x: number, y: number) => boolean} same
   */
  const runsOn = (side, u, same) => (level(u, side.lo) || level(u, side.hi)) && group.some((o) => level(sideOf(o, side.normal), side.line)
    && (level(side.axis ? o.y : o.x, u) || level(side.axis ? o.y + o.depth : o.x + o.width, u)) && same(o, ...side.at(u)));
  /** @type {(o: HouseBox, x: number, y: number) => boolean} its floor and ceiling where it meets o */
  const wall = (o, x, y) => level(o.elevation, z0) && level(ceilingOf(o)(x, y), z1(x, y));
  /** @type {Face[]} */
  const faces = [];
  const across = Math.hypot(view[0], view[1]) || 1;
  for (const side of sides) {
    const [nx, ny] = side.normal;
    const facing = nx * view[0] + ny * view[1];
    if (facing <= 1e-6) continue;
    const right = (nx * view[1] - ny * view[0]) / across; // -1 faces left, 1 faces right
    // Inside where another of the boxes stands against it from below its floor to above its ceiling.
    const inside = shared(side, (o, x, y) => o.elevation <= z0 + 1e-6 && ceilingOf(o)(x, y) >= z1(x, y) - 1e-6);
    const forward = side.a[side.axis] < side.b[side.axis]; // the wall's corners go up its axis
    for (const [s, e] of uncovered(side.lo, side.hi, inside)) {
      const [ua, ub] = forward ? [s, e] : [e, s];
      const [[ax, ay], [bx, by]] = [side.at(ua), side.at(ub)];
      const corners = [project(ax, ay, z0), project(bx, by, z0), project(bx, by, z1(bx, by)), project(ax, ay, z1(ax, ay))];
      // Where it runs on into another box's wall in line with it, its end isn't drawn, and its foot and top run on
      // into that wall's.
      const [onA, onB] = [runsOn(side, ua, wall), runsOn(side, ub, wall)];
      const edges = [edgeLine(corners[0], corners[1], onA, onB), edgeLine(corners[2], corners[3], onB, onA)];
      if (!onB) edges.push([corners[1], corners[2]]);
      if (!onA) edges.push([corners[3], corners[0]]);
      faces.push({
        points: corners,
        center: [(ax + bx) / 2, (ay + by) / 2, (z0 + z1((ax + bx) / 2, (ay + by) / 2)) / 2],
        facing,
        shade: Math.round(8 + 10 * (1 + right)),
        edges,
      });
    }
  }
  /**
   * A top's or floor's edges but where they're shared with another of the boxes at the same height.
   * @param {(o: HouseBox, x: number, y: number) => boolean} same @param {(x: number, y: number) => number} z
   */
  const rim = (same, z) => sides.flatMap((side) => uncovered(side.lo, side.hi, shared(side, same)).map(([s, e]) => {
    const [p, q] = [side.at(s), side.at(e)];
    return edgeLine(project(...p, z(...p)), project(...q, z(...q)), runsOn(side, s, same), runsOn(side, e, same));
  }));
  // A top steep enough to face away from the viewer is hidden.
  if (view[2] + fallX * view[0] + fallY * view[1] > 1e-6) {
    faces.push({
      points: [project(x0, y0, z1(x0, y0)), project(x1, y0, z1(x1, y0)), project(x1, y1, z1(x1, y1)), project(x0, y1, z1(x0, y1))],
      center: [(x0 + x1) / 2, (y0 + y1) / 2, z1((x0 + x1) / 2, (y0 + y1) / 2)],
      facing: 2, // a label's first choice
      shade: 0,
      edges: rim((o, x, y) => level(ceilingOf(o)(x, y), z1(x, y)), z1),
    });
  }
  if (view[2] < -1e-6) {
    faces.push({
      points: [project(x0, y0, z0), project(x0, y1, z0), project(x1, y1, z0), project(x1, y0, z0)],
      center: [(x0 + x1) / 2, (y0 + y1) / 2, z0],
      facing: 2,
      shade: 36, // the underside, darker than any wall
      edges: rim((o) => level(o.elevation, z0), () => z0),
    });
  }
  return faces;
}

// An edge of a face in the 3D view, from one spot to another, run on past
// either end that meets another edge in line, by half its stroke and a
// little, so whichever is drawn last covers where they meet, and the fill
// drawn between them doesn't nick it.
/** @param {Spot} p @param {Spot} q @param {boolean} back @param {boolean} on @returns {Spot[]} */
function edgeLine(p, q, back, on) {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const k = 1 / (Math.hypot(dx, dy) || 1); // a pixel
  return [back ? [p[0] - dx * k, p[1] - dy * k] : p, on ? [q[0] + dx * k, q[1] + dy * k] : q];
}

// The stretches of lo to hi left once the spans are taken out, in order.
/** @param {number} lo @param {number} hi @param {[number, number][]} spans @returns {[number, number][]} */
function uncovered(lo, hi, spans) {
  /** @type {[number, number][]} */
  const left = [];
  let at = lo;
  for (const [s, e] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (s > at + 1e-6) left.push([at, s]);
    at = Math.max(at, e);
  }
  if (hi > at + 1e-6) left.push([at, hi]);
  return left;
}

// A point on a projected four-cornered face, u along its first edge and v up its second.
/** @param {Spot[]} corners @param {number} u @param {number} v */
function along([a, b, c, d], u, v) {
  return /** @type {Spot} */ ([0, 1].map((i) => (1 - v) * ((1 - u) * a[i] + u * b[i]) + v * ((1 - u) * d[i] + u * c[i])));
}

/** @param {Spot} point @param {Spot[]} polygon */
function inside([px, py], polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [polygon[i], polygon[j]];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// A label on a surface-colored chip, so it reads whatever it sits on.
/**
 * @param {SVGGElement} root @param {Room} sensor @param {Spot} at @param {boolean} compact
 * @returns {[SVGGElement, MapRect]}
 */
function roomChip(root, sensor, [x, y], compact) {
  const reading = sensor.reading;
  const group = svg("g", { "data-sensor": sensor.id });
  const rect = svg("rect", { rx: 6, fill: "var(--surface)", stroke: "var(--border)" });
  const value = svg("text", { x, y: compact ? y + 4.5 : y - 3, "text-anchor": "middle", class: "chip-value" });
  value.textContent = reading ? `${fahrenheit(reading.temperature_c).toFixed(1)}°` : "–";
  if (reading && isStale(reading)) {
    const icon = svg("tspan", { class: "chip-stale" });
    icon.textContent = " ⚠";
    value.append(icon);
  }
  const name = svg("text", { x, y: y + 12, "text-anchor": "middle", class: "chip-name" });
  name.textContent = sensor.name;
  group.append(rect, value, ...(compact ? [] : [name]));
  root.append(group);
  const width = Math.max(value.getComputedTextLength(), compact ? 0 : name.getComputedTextLength()) + (compact ? 12 : 16);
  const height = compact ? 22 : 38;
  const box = { x: x - width / 2, y: y - height / 2, width, height };
  for (const [key, v] of Object.entries(box)) rect.setAttribute(key, String(v));
  return [group, box];
}

/** @param {number} degrees */
function clampTilt(degrees) {
  return Math.max(-90, Math.min(90, degrees));
}

// Turn and tilt the 3D view by these degrees, or back to the first view, zoomed out, without them.
/** @param {number | null} turn @param {number | null} tilt */
function moveMap(turn, tilt) {
  state.mapAngle = turn == null ? MAP_HOME.angle : state.mapAngle + turn;
  state.mapTilt = tilt == null ? MAP_HOME.tilt : clampTilt(state.mapTilt + tilt);
  if (turn == null) [state.modelZoom, state.modelTarget] = [null, null];
  drawMap();
}

/** @param {PointerEvent} event */
function mapPointerHover(event) {
  const { layout, canvas } = state.map;
  if (layout?.pick) {
    const box = canvas.getBoundingClientRect();
    return setMapFocus(layout.pick(event.clientX - box.left, event.clientY - box.top));
  }
  // A room's group or chip on the map, an SVG element with its sensor's id.
  const room = /** @type {SVGElement | null | undefined} */ (/** @type {Element} */ (event.target).closest?.("[data-sensor]"));
  setMapFocus(room ? /** @type {string} */ (room.dataset.sensor) : null);
}

// The arrow keys step through the rooms, or the detailed view's parts. With shift they turn the 3D and detailed
// views, as the buttons below them do, a step a press: left and right turn it, up and down tilt it. Plus and
// minus zoom the detailed view in and out, = as plus so it needs no shift, but with ctrl or cmd they're left to
// zoom the page.
/** @param {KeyboardEvent} event */
function mapKey(event) {
  /** @type {Record<string, number>} */
  const moves = { ArrowLeft: -1, ArrowRight: 1 };
  /** @type {Record<string, [number, number]>} */
  const turns = { ArrowLeft: [-MAP_KEY_TURN, 0], ArrowRight: [MAP_KEY_TURN, 0], ArrowUp: [0, MAP_KEY_TURN], ArrowDown: [0, -MAP_KEY_TURN] };
  /** @type {Record<string, number>} */
  const zooms = { "+": MAP_KEY_ZOOM, "=": MAP_KEY_ZOOM, "-": 1 / MAP_KEY_ZOOM, _: 1 / MAP_KEY_ZOOM };
  state.map.input = "key";
  if (event.key === "Escape") return setMapFocus(null);
  if (event.key === "Enter" && plantedBed(state.mapFocus)) {
    event.preventDefault();
    return openBed(/** @type {string} */ (state.mapFocus));
  }
  if (event.key in zooms && state.mapView === "model" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    return zoomModel(zooms[event.key]);
  }
  if (event.shiftKey && event.key in turns && state.mapView !== "plan") {
    event.preventDefault();
    return moveMap(...turns[event.key]);
  }
  /** @type {(string | null)[]} */
  const ids = state.map.layout?.keys ?? indoors().map((s) => s.id); // outside has no place to focus
  if (!(event.key in moves) || !ids.length) return;
  event.preventDefault();
  const i = ids.indexOf(state.mapFocus);
  setMapFocus(ids[i < 0 ? 0 : (i + moves[event.key] + ids.length) % ids.length]);
}

/** @param {string | null} id */
function setMapFocus(id) {
  if (id === state.mapFocus) return;
  state.mapFocus = id;
  if (state.map.layout) drawMapFocus();
}

// The planted bed a part of the detailed view is, one the garden planner plans (garden.js: in soil or mulch, and a
// square foot at least), or null.
/** @param {string | null} key */
function plantedBed(key) {
  const scene = state.mapView === "model" ? state.modelScene : null;
  const ground = key && scene && !scene.note ? scene.grounds.find((g) => g.item.key === key) : null;
  return ground && watered(ground) && Math.floor(ground.width + 1e-6) > 0 && Math.floor(ground.depth + 1e-6) > 0 ? ground : null;
}

// The garden planner's page, on a planted bed.
/** @param {string} key */
function openBed(key) {
  const bed = plantedBed(key);
  if (bed) location.href = `garden.html?${new URLSearchParams({ bed: bed.name })}`;
}

function renderMapTooltip() {
  const { tooltip, layout, drag, plot, canvas, input } = state.map;
  const sensor = state.sensors.find((s) => s.id === state.mapFocus);
  const anchor = layout?.anchorOf ? layout.anchorOf(state.mapFocus) : sensor && layout?.anchors[sensor.id];
  const bed = anchor && !drag?.moved ? plantedBed(state.mapFocus) : null;
  canvas.classList.toggle("opens", Boolean(bed) && input === "mouse"); // a click on it opens it
  if (!anchor || drag?.moved) {
    tooltip.hidden = true;
    return;
  }
  // Anchored, so drawn: a room in the floor plan or 3D view, or a part of the detailed view.
  const item = sensor ? null : /** @type {DrawnModelLayout} */ (layout).item(state.mapFocus);
  const box = item && state.litterBoxes.find((b) => b.name === item.name && item.kind === MODEL_KINDS["litter box"]);
  const purifier = item && state.purifiers.find((p) => p.name === item.name && item.kind === MODEL_KINDS["air purifier"]);
  const meter = item && state.electricMeters.find((m) => m.name === item.name && item.kind === MODEL_KINDS["electric meter"]);
  tooltip.replaceChildren(...(sensor
    ? roomReadout(sensor)
    : [
      ...modelReadout(/** @type {Item} */ (item)), ...(box ? litterBoxReadout(box) : []), ...(purifier ? purifierReadout(purifier) : []),
      ...(meter ? electricMeterReadout(meter) : []),
      ...(bed ? [el("div", { class: "hint" }, MAP_OPEN_HINT[input])] : []),
    ]));
  tooltip.hidden = false;
  // Beside the room if there's room, else below it, else above it.
  const [w, h, gap] = [tooltip.offsetWidth, tooltip.offsetHeight, 8];
  let [left, top] = [anchor.x + anchor.width + gap, anchor.y];
  if (left + w > plot.clientWidth) left = anchor.x - w - gap;
  if (left < 0) {
    left = Math.min(Math.max(0, anchor.x + (anchor.width - w) / 2), plot.clientWidth - w);
    top = anchor.y + anchor.height + gap;
    if (top + h > /** @type {MapLayout} */ (layout).height) top = Math.max(0, anchor.y - h - gap);
  }
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${Math.max(0, Math.min(top, /** @type {MapLayout} */ (layout).height - h))}px`;
}

// A room's readout: its name and level, latest reading and how old it is.
/** @param {Room} sensor */
function roomReadout(sensor) {
  const reading = sensor.reading;
  const rows = [el("div", { class: "head" }, el("strong", {}, sensor.name), " ", el("span", {}, `${sensor.floor} level`))];
  if (reading) {
    const age = Date.now() / 1000 - reading.ts;
    rows.push(
      el("div", { class: "row" }, el("strong", {}, `${fahrenheit(reading.temperature_c).toFixed(1)}°F`), el("span", { class: "name" }, "Temperature")),
      ...(reading.humidity == null ? [] : [el("div", { class: "row" }, el("strong", {}, `${Math.round(reading.humidity)}%`), el("span", { class: "name" }, "Humidity"))]),
      el("div", { class: "time" }, `Updated ${ago(age)}`),
    );
    if (isStale(reading)) {
      rows.push(el("div", { class: "stale" }, el("span", { class: "icon", "aria-hidden": "true" }, "⚠"), `No reading for ${duration(age)}`));
    }
  } else {
    rows.push(el("div", { class: "time" }, "No readings yet"));
  }
  return rows;
}

// --- Data ----------------------------------------------------------------

let drawPending = false;

function drawAll() {
  if (drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => {
    drawPending = false;
    state.charts.forEach(drawChart);
  });
}

async function loadSensors() {
  const response = await fetch("api/sensors");
  /** @type {House} */
  const house = await response.json();
  // Each sensor becomes a room, its latest reading set just below and its card made in renderRooms, as each vacuum's,
  // litter box's, air purifier's and electric meter's card is.
  ({
    sensors: state.sensors, areas: state.areas = [], details: state.details = null, wall: state.wall = null,
    vacuums: state.vacuums = [],
  } = /** @type {House & {sensors: Room[], vacuums: VacuumCard[]}} */ (house));
  state.litterCommands = Boolean(house.litter_commands);
  state.litterBoxes = Object.entries(house.litter_boxes ?? {}).map(([name, latest]) => {
    return /** @type {LitterBox} */ ({
      name, where: state.details?.fixtures.find((f) => f.name === name)?.room ?? null, latest,
    });
  });
  state.purifierCommands = Boolean(house.purifier_commands);
  state.purifiers = Object.entries(house.purifiers ?? {}).map(([name, latest]) => {
    return /** @type {PurifierCard} */ ({
      name, where: state.details?.fixtures.find((f) => f.name === name)?.room ?? null, latest,
    });
  });
  state.electricMeters = Object.entries(house.electric_meters ?? {}).map(([name, latest]) => {
    return /** @type {ElectricMeterCard} */ ({ name, latest });
  });
  for (const sensor of state.sensors) {
    sensor.latest = sensor.reading;
    showReading(sensor);
  }
  colorSensors();
  state.modelScene = null; // rebuilt from these when next drawn
  renderRooms();
  state.charts.forEach(renderLegend);
  drawMap();
}

async function loadHistory() {
  const request = ++state.historyRequest;
  state.charts.forEach((c) => c.figure.classList.add("is-loading"));
  const response = await fetch(`api/history?hours=${state.hours}${state.hideSimulated ? "&simulated=0" : ""}`);
  /** @type {HistoryData} */
  const history = await response.json();
  if (request !== state.historyRequest) return; // a newer range was picked meanwhile
  state.history = history;
  for (const chart of state.charts) {
    chart.figure.classList.remove("is-loading");
    drawChart(chart);
    if (chart.details.open) renderTable(chart);
  }
}

/** @param {Reading} reading */
function onReading(reading) {
  const sensor = state.sensors.find((s) => s.id === reading.sensor_id);
  if (!sensor) return;
  const charted = state.charts.map((chart) => chart.rooms(sensor));
  sensor.latest = reading;
  showReading(sensor);
  // A room that starts or stops reading humidity joins or leaves the humidity chart, as one does that starts or
  // stops being read by the simulator while its readings are hidden.
  state.charts.forEach((chart, i) => chart.rooms(sensor) !== charted[i] && renderLegend(chart));
  updateRooms();
  if (!sensor.reading) return; // hidden
  if (!sensor.beside) {
    sensor.card.classList.remove("updated");
    void sensor.card.offsetWidth; // restart the arrival animation
    sensor.card.classList.add("updated");
  }
  drawMapSoon();
  if (state.history) {
    const points = (state.history.series[reading.sensor_id] ||= []);
    const last = points[points.length - 1];
    if (!last || reading.ts - last[0] >= state.history.bucket) {
      points.push([reading.ts, reading.temperature_c, reading.humidity]);
      drawAll();
    }
  }
}

/** @param {"live" | "reconnecting"} status @param {string} label */
function setConnection(status, label) {
  const node = /** @type {HTMLElement} */ (document.getElementById("connection"));
  node.className = `connection is-${status}`;
  /** @type {HTMLElement} */ (node.querySelector(".label")).textContent = label;
}

function connect() {
  let dropped = false;
  const stream = new EventSource("api/stream");
  stream.onopen = () => {
    setConnection("live", "Live");
    if (dropped) loadSensors().then(loadHistory); // fill in what we missed
    dropped = false;
  };
  stream.onerror = () => {
    setConnection("reconnecting", "Reconnecting…");
    dropped = true;
    if (stream.readyState === EventSource.CLOSED) setTimeout(connect, 5000);
  };
  stream.onmessage = (event) => onReading(JSON.parse(event.data));
  stream.addEventListener("litter-box", (event) => onLitterBox(JSON.parse(event.data)));
  stream.addEventListener("purifier", (event) => onPurifier(JSON.parse(event.data)));
  stream.addEventListener("electric-meter", (event) => onElectricMeter(JSON.parse(event.data)));
  stream.addEventListener("vacuum", (event) => onVacuum(JSON.parse(event.data)));
}

function renderRanges() {
  const group = /** @type {HTMLElement} */ (document.getElementById("ranges"));
  group.replaceChildren(...RANGES.map(({ label, hours }) => {
    const button = el("button", { type: "button", "aria-pressed": String(hours === state.hours) }, label);
    button.addEventListener("click", () => {
      state.hours = hours;
      try {
        localStorage.setItem("house-monitor-hours", String(hours));
      } catch {}
      renderRanges();
      loadHistory();
    });
    return button;
  }));
}

async function main() {
  try {
    const saved = Number(localStorage.getItem("house-monitor-hours"));
    if (RANGES.some((r) => r.hours === saved)) state.hours = saved;
    const view = localStorage.getItem("house-monitor-map-view");
    if (MAP_VIEWS.some((v) => v.id === view)) state.mapView = /** @type {MapView} */ (view);
    state.modelCut = localStorage.getItem("house-monitor-model-cut") ?? state.modelCut; // checked when drawn
    state.modelTrees = localStorage.getItem("house-monitor-model-trees") !== "false";
    state.modelCoverage = localStorage.getItem("house-monitor-model-coverage") === "true";
    state.modelCoverageBy = localStorage.getItem("house-monitor-model-coverage-by") === "water" ? "water" : "heads";
    state.hideSimulated = localStorage.getItem("house-monitor-hide-simulated") === "true";
  } catch {}
  renderSimulatedToggle();
  state.map = createMap();
  /** @type {HTMLElement} */ (document.getElementById("map")).append(state.map.figure);
  renderMapViews();
  renderRanges();
  state.charts = CHARTS.map(createChart);
  /** @type {HTMLElement} */ (document.getElementById("charts")).append(...state.charts.map((c) => c.figure));
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    state.tempStops = null; // the theme's colors
    state.modelScene = null;
    drawMap();
  });
  await loadSensors();
  await loadHistory();
  connect();
  setInterval(() => {
    updateRooms();
    drawMapSoon(); // the readout's age, and rooms going stale
  }, 1000);
  setInterval(drawAll, 60 * 1000); // slide the time axis even when no reading arrives
  new ResizeObserver(drawAll).observe(/** @type {HTMLElement} */ (document.getElementById("charts")));
  new ResizeObserver(drawMapSoon).observe(/** @type {HTMLElement} */ (document.getElementById("map")));
  showMapFull(false);
  document.addEventListener("fullscreenchange", () => showMapFull(document.fullscreenElement === state.map.figure));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.mapFull && !document.fullscreenElement) setMapFull(false);
  });
  window.addEventListener("resize", () => state.mapFull && drawMapSoon()); // as a phone turns, full screen
}

main();
