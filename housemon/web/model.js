// @ts-check
"use strict";

// --- The house as /api/sensors sends it -------------------------------------
//
// Types for the type checker (tsconfig.json), in JSDoc, so the page needs no
// build: the house as server.house_json sends it, which this file and app.js
// share. What each field means is in the dataclass it comes from, readings.py's
// and details.py's, by the same name.

/** @typedef {"left" | "right" | "back" | "front"} Side */
/**
 * A place's plan, or one piece of a place in pieces, with its share of the wall on each side (layout.py).
 * @typedef {{
 *   x: number, y: number, width: number, depth: number, elevation: number, height: number,
 *   drop: [Side, number] | null, sides: Record<Side, number>,
 * }} Plan
 */
/** @typedef {Plan | Plan[]} Plans a place's plan, a list of its pieces for one in pieces, as an L */
/**
 * @typedef {{
 *   sensor_id: string, ts: number, temperature_c: number, humidity: number | null,
 *   battery: number | null, rssi: number | null, simulated: boolean,
 * }} Reading
 */
/**
 * A sensor and the room it's in: an outside one has no plan, and without plans for all of them, none has one. One
 * beside a room's own, as an ecobee SmartSensor beside a Govee, has none either, and names its room's (`beside`).
 * Below `warn_below_c`, its room's card warns.
 * @typedef {{
 *   id: string, name: string, floor: string, plan: Plans | null, heated: boolean, outside: boolean,
 *   beside: string | null, warn_below_c: number | null, reading: Reading | null,
 * }} Sensor
 */
/** @typedef {{name: string, floor: string, plan: Plans, part_of: string | null}} Area the room it's part of, in the 3D view */
/**
 * A litter box's state, with what its status says and whether it needs seeing to, and when it last finished cleaning,
 * if that's known.
 * @typedef {{
 *   name: string, ts: number, status: string, cycles: number, drawer: number, seen: number | null, simulated: boolean,
 *   last_clean: number | null, text: string, attention: boolean,
 * }} LitterBoxState
 */
/**
 * An air purifier's state: whether it's on, its mode and fan, its filter, and the air its sensor reads, if it has
 * one, with what it's doing in words, the air quality's, whether its filter needs replacing soon and whether it needs
 * seeing to.
 * @typedef {{
 *   name: string, ts: number, online: boolean, on: boolean, mode: string, level: number, levels: number,
 *   filter: number | null, pm25: number | null, air_quality: number | null, simulated: boolean, text: string,
 *   quality: string | null, filter_low: boolean, attention: boolean,
 * }} PurifierState
 */
/**
 * An electric meter's reading: the power the house draws now, W, below 0 while it sends power back, kWh delivered and
 * sent back, all told, and delivered today, since `since` (Unix time).
 * @typedef {{
 *   name: string, ts: number, watts: number, delivered: number, received: number | null, today: number | null,
 *   since: number | null, simulated: boolean,
 * }} ElectricMeterState
 */
/** @typedef {{name: string, left: number, replace: boolean}} VacuumPart */
/** @typedef {{progress: number | null, minutes: number | null, area: number | null}} VacuumClean */
/**
 * @typedef {{
 *   id: string, name: string, state: string, battery: number | null, ts: number, error: boolean, problem: string | null,
 *   dock: string[], parts: VacuumPart[], clean: VacuumClean | null,
 * }} Vacuum
 */
/** @typedef {[number, number]} Point a point on the plan, x and y in feet */
/** @typedef {"white" | "steel" | "black" | "grille" | "brick" | "stone" | "wood" | "mirror" | "trim" | "window-border"} Finish */
/**
 * A door, window or vent in a room's wall, or a shed's, its offset and width resolved to numbers.
 * @typedef {{
 *   name: string, kind: "door" | "window" | "sliding door" | "garage door" | "opening" | "vent", room: string,
 *   wall: Side, offset: number, width: number, height: number, sill: number, known: boolean, finish: Finish | null,
 *   panes: [number, number] | null,
 * }} Opening
 */
/**
 * @typedef {{
 *   name: string, room: string, x: number, y: number, width: number, depth: number, door: Side, known: boolean,
 *   finish: Finish | null,
 * }} Closet
 */
/**
 * A fixture, its x and y resolved against the walls it stands against.
 * @typedef {{
 *   name: string,
 *   kind: "appliance" | "vent" | "plumbing" | "fireplace" | "half wall" | "railing" | "backflow" | "valve box"
 *     | "controller" | "gas meter" | "attic vent" | "litter box" | "air purifier" | "electric meter"
 *     | "floodlight",
 *   room: string | null, x: number, y: number, width: number, depth: number, height: number, lift: number,
 *   finish: Finish, known: boolean, against: Side[], whisker: string | null, faces: Side | null,
 *   cabinet: "left" | "right" | null, vesync: string | null, xcel: boolean,
 * }} Fixture
 */
/**
 * @typedef {{
 *   name: string, kind: "porch" | "patio" | "deck" | "driveway" | "walk" | "bed", x: number, y: number,
 *   width: number, depth: number, height: number,
 *   paving: "concrete" | "flagstone" | "wood" | "gravel" | "mulch" | "carpet" | "dirt",
 *   cutouts: [number, number, number, number][], outline: Point[] | null, railings: Side[],
 *   edging: Edging | null, known: boolean,
 * }} Ground
 */
/** @typedef {"stone" | "brick" | "metal"} Edging */
/** @typedef {"green" | "light" | "dark"} Leaves */
/** @typedef {"yellow" | "orange" | "red"} Fall */
/**
 * @typedef {{
 *   name: string, kind: "deciduous" | "evergreen", x: number, y: number, height: number, spread: number, ring: number,
 *   edging: Edging | null, crown: "round" | "vase" | "spreading" | "pyramid", clearance: number | null,
 *   lean: [number, number], leaves: Leaves, fall: Fall, flowers: "white" | "pink" | null,
 *   blooms: "spring" | "summer", stems: number, fork: number, trunk: number | null, bark: "brown" | "gray" | "white",
 *   known: boolean,
 * }} Tree
 */
/**
 * @typedef {{
 *   name: string, points: Point[], height: number, width: number, leaves: Leaves, fall: Fall, known: boolean,
 * }} Hedge
 */
/** @typedef {{x: number, y: number, arc: [number, number] | null, radius: number | null}} Head */
/**
 * A drip line on a zone: its feed, where the zone's pipe comes up, and its runs of tubing, each along its points, an
 * emitter every `spacing` inches putting out `flow` gallons an hour, wetting a strip `width` ft wide.
 * @typedef {{feed: Point, runs: Point[][], flow: number, spacing: number, width: number}} Drip
 */
/**
 * A zone of sprinklers, each head a Head, as the server sends it even for one given as just its point, and its drip
 * lines.
 * @typedef {{
 *   name: string, heads: Head[], kind: "rotor" | "spray", radius: number | null, known: boolean, drips: Drip[],
 * }} Sprinklers
 */
/** @typedef {{name: string, sprinklers: Sprinklers[]}} Proposal a change being thought about, by its name */
/**
 * @typedef {{
 *   name: string, x: number, y: number, width: number, depth: number, wall: number, peak: number, ridge: "x" | "y",
 *   known: boolean,
 * }} Shed
 */
/**
 * A fence, each gate its middle on the fence and its width.
 * @typedef {{
 *   name: string, points: Point[], height: number, gates: [number, number, number][], kind: "wood" | "chain link",
 *   known: boolean,
 * }} Fence
 */
/**
 * A flight of steps, its x and y resolved against the walls it stands against.
 * @typedef {{
 *   name: string, x: number, y: number, width: number, depth: number, bottom: number, top: number, up: Side,
 *   room: string | null, paving: Ground["paving"], count: number | null, banisters: Side[], banister: number,
 *   known: boolean, against: Side[],
 * }} Steps
 */
/**
 * @typedef {{
 *   name: string, x: number, y: number, known: boolean, kind: "pipe" | "chimney", width: number | null,
 *   height: number | null, finish: Finish | null,
 * }} RoofVent
 */
/** @typedef {{room: string, wall: Side, finish: "siding" | "paneling" | "stone"}} Cladding */
/**
 * @typedef {{
 *   name: string, x: number, y: number, width: number, depth: number, eave: number, peak: number,
 *   ridge: "x" | "y" | null, drop: Side | null, underside: number | null, outline: Point[] | null, known: boolean,
 * }} Roof
 */
/** @typedef {{name: string, down: Side, between: [number, number], fall: number, known: boolean}} Slope */
/**
 * What the detailed view draws (details.py's Details), each house color light and dark.
 * @typedef {{
 *   lot: Point[], grade: number, slopes: Slope[], example: boolean,
 *   finishes: Partial<Record<string, {floor: "carpet" | "wood" | "tile" | "concrete" | "dirt", walls: "paint" | "drywall" | "concrete"}>>,
 *   colors: Partial<Record<string, [string, string]>>, claddings: Cladding[], roofs: Roof[], roof_vents: RoofVent[],
 *   openings: Opening[], closets: Closet[], fixtures: Fixture[], grounds: Ground[], trees: Tree[], hedges: Hedge[],
 *   sheds: Shed[], fences: Fence[], steps: Steps[], sprinklers: Sprinklers[], window_border: number,
 *   proposals: Proposal[],
 * }} Details
 */
/**
 * Where a house's garden is, as the house file's GARDEN says (garden.py): its latitude, the compass bearing its plan's
 * front faces, and the average dates of the last frost in spring and the first in fall, each [month, day].
 * @typedef {{latitude: number, facing: number, last_frost: [number, number], first_frost: [number, number]}} Garden
 */
/**
 * The house, from /api/sensors: its sensors with their latest readings, areas, details, the walls' thickness in feet,
 * each litter box's latest state by name (null before its first), whether the server sends their robots commands
 * (signed in to Whisker; the cloud service never does, so leaves it out), each air purifier's latest state by name
 * and whether it sends their purifiers commands (signed in to VeSync; a house from before purifiers has neither), the
 * electric meter's latest reading by name (null before its first; a house from before meters has none), what each
 * robot vacuum is doing, and where its garden is, if the house file says.
 * @typedef {{
 *   sensors: Sensor[], areas: Area[], details: Details | null, wall: number,
 *   litter_boxes: Record<string, LitterBoxState | null>, litter_commands?: boolean,
 *   purifiers?: Record<string, PurifierState | null>, purifier_commands?: boolean,
 *   electric_meters?: Record<string, ElectricMeterState | null>, vacuums: Vacuum[],
 *   garden: Garden | null,
 * }} House
 */

// --- The detailed view's own types: the scene modelScene builds, and the geometry drawn from it

/** @typedef {number[]} Vec a point or a direction in feet: x and y on the plan, and in 3D, z up */
/** @typedef {number[]} RGB a color, its red, green and blue from 0 to 1 */
/** @typedef {Record<string, RGB>} ModelColors the color of each of MODEL_TOKENS */
/** @typedef {{top: RGB, bottom: RGB, sides: RGB[]}} Faces a solid's colors, its top's, bottom's and each side's */
/** @typedef {RGB | Faces} Colors a solid's colors: one for all, or for each face */
/** @typedef {{x: number, y: number, width: number, depth: number}} Rect on the plan, from its back-left corner */
/** @typedef {Rect & {elevation: number, height: number, drop?: [Side, number] | null}} Box a plan, up to its ceiling */
/** @typedef {{axis: "x" | "y", line: number, k: number, a: number, b: number}} SideLine a plan's side (SIDE_LINES) */
/** @typedef {"spring" | "summer" | "fall" | "winter"} Season */
/** @typedef {"heads" | "water"} Measure what the sprinklers' coverage shows: heads reaching each spot, or water */
/** @typedef {Omit<Details, "example"> & {example?: boolean}} SceneDetails the details, or for none, a lawn */
/**
 * A place's piece in the scene: its ceiling's height at x, y (top), whether it stands on the ground, how far down its
 * walls go (base), the stretches of each side that have walls, and how far each side's wall stands in its plan (slab).
 * @typedef {Plan & {
 *   top: (x: number, y: number) => number, ground: boolean, base: number, walls: Record<string, number[][]>,
 *   slab: Record<string, number[]>,
 * }} Piece
 */
/**
 * A room or area in the scene: its sensor, if it's a room, its pieces, and its floor's and walls' finishes.
 * @typedef {{
 *   key: string, name: string, floor: string, plan: Plans, sensor?: Sensor, pieces: Piece[],
 *   finish: {floor: string, walls: string}, item: Item,
 * }} Place
 */
/**
 * A part of the scene, as picking, the readout and the list know it: its box, x0, y0, z0, x1, y1, z1, and the level
 * it's on, if any; whether it shows only with the whole house, or comes and goes with the trees; for a room or area,
 * its place; and for sprinklers, the ids of a zone's heads and drip lines, the point it's centered on, and what it
 * waters.
 * @typedef {{
 *   id: number, key: string, name: string, kind: string, group?: string | null, where?: string, known?: boolean,
 *   level: number | null, bbox: number[], whole?: boolean, tree?: boolean, place?: Place, sensor?: Sensor,
 *   center?: Vec, water?: Water, ids?: number[], falls?: string,
 * }} Item
 */
/**
 * A sprinkler head in the scene: the top of the ground it stands in, its arc as its first direction and how far round,
 * how far it throws, whether that's a guess, and the inches of water an hour it puts on its area.
 * @typedef {{
 *   x: number, y: number, top: number, arc: number[] | null, radius: number, guessed: boolean, rate: number,
 * }} SceneHead
 */
/**
 * A drip line in the scene: its feed, with the top of the ground there, its runs, each point with the top of the
 * ground or bed under it, how many feet of tubing they come to, and the inches of water an hour it puts on its strip.
 * @typedef {Omit<Drip, "runs"> & {top: number, runs: Vec[][], length: number, rate: number}} SceneDrip
 */
/** @typedef {{heads: SceneHead[], drips: SceneDrip[], of: string}} Water what a zone, head or drip line waters, and whose */
/** @typedef {Opening & SideLine & {s0: number, s1: number, z0: number, z1: number, item: Item}} WallOpening */
/**
 * A door, window or vent in a room's wall: its place and the piece it's in, whether it goes through the wall, and
 * whether to the outside, and the closet it's the doors of, if one's set into the wall there.
 * @typedef {WallOpening & {
 *   place: Place, piece: Piece, through: boolean, exterior: boolean, closet?: SceneCloset,
 * }} SceneOpening
 */
/**
 * A closet or fixture as the house file places it.
 * @typedef {{
 *   name: string, room: string | null, x: number, y: number, width: number, depth: number, known: boolean,
 *   lift?: number, height?: number,
 * }} Thing
 */
/**
 * A closet or fixture placed: its place and piece, if it's in a room, and its box on the plan and up from its floor.
 * @template T
 * @typedef {T & {
 *   place: Place | null, piece: Piece | null, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number,
 *   item: Item,
 * }} InRoom
 */
/** @typedef {InRoom<Closet> & {place: Place, piece: Piece}} SceneCloset a closet, always in a room */
/** @typedef {InRoom<Fixture>} SceneFixture */
/** @typedef {Ground & {low: number, top: number, item: Item}} SceneGround standing from the lowest ground under it */
/** @typedef {Tree & {ground: number, item: Item}} SceneTree with the height of the ground at its trunk */
/** @typedef {Hedge & {item: Item}} SceneHedge */
/** @typedef {Shed & {low: number, base: number, item: Item, openings: WallOpening[]}} SceneShed its floor at base */
/**
 * A fence, each gate its middle and width.
 * @typedef {Omit<Fence, "gates"> & {item: Item, gates: {x: number, y: number, width: number, item: Item}[]}} SceneFence
 */
/**
 * @typedef {Omit<Sprinklers, "heads" | "drips"> & {
 *   heads: SceneHead[], drips: SceneDrip[], item: Item, headItems: Item[], dripItems: Item[],
 * }} SceneSprinklers
 */
/** @typedef {Steps & {item: Item}} SceneSteps */
/** @typedef {Slope & {item: Item}} SceneSlope */
/** @typedef {Roof & {item: Item, color?: undefined}} SceneRoof */
/**
 * A shed's roof, a gable in its own color.
 * @typedef {Rect & {
 *   ridge: "x" | "y", eave: number, peak: number, item: Item, color: RGB, outline?: undefined, underside?: undefined,
 *   drop?: undefined,
 * }} ShedRoof
 */
/** @typedef {RoofVent & {width: number, height: number, z: number, item: Item}} SceneRoofVent on a roof at z */
/** @typedef {{box: number[], w: number, h: number, counts: Uint8Array}} Coverage a grid of the sprinklers' coverage */
/**
 * What the detailed view draws: everything in the house and around it, placed, each part an item; the levels, each
 * floor at its highest; how low the scene goes, how far it reaches from its center, and how far in the house fits.
 * @typedef {{
 *   details: SceneDetails, places: Place[], pieces: [Place, Piece][], openings: SceneOpening[],
 *   closets: SceneCloset[], fixtures: SceneFixture[], grounds: SceneGround[], trees: SceneTree[],
 *   hedges: SceneHedge[], sheds: SceneShed[], fences: SceneFence[], steps: SceneSteps[],
 *   sprinklers: SceneSprinklers[], roofs: SceneRoof[], roofVents: SceneRoofVent[], lot: Point[], lawn: Item,
 *   slopes: SceneSlope[], cladding: Record<string, string>, items: Item[], levels: [string, number][],
 *   bottom: number, radius: number, center: Vec, houseCenter: Vec, fit: number, colors: ModelColors, wall: number,
 *   coverage?: Map<string, Coverage>, note?: undefined,
 * }} Scene
 */
/**
 * In place of a scene, why there's none, with none of a scene's things.
 * @typedef {{
 *   note: "The detailed view needs every room's plan.", levels?: undefined, trees?: undefined, hedges?: undefined,
 *   sprinklers?: undefined, fit?: undefined,
 * }} NoScene
 */
/**
 * The detailed view's layout, as drawModel returns it: its height, the keys arrow keys step through, each one's item,
 * and how to light one up, find its middle, pick what's at a point, and place the readout by it; with only a note
 * drawn, no items or middles.
 * @typedef {{
 *   height: number, keys: string[], item?: (key: string | null) => Item | undefined,
 *   highlight: (key: string | null) => void, centerOf?: (key: string) => Vec | false,
 *   pick: (x: number, y: number) => string | null,
 *   anchorOf: (key: string | null) => {x: number, y: number, width: number, height: number} | null,
 * }} ModelLayout
 */
/** @typedef {(s: number[], d: number[], z: number[], color: RGB) => void} Part a slab of an opening's: along, in, up */
/**
 * A run of wall, as wallRun draws it.
 * @typedef {SideLine & {
 *   s0: number, s1: number, base: number, raw0: number, raw1: number, cap: number, zs: number[],
 *   holes: {s0: number, s1: number, z0: number, z1: number}[], depth: (z: number) => number[] | null,
 *   inner: RGB, outer: (z: number) => RGB, trim0?: ((z: number) => number) | null,
 *   trim1?: ((z: number) => number) | null, end0?: (z: number) => RGB, end1?: (z: number) => RGB,
 *   floorAt?: (z: number, depth: number[]) => {z: number, color: RGB}, topColor?: RGB | null,
 * }} WallRun
 */

// --- House map: the detailed view -------------------------------------------
//
// The house in 3D, drawn with WebGL: each room's walls, floor and closets, the
// doors, windows, vents and appliances in them, the roof over them and the
// yard around them, placed from the source's details (housemon/details.py).
// It's colored like the things themselves, not by temperature, and turns and
// tilts with the 3D view, and zooms in on any part of it. Cut away to a level,
// the roof, the trees and the levels above it come off, and walls stop
// MODEL_CUT ft above their floors, all but the outside walls at the back as
// seen, which stay whole. The trees can come off the whole house too.
//
// Each room's walls stand just inside the edges of its plan, so two rooms side
// by side each have their own, and never overlap. Each run of wall is split
// into cells around its doors and windows, and wherever what's beyond it
// changes, so each cell's outside face can take the color of what it faces:
// siding or foundation outside, paint against another room.

const MODEL_WALL = 0.33; // feet thick
const MODEL_CLOSET_WALL = 0.25;
const MODEL_CUT = 4; // feet above its floor where a cut-away wall stops
const MODEL_CLOSET_HEIGHT = 8; // a closet's walls at most, under a higher ceiling
const MODEL_CLOSET_DOOR = 6.67;
const MODEL_ROOF_DEPTH = 0.6; // feet from a roof's eaves down to its underside, as in details.Roof
const MODEL_TRIM = 0.45; // feet of trim along a roof's sloped edges, and down from the top of a tall side
const MODEL_BORDER_RAISE = 0.12; // feet a window's raised border stands out from its wall, as details.window_border
const MODEL_SIZE = 720; // px at most across the scene's bounding sphere
const MODEL_PAD = 16;
const MODEL_ZOOM_MAX = 6; // times the house's framing
const MODEL_THROW = { rotor: 30, spray: 12 }; // feet a sprinkler head throws, unless it or its zone says, as details.THROWS
// A roof vent's width and how far it stands over the roof, unless it says, as details.ROOF_VENT_SIZES; and a
// chimney's cap, standing out this far round its flue and this tall
const MODEL_ROOF_VENT = { pipe: [0.4, 1], chimney: [1, 3] };
const MODEL_CHIMNEY_CAP = [0.25, 1];
const MODEL_COVERAGE_CELL = 0.1; // feet across a cell of the sprinklers' coverage grid, at the finest
const MODEL_COVERAGE_CELLS = 1024; // cells at most along a side of the lot
// How much water the heads put down, for the map of it: every rotor turns at the same speed and puts out the same
// water, MODEL_ROTOR_FLOW gallons a minute, spread over its arc out to its throw as it turns, so one turning through
// a quarter circle passes each spot four times as often as one going all the way round, and puts four times the
// water on it; a static spray head sprays its whole area at once, MODEL_SPRAY_RATE inches an hour on each spot of it.
const MODEL_ROTOR_FLOW = 3;
const MODEL_SPRAY_RATE = 1.5;
const MODEL_INCHES_AN_HOUR = 96.25; // inches an hour that a gallon a minute puts on a square foot: 231 in³ × 60 / 144 in²
const MODEL_TOKENS = [
  "lawn", "soil", "concrete", "slab", "foundation", "siding", "trim", "roof", "glass", "mirror", "door", "garage-door", "seam",
  "paint", "drywall", "cut", "carpet", "wood", "tile", "dirt", "white", "steel", "black", "grille", "trunk",
  "bark-gray", "bark-white", "leaves", "leaves-light", "leaves-dark", "leaves-spring", "fall-yellow", "fall-orange", "fall-red", "flowers-white", "flowers-pink", "needles", "focus", "sash", "window-border", "paneling", "flagstone", "stone", "fence", "deck", "shed-roof", "brick", "gravel", "mulch",
  "coverage-0", "coverage-1", "coverage-2", "coverage-3", "water-1", "water-2", "water-3", "water-4", "water-5",
];
// The sprinklers' coverage: how many heads reach a spot, dry for none, up to 3 or more, or with drip lines, how many
// heads and lines.
const MODEL_COVERAGE_KEY = ["Dry", "1 head", "2 heads", "3 or more"];
const MODEL_COVERAGE_DRIP_KEY = ["Dry", "1 head or line", "2 heads or lines", "3 or more"];
// The water a spot gets in an hour of each zone running, all the heads reaching it together: dry, and then up to
// each of MODEL_WATER_STEPS inches, or more.
const MODEL_WATER_STEPS = [0.25, 0.5, 1, 2];
const MODEL_WATER_KEY = ["Dry", "Under ¼ in", "¼–½ in", "½–1 in", "1–2 in", "2 in or more"];
// Each map's colors, a token a step, the shader's six, the heads' last repeated.
const MODEL_COVERAGE_TOKENS = {
  heads: ["coverage-0", "coverage-1", "coverage-2", "coverage-3", "coverage-3", "coverage-3"],
  water: ["coverage-0", "water-1", "water-2", "water-3", "water-4", "water-5"],
};
const MODEL_KINDS = {
  door: "Door", window: "Window", "sliding door": "Sliding door", "garage door": "Garage door", opening: "Opening",
  vent: "Vent", appliance: "Appliance", plumbing: "Plumbing", fireplace: "Fireplace", "half wall": "Half wall", railing: "Railing", porch: "Porch", patio: "Patio", deck: "Deck", driveway: "Driveway", walk: "Walk", bed: "Bed",
  deciduous: "Tree", evergreen: "Evergreen tree", backflow: "Backflow preventer", "valve box": "Valve box", controller: "Sprinkler controller", "gas meter": "Gas meter",
  "attic vent": "Attic vent", pipe: "Roof vent", chimney: "Chimney", "litter box": "Litter box", "air purifier": "Air purifier",
  "electric meter": "Electric meter", floodlight: "Floodlight",
};
const MODEL_GROUPS = ["Doors and windows", "Vents", "Appliances", "Lights", "Plumbing", "Fireplaces", "Half walls", "Railings", "Closets", "Steps", "Roof", "Yard", "Sprinklers"];
// Each side of a plan as a line: the axis it runs along, where it is across
// that axis, which way is inward (k), and where it starts and ends.
/** @type {Record<Side, (p: Rect) => SideLine>} */
const SIDE_LINES = {
  back: (p) => ({ axis: "x", line: p.y, k: 1, a: p.x, b: p.x + p.width }),
  front: (p) => ({ axis: "x", line: p.y + p.depth, k: -1, a: p.x, b: p.x + p.width }),
  left: (p) => ({ axis: "y", line: p.x, k: 1, a: p.y, b: p.y + p.depth }),
  right: (p) => ({ axis: "y", line: p.x + p.width, k: -1, a: p.y, b: p.y + p.depth }),
};
/** @type {Record<Side, Side>} */
const OPPOSITE = { back: "front", front: "back", left: "right", right: "left" };

// The point d feet inward of a side's line at s along it.
/** @param {SideLine} side @param {number} s @param {number} d @returns {[number, number]} */
function linePoint({ axis, line, k }, s, d) {
  return axis === "x" ? [s, line + k * d] : [line + k * d, s];
}

/** @param {Rect} a @param {Rect} b */
function planOverlap(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.depth && b.y < a.y + a.depth;
}

// What's left of [a, b] once the spans are taken out.
/** @param {number[]} span @param {number[][]} spans */
function subtract([a, b], spans) {
  let left = [[a, b]];
  for (const [c, d] of spans) {
    left = left.flatMap(([u, v]) => [[u, Math.min(v, c)], [Math.max(u, d), v]].filter(([p, q]) => q - p > 1e-6));
  }
  return left;
}

// The piece of a place other than `except` holding the point, between its base and ceiling, if any.
/** @param {[Place, Piece][]} pieces @param {number} x @param {number} y @param {number} z @param {Place} except */
function occupiedAt(pieces, x, y, z, except) {
  return pieces.find(([q, p]) => {
    const inPlan = q !== except && p.x < x && x < p.x + p.width && p.y < y && y < p.y + p.depth;
    return inPlan && p.base - 1e-6 <= z && z <= p.top(x, y) + 1e-6;
  });
}

// The box around boxes in feet: x, y, width, depth, and its low and high elevations.
/** @param {Box[]} boxes */
function extent(boxes) {
  const x = Math.min(...boxes.map((r) => r.x));
  const y = Math.min(...boxes.map((r) => r.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((r) => r.x + r.width)) - x,
    depth: Math.max(...boxes.map((r) => r.y + r.depth)) - y,
    low: Math.min(...boxes.map((r) => r.elevation)),
    high: Math.max(...boxes.map((r) => r.elevation + r.height)),
  };
}

// A plan's ceiling, as its height above the main floor at x, y: its full
// height, sloping down to its drop's wall.
/** @param {Box} r @returns {(x: number, y: number) => number} */
function ceilingOf(r) {
  const [side, feet] = r.drop ?? ["front", 0];
  const toSide = /** @type {Record<Side, (x: number, y: number) => number>} */ ({ // how far across the room toward the low wall, from 0 to 1
    left: (x) => (r.x + r.width - x) / r.width,
    right: (x) => (x - r.x) / r.width,
    back: (x, y) => (r.y + r.depth - y) / r.depth,
    front: (x, y) => (y - r.y) / r.depth,
  })[side];
  return (x, y) => r.elevation + r.height - feet * toSide(x, y);
}

// For a source with no details: the rooms on a lawn, nothing below the ground.
/** @param {Box[]} pieces @returns {Pick<Details, "lot" | "grade" | "finishes">} */
function modelFallback(pieces) {
  const h = extent(pieces);
  const [x0, y0, x1, y1] = [h.x - 10, h.y - 10, h.x + h.width + 10, h.y + h.depth + 10];
  return { lot: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], grade: h.low, finishes: {} };
}

// Whether a point on the plan is inside a polygon, its corners in order.
/** @param {number[]} point @param {number[][]} points */
function inPolygon([x, y], points) {
  let hit = false;
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit;
  });
  return hit;
}

// Whether a roof section covers x, y on the plan, within its rectangle and any outline.
/** @param {Roof} r @param {number} x @param {number} y */
function onRoof(r, x, y) {
  return r.x < x && x < r.x + r.width && r.y < y && y < r.y + r.depth && (!r.outline || inPolygon([x, y], r.outline));
}

// A rectangle on the plan as a polygon, and a ground's shape: its outline, or its rectangle.
/** @param {number} x @param {number} y @param {number} w @param {number} d */
function rectShape(x, y, w, d) {
  return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
}
/** @param {Ground} g */
function groundShape(g) {
  return g.outline ?? rectShape(g.x, g.y, g.width, g.depth);
}

// How far down a slope the ground at x, y on the plan is, from 0 at its top to 1 at its foot (details.Slope.share).
/** @param {Slope} s @param {number} x @param {number} y */
function slopeShare(s, x, y) {
  const [a, b] = s.between;
  const f = Math.min(Math.max(((s.down === "back" || s.down === "front" ? y : x) - a) / (b - a), 0), 1);
  return s.down === "front" || s.down === "right" ? f : 1 - f;
}

// How high the ground is at x, y on the plan: the grade, less what the slopes fall by there (details.Details.ground).
/** @param {SceneDetails} details @param {number} x @param {number} y */
function groundAt(details, x, y) {
  return details.slopes.reduce((z, s) => z - s.fall * slopeShare(s, x, y), details.grade);
}

// The lines across the lot the ground bends along, where the slopes start and end: the x's and the y's they're at.
/** @param {SceneDetails} details */
function groundBends(details) {
  /** @param {boolean} x */
  const along = (x) => details.slopes.filter((s) => (s.down === "left" || s.down === "right") === x).flatMap((s) => s.between);
  return { xs: along(true), ys: along(false) };
}

// The points on the plan from a to b where the ground under the line between them bends, with a and b: between each
// two, it runs straight.
/** @param {SceneDetails} details @param {number[]} a @param {number[]} b @returns {[number, number][]} */
function bendsAlong(details, a, b) {
  const { xs, ys } = groundBends(details);
  const ts = /** @type {[number, number[]][]} */ ([[0, xs], [1, ys]]).flatMap(([k, lines]) => lines.map((v) => (v - a[k]) / (b[k] - a[k])).filter((t) => t > 1e-9 && t < 1 - 1e-9));
  return [0, ...[...new Set(ts)].sort((u, v) => u - v), 1].map((t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}

// The lowest and highest the ground is under a polygon on the plan: at its corners, where its edges cross the lines it
// bends along, or where those cross inside it.
/** @param {SceneDetails} details @param {number[][]} shape */
function groundRange(details, shape) {
  const { xs, ys } = groundBends(details);
  const spots = shape.flatMap((a, i) => bendsAlong(details, a, shape[(i + 1) % shape.length]));
  for (const x of xs) for (const y of ys) if (inPolygon([x, y], shape)) spots.push([x, y]);
  const zs = spots.map(([x, y]) => groundAt(details, x, y));
  return [Math.min(...zs), Math.max(...zs)];
}

// A raised ground's top: level, its height over the highest the ground is under it.
/** @param {SceneDetails} details @param {Ground} g */
function raisedTop(details, g) {
  return groundRange(details, groundShape(g))[1] + g.height;
}

// How high the ground is under a thing over x, y, w wide and d deep on the plan: the top of a raised ground at its
// middle, as a bed's, its paving's where it's edged, else the highest the ground is under it, where it slopes.
/** @param {SceneDetails} details @param {number} x @param {number} y @param {number} [w] @param {number} [d] */
function groundTop(details, x, y, w = 0, d = 0) {
  const [cx, cy] = [x + w / 2, y + d / 2];
  const g = details.grounds.find((g) => g.height > 0 && g.x < cx && cx < g.x + g.width && g.y < cy && cy < g.y + g.depth && (!g.outline || inPolygon([cx, cy], g.outline)));
  if (g) return raisedTop(details, g) - (g.edging ? 0.1 : 0);
  return groundRange(details, rectShape(x, y, w, d))[1];
}

// The height of a roof section's top at x, y on the plan.
/** @param {Roof} r @param {number} x @param {number} y */
function roofTop(r, x, y) {
  if (r.ridge) {
    const [u, u0, u1] = r.ridge === "x" ? [y, r.y, r.y + r.depth] : [x, r.x, r.x + r.width];
    return r.eave + (r.peak - r.eave) * (1 - Math.abs(u - (u0 + u1) / 2) / ((u1 - u0) / 2));
  }
  const down = { left: (r.x + r.width - x) / r.width, right: (x - r.x) / r.width, back: (r.y + r.depth - y) / r.depth, front: (y - r.y) / r.depth }[/** @type {Side} */ (r.drop)]; // a shed roof's, as it has no ridge
  return r.peak - (r.peak - r.eave) * down;
}

// --- The scene: what's in the house and where, built once per set of details

// The scene from the house as /api/sensors sends it: its rooms inside, its areas, its details (or null), the
// thickness of its walls, and colors(details), the color of each of MODEL_TOKENS. It needs nothing of the page, so
// tools can build it outside a browser (tools/scan.mjs).
/**
 * @param {{
 *   rooms: Sensor[], areas: Area[], details: Details | null, wall?: number,
 *   colors: (details: SceneDetails) => ModelColors,
 * }} house
 * @returns {Scene | NoScene}
 */
function modelScene({ rooms, areas, details: given, wall = MODEL_WALL, colors }) {
  if (!rooms.length || !rooms.every((s) => s.plan)) return { note: "The detailed view needs every room's plan." };
  const raw = [...rooms, ...areas].flatMap((q) => [/** @type {Plans} */ (q.plan)].flat()); // every room has one by now
  /** @type {SceneDetails} */
  const details = {
    colors: {}, slopes: [], claddings: [], roofs: [], roof_vents: [], openings: [], closets: [], fixtures: [], grounds: [], trees: [], hedges: [], sheds: [], fences: [], steps: [], sprinklers: [], window_border: 0,
    proposals: [], ...(given ?? modelFallback(raw)),
  };
  /** @type {Item[]} */
  const items = [];
  /** @param {Omit<Item, "id"> & {id?: number}} item */
  const add = (item) => {
    item.id = items.length + 1; // 0 is nothing, in the picking buffer
    if (details.example) item.known = true; // a made-up house has nothing to check
    items.push(/** @type {Item} */ (item));
    return /** @type {Item} */ (item);
  };

  const places = [
    ...rooms.map((s) => ({ key: s.id, name: s.name, floor: s.floor, plan: /** @type {Plans} */ (s.plan), sensor: s })),
    ...areas.map((a, k) => ({ key: `area:${k}`, name: a.name, floor: a.floor, plan: a.plan })),
  ].map((q) => /** @type {Place} */ ({
    ...q,
    pieces: [q.plan].flat().map((p) => ({ ...p, top: ceilingOf(p) })),
    finish: { floor: "wood", walls: "paint", ...details.finishes[q.name] },
  }));
  /** @type {[Place, Piece][]} */
  const pieces = places.flatMap((q) => q.pieces.map((p) => [q, p]));
  for (const [q, p] of pieces) {
    // Its walls go down to the top of whatever's under it, or to its foundation's footing.
    const under = pieces.filter(([o, b]) => o !== q && planOverlap(b, p) && b.elevation + b.height <= p.elevation + 1e-6);
    p.ground = !under.length;
    p.base = p.ground ? Math.min(p.elevation - 1, details.grade - 0.5) : Math.max(...under.map(([, b]) => b.elevation + b.height));
    // Its sides but where another of its place's pieces adjoins it.
    p.walls = Object.fromEntries(Object.entries(SIDE_LINES).map(([side, sideLine]) => {
      const s = sideLine(p);
      const [x, y] = linePoint(s, s.a, -0.005); // a strip just outside the side
      const strip = s.axis === "x" ? { x, y, width: s.b - s.a, depth: 0 } : { x, y, width: 0, depth: s.b - s.a };
      const beside = q.pieces.filter((o) => o !== p && planOverlap(o, { ...strip, width: strip.width || 0.001, depth: strip.depth || 0.001 }));
      return [side, subtract([s.a, s.b], beside.map((o) => (s.axis === "x" ? [o.x, o.x + o.width] : [o.y, o.y + o.depth])))];
    }));
    // How much of its wall on each side stands in its plan, as the server sends it (layout.py): every wall one
    // thickness, a run of them in line standing wholly on one side of its line, or half on each.
    p.slab = Object.fromEntries(/** @type {Side[]} */ (Object.keys(SIDE_LINES)).map((side) => {
      const share = p.sides?.[side] ?? 1;
      return [side, [(share - 1) * wall, share * wall]];
    }));
  }
  for (const q of places) {
    const box = extent(q.pieces);
    q.item = add({ key: q.key, name: q.name, kind: q.sensor ? "Room" : "Area", place: q, sensor: q.sensor, level: q.pieces[0].elevation, bbox: [box.x, box.y, box.low, box.x + box.width, box.y + box.depth, box.high] });
  }
  /** @param {string} name */
  const named = (name) => places.find((q) => q.name === name);

  const openings = details.openings.flatMap((o, i) => {
    const q = named(o.room);
    if (!q) return [];
    const out = /** @type {Record<Side, (p: Piece) => number>} */ ({ left: (p) => p.x, right: (p) => -(p.x + p.width), back: (p) => p.y, front: (p) => -(p.y + p.depth) })[o.wall];
    const p = q.pieces.reduce((best, piece) => (out(piece) < out(best) ? piece : best));
    const side = SIDE_LINES[o.wall](p);
    const [s0, z0] = [side.a + o.offset, p.elevation + o.sill];
    const opening = /** @type {SceneOpening} */ ({ ...o, ...side, place: q, piece: p, s0, s1: s0 + o.width, z0, z1: z0 + o.height, through: o.kind !== "vent" });
    const [x, y] = linePoint(side, (opening.s0 + opening.s1) / 2, -0.01);
    opening.exterior = !occupiedAt(pieces, x, y, (z0 + opening.z1) / 2, q);
    const [a, b] = [linePoint(side, opening.s0, 0), linePoint(side, opening.s1, 0)];
    opening.item = add({ key: `opening:${i}`, name: o.name, kind: MODEL_KINDS[o.kind], group: o.kind === "vent" ? "Vents" : "Doors and windows", where: `${o.room}, ${o.wall} wall`, known: o.known, level: p.elevation, bbox: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), z0, Math.max(a[0], b[0]), Math.max(a[1], b[1]), opening.z1] });
    return [opening];
  });
  /**
   * @template {Thing} T
   * @param {T} thing @param {number} i @param {string} prefix @param {string} kind @param {string} group
   * @returns {InRoom<T>[]}
   */
  const inRoom = (thing, i, prefix, kind, group) => {
    const q = thing.room != null ? named(thing.room) : null;
    if (thing.room != null && !q) return [];
    const first = q?.pieces[0];
    const [x, y] = first ? [first.x + thing.x, first.y + thing.y] : [thing.x, thing.y];
    // The piece it stands in: the one its rectangle is in, else the first it stands across, else the first.
    /** @param {Piece} o */
    const within = (o) => o.x - 1e-6 <= x && x + thing.width <= o.x + o.width + 1e-6 && o.y - 1e-6 <= y && y + thing.depth <= o.y + o.depth + 1e-6;
    /** @param {Piece} o */
    const across = (o) => planOverlap(o, { x, y, width: thing.width, depth: thing.depth });
    const p = q ? q.pieces.find(within) ?? q.pieces.find(across) ?? first : null;
    const z = p ? p.elevation : groundTop(details, x, y, thing.width ?? 0, thing.depth ?? 0);
    const resolved = /** @type {InRoom<T>} */ ({ ...thing, place: q, piece: p, x0: x, y0: y, x1: x + thing.width, y1: y + thing.depth, z0: z + (thing.lift ?? 0) });
    resolved.z1 = resolved.z0 + (thing.height ?? MODEL_CLOSET_HEIGHT);
    resolved.item = add({ key: `${prefix}:${i}`, name: thing.name, kind, group, where: q ? q.name : "Outside", known: thing.known, level: p ? p.elevation : null, bbox: [x, y, resolved.z0, resolved.x1, resolved.y1, resolved.z1] });
    return [resolved];
  };
  const closets = /** @type {SceneCloset[]} */ (details.closets.flatMap((c, i) => inRoom(c, i, "closet", "Closet", "Closets"))); // each in its room
  // A closet set into its room's wall opens through a door in that wall, which is drawn as its doors.
  for (const c of closets) {
    const p = c.piece;
    const edge = { back: [c.y0, p.y], front: [c.y1, p.y + p.depth], left: [c.x0, p.x], right: [c.x1, p.x + p.width] }[c.door];
    if (Math.abs(edge[0] - edge[1]) > 1e-6) continue;
    const [lo, hi] = c.door === "back" || c.door === "front" ? [c.x0, c.x1] : [c.y0, c.y1];
    for (const o of openings) {
      if (o.place === c.place && o.wall === c.door && o.kind === "door" && o.s0 >= lo - 1e-6 && o.s1 <= hi + 1e-6) o.closet = c;
    }
  }
  const fixtures = details.fixtures.flatMap((f, i) => inRoom(f, i, "fixture", MODEL_KINDS[f.kind], /** @type {Partial<Record<Fixture["kind"], string>>} */ ({ vent: "Vents", "attic vent": "Vents", plumbing: "Plumbing", "gas meter": "Plumbing", fireplace: "Fireplaces", "half wall": "Half walls", railing: "Railings", backflow: "Sprinklers", "valve box": "Sprinklers", controller: "Sprinklers", floodlight: "Lights" })[f.kind] ?? "Appliances"));
  for (const f of fixtures) if (f.kind === "attic vent" || f.kind === "floodlight") f.item.whole = true; // high on the wall, shown with the roof
  /**
   * @param {string} key @param {{name: string, known: boolean}} thing @param {string} kind @param {string | null} group
   * @param {number[]} bbox @param {Partial<Item>} [more]
   */
  const outside = (key, thing, kind, group, bbox, more = {}) => add({ key, name: thing.name, kind, group, where: "Outside", known: thing.known, level: null, bbox, ...more });
  // Each standing on the ground where it is: a raised one level, its top its height over the highest ground under it,
  // and its sides down to the lowest (low).
  const grounds = details.grounds.map((g, i) => {
    const [low, high] = groundRange(details, groundShape(g));
    const top = high + g.height;
    return { ...g, low, top, item: outside(`ground:${i}`, g, MODEL_KINDS[g.kind], "Yard", [g.x, g.y, low, g.x + g.width, g.y + g.depth, top]) };
  });
  // Trees, like roofs, come off when the house is cut away, so they don't hide it, and can be hidden from the whole house too.
  const trees = details.trees.map((t, i) => {
    const ground = groundAt(details, t.x, t.y);
    return { ...t, ground, item: outside(`tree:${i}`, t, MODEL_KINDS[t.kind], "Yard", [t.x - t.spread / 2, t.y - t.spread / 2, ground, t.x + t.spread / 2, t.y + t.spread / 2, ground + t.height], { whole: true, tree: true }) };
  });
  // Hedges come and go with the trees.
  const hedges = details.hedges.map((h, i) => {
    const [xs, ys, r] = [h.points.map((p) => p[0]), h.points.map((p) => p[1]), h.width / 2];
    const [low, high] = groundRange(details, h.points);
    const bbox = [Math.min(...xs) - r, Math.min(...ys) - r, low, Math.max(...xs) + r, Math.max(...ys) + r, high + h.height];
    return { ...h, item: outside(`hedge:${i}`, h, "Hedge", "Yard", bbox, { whole: true, tree: true }) };
  });
  // A shed's doors and windows are the openings naming it, placed on its walls as a room's are, from the ground. It
  // stands level, its floor (base) on the highest ground under it, and its walls down to the lowest (low).
  const sheds = details.sheds.map((b, i) => {
    const [low, base] = groundRange(details, rectShape(b.x, b.y, b.width, b.depth));
    const item = outside(`shed:${i}`, b, "Shed", "Yard", [b.x, b.y, low, b.x + b.width, b.y + b.depth, base + b.peak]);
    const openings = details.openings.flatMap((o, k) => {
      if (o.room !== b.name || named(o.room)) return [];
      const side = SIDE_LINES[o.wall](b);
      const [s0, z0] = [side.a + o.offset, base + o.sill];
      const [p, q] = [linePoint(side, s0, 0), linePoint(side, s0 + o.width, 0)];
      const bbox = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0, Math.max(p[0], q[0]), Math.max(p[1], q[1]), z0 + o.height];
      const more = { group: o.kind === "vent" ? "Vents" : "Doors and windows", where: `${b.name}, ${o.wall} wall` };
      return [{ ...o, ...side, s0, s1: s0 + o.width, z0, z1: z0 + o.height, item: outside(`opening:${k}`, o, MODEL_KINDS[o.kind], null, bbox, more) }];
    });
    return { ...b, low, base, item, openings };
  });
  const fences = details.fences.map((f, i) => {
    const [xs, ys] = [f.points.map((p) => p[0]), f.points.map((p) => p[1])];
    const [low, high] = groundRange(details, f.points);
    const item = outside(`fence:${i}`, f, f.kind === "chain link" ? "Chain-link fence" : "Fence", "Yard", [Math.min(...xs), Math.min(...ys), low, Math.max(...xs), Math.max(...ys), high + f.height]);
    const gates = (f.gates ?? []).map(([x, y, width], k) => {
      const gate = { name: `Gate in the ${f.name.toLowerCase()}`, known: f.known };
      const ground = groundAt(details, x, y);
      return { x, y, width, item: outside(`gate:${i}:${k}`, gate, "Gate", "Yard", [x - width / 2, y - width / 2, ground, x + width / 2, y + width / 2, ground + f.height]) };
    });
    return { ...f, item, gates };
  });
  // A sprinkler zone's heads and drip lines are each a part, and the zone one more with no faces of its own: focusing
  // it lights up all of them, their ids a run (`ids`), centered on its head or drip line's feed nearest their middle,
  // as theirs may be far from any. Each head stands in the lawn or the bed it's in, and throws over its arc (`arc`, its
  // first direction and how far round from it, in degrees, null for all the way round) as far as it says, else as its
  // zone's do, else as far as its kind does, by guess; a drip line's tubing lies on the ground or bed under it. `water`
  // is what a zone, head or drip line waters, for the coverage shown while it's focused.
  const sprinklers = details.sprinklers.map((z, i) => {
    const heads = z.heads.map((h) => /** @type {SceneHead} */ ({
      x: h.x, y: h.y, top: groundTop(details, h.x, h.y),
      arc: h.arc && [h.arc[0], (((h.arc[1] - h.arc[0]) % 360) + 360) % 360],
      radius: h.radius ?? z.radius ?? MODEL_THROW[z.kind],
      guessed: h.radius == null && z.radius == null && !details.example,
    }));
    // The inches an hour each puts down on its area (MODEL_ROTOR_FLOW).
    for (const h of heads) {
      const area = ((h.arc ? h.arc[1] : 360) / 360) * Math.PI * h.radius ** 2;
      h.rate = z.kind === "spray" ? MODEL_SPRAY_RATE : (MODEL_INCHES_AN_HOUR * MODEL_ROTOR_FLOW) / area;
    }
    // Its drip lines, each point on the ground or bed under it, and the inches an hour each puts on its strip; none in
    // a house the cloud service was sent before there were any.
    const drips = (z.drips ?? []).map((d) => {
      const runs = d.runs.map((run) => run.map(([x, y]) => /** @type {Vec} */ ([x, y, groundTop(details, x, y)])));
      const length = runs.reduce((sum, run) => sum + run.slice(1).reduce((l, q, k) => l + Math.hypot(q[0] - run[k][0], q[1] - run[k][1]), 0), 0);
      return /** @type {SceneDrip} */ ({ ...d, top: groundTop(details, ...d.feed), runs, length, rate: (231 * d.flow) / (12 * d.spacing * d.width) });
    });
    const named = [
      heads.length ? `${heads.length} ${z.kind === "spray" ? "spray head" : "rotor"}${heads.length === 1 ? "" : "s"}` : "",
      drips.length ? (drips.length === 1 ? "a drip line" : `${drips.length} drip lines`) : "",
    ].filter((n) => n).join(" and ");
    const kind = named[0].toUpperCase() + named.slice(1);
    // The points it reaches, and the ones it can be centered on: its heads and drip lines' feeds.
    const centers = [...heads.map((h) => [h.x, h.y, h.top]), ...drips.map((d) => [...d.feed, d.top])];
    const spots = [...centers, ...drips.flatMap((d) => d.runs.flat())];
    const [xs, ys, zs] = [0, 1, 2].map((k) => spots.map((p) => p[k]));
    const bbox = [Math.min(...xs) - 0.3, Math.min(...ys) - 0.3, Math.min(...zs) - 0.1, Math.max(...xs) + 0.3, Math.max(...ys) + 0.3, Math.max(...zs) + 0.2];
    const [mx, my] = [(bbox[0] + bbox[3]) / 2, (bbox[1] + bbox[4]) / 2];
    const middle = centers.reduce((a, b) => (Math.hypot(b[0] - mx, b[1] - my) < Math.hypot(a[0] - mx, a[1] - my) ? b : a));
    const item = outside(`sprinklers:${i}`, z, kind, "Sprinklers", bbox, { center: [middle[0], middle[1], middle[2] + 0.1], water: { heads, drips, of: z.name } });
    const headItems = heads.map((h, k) => {
      const head = { name: `Head ${k + 1}`, known: z.known };
      const water = { heads: [h], drips: [], of: `${head.name} of ${z.name}` };
      const box = [h.x - 0.3, h.y - 0.3, h.top - 0.1, h.x + 0.3, h.y + 0.3, h.top + 0.2];
      return outside(`sprinkler:${i}:${k}`, head, z.kind === "spray" ? "Spray head" : "Rotor", "Sprinklers", box, { where: z.name, center: [h.x, h.y, h.top + 0.1], water });
    });
    const dripItems = drips.map((d, k) => {
      const line = { name: `Drip line ${k + 1}`, known: z.known };
      const water = { heads: [], drips: [d], of: `${line.name} of ${z.name}` };
      const points = [[...d.feed, d.top], ...d.runs.flat()];
      const [px, py, pz] = [0, 1, 2].map((k) => points.map((p) => p[k]));
      const box = [Math.min(...px) - 0.3, Math.min(...py) - 0.3, Math.min(...pz) - 0.1, Math.max(...px) + 0.3, Math.max(...py) + 0.3, Math.max(...pz) + 0.1];
      return outside(`drip:${i}:${k}`, line, "Drip line", "Sprinklers", box, { where: z.name, water });
    });
    const parts = [...headItems, ...dripItems];
    item.ids = [parts[0].id, /** @type {Item} */ (parts.at(-1)).id]; // a zone has a head or a drip line
    return { ...z, heads, drips, item, headItems, dripItems };
  });
  const roofs = details.roofs.map((r, i) => ({ ...r, item: add({ key: `roof:${i}`, name: r.name, kind: "Roof", group: "Roof", where: "Roof", known: r.known, level: null, whole: true, bbox: [r.x, r.y, r.eave - MODEL_ROOF_DEPTH, r.x + r.width, r.y + r.depth, r.peak] }) }));
  const roofVents = details.roof_vents.flatMap((v, i) => {
    const under = roofs.filter((r) => onRoof(r, v.x, v.y));
    if (!under.length) return [];
    const z = Math.max(...under.map((r) => roofTop(r, v.x, v.y)));
    const kind = v.kind ?? "pipe";
    const [width, height] = [v.width ?? MODEL_ROOF_VENT[kind][0], v.height ?? MODEL_ROOF_VENT[kind][1]];
    const r = width / 2 + (kind === "chimney" ? MODEL_CHIMNEY_CAP[0] : 0); // out to its cap's edge
    return [{ ...v, kind, width, height, z, item: add({ key: `vent:${i}`, name: v.name, kind: MODEL_KINDS[kind], group: "Roof", where: "Roof", known: v.known, level: null, whole: true, bbox: [v.x - r, v.y - r, z, v.x + r, v.y + r, z + height] }) }];
  });
  const lot = details.lot;
  const [lx0, ly0, lx1, ly1] = [Math.min(...lot.map((p) => p[0])), Math.min(...lot.map((p) => p[1])), Math.max(...lot.map((p) => p[0])), Math.max(...lot.map((p) => p[1]))];
  const [lowest, highest] = groundRange(details, lot);
  const lawn = add({ key: "lawn", name: "Lawn", kind: "Yard", where: "Outside", level: null, bbox: [lx0, ly0, lowest, lx1, ly1, highest] });
  // Each slope a part too, the lawn on it its faces, so it can be picked and say how far it falls.
  const slopes = details.slopes.map((s, i) => {
    const [a, b] = s.between;
    const box = s.down === "back" || s.down === "front" ? [lx0, Math.max(a, ly0), lx1, Math.min(b, ly1)] : [Math.max(a, lx0), ly0, Math.min(b, lx1), ly1];
    const falls = `Falls ${+s.fall.toFixed(2)} ft toward the ${s.down}`;
    return { ...s, item: outside(`slope:${i}`, s, "Slope", "Yard", [box[0], box[1], details.grade - s.fall, box[2], box[3], details.grade], { falls }) };
  });
  const cladding = Object.fromEntries(details.claddings.map((c) => [`${c.room}|${c.wall}`, c.finish]));

  const steps = details.steps.flatMap((t, i) => {
    const q = t.room != null ? named(t.room) : null;
    if (t.room != null && !q) return [];
    const bbox = [t.x, t.y, t.bottom, t.x + t.width, t.y + t.depth, t.top];
    return [{ ...t, item: add({ key: `steps:${i}`, name: t.name, kind: "Steps", group: "Steps", where: q ? q.name : "Outside", known: t.known, level: q ? q.pieces[0].elevation : null, bbox }) }];
  });

  // The levels, highest first, each at its highest floor's elevation: a garage a step down is on the main floor's.
  const levels = [...places.reduce((m, q) => m.set(q.floor, Math.max(m.get(q.floor) ?? -Infinity, q.pieces[0].elevation)), /** @type {Map<string, number>} */ (new Map()))]
    .sort((a, b) => b[1] - a[1]);
  const bottom = Math.min(lowest, ...pieces.map(([, p]) => p.base)) - 1.5;
  const high = Math.max(...items.map((item) => item.bbox[5]));
  const [x0, y0, x1, y1] = [Math.min(lx0, ...items.map((i) => i.bbox[0])), Math.min(ly0, ...items.map((i) => i.bbox[1])), Math.max(lx1, ...items.map((i) => i.bbox[3])), Math.max(ly1, ...items.map((i) => i.bbox[4]))];
  const radius = Math.hypot(x1 - x0, y1 - y0, high - bottom) / 2;
  // The house and its roofs, which the view frames until it's zoomed: in at `fit` times the whole scene.
  const house = [...places.map((q) => q.item), ...roofs.map((r) => r.item)].map((item) => item.bbox);
  const [hx0, hy0, hz0, hx1, hy1, hz1] = [0, 1, 2, 3, 4, 5].map((k) => (k < 3 ? Math.min : Math.max)(...house.map((b) => b[k])));
  return {
    details, places, pieces, openings, closets, fixtures, grounds, trees, hedges, sheds, fences, steps, sprinklers, roofs, roofVents, lot, lawn, slopes, cladding, items, levels, bottom, radius,
    center: [(x0 + x1) / 2, (y0 + y1) / 2, (bottom + high) / 2],
    houseCenter: [(hx0 + hx1) / 2, (hy0 + hy1) / 2, (hz0 + hz1) / 2],
    fit: Math.max(1, radius / (1.1 * (Math.hypot(hx1 - hx0, hy1 - hy0, hz1 - hz0) / 2))),
    colors: colors(details),
    wall,
  };
}

// The proposal the detailed view shows in place of things as they are: the one chosen, while the house still has it.
function modelProposal() {
  return (state.details?.proposals ?? []).find((p) => p.name === state.modelProposal) ?? null;
}

// The scene for the page, from its state, with the proposal chosen in place of things as they are.
function pageModelScene() {
  const proposal = modelProposal();
  const details = state.details && proposal ? { ...state.details, sprinklers: proposal.sprinklers } : state.details;
  return modelScene({ rooms: indoors(), areas: state.areas, details, wall: state.wall ?? MODEL_WALL, colors: modelColors });
}

// The theme's colors, but where the house has its own, like its siding, as [r, g, b] from 0 to 1.
/** @param {SceneDetails} details @returns {ModelColors} */
function modelColors(details) {
  return Object.fromEntries(MODEL_TOKENS.map((token) => {
    const own = details.colors[token]?.[matchMedia("(prefers-color-scheme: dark)").matches ? 1 : 0];
    const hex = own ?? getComputedStyle(document.documentElement).getPropertyValue(`--model-${token}`).trim();
    return [token, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)];
  }));
}

// Whether an item shows when cut away to `mode`: a level, or "outside" for
// the whole house, with its roof, and its trees unless they're hidden.
/** @param {Scene} scene @param {string} mode @param {boolean} [trees] @returns {(item: Item) => boolean} */
function modelShows(scene, mode, trees = true) {
  const level = mode === "outside" ? Infinity : (scene.levels.find(([floor]) => floor === mode)?.[1] ?? Infinity);
  return (item) => (trees || !item.tree) && (item.whole ? mode === "outside" : item.level == null || item.level <= level + 1e-6);
}

// The middle of an item, or of what shows of it when its walls are cut away, or the point it's centered on.
/** @param {Item} item @param {string} mode @returns {Vec} */
function modelCenter(item, mode) {
  if (item.center) return item.center;
  const [x0, y0, z0, x1, y1, z1] = item.bbox;
  const top = mode === "outside" || item.level == null ? z1 : Math.min(z1, item.level + MODEL_CUT);
  return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + top) / 2];
}

// --- Geometry: triangles, each vertex its position, normal, color and the id of what it's part of

function modelMesh() {
  /** @type {number[][]} */
  const [data, wet] = [[], []];
  // A flat polygon, its normal (Newell's) pointing away from the center of the solid it's a face of. The lawn's
  // and planted beds' tops are `watered`, kept apart to come last, so they can be drawn by the sprinklers' coverage.
  /** @param {Vec[]} points @param {RGB} color @param {number} id @param {Vec} center @param {boolean} [watered] */
  const face = (points, color, id, center, watered = false) => {
    let [nx, ny, nz] = [0, 0, 0];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]);
      ny += (p[2] - q[2]) * (p[0] + q[0]);
      nz += (p[0] - q[0]) * (p[1] + q[1]);
    });
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) return; // no area
    const mid = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
    const sign = (mid[0] - center[0]) * nx + (mid[1] - center[1]) * ny + (mid[2] - center[2]) * nz < 0 ? -1 : 1;
    const n = [nx, ny, nz].map((v) => (sign * v) / length);
    const into = watered ? wet : data;
    for (let i = 1; i < points.length - 1; i++) {
      for (const p of [points[0], points[i], points[i + 1]]) into.push(p[0], p[1], p[2], n[0], n[1], n[2], color[0], color[1], color[2], id);
    }
  };
  // A convex solid from its faces, each [points, color].
  /** @param {[Vec[], RGB][]} faces @param {number} id */
  const solid = (faces, id) => {
    const all = faces.flatMap(([points]) => points);
    const center = [0, 1, 2].map((k) => all.reduce((sum, p) => sum + p[k], 0) / all.length);
    for (const [points, color] of faces) face(points, color, id, center);
  };
  return { data, wet, face, solid };
}
/** @typedef {ReturnType<typeof modelMesh>} Mesh the triangles of a view, and how to add faces and solids to them */

// Colors for a six-sided solid's faces: one for all, or {top, bottom, sides: [four]}.
/** @param {Colors} colors @returns {Faces} */
function faceColors(colors) {
  return Array.isArray(colors) && typeof colors[0] === "number" ? { top: colors, bottom: colors, sides: [colors, colors, colors, colors] } : /** @type {Faces} */ (colors);
}

// A six-sided solid from its four bottom corners, in order around, and the four top corners over them.
/** @param {Mesh} mesh @param {Vec[]} bottom @param {Vec[]} top @param {Colors} colors @param {number} id */
function hexa(mesh, bottom, top, colors, id) {
  const c = faceColors(colors);
  /** @type {[Vec[], RGB][]} */
  const faces = [[bottom, c.bottom], [top, c.top]];
  for (let i = 0; i < 4; i++) faces.push([[bottom[i], bottom[(i + 1) % 4], top[(i + 1) % 4], top[i]], c.sides[i]]);
  mesh.solid(faces, id);
}

// sides: back, right, front, left
/** @param {Mesh} mesh @param {Vec} from @param {Vec} to @param {Colors} colors @param {number} id */
function box(mesh, [x0, y0, z0], [x1, y1, z1], colors, id) {
  hexa(mesh, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], colors, id);
}

// A piece of wall, or something set in it: from s0 to s1 along the side's
// line, d0 to d1 inward of it, from zb up to h0 at s0 and h1 at s1. Its sides
// are its outside face, its s1 end, its inside face and its s0 end.
/**
 * @param {Mesh} mesh @param {SideLine} side @param {number[]} s @param {number[]} d @param {number} zb
 * @param {number[]} h @param {Colors} colors @param {number} id
 */
function slab(mesh, side, [s0, s1], [d0, d1], zb, [h0, h1], colors, id) {
  /** @param {number} s @param {number} d @param {number} z */
  const at = (s, d, z) => [...linePoint(side, s, d), z];
  hexa(mesh, [at(s0, d0, zb), at(s1, d0, zb), at(s1, d1, zb), at(s0, d1, zb)], [at(s0, d0, h0), at(s1, d0, h1), at(s1, d1, h1), at(s0, d1, h0)], colors, id);
}

// A run of wall, from s0 to s1 and up from base to its top: raw0 to raw1, a
// straight line along it, but no higher than cap. It's cut into cells at the
// edges of its holes and at the heights in zs, each with its outside face in
// outer(z) at its height, its inside face in inner, and its top dark where
// the wall stops, or trim as the sill under a hole: the floor's color for a
// hole down to the floor, floorAt(z, [d0, d1]) giving its height and color,
// as a doorway's threshold, which lies in the floor's plane, so the two look
// alike. A top under a floor above, which
// lies in that floor's plane, is that floor's color, topColor, for the same
// reason, where a doorway above bares it. Its ends are inner too,
// but for an end at its room's corner, end0(z) or end1(z), which is part of
// the wall around the corner's outside face. At height z it stands from d0 to
// d1 inward of its line, [d0, d1] = depth(z), or none where that's null, and
// its ends stop trim0(z) and trim1(z) short of s0 and s1, as a side wall does
// of the back and front walls across its ends, or run on past them where
// those are less than 0, as a back or front wall does to meet a side wall
// standing outside its room's plan.
/** @param {Mesh} mesh @param {ModelColors} C @param {WallRun} w @param {number} id */
function wallRun(mesh, C, w, id) {
  /** @param {number} s */
  const raw = (s) => w.raw0 + ((w.raw1 - w.raw0) * (s - w.s0)) / (w.s1 - w.s0);
  /** @param {number} s */
  const top = (s) => Math.min(raw(s), w.cap);
  const highest = Math.max(top(w.s0), top(w.s1));
  const zs = [...new Set([w.base, highest, w.cap, ...w.zs, ...w.holes.flatMap((h) => [h.z0, h.z1])])]
    .filter((z) => z >= w.base - 1e-9 && z <= highest + 1e-9)
    .sort((a, b) => a - b)
    .filter((z, i, all) => i === 0 || i === all.length - 1 || all[i + 1] - z > 0.005); // no slivers between heights a hair apart
  const ss = new Set([w.s0, w.s1, ...w.holes.flatMap((h) => [h.s0, h.s1])]);
  if (Math.abs(w.raw1 - w.raw0) > 1e-9) {
    for (const z of zs) ss.add(w.s0 + ((z - w.raw0) * (w.s1 - w.s0)) / (w.raw1 - w.raw0)); // where the top crosses each height
  }
  const sList = [...ss].filter((s) => s >= w.s0 - 1e-9 && s <= w.s1 + 1e-9).sort((a, b) => a - b);
  for (let i = 0; i < sList.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      const [za, zc] = [zs[j], zs[j + 1]];
      const zm = (za + zc) / 2;
      const [t0, t1] = [w.trim0?.(zm) ?? 0, w.trim1?.(zm) ?? 0];
      const [s0, s1] = [i === 0 ? w.s0 + t0 : Math.max(sList[i], w.s0 + t0), i === sList.length - 2 ? w.s1 - t1 : Math.min(sList[i + 1], w.s1 - t1)];
      if (s1 - s0 < 1e-6) continue;
      // A hole takes the cell, but for where it runs on past the run's ends to close a corner, which no hole reaches.
      /** @param {{s0: number, s1: number}} h */
      const within = (h) => h.s0 <= Math.max(s0, w.s0) + 1e-6 && Math.min(s1, w.s1) <= h.s1 + 1e-6;
      const holed = w.holes.some((h) => within(h) && h.z0 <= za + 1e-6 && zc <= h.z1 + 1e-6);
      for (const [sa, sb] of holed ? [[s0, w.s0], [w.s1, s1]].filter(([a, b]) => b - a > 1e-6) : [[s0, s1]]) {
        const [ta, tb] = [top(sa), top(sb)];
        const [ha, hb] = [Math.min(zc, ta), Math.min(zc, tb)];
        if (ha <= za + 1e-6 && hb <= za + 1e-6) continue; // above the wall's top
        const atTop = ha >= ta - 1e-6 && hb >= tb - 1e-6;
        const underFloor = atTop && w.topColor && ha >= raw(sa) - 1e-6 && hb >= raw(sb) - 1e-6; // not cut away
        const sill = !holed && w.holes.some((h) => within(h) && Math.abs(h.z0 - zc) < 1e-6);
        const z = (za + Math.min(ha, hb)) / 2;
        const depth = w.depth(z);
        if (!depth || depth[1] - depth[0] < 1e-6) continue;
        // A sill down to the floor whose plane it's in: its room's, or the place beyond's where it stands wholly there.
        const floor = sill && w.floorAt ? w.floorAt(zc, depth) : null;
        const threshold = floor && Math.abs(zc - floor.z) < 1e-6;
        const end0 = sa <= w.s0 + 1e-6 && w.end0 ? w.end0(z) : w.inner; // not trimmed
        const end1 = sb >= w.s1 - 1e-6 && w.end1 ? w.end1(z) : w.inner;
        const above = j + 2 < zs.length ? w.depth((zc + zs[j + 2]) / 2) : null;
        const bared = !above || above[0] > depth[0] + 1e-6 || above[1] < depth[1] - 1e-6; // stepping in over it, as a top
        const colors = { bottom: w.inner, top: underFloor ? /** @type {RGB} */ (w.topColor) : atTop ? C.cut : threshold ? floor.color : sill ? C.sash : bared ? C.cut : w.inner, sides: [w.outer(z), end1, w.inner, end0] };
        slab(mesh, w, [sa, sb], depth, za, [ha, hb], colors, id);
      }
    }
  }
}

// How high a place's wall on a side's line stands at s along it, cut away to `mode`: all the way, or 4 ft over
// its floor. Under a room shown, sitting on it, as a lower level under an upper one, it stands all the way, so
// the walls run on up to that room's without a gap.
/**
 * @param {Scene} scene @param {Place} q @param {Piece} p @param {SideLine} line @param {number} s @param {string} mode
 * @param {Vec} view
 */
function wallCap(scene, q, p, line, s, mode, view) {
  const [x, y] = linePoint(line, s, -0.01);
  if (mode === "outside" || (!occupiedAt(scene.pieces, x, y, p.elevation + 2, q) && standsWhole(scene, line, s, view))) return Infinity;
  const [ix, iy] = linePoint(line, s, 0.01);
  const shows = modelShows(scene, mode);
  const over = scene.pieces.some(([o, b]) => o !== q && shows(o.item) && b.x < ix && ix < b.x + b.width && b.y < iy && iy < b.y + b.depth
    && Math.abs(b.base - (p.elevation + p.height)) < 1e-6);
  return over ? Infinity : p.elevation + MODEL_CUT;
}

// The place's piece beyond a side's line at s along it and height z whose wall is on that line, the other side
// of the wall between the two, and that side's line: [place, piece, side, line], or null.
/**
 * @param {Scene} scene @param {Place} q @param {SideLine} line @param {Side} side @param {number} s @param {number} z
 * @returns {[Place, Piece, Side, SideLine] | null}
 */
function wallBeyond(scene, q, line, side, s, z) {
  const [x, y] = linePoint(line, s, -0.01);
  const beyond = occupiedAt(scene.pieces, x, y, z, q);
  if (!beyond) return null;
  const other = SIDE_LINES[OPPOSITE[side]](beyond[1]);
  return Math.abs(other.line - line.line) < 1e-6 ? [...beyond, OPPOSITE[side], other] : null;
}

// Where a place's wall on a side stands at s along it and height z, cut away to `mode`: [d0, d1] inward of the
// side's line, or null where it stands none. Between two places, the one whose wall stands taller there, in a
// level shown, stands all of the wall between them, so its faces are flat where the other's is cut lower, as a
// lower level's is under a higher one's; standing as tall, each stands its own side of it. A place under a room
// shown, as a crawlspace under a floor, stands whole (wallCap), so it stands the wall between it and a place beside
// it cut lower, up to that floor.
/**
 * @param {Scene} scene @param {Place} q @param {Piece} p @param {Side} side @param {number} s @param {number} z
 * @param {string} mode @param {Vec} view
 */
function wallSpan(scene, q, p, side, s, z, mode, view) {
  const line = SIDE_LINES[side](p);
  const all = p.slab[side];
  const own = all[1] > 1e-6 ? [Math.max(0, all[0]), all[1]] : null; // its side's part, if any
  const beyond = wallBeyond(scene, q, line, side, s, z);
  if (!beyond) return all;
  const [o, b, , otherLine] = beyond;
  if (!modelShows(scene, mode)(o.item)) return all;
  const [mine, theirs] = [wallCap(scene, q, p, line, s, mode, view), wallCap(scene, o, b, otherLine, s, mode, view)];
  return theirs > mine + 1e-6 ? null : theirs < mine - 1e-6 ? all : own;
}

// Whether a wall stands whole when cut away: an outside wall at the back as
// seen, with none of the house beyond it to hide, at s along its side's line.
/** @param {Scene} scene @param {SideLine} line @param {number} s @param {Vec} view */
function standsWhole(scene, line, s, view) {
  const outward = line.axis === "x" ? [0, -line.k] : [-line.k, 0];
  if (outward[0] * view[0] + outward[1] * view[1] > 1e-6) return false; // it faces the viewer
  const [x, y] = linePoint(line, s, -0.01);
  return !scene.pieces.some(([, o]) => {
    if (line.axis === "x") return o.x < x && x < o.x + o.width && (outward[1] < 0 ? o.y < y : o.y + o.depth > y);
    return o.y < y && y < o.y + o.depth && (outward[0] < 0 ? o.x < x : o.x + o.width > x);
  });
}

/** @param {Mesh} mesh @param {Scene} scene @param {Place} q @param {Piece} p @param {string} mode @param {Vec} view */
function placeWalls(mesh, scene, q, p, mode, view) {
  const C = scene.colors;
  const inner = C[q.finish.walls];
  /** @param {number[][]} spans @param {number} s */
  const covers = (spans, s) => spans.some(([a, b]) => a - 1e-6 <= s && s <= b + 1e-6);
  for (const [side, sideLine] of /** @type {[Side, (p: Rect) => SideLine][]} */ (Object.entries(SIDE_LINES))) {
    const line = sideLine(p);
    for (const [a, b] of p.walls[side]) {
      // Left and right walls stop at the back and front walls, which run past them.
      const across = line.axis === "y"
        ? /** @type {[Side, number, number][]} */ ([["back", a, p.y], ["front", b, p.y + p.depth]]).map(([end, s, at]) => (Math.abs(s - at) < 1e-6 && covers(p.walls[end], line.line) ? end : null))
        : [null, null];
      const edges = scene.pieces.filter(([o]) => o !== q).flatMap(([, o]) => (line.axis === "x" ? [o.x, o.x + o.width] : [o.y, o.y + o.depth]));
      const ss = [...new Set([a, b, ...edges.filter((s) => s > a && s < b)])].sort((u, v) => u - v);
      for (let i = 0; i < ss.length - 1; i++) {
        const [sa, sb] = [ss[i], ss[i + 1]];
        const mid = (sa + sb) / 2;
        const [fx, fy] = linePoint(line, mid, -0.01); // just past the wall
        const whole = wallCap(scene, q, p, line, mid, mode, view) === Infinity;
        /** @param {number} s */
        const raw = (s) => p.top(...linePoint(line, s, 0));
        const zs = [p.elevation];
        /** @param {number} x @param {number} y */
        const beyond = (x, y) => {
          for (const [o, b2] of scene.pieces) {
            if (o !== q && b2.x < x && x < b2.x + b2.width && b2.y < y && y < b2.y + b2.depth) zs.push(b2.base, b2.top(x, y), b2.elevation + MODEL_CUT);
          }
        };
        beyond(fx, fy);
        /** @param {number} z */
        const depth = (z) => wallSpan(scene, q, p, side, mid, z, mode, view);
        // A left or right wall stops short of a wall across an end by as much of it as stands in the plan, where any
        // of it stands, so it runs on through the corner over where that wall is cut away, as an inside wall does under
        // an outside wall standing whole, and the corner isn't left open.
        /** @param {Side | null} end @returns {((z: number) => number) | null} */
        const trim = (end) => {
          if (!end) return null;
          const across = SIDE_LINES[end](p);
          const s = line.line + line.k * 0.01;
          const [cx, cy] = linePoint(across, s, -0.01);
          beyond(cx, cy);
          const mine = wallCap(scene, q, p, across, s, mode, view);
          if (mine < Infinity) zs.push(mine);
          return (z) => {
            const there = wallBeyond(scene, q, across, end, s, z);
            const theirs = there && modelShows(scene, mode)(there[0].item) ? wallCap(scene, there[0], there[1], there[3], s, mode, view) : -Infinity;
            return z > Math.max(mine, theirs) ? 0 : Math.max(0, p.slab[end][1]);
          };
        };
        // A back or front wall runs on past an end as far as the wall across it there stands outside the room's
        // plan, all of a wall between two places, so the corner is closed, as high as that one stands, but where
        // the place beyond has its own wall in line with this one standing there.
        /** @param {"left" | "right"} end @returns {((z: number) => number) | null} */
        const extend = (end) => {
          if (!covers(p.walls[end], line.line)) return null;
          const s = line.line + line.k * 0.01;
          beyond(...linePoint(SIDE_LINES[end](p), s, -0.01));
          const past = linePoint(line, end === "left" ? p.x - 0.01 : p.x + p.width + 0.01, 0.01); // the corner beyond
          beyond(...past);
          const stands = wallCap(scene, q, p, SIDE_LINES[end](p), s, mode, view); // how high the wall across stands
          if (stands < Infinity) zs.push(stands);
          return (z) => {
            if (z > stands) return 0;
            const there = occupiedAt(scene.pieces, ...past, z, q);
            if (there && modelShows(scene, mode)(there[0].item)) {
              const its = SIDE_LINES[side](there[1]);
              if (Math.abs(its.line - line.line) < 1e-6 && z <= wallCap(scene, there[0], there[1], its, past[line.axis === "x" ? 0 : 1], mode, view)) return 0;
            }
            return -Math.max(0, -(wallSpan(scene, q, p, end, s, z, mode, view)?.[0] ?? 0));
          };
        };
        const [trim0, trim1] = line.axis === "y"
          ? [i === 0 ? trim(across[0]) : null, i === ss.length - 2 ? trim(across[1]) : null] // at the run's own ends
          : [Math.abs(sa - p.x) < 1e-6 ? extend("left") : null, Math.abs(sb - p.x - p.width) < 1e-6 ? extend("right") : null];
        const highest = Math.max(raw(sa), raw(sb));
        const holes = scene.openings
          .filter((o) => o.through && o.axis === line.axis && Math.abs(o.line - line.line) < 1e-6)
          .filter((o) => o.s0 < sb && sa < o.s1 && o.z0 < highest && p.base < o.z1)
          .map((o) => ({ s0: Math.max(o.s0, sa), s1: Math.min(o.s1, sb), z0: o.z0, z1: o.z1 }));
        // The outside face of the wall on a side, at height z, with x, y just past it.
        /** @param {Side} wallSide @param {number} x @param {number} y @returns {(z: number) => RGB} */
        const outside = (wallSide, x, y) => (z) => {
          const there = occupiedAt(scene.pieces, x, y, z, q);
          if (there) return C[there[0].finish.walls]; // the wall's face in the place beyond, where it stands that side
          if (z < p.elevation) return p.ground ? C.foundation : C.siding;
          return q.finish.walls === "concrete" ? C.foundation : C[scene.cladding[`${q.name}|${wallSide}`]] ?? C.siding;
        };
        // An end at the room's corner is part of the outside face of the wall around the corner, so it's
        // colored as that is just past it, across the middle of this wall.
        /** @param {number} s @param {[Side, number]} end */
        const corner = (s, [endSide, at]) => {
          if (Math.abs(s - at) > 1e-6) return null;
          const out = endSide === "left" || endSide === "back" ? -0.01 : 0.01;
          const middle = line.line + (line.k * (p.slab[side][0] + p.slab[side][1])) / 2; // within the wall
          const [x, y] = line.axis === "x" ? [at + out, middle] : [middle, at + out];
          beyond(x, y);
          return outside(endSide, x, y);
        };
        /** @type {[Side, number][]} */
        const ends = line.axis === "x" ? [["left", p.x], ["right", p.x + p.width]] : [["back", p.y], ["front", p.y + p.depth]];
        // An end partway along, where what's beyond the wall changes and so may how far out it stands, is part of
        // the face of whatever it stands out into there: the outside face, or a place's beyond, or else its own.
        /** @param {number} s @param {number} dir @returns {(z: number) => RGB} */
        const along = (s, dir) => {
          beyond(...linePoint(line, s + dir * 0.01, -scene.wall / 4));
          return (z) => {
            const d = depth(z);
            return d && d[0] < -1e-6 ? outside(side, ...linePoint(line, s + dir * 0.01, d[0] / 2))(z) : inner;
          };
        };
        const [end0, end1] = [corner(sa, ends[0]) ?? along(sa, -1), corner(sb, ends[1]) ?? along(sb, 1)]; // where it isn't trimmed
        const outer = outside(side, fx, fy);
        // A floor over the wall's top, as a room's over the crawlspace under it.
        const [mx, my] = linePoint(line, (sa + sb) / 2, (p.slab[side][0] + p.slab[side][1]) / 2);
        const over = scene.pieces.find(([o, b2]) => o !== q && b2.x < mx && mx < b2.x + b2.width && b2.y < my && my < b2.y + b2.depth
          && Math.abs(b2.elevation - raw(sa)) < 1e-6 && Math.abs(b2.elevation - raw(sb)) < 1e-6);
        const topColor = over ? C[over[0].finish.floor] : null;
        // The floor a sill at height z lies in the plane of: its room's, or, standing wholly past its side, as it can
        // for the place beyond (wallSpan), that place's.
        /** @param {number} z @param {number[]} depth */
        const floorAt = (z, [, d1]) => {
          const there = d1 <= 1e-6 && wallBeyond(scene, q, line, side, mid, z - 0.01);
          return there ? { z: there[1].elevation, color: C[there[0].finish.floor] } : { z: p.elevation, color: C[q.finish.floor] };
        };
        wallRun(mesh, C, { ...line, depth, trim0, trim1, s0: sa, s1: sb, base: p.base, raw0: raw(sa), raw1: raw(sb), cap: whole ? Infinity : p.elevation + MODEL_CUT, zs, holes, inner, outer, end0, end1, floorAt, topColor }, q.item.id);
      }
    }
  }
  // The floor, its edges just inside the walls it has.
  /** @param {Side} side */
  const e = (side) => (p.walls[side].length ? 0.01 : 0);
  const sides = Array(4).fill(inner);
  const floor = [p.x + e("left"), p.y + e("back"), p.x + p.width - e("right"), p.y + p.depth - e("front")];
  for (const [x0, y0, x1, y1] of stairwells(scene, p, floor)) {
    box(mesh, [x0, y0, p.elevation - 0.25], [x1, y1, p.elevation], { top: C[q.finish.floor], bottom: inner, sides }, q.item.id);
  }
}

// What fills a door or window from outside, or a vent's grilles, cut away with its wall.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneOpening} o @param {string} mode @param {Vec} view */
function openingPanels(mesh, scene, o, mode, view) {
  const C = scene.colors;
  const mid = (o.s0 + o.s1) / 2;
  // In its wall, standing as tall as the taller of its room's and the place beyond's, if any.
  const beyond = wallBeyond(scene, o.place, o, o.wall, mid, (o.z0 + o.z1) / 2);
  const shown = beyond && modelShows(scene, mode)(beyond[0].item);
  const cap = Math.max(wallCap(scene, o.place, o.piece, o, mid, mode, view), shown ? wallCap(scene, beyond[0], beyond[1], beyond[3], mid, mode, view) : -Infinity);
  const [s0, s1, z0, z1] = [o.s0, o.s1, o.z0, Math.min(o.z1, cap)];
  if (z1 <= z0 + 1e-6) return;
  /** @type {Part} */
  const part = (s, d, [za, zb], color) => slab(mesh, o, s, d, za, [zb, zb], color, o.item.id);
  const [d0, d1] = o.piece.slab[o.wall];
  /** @param {number} f */
  const depth = (f) => d0 + f * (d1 - d0);
  /** @param {number} f0 @param {number} f1 */
  const across = (f0, f1) => [depth(f0), depth(f1)];
  if (o.kind === "vent") {
    part([s0, s1], [d1, d1 + 0.04], [z0, z1], C.grille);
    part([s0, s1], [d0 - 0.04, d0], [z0, z1], C.grille);
    return;
  }
  if (o.closet) { // a closet's doors, set into the wall, meeting in the middle, white or in its finish or the closet's
    part([s0, s1], across(0.35, 0.65), [z0, z1], C[o.finish ?? o.closet.finish ?? "white"] ?? C.white);
    part([(s0 + s1) / 2 - 0.03, (s0 + s1) / 2 + 0.03], across(0.3, 0.7), [z0, z1 - 0.01], C.seam); // just under their tops
    return;
  }
  if (o.kind === "opening") return; // a doorway with no door stands open
  if (!o.exterior) { // a door inside, closed, in white unless it has a finish
    if (o.kind === "door") doorPanel(part, C, o, [s0, s1, z0, z1], across, C[o.finish ?? "white"] ?? C.white);
    return;
  }
  doorOrWindow(part, C, o, [s0, s1, z0, z1], depth);
  // A window's raised border, the house's window_border wide all round it, standing out from the wall's outside
  // face, cut away with it.
  const w = scene.details.window_border;
  if (o.kind !== "window" || !(w > 0)) return;
  const [out, top, color] = [[d0 - MODEL_BORDER_RAISE, d0], Math.min(o.z1 + w, cap), C["window-border"]];
  part([s0 - w, s0], out, [z0 - w, top], color);
  part([s1, s1 + w], out, [z0 - w, top], color);
  part([s0, s1], out, [z0 - w, z0], color);
  if (o.z1 < cap) part([s0, s1], out, [o.z1, top], color);
}

// An outside door or window from s0 to s1 and z0 to z1, its parts at depths d(f), for f from 0 at the wall's
// outside face to 1 at its inside: a door's panel, in its finish or else the door color, a garage door's with
// its seams, or a window's or sliding door's glass in a frame, split down the middle if it's wide. The glass
// stops just inside the frame's edges, so the two never share a face, which would flicker where it shows:
// atop a level cut away, or on a shed.
/**
 * @param {Part} part @param {ModelColors} C @param {WallOpening} o @param {number[]} span
 * @param {(f: number) => number} d
 */
function doorOrWindow(part, C, o, [s0, s1, z0, z1], d) {
  /** @param {number} f0 @param {number} f1 */
  const across = (f0, f1) => [d(f0), d(f1)];
  if (o.kind === "door") return doorPanel(part, C, o, [s0, s1, z0, z1], across, C[o.finish ?? "door"] ?? C.door);
  if (o.kind === "garage door") {
    part([s0, s1], across(0.35, 0.65), [z0, z1], C["garage-door"]);
    for (const f of [0.25, 0.5, 0.75]) { // its panels' seams
      const z = z0 + f * o.height;
      if (z + 0.04 < z1) part([s0 + 0.2, s1 - 0.2], across(0.3, 0.35), [z - 0.04, z + 0.04], C.seam);
    }
    return;
  }
  const [bar, frame] = [0.15, across(0.2, 0.8)];
  part([s0 + 0.01, s1 - 0.01], across(0.45, 0.55), [z0 + 0.01, z1 - 0.01], C.glass);
  part([s0, s0 + bar], frame, [z0, z1], C.sash);
  part([s1 - bar, s1], frame, [z0, z1], C.sash);
  part([s0, s1], frame, [z0, z0 + bar], C.sash);
  if (z1 >= o.z1 - 1e-6) part([s0, s1], frame, [z1 - bar, z1], C.sash);
  const mid = (s0 + s1) / 2;
  if (s1 - s0 > 3.5) part([mid - bar / 2, mid + bar / 2], frame, [z0, z1], C.sash);
}

// A door's panel from s0 to s1 and z0 to z1, its depths across(f0, f1) as doorOrWindow's, in color, with a
// window high in it if it has panes, o.panes across and down: the panel around the window, set in from its sides,
// and the glass, just inside the panel's edges, behind muntins between the panes in the panel's color.
/**
 * @param {Part} part @param {ModelColors} C @param {WallOpening} o @param {number[]} span
 * @param {(f0: number, f1: number) => number[]} across @param {RGB} color
 */
function doorPanel(part, C, o, [s0, s1, z0, z1], across, color) {
  const panel = across(0.35, 0.65);
  const [ws0, ws1, wz0, wz1] = [o.s0 + 0.15 * (o.s1 - o.s0), o.s1 - 0.15 * (o.s1 - o.s0), o.z1 - 0.27 * o.height, o.z1 - 0.08 * o.height];
  if (!o.panes || z1 <= wz0 + 1e-6) return part([s0, s1], panel, [z0, z1], color);
  const top = Math.min(wz1, z1); // cut away with its wall
  part([s0, s1], panel, [z0, wz0], color);
  part([s0, ws0], panel, [wz0, top], color);
  part([ws1, s1], panel, [wz0, top], color);
  if (z1 > wz1) part([s0, s1], panel, [wz1, z1], color);
  part([ws0 + 0.01, ws1 - 0.01], across(0.45, 0.55), [wz0 + 0.01, top - 0.01], C.glass);
  const [[cols, rows], bar, muntin] = [o.panes, 0.05, across(0.4, 0.6)];
  for (let i = 1; i < cols; i++) {
    const s = ws0 + (i * (ws1 - ws0)) / cols;
    part([s - bar / 2, s + bar / 2], muntin, [wz0, top], color);
  }
  for (let j = 1; j < rows; j++) {
    const z = wz0 + (j * (wz1 - wz0)) / rows;
    if (z + bar / 2 < top) part([ws0, ws1], muntin, [z - bar / 2, z + bar / 2], color);
  }
}

// A floor's rectangle, x0, y0, x1, y1, in cells around its stairwells: wherever a flight in a room climbs to
// this floor from below.
/** @param {Scene} scene @param {Piece} p @param {number[]} rect @returns {number[][]} */
function stairwells(scene, p, [x0, y0, x1, y1]) {
  const holes = scene.steps
    .filter((t) => t.room != null && Math.abs(t.top - p.elevation) < 1e-6 && t.bottom < t.top)
    .map((t) => [Math.max(t.x, x0), Math.max(t.y, y0), Math.min(t.x + t.width, x1), Math.min(t.y + t.depth, y1)])
    .filter(([a, b, c, d]) => c > a + 1e-6 && d > b + 1e-6);
  if (!holes.length) return [[x0, y0, x1, y1]];
  /** @param {number} lo @param {number} hi @param {number[]} edges */
  const cuts = (lo, hi, edges) => [...new Set([lo, hi, ...edges.filter((v) => v > lo && v < hi)])].sort((u, v) => u - v);
  const [xs, ys] = [cuts(x0, x1, holes.flatMap((h) => [h[0], h[2]])), cuts(y0, y1, holes.flatMap((h) => [h[1], h[3]]))];
  /** @type {number[][]} */
  const cells = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < ys.length; j++) {
      const [x, y] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
      if (!holes.some(([a, b, c, d]) => a < x && x < c && b < y && y < d)) cells.push([xs[i], ys[j], xs[i + 1], ys[j + 1]]);
    }
  }
  return cells;
}

// A closet's walls, but where it's against its room's, with doors across one side, white or in its finish. It can
// stand across its room's pieces, against the walls of any of them.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneCloset} c @param {string} mode */
function closetWalls(mesh, scene, c, mode) {
  const C = scene.colors;
  const [p, t] = [c.piece, MODEL_CLOSET_WALL];
  // Each side, and the stretches of it against its room's walls: its pieces' walls on the same line.
  /** @type {Record<string, SideLine & {against: {s0: number, s1: number, piece: Piece}[]}>} */
  const sides = Object.fromEntries(/** @type {[Side, (p: Rect) => SideLine][]} */ (Object.entries(SIDE_LINES)).map(([side, sideLine]) => {
    const w = sideLine({ x: c.x0, y: c.y0, width: c.x1 - c.x0, depth: c.y1 - c.y0 });
    const against = c.place.pieces
      .flatMap((o) => (Math.abs(sideLine(o).line - w.line) > 1e-6 ? [] : o.walls[side].map(([s0, s1]) => ({ s0: Math.max(s0, w.a), s1: Math.min(s1, w.b), piece: o }))))
      .filter((r) => r.s1 - r.s0 > 1e-6);
    return [side, { ...w, against }];
  }));
  /** @param {Side} side @param {number} s */
  const wallAt = (side, s) => sides[side].against.find((r) => r.s0 - 1e-6 <= s && s <= r.s1 + 1e-6);
  const paint = C[c.place.finish.walls];
  const cap = Math.min(p.elevation + MODEL_CLOSET_HEIGHT, mode === "outside" ? Infinity : p.elevation + MODEL_CUT);
  for (const [side, w] of Object.entries(sides)) {
    // End to end, inside the room's wall at an end whose side is against one there, else to the closet's own, the
    // left and right ones between its back and front; and but where it's against the room's.
    /** @type {Side[]} */
    const [lo, hi] = w.axis === "x" ? ["left", "right"] : ["back", "front"];
    const own = w.axis === "y" ? t : 0;
    const [r0, r1] = [wallAt(lo, w.line), wallAt(hi, w.line)];
    const a = r0 ? w.a + Math.max(0, r0.piece.slab[lo][1]) : w.a + own;
    const b = r1 ? w.b - Math.max(0, r1.piece.slab[hi][1]) : w.b - own;
    const doors = { s0: a + 0.3, s1: b - 0.3, z0: p.elevation, z1: p.elevation + MODEL_CLOSET_DOOR };
    let hung = false;
    for (const [s0, s1] of subtract([a, b], w.against.map((r) => [r.s0, r.s1]))) {
      /** @param {number} s */
      const raw = (s) => p.top(...linePoint(w, s, 0));
      const holes = side === c.door && s0 <= doors.s0 && doors.s1 <= s1 ? [doors] : [];
      hung ||= holes.length > 0;
      wallRun(mesh, C, { ...w, depth: () => [0, t], s0, s1, base: p.elevation, raw0: raw(s0), raw1: raw(s1), cap, zs: [], holes, inner: paint, outer: () => paint }, c.item.id);
    }
    if (hung) {
      const z1 = Math.min(doors.z1, cap);
      slab(mesh, w, [doors.s0, doors.s1], [0.3 * t, 0.7 * t], doors.z0, [z1, z1], C[c.finish ?? "white"] ?? C.white, c.item.id);
      const mid = (doors.s0 + doors.s1) / 2; // where the two doors meet
      slab(mesh, w, [mid - 0.03, mid + 0.03], [0.25 * t, 0.75 * t], doors.z0, [z1 - 0.01, z1 - 0.01], C.seam, c.item.id); // just under their tops
    }
  }
}

// A polygon's area, positive if its corners go counterclockwise with y up.
/** @param {number[][]} points */
function polygonArea(points) {
  return points.reduce((sum, [x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length];
    return sum + (x1 * y2 - x2 * y1) / 2;
  }, 0);
}

// The part of a polygon inside a rectangle (Sutherland-Hodgman).
/** @param {number[][]} points @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 */
function clipToRect(points, x0, y0, x1, y1) {
  let out = points;
  for (const [k, v, sign] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const input = out;
    out = [];
    input.forEach((a, i) => {
      const b = input[(i + 1) % input.length];
      const [inA, inB] = [(a[k] - v) * sign >= -1e-9, (b[k] - v) * sign >= -1e-9];
      if (inA) out.push(a);
      if (inA !== inB) {
        const t = (v - a[k]) / (b[k] - a[k]);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    });
    if (!out.length) return [];
  }
  return out;
}

// A simple polygon cut into triangles, by clipping off its ears.
/** @param {number[][]} points */
function triangulate(points) {
  let left = points.filter((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9;
  });
  const sign = Math.sign(polygonArea(left));
  /** @param {number[]} a @param {number[]} b @param {number[]} c */
  const turn = (a, b, c) => sign * ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  /** @type {number[][][]} */
  const triangles = [];
  while (left.length > 3) {
    const n = left.length;
    const ear = left.findIndex((b, i) => {
      const [a, c] = [left[(i + n - 1) % n], left[(i + 1) % n]];
      if (turn(a, b, c) < 0) return false; // a corner turning in
      return !left.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0);
    });
    if (ear < 0) break; // not a simple polygon after all
    const [a, b, c] = [left[(ear + n - 1) % n], left[ear], left[(ear + 1) % n]];
    if (Math.abs(turn(a, b, c)) > 1e-12) triangles.push([a, b, c]); // a straight corner just goes
    left = left.filter((_, i) => i !== ear);
  }
  if (left.length === 3) triangles.push(left);
  return triangles;
}

// The ground: the lot as a block of earth in its outline, lawn on top but
// where the house, porches and paving are, stepping down under the house to
// its lowest walls. Where a level is cut away with nothing under it, its
// footprint shows as slab. Paving that runs past the lot stops at its edge.
// Its top is cut where it bends too, where slopes start and end, so each
// cell lies flat on it, and the lawn on a slope is the slope's.
/** @param {Mesh} mesh @param {Scene} scene @param {(item: Item) => boolean} shows */
function earth(mesh, scene, shows) {
  const C = scene.colors;
  const [details, lot, b] = [scene.details, scene.lot, scene.bottom];
  /** @param {number} x @param {number} y */
  const ground = (x, y) => groundAt(details, x, y);
  const bends = groundBends(details);
  const [lx0, ly0, , lx1, ly1] = scene.lawn.bbox;
  const rects = [...scene.pieces.map(([, p]) => p), ...scene.grounds.filter((g) => !g.outline)];
  /** @param {number} lo @param {number} hi @param {number[]} edges */
  const breaks = (lo, hi, edges) => [...new Set([lo, hi, ...edges.map((v) => Math.min(Math.max(v, lo), hi))])].sort((u, v) => u - v);
  const cutouts = scene.grounds.flatMap((g) => g.cutouts ?? []);
  const xs = breaks(lx0, lx1, [...rects.flatMap((r) => [r.x, r.x + r.width]), ...cutouts.flatMap(([x, , w]) => [x, x + w]), ...lot.map((p) => p[0]), ...bends.xs]);
  const ys = breaks(ly0, ly1, [...rects.flatMap((r) => [r.y, r.y + r.depth]), ...cutouts.flatMap(([, y, , d]) => [y, y + d]), ...lot.map((p) => p[1]), ...bends.ys]);
  /** @param {Rect} r @param {number} x @param {number} y */
  const inside = (r, x, y) => r.x < x && x < r.x + r.width && r.y < y && y < r.y + r.depth;
  /** @param {number} x @param {number} y */
  const onSlope = (x, y) => scene.slopes.find((s) => {
    const [a, b] = s.between;
    const v = s.down === "back" || s.down === "front" ? y : x;
    return a < v && v < b;
  });
  /**
   * Each cell's shape, its top's height at x, y, its color and part, and whether sprinklers water it.
   * @type {({shape: number[][], top: (x: number, y: number) => number, color: RGB, id: number, wet: boolean} | null)[][]}
   */
  const cells = xs.slice(0, -1).map((_, i) => ys.slice(0, -1).map((_, j) => {
    const shape = clipToRect(lot, xs[i], ys[j], xs[i + 1], ys[j + 1]);
    if (shape.length < 3 || Math.abs(polygonArea(shape)) < 1e-4) return null; // outside the lot
    const [x, y] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
    const covering = scene.pieces.filter(([, p]) => inside(p, x, y));
    const shown = covering.filter(([q]) => shows(q.item));
    // Each cell's top, its height at x, y: the ground's, or under the house, level, down to its lowest walls.
    const cell = { shape, top: ground, color: C.lawn, id: onSlope(x, y)?.item.id ?? scene.lawn.id, wet: true };
    if (shown.length) {
      const top = Math.min(ground(x, y), ...shown.map(([, p]) => p.base));
      return { ...cell, top: () => top, color: C.soil, id: shown[0][0].item.id, wet: false };
    }
    if (covering.length) return { ...cell, color: C.slab, id: covering[0][0].item.id, wet: false };
    const paved = scene.grounds.find((g) => !g.outline && inside(g, x, y));
    if (!paved) return cell;
    const cut = (paved.cutouts ?? []).some(([cx, cy, w, d]) => inside({ x: cx, y: cy, width: w, depth: d }, x, y));
    return { ...cell, color: cut ? C.dirt : paving(C, paved), id: paved.item.id, wet: !cut && watered(paved) };
  }));
  cells.forEach((column, i) => column.forEach((cell, j) => {
    if (!cell) return;
    const [x0, x1, y0, y1, z] = [xs[i], xs[i + 1], ys[j], ys[j + 1], cell.top];
    const center = [(x0 + x1) / 2, (y0 + y1) / 2, z((x0 + x1) / 2, (y0 + y1) / 2) - 1];
    for (const triangle of triangulate(cell.shape)) mesh.face(triangle.map(([x, y]) => [x, y, z(x, y)]), cell.color, cell.id, center, cell.wet);
    // Steps down to lower neighbors, under the house, a hair inside this cell, so a wall on the edge covers them.
    const [a0, a1, b0, b1] = [x0 + 0.005, x1 - 0.005, y0 + 0.005, y1 - 0.005];
    /** @type {[number, number, number[][]][]} */
    const neighbors = [[i - 1, j, [[a0, y0], [a0, y1]]], [i + 1, j, [[a1, y0], [a1, y1]]], [i, j - 1, [[x0, b0], [x1, b0]]], [i, j + 1, [[x0, b1], [x1, b1]]]];
    for (const [ni, nj, [[ax, ay], [bx, by]]] of neighbors) {
      const low = cells[ni]?.[nj]?.top;
      if (!low) continue;
      const [la, lb, ha, hb] = [low(ax, ay), low(bx, by), z(ax, ay), z(bx, by)];
      if (Math.max(ha - la, hb - lb) > 1e-6) mesh.face([[ax, ay, la], [bx, by, lb], [bx, by, hb], [ax, ay, ha]], C.soil, scene.lawn.id, center);
    }
  }));
  // A flat ground cut to an outline lies just over the lawn.
  for (const g of scene.grounds.filter((g) => g.outline && !(g.height > 0))) drape(mesh, details, /** @type {Point[]} */ (g.outline), [null, 0.03], paving(C, g), g.item.id, watered(g));
  // The lot's sides, down to its bottom.
  const sign = Math.sign(polygonArea(lot));
  lot.forEach(([ax, ay], i) => {
    const [bx, by] = lot[(i + 1) % lot.length];
    const length = Math.hypot(bx - ax, by - ay);
    const [ix, iy] = [(-sign * (by - ay)) / length, (sign * (bx - ax)) / length]; // inward
    const along = bendsAlong(details, [ax, ay], [bx, by]);
    along.slice(1).forEach(([qx, qy], k) => {
      const [px, py] = along[k];
      const center = [(px + qx) / 2 + ix, (py + qy) / 2 + iy, (ground(px, py) + b) / 2];
      mesh.face([[px, py, b], [qx, qy, b], [qx, qy, ground(qx, qy)], [px, py, ground(px, py)]], C.soil, scene.lawn.id, center);
    });
  });
  const middle = [(lx0 + lx1) / 2, (ly0 + ly1) / 2, b + 1];
  for (const triangle of triangulate(lot)) mesh.face(triangle.map(([x, y]) => [x, y, b]), C.soil, scene.lawn.id, middle);
}

// A flat polygon laid on the ground, `lift` over it, cut where the ground bends so each piece lies flat on it: a flat
// ground cut to an outline, or a flat ring of mulch. With `sink`, it has sides, down to that far under the ground.
/**
 * @param {Mesh} mesh @param {SceneDetails} details @param {number[][]} shape @param {[number | null, number]} heights
 * @param {RGB} color @param {number} id @param {boolean} [wet]
 */
function drape(mesh, details, shape, [sink, lift], color, id, wet = false) {
  const { xs, ys } = groundBends(details);
  const [x0, y0, x1, y1] = [Math.min(...shape.map((p) => p[0])), Math.min(...shape.map((p) => p[1])), Math.max(...shape.map((p) => p[0])), Math.max(...shape.map((p) => p[1]))];
  /** @param {number} lo @param {number} hi @param {number[]} lines */
  const cut = (lo, hi, lines) => [lo, ...[...new Set(lines)].filter((v) => lo < v && v < hi).sort((u, v) => u - v), hi];
  const [cx, cy] = [cut(x0, x1, xs), cut(y0, y1, ys)];
  /** @param {number} x @param {number} y @param {number} dz */
  const z = (x, y, dz) => groundAt(details, x, y) + dz;
  for (let i = 0; i + 1 < cx.length; i++) for (let j = 0; j + 1 < cy.length; j++) {
    const piece = cx.length === 2 && cy.length === 2 ? shape : clipToRect(shape, cx[i], cy[j], cx[i + 1], cy[j + 1]);
    if (piece.length < 3 || Math.abs(polygonArea(piece)) < 1e-6) continue;
    const [mx, my] = [(cx[i] + cx[i + 1]) / 2, (cy[j] + cy[j + 1]) / 2];
    for (const triangle of triangulate(piece)) mesh.face(triangle.map(([x, y]) => [x, y, z(x, y, lift)]), color, id, [mx, my, z(mx, my, -1)], wet);
  }
  if (sink == null) return;
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  shape.forEach((a, k) => {
    const along = bendsAlong(details, a, shape[(k + 1) % shape.length]);
    along.slice(1).forEach((q, n) => {
      const p = along[n];
      mesh.face([[...p, z(...p, -sink)], [...q, z(...q, -sink)], [...q, z(...q, lift)], [...p, z(...p, lift)]], color, id, [mx, my, z(mx, my, lift)]);
    });
  });
}

// A vertical prism around x, y: n sides, radius r, from z0 to z1; a cone if `point`.
/**
 * @param {Mesh} mesh @param {number[]} at @param {number} r @param {number} z0 @param {number} z1 @param {RGB} color
 * @param {number} id @param {boolean} [point] @param {number} [n]
 */
function round(mesh, [x, y], r, z0, z1, color, id, point = false, n = 8) {
  /** @param {number} z */
  const ring = (z) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n), z]);
  const bottom = ring(z0);
  /** @type {[Vec[], RGB][]} */
  const faces = [[bottom, color]];
  const top = point ? null : ring(z1);
  if (top) faces.push([top, color]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push([top ? [bottom[i], bottom[j], top[j], top[i]] : [bottom[i], bottom[j], [x, y, z1]], color]);
  }
  mesh.solid(faces, id);
}

// A round from a to b in any direction, n sides, radius r0 at a and r1 at b: a tree's stem or limb.
/**
 * @param {Mesh} mesh @param {Vec} a @param {Vec} b @param {number} r0 @param {number} r1 @param {RGB} color
 * @param {number} id @param {number} [n]
 */
function limb(mesh, a, b, r0, r1, color, id, n = 6) {
  /** @param {Vec} p @param {Vec} q */
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  /** @param {Vec} p */
  const unit = (p) => p.map((c) => c / Math.hypot(...p));
  const w = unit(b.map((c, k) => c - a[k]));
  const u = unit(cross(w, Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const v = cross(w, u);
  /** @param {Vec} p @param {number} r */
  const ring = (p, r) => Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / n;
    return p.map((c, k) => c + r * (Math.cos(angle) * u[k] + Math.sin(angle) * v[k]));
  });
  const [ends, tips] = [ring(a, r0), ring(b, r1)];
  /** @type {[Vec[], RGB][]} */
  const faces = [[ends, color], [tips, color]];
  for (let i = 0; i < n; i++) faces.push([[ends[i], ends[(i + 1) % n], tips[(i + 1) % n], tips[i]], color]);
  mesh.solid(faces, id);
}

// The unit sphere in triangles: an icosahedron, each face split in four, and those again as many times as asked.
/** @param {number} splits */
function icosphere(splits) {
  const g = (1 + Math.sqrt(5)) / 2;
  /** @param {Vec} v */
  const unit = (v) => v.map((c) => c / Math.hypot(...v));
  /** @param {Vec} u @param {Vec} v */
  const mid = (u, v) => unit(u.map((x, k) => (x + v[k]) / 2));
  const corners = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  /** @param {Vec[][]} triangles */
  const split = (triangles) => triangles.flatMap(([p, q, r]) => {
    const [pq, qr, rp] = [mid(p, q), mid(q, r), mid(r, p)];
    return [[p, pq, rp], [pq, q, qr], [rp, qr, r], [pq, qr, rp]];
  });
  let triangles = faces.map((face) => face.map((i) => corners[i]));
  for (let i = 0; i < splits; i++) triangles = split(triangles);
  return triangles;
}
const MODEL_BALL = icosphere(2); // a tree's crown
const MODEL_SHRUB = icosphere(1); // one of a hedge's shrubs, smaller, so coarser

// A deciduous tree's crown by its shape (details.CROWNS): where it starts, as a share of the tree's height; how
// far up it it's widest; how pointed (over 1) or flat (under 1) it is below and above that; and how much
// narrower it is at the bottom than the top, as a vase is, or, under 0, at the top than the bottom.
const MODEL_CROWNS = {
  round: { base: 0.32, widest: 0.48, below: 1, above: 1, taper: 0 },
  vase: { base: 0.3, widest: 0.62, below: 0.85, above: 0.55, taper: 0.35 },
  spreading: { base: 0.22, widest: 0.36, below: 0.55, above: 1.1, taper: 0 },
  pyramid: { base: 0.25, widest: 0.18, below: 0.5, above: 1.25, taper: -0.3 },
};
const MODEL_LEAVES = { green: "leaves", light: "leaves-light", dark: "leaves-dark" };
const MODEL_FALLS = { yellow: "fall-yellow", orange: "fall-orange", red: "fall-red" };
const MODEL_FLOWERS = { white: "flowers-white", pink: "flowers-pink" };
const MODEL_BARKS = { brown: "trunk", gray: "bark-gray", white: "bark-white" };
/** @type {Season[]} */
const MODEL_SEASONS = ["spring", "summer", "fall", "winter"];

// The season the trees show on a date, in the northern hemisphere: spring from March, summer from June, fall from
// September and winter from December.
/** @param {Date} date */
function seasonOf(date) {
  return MODEL_SEASONS[Math.floor(((date.getMonth() + 10) % 12) / 3)];
}

// Where a bare tree's branches reach: directions spread evenly over a ball (a Fibonacci sphere's), but for its
// underside, as branches don't hang straight down.
const MODEL_TIPS = Array.from({ length: 32 }, (_, i) => {
  const z = 1 - (2 * i + 1) / 32;
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z];
}).filter(([, , z]) => z > -0.5);
const MODEL_LUMP = 0.22; // how far a crown's hollows sink between its lumps, as a share of its size
const MODEL_CROWN_GAP = 1; // feet a crown keeps clear of the house and sheds

// Numbers from 0 to 1, the same ones for the same seed, so a tree is drawn alike every time.
/** @param {number} seed */
function seeded(seed) {
  let s = (Math.abs(Math.round(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// For a crown around x, y, reaching `reach` across from there: a function pulling a point of it in level toward
// x, y as far as it must to keep `gap` clear of the house and sheds, off the plans of their rooms (and their walls)
// or over their roofs, so a crown can stand off a wall under the eaves and reach over the roof above them. A
// point with a clear way to it stays put, as does one at a height where x, y itself isn't clear.
/** @param {Scene} scene @param {Vec} center @param {number} reach @param {number} gap @returns {(p: Vec) => Vec} */
function clearOfBuildings(scene, [cx, cy], reach, gap) {
  const solids = [
    ...scene.pieces.map(([, p]) => ({ x0: p.x - scene.wall, y0: p.y - scene.wall, x1: p.x + p.width + scene.wall, y1: p.y + p.depth + scene.wall, top: p.top })),
    ...scene.roofs.map((r) => ({ x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.depth, top: /** @param {number} x @param {number} y */ (x, y) => (onRoof(r, x, y) ? roofTop(r, x, y) : -Infinity) })),
    ...scene.sheds.map((b) => ({ x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.depth, top: () => b.base + b.peak })),
  ].filter((s) => s.x0 - gap < cx + reach && cx - reach < s.x1 + gap && s.y0 - gap < cy + reach && cy - reach < s.y1 + gap);
  /** @param {number} v @param {number} a @param {number} b */
  const within = (v, a, b) => Math.min(Math.max(v, a + 1e-6), b - 1e-6);
  // Within gap of one: over it or beside it, and under its top at its nearest point, plus gap.
  /** @param {Vec} p */
  const blocked = ([x, y, z]) => solids.some((s) =>
    s.x0 - gap < x && x < s.x1 + gap && s.y0 - gap < y && y < s.y1 + gap && z < s.top(within(x, s.x0, s.x1), within(y, s.y0, s.y1)) + gap);
  if (!solids.length) return (p) => p;
  return (p) => {
    /** @param {number} f */
    const at = (f) => [cx + f * (p[0] - cx), cy + f * (p[1] - cy), p[2]];
    const n = Math.ceil(Math.hypot(p[0] - cx, p[1] - cy) / 0.5); // out half a foot at a time
    if (blocked(at(0))) return p;
    let k = 1;
    while (k <= n && !blocked(at(k / n))) k++;
    if (k > n) return p;
    let [lo, hi] = [(k - 1) / n, k / n];
    for (let i = 0; i < 6; i++) [lo, hi] = blocked(at((lo + hi) / 2)) ? [lo, (lo + hi) / 2] : [(lo + hi) / 2, hi];
    return at(lo);
  };
}

// A tree as it is in a season: a deciduous one in leaf, or in winter bare; an evergreen the same all year.
// Its heights are from the ground at its trunk (ground), where it slopes.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneTree} t @param {Season} [season] */
function tree(mesh, scene, t, season = "summer") {
  const [C, details, ground, id] = [scene.colors, scene.details, t.ground, t.item.id];
  const bark = C[MODEL_BARKS[t.bark]] ?? C.trunk;
  const [R, H, stems, fork] = [t.spread / 2, t.height, t.stems ?? 1, t.fork ?? 0];
  const stem = (t.trunk ?? Math.max(stems > 1 ? 0.4 : 0.7, (t.spread * 0.06) / Math.sqrt(stems))) / 2; // each one's radius
  /** @param {number} r */
  const ring = (r) => Array.from({ length: 16 }, (_, i) => [t.x + r * Math.cos((Math.PI * i) / 8), t.y + r * Math.sin((Math.PI * i) / 8)]);
  if (t.ring > 0 && t.edging) { // a raised ring of stone, brick or metal, filled with mulch, level from the lowest ground under it
    const [low, high] = groundRange(details, ring(t.ring));
    const [color, thick] = edgingWall(C, t.edging);
    round(mesh, [t.x, t.y], t.ring, low, high + 0.9, color, id, false, 16);
    round(mesh, [t.x, t.y], t.ring - thick, high + 0.9, high + 0.95, C.mulch, id, false, 16);
  } else if (t.ring > 0) { // a flat one, through the lawn's plane rather than in it
    drape(mesh, details, ring(t.ring), [0.05, 0.05], C.mulch, id);
  }
  // Its stems' feet sunk, not in the lawn's plane, under the lowest of the ground around them.
  const foot = groundRange(details, rectShape(t.x - 2 * stem, t.y - 2 * stem, 4 * stem, 4 * stem))[0] - 0.1;
  if (t.kind === "evergreen") {
    round(mesh, [t.x, t.y], stem, foot, ground + H * 0.6, bark, id);
    for (const [from, to, width] of [[0.18, 0.62, 1], [0.4, 0.82, 0.74], [0.6, 1, 0.48]]) {
      round(mesh, [t.x, t.y], R * width, ground + H * from, ground + H * to, C.needles, id, true, 10);
    }
    return;
  }

  // The crown: a ball stretched to its shape, from z0 up to the tree's top, lumpy where it's nearest some of a
  // few directions, one of them straight up, so it reaches the top.
  const shape = MODEL_CROWNS[t.crown] ?? MODEL_CROWNS.round;
  const z0 = ground + (t.clearance ?? Math.max(H * shape.base, fork + 0.12 * H));
  const z1 = ground + H;
  const middle = z0 + shape.widest * (z1 - z0);
  const random = seeded(t.x * 7919 + t.y * 104729);
  const bumps = Array.from({ length: 9 }, () => {
    const [z, angle] = [random() * 2 - 1, random() * 2 * Math.PI];
    return [Math.sqrt(1 - z * z) * Math.cos(angle), Math.sqrt(1 - z * z) * Math.sin(angle), z];
  }).concat([[0, 0, 1]]);
  /** @param {Vec} v @param {Vec} d */
  const near = (v, d) => Math.exp(-((v[0] - d[0]) ** 2 + (v[1] - d[1]) ** 2 + (v[2] - d[2]) ** 2) / 0.2);
  /** @param {Vec} v */
  const lump = (v) => 1 - MODEL_LUMP + MODEL_LUMP * Math.min(1, bumps.reduce((sum, d) => sum + near(v, d), 0));
  // A point of the unit ball on the crown, before its lumps: its height, and its share of R across, the ball
  // made as much wider as its taper narrows it where it's widest, so it reaches its spread.
  /** @param {number} vz */
  const narrow = (vz) => 1 - (Math.abs(shape.taper) * (1 - Math.sign(shape.taper) * vz)) / 2;
  const widest = Math.max(...Array.from({ length: 41 }, (_, i) => Math.sqrt(1 - (i / 20 - 1) ** 2) * narrow(i / 20 - 1)));
  /** @param {Vec} v */
  const stretch = ([, , vz]) => {
    const below = vz < 0;
    const g = Math.abs(vz) ** (below ? shape.below : shape.above);
    return [below ? middle - g * (middle - z0) : middle + g * (z1 - middle), narrow(vz) / widest];
  };
  const [cx, cy] = [t.x + (t.lean?.[0] ?? 0), t.y + (t.lean?.[1] ?? 0)]; // its middle, off the trunk if it leans
  const center = [cx, cy, middle];
  const clear = clearOfBuildings(scene, center, R, MODEL_CROWN_GAP);
  /** @param {Vec} v */
  const place = (v) => {
    const [z, across] = stretch(v);
    const m = lump(v);
    return clear([cx + v[0] * R * across * m, cy + v[1] * R * across * m, middle + (z - middle) * m]);
  };
  // How far out the crown reaches, at least, at height z, for the stems and limbs to stay inside it.
  const profile = Array.from({ length: 41 }, (_, i) => {
    const vz = i / 20 - 1;
    const [z, across] = stretch([0, 0, vz]);
    return [z, Math.sqrt(1 - vz * vz) * across * R * (1 - MODEL_LUMP)];
  });
  /** @param {number} z */
  const inside = (z) => {
    const i = profile.findIndex(([pz]) => pz >= z);
    if (i <= 0) return i === 0 ? profile[0][1] : 0;
    const [[za, ra], [zb, rb]] = [profile[i - 1], profile[i]];
    return ra + ((rb - ra) * (z - za)) / Math.max(zb - za, 1e-9);
  };

  // The stems, splayed out from the foot if there are several, up to where each forks, or on into the crown
  // under its middle, and each one's limbs up from its fork into the crown, ending further from the buildings
  // than its leaves. Bare, a stem running on into the crown shows, on up as a leader.
  const bare = season === "winter";
  /** @type {[Vec, number][]} */
  const ends = []; // where a bare tree's branches can start, and how thick it is there: [point, radius]
  const clearer = clearOfBuildings(scene, center, R, MODEL_CROWN_GAP + 1.5);
  const turn = random() * 2 * Math.PI;
  const top = fork > 0 ? ground + fork : z0 + 0.4 * (z1 - z0);
  for (let k = 0; k < stems; k++) {
    const angle = turn + (2 * Math.PI * k) / stems + (random() - 0.5) * 0.6;
    /** @param {number} r @param {number} [a] */
    const out = (r, a = angle) => [t.x + r * Math.cos(a), t.y + r * Math.sin(a)];
    /** @param {number} r @param {number} [a] */
    const under = (r, a = angle) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const splay = stems > 1 ? Math.min(R * (fork > 0 ? 0.12 : 0.35), 0.6 * inside(top)) : 0;
    const head = [...(fork > 0 ? out : under)(splay), top];
    limb(mesh, [...out(stems > 1 ? stem * 0.8 : 0), foot - 0.01 * k], head, stem, stem * (fork > 0 ? 0.8 : 0.45), bark, id, 8);
    if (!(fork > 0)) {
      if (!bare) continue;
      const lead = clearer([...under(splay * 0.5), middle + 0.45 * (z1 - middle)]);
      limb(mesh, [head[0], head[1], head[2] - 0.3], lead, stem * 0.45, stem * 0.2, bark, id, 6); // its foot in the stem's top
      ends.push([head, stem * 0.45], [lead, stem * 0.2]);
      continue;
    }
    for (let j = 0; j < 3; j++) {
      const z = z0 + (0.3 + 0.15 * random()) * (z1 - z0);
      const a = angle + (2 * Math.PI * j) / 3 + (random() - 0.5) * 0.8;
      const end = clearer([...under(Math.max(splay, (0.45 + 0.2 * random()) * inside(z)), a), z]);
      limb(mesh, head, end, stem * 0.6, stem * 0.25, bark, id, 6);
      ends.push([end, stem * 0.25]);
    }
  }

  // Bare, in winter: a branch out to each of MODEL_TIPS, just inside where the crown's edge would be, so the tree
  // keeps its crown's outline, from the nearest of its limbs' ends or leaders, arching up a little, with twigs off
  // it; all of them ending further from the buildings than its leaves would, and left off where that would cut one
  // back by more than half, so a tree beside a wall is bare on that side.
  if (bare) {
    /** @param {Vec} p @param {Vec} q */
    const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    /** @param {Vec} p @param {number} f */
    const inward = (p, f) => p.map((c, k) => center[k] + f * (c - center[k]));
    /** @param {Vec} v */
    const unit = (v) => v.map((c) => c / Math.hypot(...v));
    /** @param {Vec} p */
    const reach = (p) => Math.hypot(p[0] - cx, p[1] - cy);
    /** @param {Vec} p */
    const out = (p) => {
      const kept = clearer(p);
      return reach(kept) < 0.5 * reach(p) ? null : kept;
    };
    for (const v of MODEL_TIPS) {
      const tip = out(inward(place(v), 0.92));
      if (!tip) continue;
      const [from, r] = ends.reduce((best, e) => (far(e[0], tip) < far(best[0], tip) ? e : best));
      const bend = [(from[0] + tip[0]) / 2, (from[1] + tip[1]) / 2, (from[2] + tip[2]) / 2 + 0.08 * far(from, tip)];
      const r0 = Math.min(r, stem * 0.3);
      limb(mesh, from, bend, r0, r0 * 0.6, bark, id, 5);
      limb(mesh, bend, tip, r0 * 0.6, 0.05, bark, id, 5);
      // Its twigs, more on a bigger tree, from its bend or halfway on from there.
      const along = bend.map((c, k) => c + 0.5 * (tip[k] - c));
      for (let j = 0; j < Math.max(1, Math.min(4, Math.round(R / 5))); j++) {
        const twig = out(inward(place(unit(v.map((c) => c + (random() - 0.5) * 0.7))), 0.95));
        const [start, width] = j % 2 ? [along, r0 * 0.2] : [bend, r0 * 0.35];
        if (twig) limb(mesh, start, twig, Math.max(width, 0.045), 0.02, bark, id, 3); // three-sided: no two sides parallel
      }
    }
    return;
  }

  // In leaf, its leaves in their season (leafColor), its facets a little lighter or darker in turn.
  const color = leafColor(C, t, season);
  const flower = C[MODEL_FLOWERS[t.flowers ?? "white"]] ?? C["flowers-white"];
  const blooming = Boolean(t.flowers) && season === (t.blooms ?? "spring");
  MODEL_BALL.forEach((triangle, i) => {
    const shade = 0.92 + 0.16 * (((i * 37) % 11) / 10);
    mesh.face(triangle.map(place), color(i).map((c) => Math.min(1, c * shade)), id, center);
  });

  // And its flowers: upright clusters, squat cones of a few sizes standing out of its leaves, spread over the crown
  // from its top to a little under its middle (a Fibonacci sphere's band, each moved a little at random, so they
  // don't line up), more on a bigger crown.
  if (blooming) {
    const count = Math.min(400, Math.max(30, Math.round(R * (z1 - z0) * 0.5)));
    for (let i = 0; i < count; i++) {
      const vz = Math.max(-0.3, Math.min(1, 1 - (1.3 * (i + 0.2 + 0.6 * random())) / count));
      const a = i * Math.PI * (3 - Math.sqrt(5)) + (random() - 0.5) * 1.2;
      const p = place([Math.sqrt(1 - vz * vz) * Math.cos(a), Math.sqrt(1 - vz * vz) * Math.sin(a), vz]);
      const out = Math.hypot(p[0] - cx, p[1] - cy, p[2] - middle);
      const q = p.map((c, k) => c - (0.35 * (c - center[k])) / Math.max(out, 1e-6)); // a little way in
      const size = 0.7 + 0.6 * random();
      round(mesh, [q[0], q[1]], 0.6 * size, q[2] - 0.2, q[2] + 0.9 * size, flower, id, true, 6);
    }
  }
}

// The color of facet i of a tree's crown, or a hedge's leaves, in a season: its leaves fresher in spring, half a new
// leaf's green, and in the fall its fall color, but for a few facets not yet turned; in bloom, if it flowers, every
// third facet paled toward its flowers' color, thick with them.
/**
 * @param {ModelColors} C @param {{leaves: Leaves, fall: Fall, flowers?: Tree["flowers"], blooms?: Tree["blooms"]}} t
 * @param {Season} season @returns {(i: number) => RGB}
 */
function leafColor(C, t, season) {
  const leaves = C[MODEL_LEAVES[t.leaves]] ?? C.leaves;
  const fall = C[MODEL_FALLS[t.fall]] ?? C["fall-yellow"];
  const flower = C[MODEL_FLOWERS[t.flowers ?? "white"]] ?? C["flowers-white"];
  const blooming = Boolean(t.flowers) && season === (t.blooms ?? "spring");
  /** @param {RGB} a @param {RGB} b @param {number} f */
  const mix = (a, b, f) => a.map((c, k) => c + f * (b[k] - c));
  return (i) => {
    const green = season === "spring" ? mix(leaves, C["leaves-spring"], 0.5) : leaves;
    if (blooming && i % 3 === 1) return mix(green, flower, 0.35);
    if (season === "fall") return i % 7 === 3 ? mix(fall, leaves, 0.4) : fall;
    return green;
  };
}

// A hedge along its points. In leaf, a row of shrubs along each stretch of it: balls of leaves, overlapping, each as
// wide and tall as the hedge, give or take, and lumpy, their sizes and lumps seeded from where it starts so it's
// drawn the same every time, in its leaves' colors for the season. Bare in winter, a wall of stems: thin shoots up
// from the ground, two a foot, leaning a little this way and that, standing from just under it.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneHedge} h @param {Season} season */
function hedge(mesh, scene, h, season) {
  const [C, details, id] = [scene.colors, scene.details, h.item.id];
  /** @param {Vec} p */
  const ground = (p) => groundAt(details, p[0], p[1]);
  const random = seeded(h.points[0][0] * 7919 + h.points[0][1] * 104729);
  const color = leafColor(C, h, season);
  for (let s = 0; s + 1 < h.points.length; s++) {
    const [[x1, y1], [x2, y2]] = [h.points[s], h.points[s + 1]];
    const length = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length]; // along it
    const [vx, vy] = [-uy, ux]; // across it
    /** @param {number} along @param {number} across @param {number} z */
    const at = (along, across, z) => [x1 + ux * along + vx * across, y1 + uy * along + vy * across, z];
    if (season === "winter") {
      const count = Math.max(2, Math.round(length * 2));
      for (let k = 0; k < count; k++) {
        const [along, across] = [((k + random()) / count) * length, (random() - 0.5) * h.width * 0.7];
        const [lean, drift, top] = [(random() - 0.5) * h.width * 0.6, (random() - 0.5) * 0.8, h.height * (0.7 + 0.3 * random())];
        const z = ground(at(along, across, 0));
        limb(mesh, at(along, across, z - 0.1), at(along + drift, across + lean, z + top), 0.07, 0.02, C.trunk, id, 3);
      }
      continue;
    }
    // Each shrub twice as long as the gap to the next, so they run together into one wall, its top uneven.
    const count = Math.max(1, Math.round(length / h.width));
    for (let k = 0; k < count; k++) {
      const [a, b, c] = [(length / count) * (1 + 0.3 * random()), (h.width / 2) * (0.85 + 0.25 * random()), (h.height / 2) * (0.8 + 0.25 * random())];
      const [along, across] = [((k + 0.5) / count) * length, (random() - 0.5) * h.width * 0.15];
      const [mx, my] = at(along, across, 0);
      const reach = Math.max(a, b);
      const low = groundRange(details, rectShape(mx - reach, my - reach, 2 * reach, 2 * reach))[0]; // the lowest under it
      const middle = at(along, across, low + c * 0.96); // its foot just under the ground
      const [p, q] = [random() * 6, random() * 6];
      /** @param {Vec} v */
      const lump = ([px, py, pz]) => 1 + 0.18 * Math.sin(5 * px + p) * Math.sin(4 * py + q) * Math.cos(3 * pz);
      MODEL_SHRUB.forEach((triangle, i) => {
        const points = triangle.map((v) => {
          const m = lump(v);
          return [middle[0] + (ux * v[0] * a + vx * v[1] * b) * m, middle[1] + (uy * v[0] * a + vy * v[1] * b) * m, middle[2] + v[2] * c * m];
        });
        const shade = 0.92 + 0.16 * ((((i + k) * 37) % 11) / 10);
        mesh.face(points, color(i + 3 * k).map((v) => Math.min(1, v * shade)), id, middle);
      });
    }
  }
}

// A section of roof, solid from its underside: a gable's five-sided profile,
// or a shed's four, run along its length. Its slopes in roofing, its gable
// ends and any tall side, as a high one over a lower roof, in siding, but for
// trim along the top of the side, and its fascia and soffit in trim.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneRoof | ShedRoof} r */
function roofSection(mesh, scene, r) {
  const C = scene.colors;
  if (r.outline) return roofOutline(mesh, scene, r);
  const low = r.underside ?? r.eave - MODEL_ROOF_DEPTH;
  const roofing = r.color ?? C.roof;
  const along = r.ridge ?? (r.drop === "left" || r.drop === "right" ? "y" : "x");
  const [u0, u1] = along === "x" ? [r.y, r.y + r.depth] : [r.x, r.x + r.width];
  const [a, b] = along === "x" ? [r.x, r.x + r.width] : [r.y, r.y + r.depth];
  /** @type {number[][]} */
  let profile; // across the roof: [u, z] around its cross-section
  if (r.ridge) profile = [[u0, low], [u1, low], [u1, r.eave], [(u0 + u1) / 2, r.peak], [u0, r.eave]];
  else if (r.drop === "right" || r.drop === "front") profile = [[u0, low], [u1, low], [u1, r.eave], [u0, r.peak]];
  else profile = [[u0, low], [u1, low], [u1, r.peak], [u0, r.eave]];
  /** @param {number} u @param {number} z @param {number} s */
  const at = (u, z, s) => (along === "x" ? [s, u, z] : [u, s, z]);
  /** @type {[Vec[], RGB][]} */
  const faces = [[profile.map(([u, z]) => at(u, z, a)), C.siding], [profile.map(([u, z]) => at(u, z, b)), C.siding]];
  profile.forEach(([u, z], i) => {
    const [u2, z2] = profile[(i + 1) % profile.length];
    const upright = Math.abs(u - u2) < 1e-9;
    if (upright && Math.abs(z2 - z) > MODEL_ROOF_DEPTH + 0.05) { // a tall side: siding, with trim along its top
      const [z0, z1] = [Math.min(z, z2), Math.max(z, z2)];
      faces.push([[at(u, z0, a), at(u, z1 - MODEL_TRIM, a), at(u, z1 - MODEL_TRIM, b), at(u, z0, b)], C.siding]);
      faces.push([[at(u, z1 - MODEL_TRIM, a), at(u, z1, a), at(u, z1, b), at(u, z1 - MODEL_TRIM, b)], C.trim]);
      return;
    }
    const color = upright ? C.trim : z === low && z2 === low ? C.trim : roofing;
    faces.push([[at(u, z, a), at(u2, z2, a), at(u2, z2, b), at(u, z, b)], color]);
  });
  mesh.solid(faces, r.item.id);
  // Trim along the sloped edges of its ends, just proud of them.
  const middle = at((u0 + u1) / 2, (low + r.peak) / 2, (a + b) / 2);
  profile.forEach(([u, z], i) => {
    const [u2, z2] = profile[(i + 1) % profile.length];
    if (Math.abs(u - u2) < 1e-9 || (z === low && z2 === low)) return; // not a slope
    for (const s of [a - 0.03, b + 0.03]) mesh.face([at(u, z, s), at(u2, z2, s), at(u2, z2 - MODEL_TRIM, s), at(u, z - MODEL_TRIM, s)], C.trim, r.item.id, middle);
  });
}

// What a porch, patio, deck, walk, bed or flight of steps is paved with.
/** @param {ModelColors} C @param {{paving: Ground["paving"]}} g */
function paving(C, g) {
  return { concrete: C.concrete, flagstone: C.flagstone, wood: C.deck, gravel: C.gravel, mulch: C.mulch, carpet: C.carpet, dirt: C.dirt }[g.paving] ?? C.concrete;
}

// Whether sprinklers water a ground, as they do the lawn: a planted bed, in mulch or soil, not one of gravel.
/** @param {Ground} g */
function watered(g) {
  return g.kind === "bed" && (g.paving === "mulch" || g.paving === "dirt");
}

// An edging's wall, its color and how thick it is: stone or brick 0.4 ft, or a sheet of metal, as an aluminum or
// steel bed's, 0.1 ft, in the steel appliances are.
/** @param {ModelColors} C @param {Edging} edging @returns {[RGB, number]} */
function edgingWall(C, edging) {
  return edging === "metal" ? [C.steel, 0.1] : [C[edging] ?? C.stone, 0.4];
}

// A roof section cut to its outline: its slope over the outline, a flat
// underside, and upright sides, with trim along the sloped edges but those
// it shares with another section, where the two meet in a valley, and along
// the top of a tall side that's level, as a roof section's is.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneRoof} r */
function roofOutline(mesh, scene, r) {
  const C = scene.colors;
  const low = r.underside ?? r.eave - MODEL_ROOF_DEPTH;
  const points = /** @type {Point[]} */ (r.outline); // only one with an outline comes here
  const n = points.length;
  const top = points.map(([x, y]) => [x, y, roofTop(r, x, y)]);
  const bottom = points.map(([x, y]) => [x, y, low]);
  /** @type {[Vec[], RGB][]} */
  const faces = [[top, C.roof], [bottom, C.trim]];
  points.forEach((_, i) => {
    const j = (i + 1) % n;
    const tall = Math.max(top[i][2], top[j][2]) - low > MODEL_ROOF_DEPTH + 0.05;
    if (tall && Math.abs(top[i][2] - top[j][2]) < 1e-6) { // level along its top: siding, with trim along it
      /** @param {Vec} p */
      const under = (p) => [p[0], p[1], p[2] - MODEL_TRIM];
      faces.push([[bottom[i], bottom[j], under(top[j]), under(top[i])], C.siding]);
      faces.push([[under(top[i]), under(top[j]), top[j], top[i]], C.trim]);
      return;
    }
    faces.push([[bottom[i], bottom[j], top[j], top[i]], tall ? C.siding : C.trim]);
  });
  mesh.solid(faces, r.item.id);
  /** @param {Vec} p @param {Vec} q */
  const key = (p, q) => [p, q].map((v) => v.map((c) => c.toFixed(2)).join()).sort().join(" ");
  const shared = new Set(/** @type {(SceneRoof & {outline: Point[]})[]} */ (scene.roofs.filter((o) => o !== r && o.outline)).flatMap((o) => o.outline.map((p, i) => key(p, o.outline[(i + 1) % o.outline.length]))));
  const sign = Math.sign(polygonArea(points));
  const middle = [points.reduce((t, p) => t + p[0], 0) / n, points.reduce((t, p) => t + p[1], 0) / n, (low + r.peak) / 2];
  points.forEach((p, i) => {
    const j = (i + 1) % n;
    if (Math.abs(top[i][2] - top[j][2]) < 1e-6 || shared.has(key(p, points[j]))) return; // level, or a valley
    const [ex, ey] = [points[j][0] - p[0], points[j][1] - p[1]];
    const length = Math.hypot(ex, ey);
    const [ox, oy] = [(sign * ey * 0.03) / length, (-sign * ex * 0.03) / length]; // just outside
    /** @param {Vec} q @param {number} dz */
    const at = (q, dz) => [q[0] + ox, q[1] + oy, q[2] + dz];
    mesh.face([at(top[i], 0), at(top[j], 0), at(top[j], -MODEL_TRIM), at(top[i], -MODEL_TRIM)], C.trim, r.item.id, middle);
  });
}

// A flight of steps: each a block from the bottom up to its tread, over its
// part of the flight and everything above it. Its banisters are railings
// just outside it, 3 ft over its treads; under a floor, in the stairwell it
// opens, level 3 ft over that floor, over a wall down the stairwell's side in
// the wall color of the room it opens into; no higher than cap, where the
// view is cut away.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneSteps} t @param {number} [cap] */
function stepsFlight(mesh, scene, t, cap = Infinity) {
  const C = scene.colors;
  const n = t.count ?? Math.max(1, Math.round((t.top - t.bottom) / 0.6));
  for (let k = 0; k < n; k++) {
    const f = k / n; // how far up the flight this step starts
    let [x0, y0, x1, y1] = [t.x, t.y, t.x + t.width, t.y + t.depth];
    if (t.up === "back") y1 -= f * t.depth;
    if (t.up === "front") y0 += f * t.depth;
    if (t.up === "left") x1 -= f * t.width;
    if (t.up === "right") x0 += f * t.width;
    box(mesh, [x0, y0, t.bottom], [x1, y1, t.bottom + ((k + 1) * (t.top - t.bottom)) / n], paving(C, t), t.item.id);
  }
  if (!t.banisters?.length) return;
  const [x0, y0, x1, y1] = [t.x, t.y, t.x + t.width, t.y + t.depth];
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const well = t.room == null ? null : scene.pieces.find(([q, p]) => q.name !== t.room && Math.abs(p.elevation - t.top) < 1e-6 && p.x < cx && cx < p.x + p.width && p.y < cy && cy < p.y + p.depth);
  const color = t.room == null ? paving(C, t) : C.white;
  const [low, high] = { left: [x1, x0], right: [x0, x1], back: [y1, y0], front: [y0, y1] }[t.up];
  const axis = t.up === "left" || t.up === "right" ? "x" : "y"; // the axis it climbs along
  /** @param {number} v */
  const tread = (v) => t.bottom + ((v - low) / (high - low)) * (t.top - t.bottom);
  /** @type {((v: number) => number)[]} */
  const [base, top] = well ? [() => t.top, () => t.top + 3] : [tread, (v) => tread(v) + 3];
  const b = t.banister;
  for (const side of t.banisters) {
    const across = { back: [y0 - b, y0], front: [y1, y1 + b], left: [x0 - b, x0], right: [x1, x1 + b] }[side];
    const along = axis === "x" ? [x0, x1] : [y0, y1];
    railing(mesh, color, t.item.id, axis, along, across, base, top, cap);
    if (well) { // the stairwell's side, under the floor, its top just within the floor's
      const [lo, hi] = [[along[0], across[0]], [along[1], across[1]]].map(([s, d]) => (axis === "x" ? [s, d] : [d, s]));
      box(mesh, [lo[0], lo[1], t.bottom], [hi[0], hi[1], Math.min(cap, t.top - 0.02)], C[well[0].finish.walls], t.item.id);
    }
  }
}

// A raised ground: a block of its paving up to its top, over its rectangle or cut to its outline. With
// edging, its sides are a low wall of stone or brick instead, or a sheet of metal (edgingWall), with its paving
// filled in a little below the wall's top.
// Where the ground slopes, it's level, from the lowest ground under it.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneGround} g */
function raisedGround(mesh, scene, g) {
  const [C, low, top, id] = [scene.colors, g.low, g.top, g.item.id];
  const shape = groundShape(g);
  const sign = Math.sign(polygonArea(shape));
  const fill = g.edging ? top - 0.1 : top;
  const below = [g.x + g.width / 2, g.y + g.depth / 2, low - 1];
  for (const triangle of triangulate(shape)) mesh.face(triangle.map(([x, y]) => [x, y, fill]), paving(C, g), id, below, watered(g));
  shape.forEach((a, i) => {
    const [b, c] = [shape[(i + 1) % shape.length], shape[(i + 2) % shape.length]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-9) return;
    const [dx, dy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const [ix, iy] = [-sign * dy, sign * dx]; // inward
    /** @param {number} s @param {number} d @param {number} z */
    const at = (s, d, z) => [a[0] + dx * s + ix * d, a[1] + dy * s + iy * d, z];
    if (!g.edging) {
      mesh.face([at(0, 0, low), at(length, 0, low), at(length, 0, top), at(0, 0, top)], paving(C, g), id, at(length / 2, 1, low));
      return;
    }
    // At a corner turning in, the wall runs on its thickness past it, to close the corner inside.
    const turnsIn = sign * ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < -1e-9;
    const [color, t] = edgingWall(C, g.edging);
    const end = length + (turnsIn ? t : 0);
    /** @param {number} z */
    const corners = (z) => [at(0, 0, z), at(end, 0, z), at(end, t, z), at(0, t, z)];
    hexa(mesh, corners(low), corners(top), color, id);
  });
}

// A ground's railings, in its paving, 3 ft over its top along each side it lists: posts about every 6 ft, a
// top and a bottom rail, and balusters between them.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneGround} g */
function railings(mesh, scene, g) {
  const color = paving(scene.colors, g);
  const [z0, z1] = [g.top, g.top + 3];
  for (const side of g.railings ?? []) {
    const across = side === "back" || side === "front"; // runs along x
    const [a0, a1] = across ? [g.x, g.x + g.width] : [g.y, g.y + g.depth];
    const line = { back: g.y + 0.15, front: g.y + g.depth - 0.15, left: g.x + 0.15, right: g.x + g.width - 0.15 }[side];
    /** @param {number} s0 @param {number} s1 @param {number} h0 @param {number} h1 @param {number} half */
    const bar = (s0, s1, h0, h1, half) => box(mesh, across ? [s0, line - half, h0] : [line - half, s0, h0], across ? [s1, line + half, h1] : [line + half, s1, h1], color, g.item.id);
    bar(a0, a1, z1 - 0.2, z1, 0.15);
    bar(a0, a1, z0 + 0.25, z0 + 0.4, 0.08);
    const posts = Math.max(1, Math.round((a1 - a0) / 6));
    for (let k = 0; k <= posts; k++) {
      const s = a0 + ((a1 - a0) * k) / posts;
      bar(Math.max(a0, s - 0.15), Math.min(a1, s + 0.15), z0, z1, 0.15);
    }
    for (let s = a0 + 0.5; s < a1 - 0.3; s += 0.45) bar(s - 0.04, s + 0.04, z0 + 0.4, z1 - 0.2, 0.04);
  }
}

// A shed: walls in siding under a gable roof, its eaves a little past them, and its doors and windows.
// Where the ground slopes, it's level, its floor at the highest ground under it, its walls down to the lowest.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneShed} b */
function shed(mesh, scene, b) {
  const [C, base, over] = [scene.colors, b.base, 0.5];
  box(mesh, [b.x, b.y, b.low], [b.x + b.width, b.y + b.depth, base + b.wall], C.siding, b.item.id);
  const span = b.ridge === "x" ? { x: b.x, y: b.y - over, width: b.width, depth: b.depth + 2 * over } : { x: b.x - over, y: b.y, width: b.width + 2 * over, depth: b.depth };
  roofSection(mesh, scene, { ...span, ridge: b.ridge, eave: base + b.wall + MODEL_ROOF_DEPTH, peak: base + b.peak, item: b.item, color: C["shed-roof"] });
  // Its doors and windows, standing just out from its walls.
  for (const o of b.openings) {
    /** @type {Part} */
    const part = (s, d, [za, zb], color) => slab(mesh, o, s, d, za, [zb, zb], color, o.item.id);
    if (o.kind === "vent") part([o.s0, o.s1], [-0.04, 0], [o.z0, o.z1], C.grille);
    else if (o.kind === "opening") part([o.s0, o.s1], [-0.02, 0], [o.z0, o.z1], C.black); // a dark doorway
    else doorOrWindow(part, C, o, [o.s0, o.s1, o.z0, o.z1], (f) => (f - 1) * 0.12);
  }
}

// A board fence along each run between its points, with posts about every 8
// ft and either side of each gate, and its gates a shade darker.
// A fence: wood boards between posts, or chain link, steel posts with a top rail and its mesh, a diamond
// lattice of wires, between them. Each gate is a panel of the same between posts of its own. Its heights are over
// the ground, so where that slopes, it does too, each post standing level.
/** @param {Mesh} mesh @param {Scene} scene @param {SceneFence} f */
function fence(mesh, scene, f) {
  const [C, details, id] = [scene.colors, scene.details, f.item.id];
  const chain = f.kind === "chain link";
  const color = chain ? C.steel : C.fence;
  const [post, gateColor] = [color.map((c) => c * 0.8), color.map((c) => c * 0.88)];
  const [half, postHalf, postTop] = chain ? [0.05, 0.1, 0.1] : [0.1, 0.2, 0.25]; // half its thickness, and its posts'
  f.points.slice(1).forEach((q, i) => {
    const p = f.points[i];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length < 1e-6) return;
    const [dx, dy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    /** @param {number} t */
    const ground = (t) => groundAt(details, p[0] + dx * t, p[1] + dy * t);
    /** @param {number} t @param {number} side @param {number} z */
    const at = (t, side, z) => [p[0] + dx * t - dy * half * side, p[1] + dy * t + dx * half * side, ground(t) + z]; // side: -1 or 1, across
    const bends = bendsAlong(details, p, q).slice(1, -1).map(([x, y]) => Math.hypot(x - p[0], y - p[1])); // where the ground under it bends
    /**
     * @param {number} t0 @param {number} t1 @param {number} z0 @param {number} z1 @param {RGB} color
     * @param {number} itemId
     */
    const run = (t0, t1, z0, z1, color, itemId) => {
      const cuts = [t0, ...bends.filter((t) => t0 < t && t < t1), t1];
      for (let k = 0; k + 1 < cuts.length; k++) {
        /** @param {number} z */
        const corners = (z) => [at(cuts[k], -1, z), at(cuts[k + 1], -1, z), at(cuts[k + 1], 1, z), at(cuts[k], 1, z)];
        hexa(mesh, corners(z0), corners(z1), color, itemId);
      }
    };
    // A wire slanting up from ta at za to tb at zb, its ends square to it, so where two wires meet, their ends
    // cross rather than lying in one plane.
    /**
     * @param {number} ta @param {number} za @param {number} tb @param {number} zb @param {RGB} color
     * @param {number} itemId
     */
    const wire = (ta, za, tb, zb, color, itemId) => {
      const k = 0.05 * Math.sign((zb - za) * (tb - ta)); // rising to the right, or to the left
      /** @param {number} t @param {number} z */
      const corners = (t, z) => [at(t - 0.05, -1, z + k), at(t + 0.05, -1, z - k), at(t + 0.05, 1, z - k), at(t - 0.05, 1, z + k)];
      hexa(mesh, corners(ta, za), corners(tb, zb), color, itemId);
    };
    // Boards, or chain link: a rail along its top, and a gate's bottom and sides, with the mesh between.
    /**
     * @param {number} t0 @param {number} t1 @param {number} z0 @param {number} z1 @param {RGB} color
     * @param {number} itemId @param {boolean} [gate]
     */
    const panel = (t0, t1, z0, z1, color, itemId, gate = false) => {
      if (!chain) return run(t0, t1, z0, z1, color, itemId);
      const rail = 0.12;
      run(t0, t1, z1 - rail, z1, color, itemId);
      if (gate) for (const [a, b, c, d] of [[t0, t1, z0, z0 + rail], [t0, t0 + rail, z0, z1], [t1 - rail, t1, z0, z1]]) run(a, b, c, d, color, itemId);
      const [lo, hi] = [z0 + (gate ? rail : 0.15), z1 - rail];
      const h = hi - lo;
      for (let c = t0 - h; c < t1; c += 1) { // rising to the right: t = c + (z - lo)
        const [a, b] = [Math.max(c, t0), Math.min(c + h, t1)];
        if (b - a > 0.05) wire(a, lo + a - c, b, lo + b - c, color, itemId);
      }
      for (let c = t0; c < t1 + h; c += 1) { // rising to the left: t = c - (z - lo)
        const [a, b] = [Math.min(c, t1), Math.max(c - h, t0)];
        if (a - b > 0.05) wire(a, lo + c - a, b, lo + c - b, color, itemId);
      }
    };
    // This run's gates, as spans along it.
    const gates = f.gates.flatMap((g) => {
      const [t, off] = [(g.x - p[0]) * dx + (g.y - p[1]) * dy, Math.abs((g.x - p[0]) * dy - (g.y - p[1]) * dx)];
      const on = off < 0.5 && t >= g.width / 2 && t <= length - g.width / 2; // on this run, not just in line with it
      return on ? [{ t0: t - g.width / 2, t1: t + g.width / 2, item: g.item }] : [];
    }).sort((a, b) => a.t0 - b.t0);
    let t = 0;
    for (const g of gates) {
      if (g.t0 > t) panel(t, g.t0, 0, f.height, color, id);
      panel(g.t0 + 0.2, g.t1 - 0.2, 0.25, f.height - 0.15, gateColor, g.item.id, true);
      t = g.t1;
    }
    if (t < length) panel(t, length, 0, f.height, color, id);
    const posts = Math.max(1, Math.round(length / (chain ? 10 : 8)));
    const spots = Array.from({ length: posts + 1 }, (_, k) => (length * k) / posts).filter((s) => !gates.some((g) => g.t0 < s && s < g.t1));
    for (const s of [...spots, ...gates.flatMap((g) => [g.t0, g.t1])]) {
      const [x, y] = [p[0] + dx * s, p[1] + dy * s];
      // Its bottom a hair over the lowest ground under it, a chain-link post's another, so it meets no panel's or
      // other post's.
      const foot = groundRange(details, rectShape(x - postHalf, y - postHalf, 2 * postHalf, 2 * postHalf))[0] + (chain ? 0.04 : 0.02);
      box(mesh, [x - postHalf, y - postHalf, foot], [x + postHalf, y + postHalf, ground(s) + f.height + postTop], post, id);
    }
  });
}

// A railing along an axis, x or y, from s0 to s1 and across d0 to d1: a handrail as wide along top(s), a rail
// along base(s), posts at its ends and about every 6 ft from base to a little over the handrail, and poles about
// every 5 in between, each part no higher than cap. base and top are straight lines along it.
/**
 * @param {Mesh} mesh @param {RGB} color @param {number} id @param {"x" | "y"} axis @param {number[]} s @param {number[]} d
 * @param {(s: number) => number} base @param {(s: number) => number} top @param {number} [cap]
 */
function railing(mesh, color, id, axis, [s0, s1], [d0, d1], base, top, cap = Infinity) {
  /** @param {number} s @param {number} d @param {number} z */
  const at = (s, d, z) => (axis === "x" ? [s, d, z] : [d, s, z]);
  // A bar from sa to sb across da to db, between lo(s) and hi(s), cut where either crosses cap.
  /**
   * @param {number} sa @param {number} sb @param {number} da @param {number} db @param {(s: number) => number} lo
   * @param {(s: number) => number} hi
   */
  const bar = (sa, sb, da, db, lo, hi) => {
    /** @param {(s: number) => number} f */
    const cross = (f) => { const [fa, fb] = [f(sa), f(sb)]; return (fa - cap) * (fb - cap) < 0 ? [sa + ((cap - fa) / (fb - fa)) * (sb - sa)] : []; };
    const cuts = [sa, ...cross(lo), ...cross(hi), sb].sort((u, v) => u - v);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [u0, u1] = [cuts[i], cuts[i + 1]];
      if (u1 - u0 < 1e-6 || lo((u0 + u1) / 2) >= cap) continue;
      /** @param {number} u @param {(s: number) => number} f */
      const z = (u, f) => Math.min(cap, f(u));
      const ends = [[u0, da], [u1, da], [u1, db], [u0, db]];
      hexa(mesh, ends.map(([u, d]) => at(u, d, z(u, lo))), ends.map(([u, d]) => at(u, d, Math.max(z(u, lo), z(u, hi)))), color, id);
    }
  };
  const [mid, w] = [(d0 + d1) / 2, d1 - d0];
  bar(s0, s1, d0, d1, (s) => top(s) - 0.15, top); // the handrail
  bar(s0, s1, mid - w / 4, mid + w / 4, base, (s) => base(s) + 0.12); // the rail under the poles
  const posts = Math.max(1, Math.round((s1 - s0) / 6));
  for (let k = 0; k <= posts; k++) {
    const s = s0 + ((s1 - s0) * k) / posts;
    const [a, b] = [Math.max(s0, s - w / 2), Math.min(s1, s + w / 2)];
    bar(a, b, d0, d1, base, (u) => top(u) + 0.2);
  }
  for (let s = s0 + w + 0.3; s < s1 - w - 0.2; s += 0.42) bar(s - 0.05, s + 0.05, mid - 0.05, mid + 0.05, (u) => base(u) + 0.12, (u) => top(u) - 0.15);
}

// A backflow preventer along its longer side, in its finish: a pipe up out of the ground at each end, its feet
// sunk a little, so they're not in the plane of the ground or a bed's paving, and across between them at the top,
// with a valve near each end, its handle dark, and the preventer's bell between them.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function backflow(mesh, C, f) {
  const [color, dark, id] = [C[f.finish] ?? C.steel, C.black, f.item.id];
  const along = f.x1 - f.x0 >= f.y1 - f.y0 ? "x" : "y";
  const [[s0, s1], [d0, d1]] = along === "x" ? [[f.x0, f.x1], [f.y0, f.y1]] : [[f.y0, f.y1], [f.x0, f.x1]];
  /** @param {number} s @param {number} d */
  const at = (s, d) => (along === "x" ? [s, d] : [d, s]);
  const [mid, r] = [(d0 + d1) / 2, Math.min(0.07, (d1 - d0) / 4)];
  const top = f.z1 - r;
  for (const s of [s0 + r, s1 - r]) round(mesh, at(s, mid), r, f.z0 - 0.15, top + r, color, id);
  /**
   * @param {number} a @param {number} b @param {number} da @param {number} db @param {number} z0 @param {number} z1
   * @param {RGB} c
   */
  const bar = (a, b, da, db, z0, z1, c) => box(mesh, [...(along === "x" ? [a, da] : [da, a]), z0], [...(along === "x" ? [b, db] : [db, b]), z1], c, id);
  bar(s0 + r, s1 - r, mid - r, mid + r, top - r, top + r, color);
  for (const s of [s0 + (s1 - s0) * 0.25, s0 + (s1 - s0) * 0.75]) {
    bar(s - 1.6 * r, s + 1.6 * r, mid - 1.4 * r, mid + 1.4 * r, top - 1.4 * r, top + 1.4 * r, color); // the valve
    bar(s - 0.4 * r, s + 0.4 * r, mid - 1.4 * r, mid + 1.4 * r, top + 1.4 * r, top + 2.6 * r, dark); // its handle
    bar(s - 0.4 * r, s + 3.5 * r, mid - 0.6 * r, mid + 0.6 * r, top + 2.6 * r, top + 3.2 * r, dark);
  }
  round(mesh, at((s0 + s1) / 2, mid), 2 * r, top, top + 5 * r, color, id); // the bell
}

// A fixture: a box in its finish. A railing runs along its longer side, in its finish. A half wall is in its
// room's wall color, with a cap in its finish. A fireplace's firebox is dark, a little proud of the side away
// from the wall it's against, across its middle and from low on it to a little over halfway up. A backflow
// preventer is pipes, and a valve box is sunk in the ground, its lid just over it. A gas meter is its box on its
// riser, a pipe up out of the ground under its middle, its foot sunk so it's not in the ground's plane, and its top
// inside the box. An attic vent is its box with its slats (atticVent), a litter box its base and globe
// (litterBox), an air purifier a round tower (airPurifier), an electric meter its socket and glass
// (electricMeter), and a floodlight its plate, heads and sensor (floodlight).
// A register set in the corner of its floor and the wall it stands against, its grille sloping from the floor out
// in the room up to the wall, as high as its height.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function cornerRegister(mesh, C, f) {
  const wall = f.against[0];
  // The point u of the way along the wall and v of the way out from it, at height z.
  /** @param {number} u @param {number} v @param {number} z */
  const at = (u, v, z) => {
    if (wall === "left" || wall === "right") return [wall === "left" ? f.x0 + v * (f.x1 - f.x0) : f.x1 - v * (f.x1 - f.x0), f.y0 + u * (f.y1 - f.y0), z];
    return [f.x0 + u * (f.x1 - f.x0), wall === "back" ? f.y0 + v * (f.y1 - f.y0) : f.y1 - v * (f.y1 - f.y0), z];
  };
  const [z0, z1, color] = [f.z0, f.z1, C[f.finish] ?? C.grille];
  mesh.solid([
    [[at(0, 0, z0), at(1, 0, z0), at(1, 1, z0), at(0, 1, z0)], color], // on the floor
    [[at(0, 0, z0), at(1, 0, z0), at(1, 0, z1), at(0, 0, z1)], color], // against the wall
    [[at(0, 1, z0), at(1, 1, z0), at(1, 0, z1), at(0, 0, z1)], color], // the grille
    [[at(0, 0, z0), at(0, 1, z0), at(0, 0, z1)], color],
    [[at(1, 0, z0), at(1, 1, z0), at(1, 0, z1)], color],
  ], f.item.id);
}

// A roof vent from just under the roof up to its height over it: a pipe, or a chimney, its flue under its cap,
// wider by MODEL_CHIMNEY_CAP, with two dark slots standing just proud all round it.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneRoofVent} v */
function roofVent(mesh, C, v) {
  const [x, y, w, top, id] = [v.x, v.y, v.width / 2, v.z + v.height, v.item.id];
  if (v.kind !== "chimney") {
    box(mesh, [x - w, y - w, v.z - 0.5], [x + w, y + w, top], C[v.finish ?? "black"] ?? C.black, id);
    return;
  }
  const [color, [out, tall]] = [C[v.finish ?? "steel"] ?? C.steel, MODEL_CHIMNEY_CAP];
  const [cap, base] = [w + out, Math.max(v.z, top - tall)];
  box(mesh, [x - w, y - w, v.z - 0.5], [x + w, y + w, base], color, id);
  box(mesh, [x - cap, y - cap, base], [x + cap, y + cap, top], color, id);
  for (const f of [0.18, 0.51]) {
    const z = top - f * (top - base);
    box(mesh, [x - cap - 0.02, y - cap - 0.02, z - 0.04], [x + cap + 0.02, y + cap + 0.02, z + 0.04], C.black, id);
  }
}

// An attic vent: its box, against the house's wall, and its slats across it, every 0.2 ft up it, standing just out
// from its faces along the wall (the one against the wall hidden in it).
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function atticVent(mesh, C, f) {
  const color = C[f.finish] ?? C.white;
  box(mesh, [f.x0, f.y0, f.z0], [f.x1, f.y1, f.z1], color, f.item.id);
  const along = f.x1 - f.x0 >= f.y1 - f.y0; // its slats run along x
  for (let z = f.z0 + 0.15; z + 0.1 < f.z1; z += 0.2) {
    const [lo, hi] = along ? [[f.x0 + 0.05, f.y0 - 0.03], [f.x1 - 0.05, f.y1 + 0.03]] : [[f.x0 - 0.03, f.y0 + 0.05], [f.x1 + 0.03, f.y1 - 0.05]];
    box(mesh, [...lo, z], [...hi, z + 0.04], color, f.item.id);
  }
}

// The wall a fixture stands nearest, which a fireplace's firebox and a litter box's entry face away from: the one it
// stands against, or of two, as in a corner, the one across the way it's longer, so it faces out along its length;
// else the one of its piece it's nearest.
/** @param {SceneFixture} f @returns {Side} */
function nearestWall(f) {
  if (f.against?.length) {
    const along = f.y1 - f.y0 > f.x1 - f.x0 ? ["back", "front"] : ["left", "right"];
    return f.against.find((side) => along.includes(side)) ?? f.against[0];
  }
  const p = /** @type {Piece} */ (f.piece); // a fixture in a room, if against none of its walls
  const gaps = { left: f.x0 - p.x, right: p.x + p.width - f.x1, back: f.y0 - p.y, front: p.y + p.depth - f.y1 };
  return /** @type {Side[]} */ (Object.keys(gaps)).reduce((a, b) => (gaps[b] < gaps[a] ? b : a));
}

// A litter box, as a Litter-Robot is: its base, the lower third, and its globe sitting in it, a drum lying across
// the way its entry faces, its own `faces` or away from the wall nearest it (nearestWall; toward the front out in
// the yard), as wide as the box across and up to its top, with its entry a dark disc standing just out from the
// drum's end, its back inside it. One in a cabinet is the cabinet (litterCabinet).
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function litterBox(mesh, C, f) {
  const color = C[f.finish] ?? C.white;
  const id = f.item.id;
  const faces = f.faces ?? (f.piece ? /** @type {Record<Side, Side>} */ ({ left: "right", right: "left", back: "front", front: "back" })[nearestWall(f)] : "front");
  if (f.cabinet) {
    litterCabinet(mesh, C, f, faces);
    return;
  }
  const base = f.z0 + (f.z1 - f.z0) / 3;
  box(mesh, [f.x0, f.y0, f.z0], [f.x1, f.y1, base], color, id);
  const across = faces === "left" || faces === "right" ? f.y1 - f.y0 : f.x1 - f.x0;
  const r = Math.min(across, f.z1 - base + 0.1) / 2;
  const z = f.z1 - r;
  const [cx, cy] = [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2];
  // a point along the way it faces, from its back (0) to its entry (1), at the drum's height
  /** @param {number} k @param {number} [out] */
  const at = (k, out = 0) => {
    if (faces === "left" || faces === "right") return [faces === "right" ? f.x0 + k * (f.x1 - f.x0) + out : f.x1 - k * (f.x1 - f.x0) - out, cy, z];
    return [cx, faces === "front" ? f.y0 + k * (f.y1 - f.y0) + out : f.y1 - k * (f.y1 - f.y0) - out, z];
  };
  limb(mesh, at(0.03), at(1, -0.05), r, r, color, id, 12);
  limb(mesh, at(1, -0.08), at(1, -0.02), 0.6 * r, 0.6 * r, C.black, id, 12); // clear of the base's face below it
}

// A litter box's cabinet, made to look like furniture: its body in its finish, and on the side it faces, over a
// toe kick, two doors, panels standing just out from it with a dark slit between them and a knob each by it, and at
// the end of that side `cabinet` says, as you face it, a column of two open shelves, dark, the cat's way in.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f @param {Side} faces */
function litterCabinet(mesh, C, f, faces) {
  const color = C[f.finish] ?? C.wood;
  const id = f.item.id;
  box(mesh, [f.x0, f.y0, f.z0], [f.x1, f.y1, f.z1], color, id);
  // A point on its front, s of the way across it from its left end as you face it, at height z, out from it.
  /** @param {number} s @param {number} z @param {number} out */
  const point = (s, z, out) => ({
    right: [f.x1 + out, f.y1 - s * (f.y1 - f.y0), z],
    left: [f.x0 - out, f.y0 + s * (f.y1 - f.y0), z],
    front: [f.x0 + s * (f.x1 - f.x0), f.y1 + out, z],
    back: [f.x1 - s * (f.x1 - f.x0), f.y0 - out, z],
  })[faces];
  /** @param {number[]} s @param {number[]} z @param {number[]} out @param {RGB} panelColor */
  const panel = ([s0, s1], [z0, z1], [out0, out1], panelColor) => {
    const [a, b] = [point(s0, z0, out0), point(s1, z1, out1)];
    box(mesh, a.map((v, k) => Math.min(v, b[k])), a.map((v, k) => Math.max(v, b[k])), panelColor, id);
  };
  const wide = faces === "left" || faces === "right" ? f.y1 - f.y0 : f.x1 - f.x0;
  const [m, kick, top] = [0.06 / wide, f.z0 + 0.25, f.z1 - 0.12]; // its frame, as a share of its width, and heights
  const shelves = f.cabinet === "right" ? [2 / 3, 1] : [0, 1 / 3];
  const doors = f.cabinet === "right" ? [m, 2 / 3 - m] : [1 / 3 + m, 1 - m];
  const split = (doors[0] + doors[1]) / 2;
  const [gap, slit, knob] = [0.025 / wide, 0.015 / wide, 0.12 / wide];
  const middle = (kick + top) / 2;
  panel([doors[0], split - gap], [kick, top], [-0.01, 0.03], color);
  panel([split + gap, doors[1]], [kick, top], [-0.01, 0.03], color);
  panel([split - slit, split + slit], [kick, top], [-0.01, 0.02], C.black);
  for (const s of [split - knob, split + knob]) panel([s - 0.03 / wide, s + 0.03 / wide], [middle - 0.03, middle + 0.03], [0.02, 0.08], C.black);
  for (const [z0, z1] of [[kick, middle - 0.04], [middle + 0.04, top]]) panel([shelves[0] + m, shelves[1] - m], [z0, z1], [-0.01, 0.015], C.black);
}

// An air purifier, as a Levoit Core is: a round tower in its finish, as wide as the smaller of the box's sides and
// standing from just under its bottom, so not in the plane of what it stands on, and its outlet a dark grille on top,
// in from its edge and standing just over it.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function airPurifier(mesh, C, f) {
  const at = [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2];
  const r = Math.min(f.x1 - f.x0, f.y1 - f.y0) / 2;
  round(mesh, at, r, f.z0 - 0.01, f.z1, C[f.finish] ?? C.white, f.item.id, false, 16);
  round(mesh, at, 0.8 * r, f.z1 - 0.02, f.z1 + 0.01, C.grille, f.item.id, false, 16);
}

// An electric meter: the socket it's in, a box in its finish against the house's wall, as deep as nearly half the
// fixture's box the way it faces, and its glass, round, standing out from the socket's middle, a little over halfway
// up, to the box's face, from just inside the socket, so its end isn't in the plane of the socket's face.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function electricMeter(mesh, C, f) {
  const faces = f.faces ?? "front";
  const k = faces === "left" || faces === "right" ? 0 : 1; // the axis it faces along
  const out = faces === "right" || faces === "front" ? 1 : -1;
  const [lo, hi] = [[f.x0, f.y0, f.z0], [f.x1, f.y1, f.z1]];
  const [wall, face] = out > 0 ? [lo[k], hi[k]] : [hi[k], lo[k]];
  const socket = wall + 0.45 * (face - wall);
  box(mesh, lo.map((v, i) => (i === k ? Math.min(wall, socket) : v)), hi.map((v, i) => (i === k ? Math.max(wall, socket) : v)), C[f.finish] ?? C.steel, f.item.id);
  const r = 0.4 * Math.min(k === 0 ? f.y1 - f.y0 : f.x1 - f.x0, f.z1 - f.z0);
  const middle = [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, f.z0 + 0.55 * (f.z1 - f.z0)];
  /** @param {number} v @returns {Vec} */
  const at = (v) => middle.map((c, i) => (i === k ? v : c));
  limb(mesh, at(socket - out * 0.01), at(face), r, r, C.glass, f.item.id, 16);
}

// A floodlight: a round plate on the house's wall, from just inside it; two heads on short arms out from the plate, each
// a shade widening toward its bulb, aimed down and apart, the bulb's face standing just out from the shade's end; and
// a motion sensor hung under the plate, its lens on its face. All of it stays in the fixture's box.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function floodlight(mesh, C, f) {
  const faces = f.faces ?? "front";
  const side = faces === "left" || faces === "right"; // it faces along x, so its wall runs along y
  const [wide, deep, tall] = [side ? f.y1 - f.y0 : f.x1 - f.x0, side ? f.x1 - f.x0 : f.y1 - f.y0, f.z1 - f.z0];
  const [color, id] = [C[f.finish] ?? C.white, f.item.id];
  // A point s across it from its middle and d out from the wall, as shares of its width and depth, k of the way up it.
  /** @param {number} s @param {number} d @param {number} k @returns {Vec} */
  const at = (s, d, k) => {
    const [along, z] = [(side ? f.y0 + f.y1 : f.x0 + f.x1) / 2 + s * wide, f.z0 + k * tall];
    const out = { left: f.x1 - d * deep, right: f.x0 + d * deep, back: f.y1 - d * deep, front: f.y0 + d * deep }[faces];
    return side ? [out, along, z] : [along, out, z];
  };
  const plate = Math.min(0.17 * wide, 0.28 * tall);
  limb(mesh, at(0, -0.02, 0.65), at(0, 0.2, 0.65), plate, plate, color, id, 16);
  const r = Math.min(0.15 * wide, 0.25 * tall);
  for (const s of [-1, 1]) {
    const [neck, end] = [at(s * 0.2, 0.32, 0.74), at(s * 0.34, 0.8, 0.32)];
    /** @param {number} t */
    const along = (t) => neck.map((c, i) => c + t * (end[i] - c));
    limb(mesh, at(s * 0.08, 0.15, 0.68), along(0.08), 0.04, 0.04, color, id);
    limb(mesh, neck, end, 0.45 * r, r, color, id, 16);
    limb(mesh, along(0.95), along(1.02), 0.85 * r, 0.85 * r, C.glass, id, 16);
  }
  limb(mesh, at(0, 0.12, 0.5), at(0, 0.25, 0.15), 0.04, 0.04, color, id);
  /** @param {Vec} a @param {Vec} b @param {RGB} c */
  const block = (a, b, c) => box(mesh, a.map((v, i) => Math.min(v, b[i])), a.map((v, i) => Math.max(v, b[i])), c, id);
  block(at(-0.09, 0.1, 0), at(0.09, 0.5, 0.24), color);
  block(at(-0.07, 0.45, 0.05), at(0.07, 0.53, 0.19), C.glass);
}

/** @param {Mesh} mesh @param {ModelColors} C @param {SceneFixture} f */
function fixture(mesh, C, f) {
  if (f.kind === "floodlight") {
    floodlight(mesh, C, f);
    return;
  }
  if (f.kind === "electric meter") {
    electricMeter(mesh, C, f);
    return;
  }
  if (f.kind === "litter box") {
    litterBox(mesh, C, f);
    return;
  }
  if (f.kind === "air purifier") {
    airPurifier(mesh, C, f);
    return;
  }
  if (f.kind === "attic vent") {
    atticVent(mesh, C, f);
    return;
  }
  if (f.kind === "backflow") {
    backflow(mesh, C, f);
    return;
  }
  if (f.kind === "valve box") {
    box(mesh, [f.x0, f.y0, f.z0 - 0.3], [f.x1, f.y1, f.z1], C[f.finish] ?? C.black, f.item.id);
    return;
  }
  if (f.kind === "gas meter") {
    const color = C[f.finish] ?? C.steel;
    round(mesh, [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2], 0.07, f.z0 - (f.lift ?? 0) - 0.15, f.z0 + 0.1, color, f.item.id);
    box(mesh, [f.x0, f.y0, f.z0], [f.x1, f.y1, f.z1], color, f.item.id);
    return;
  }
  if (f.kind === "railing") {
    const along = f.x1 - f.x0 >= f.y1 - f.y0 ? "x" : "y";
    const [s, d] = along === "x" ? [[f.x0, f.x1], [f.y0, f.y1]] : [[f.y0, f.y1], [f.x0, f.x1]];
    railing(mesh, C[f.finish] ?? C.white, f.item.id, along, s, d, () => f.z0, () => f.z1);
    return;
  }
  if (f.kind === "vent" && !f.lift && f.against?.length === 1) {
    cornerRegister(mesh, C, f);
    return;
  }
  if (f.kind === "half wall") {
    const cap = Math.max(f.z0, f.z1 - 0.15);
    box(mesh, [f.x0, f.y0, f.z0], [f.x1, f.y1, cap], C[f.place?.finish.walls ?? "paint"] ?? C.paint, f.item.id);
    box(mesh, [f.x0, f.y0, cap], [f.x1, f.y1, f.z1], C[f.finish] ?? C.white, f.item.id);
    return;
  }
  box(mesh, [f.x0, f.y0, f.z0], [f.x1, f.y1, f.z1], C[f.finish] ?? C.white, f.item.id);
  if (f.kind !== "fireplace" || !f.piece) return;
  const wall = nearestWall(f);
  /** @param {number} a @param {number} b */
  const middle = (a, b) => [a + 0.2 * (b - a), b - 0.2 * (b - a)];
  const [z0, z1] = [f.z0 + 0.15 * (f.z1 - f.z0), f.z0 + 0.6 * (f.z1 - f.z0)];
  const t = 0.03;
  if (wall === "left" || wall === "right") {
    const x = wall === "left" ? f.x1 : f.x0 - t;
    const [y0, y1] = middle(f.y0, f.y1);
    box(mesh, [x, y0, z0], [x + t, y1, z1], C.black, f.item.id);
  } else {
    const y = wall === "back" ? f.y1 : f.y0 - t;
    const [x0, x1] = middle(f.x0, f.x1);
    box(mesh, [x0, y, z0], [x1, y + t, z1], C.black, f.item.id);
  }
}

// A drip line: its feed a round lid just over the ground, where its zone's pipe comes up, and its tubing a thin black
// tube along each run, on the ground or bed, sunk a little into it so its underside isn't in their plane. Each
// stretch runs on past its ends by half the tube's width, so the tubing turns its corners with no gap.
/** @param {Mesh} mesh @param {ModelColors} C @param {SceneDrip} d @param {number} id */
function dripLine(mesh, C, d, id) {
  round(mesh, d.feed, 0.3, d.top - 0.1, d.top + 0.05, C.black, id, false, 12);
  const half = 0.04;
  for (const run of d.runs) {
    run.slice(1).forEach((q, k) => {
      const p = run[k];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (length < 1e-6) return;
      const [ux, uy] = [((q[0] - p[0]) / length) * half, ((q[1] - p[1]) / length) * half]; // along it, half its width
      const [a, b] = [[p[0] - ux, p[1] - uy, p[2]], [q[0] + ux, q[1] + uy, q[2]]];
      /** @param {number} dz @returns {Vec[]} */
      const corners = (dz) => [[a[0] + uy, a[1] - ux, a[2] + dz], [b[0] + uy, b[1] - ux, b[2] + dz], [b[0] - uy, b[1] + ux, b[2] + dz], [a[0] - uy, a[1] + ux, a[2] + dz]];
      hexa(mesh, corners(-0.03), corners(0.05), C.black, id);
    });
  }
}

// The scene's triangles, cut away to `mode` and seen along `view`, its trees shown or not and in a season.
/** @param {Scene} scene @param {string} mode @param {Vec} view @param {{trees?: boolean, season?: Season}} [options] */
function buildModel(scene, mode, view, { trees = true, season = "summer" } = {}) {
  const mesh = modelMesh();
  const C = scene.colors;
  const shows = modelShows(scene, mode, trees);
  for (const q of scene.places) if (shows(q.item)) for (const p of q.pieces) placeWalls(mesh, scene, q, p, mode, view);
  for (const o of scene.openings) if (shows(o.item)) openingPanels(mesh, scene, o, mode, view);
  for (const c of scene.closets) if (shows(c.item)) closetWalls(mesh, scene, c, mode);
  for (const f of scene.fixtures) if (shows(f.item)) fixture(mesh, C, f);
  earth(mesh, scene, shows);
  for (const g of scene.grounds) {
    if (g.height > 0) raisedGround(mesh, scene, g);
    railings(mesh, scene, g);
  }
  for (const b of scene.sheds) shed(mesh, scene, b);
  const cut = mode === "outside" ? Infinity : (scene.levels.find(([floor]) => floor === mode)?.[1] ?? Infinity) + MODEL_CUT;
  for (const t of scene.steps) if (shows(t.item)) stepsFlight(mesh, scene, t, cut);
  for (const f of scene.fences) fence(mesh, scene, f);
  // Sprinkler heads, at rest, their caps just over the ground, sunk into it so they're not in its plane, and drip lines.
  for (const z of scene.sprinklers) {
    z.heads.forEach((h, k) => round(mesh, [h.x, h.y], z.kind === "spray" ? 0.17 : 0.25, h.top - 0.1, h.top + 0.1, C.black, z.headItems[k].id, false, 10));
    z.drips.forEach((d, k) => dripLine(mesh, C, d, z.dripItems[k].id));
  }
  for (const t of scene.trees) if (shows(t.item)) tree(mesh, scene, t, season);
  for (const h of scene.hedges) if (shows(h.item)) hedge(mesh, scene, h, season);
  if (mode === "outside") {
    for (const r of scene.roofs) roofSection(mesh, scene, r);
    for (const v of scene.roofVents) roofVent(mesh, C, v);
  }
  // The triangles' data, ten numbers a vertex, the lawn's and planted beds' tops last, from vertex `wet` on.
  const data = new Float32Array(mesh.data.length + mesh.wet.length);
  data.set(mesh.data);
  data.set(mesh.wet, mesh.data.length);
  return { data, wet: mesh.data.length / 10 };
}

// --- WebGL

const MODEL_VERTEX = `
attribute vec3 position;
attribute vec3 normal;
attribute vec3 color;
attribute float id;
uniform mat4 matrix;
uniform vec3 light;
uniform vec2 focus; // the ids lit up, first to last
uniform vec3 focusColor;
uniform float picking;
uniform vec4 coverageBox;
varying vec3 shade;
varying vec2 spot;
varying float lit;
varying float focused;
void main() {
  gl_Position = matrix * vec4(position, 1.0);
  spot = (position.xy - coverageBox.xy) * coverageBox.zw;
  focused = id > focus.x - 0.5 && id < focus.y + 0.5 ? 1.0 : 0.0;
  lit = 0.62 + 0.45 * max(dot(normal, light), 0.0);
  if (picking > 0.5) {
    shade = vec3(mod(id, 256.0), mod(floor(id / 256.0), 256.0), floor(id / 65536.0)) / 255.0;
  } else {
    shade = (focused > 0.5 ? mix(color, focusColor, 0.55) : color) * lit;
  }
}`;

// With `coverage` on, a face takes its color from how many sprinkler heads reach the spot, or how much water they put
// on it, from the grid of steps of it in the `counts` texture, instead of its own. focusTint is focusColor again: a uniform both shaders share must
// have one precision, and this one's may be lower than the vertex shader's.
const MODEL_FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float coverage;
uniform sampler2D counts;
uniform vec3 coverageColors[6];
uniform vec3 focusTint;
varying vec3 shade;
varying vec2 spot;
varying float lit;
varying float focused;
void main() {
  vec3 color = shade;
  if (coverage > 0.5) {
    float n = floor(texture2D(counts, spot).r * 255.0 + 0.5);
    vec3 base = n < 0.5 ? coverageColors[0] : n < 1.5 ? coverageColors[1] : n < 2.5 ? coverageColors[2]
      : n < 3.5 ? coverageColors[3] : n < 4.5 ? coverageColors[4] : coverageColors[5];
    color = (focused > 0.5 ? mix(base, focusTint, 0.55) : base) * lit;
  }
  gl_FragColor = vec4(min(color, vec3(1.0)), 1.0);
}`;

/**
 * The detailed view's WebGL: its context and uniforms, how many triangles are in its buffer and from which on are the
 * lawn's and beds' tops, what they were built for, the colors it lights up and shades coverage in, the buffer picking
 * draws into, and the coverage grid's texture, with the scene and key it was last filled for.
 * @typedef {{
 *   gl: WebGLRenderingContext, uniforms: Record<string, WebGLUniformLocation | null>, count: number, wet: number,
 *   built: string | null, scene: Scene | null, focusColor: RGB, coverage: boolean, coverageColors: Float32Array,
 *   pick: {w: number, h: number, buffer: WebGLFramebuffer | null} | null,
 *   counts: {texture: WebGLTexture | null, scene: Scene | null, key: string | null},
 * }} ModelGL
 */

/** @param {HTMLCanvasElement} canvas @returns {ModelGL | null} */
function modelGL(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true });
  if (!gl) return null;
  /** @param {number} type @param {string} source */
  const shader = (type, source) => {
    const s = /** @type {WebGLShader} */ (gl.createShader(type)); // null only from a lost context
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, MODEL_VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, MODEL_FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  /** @type {[string, number, number][]} */ ([["position", 3, 0], ["normal", 3, 3], ["color", 3, 6], ["id", 1, 9]]).forEach(([name, size, offset]) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 40, offset * 4);
  });
  const names = ["matrix", "light", "focus", "focusColor", "picking", "coverage", "coverageBox", "coverageColors", "focusTint", "counts"];
  const uniforms = Object.fromEntries(names.map((u) => [u, gl.getUniformLocation(program, u)]));
  gl.enable(gl.DEPTH_TEST);
  // The sprinklers' coverage grid, a count a cell, filled in when it's first shown.
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(1));
  /** @typedef {["MIN_FILTER" | "MAG_FILTER" | "WRAP_S" | "WRAP_T", "NEAREST" | "CLAMP_TO_EDGE"]} TextureParameter */
  for (const [name, value] of /** @type {TextureParameter[]} */ ([["MIN_FILTER", "NEAREST"], ["MAG_FILTER", "NEAREST"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]])) {
    gl.texParameteri(gl.TEXTURE_2D, gl[/** @type {`TEXTURE_${typeof name}`} */ (`TEXTURE_${name}`)], gl[value]);
  }
  gl.uniform1i(uniforms.counts, 0);
  return /** @type {ModelGL} */ ({ gl, uniforms, count: 0, wet: 0, built: null, pick: null, counts: { texture, scene: null, key: null } }); // the rest when first drawn
}

// The camera for the 3D view's turn and tilt, centered on `target`: the
// directions across and up the screen and toward the viewer, and the matrix
// from feet to clip space, its depth always across the whole scene.
/**
 * The camera's directions, matrix and light, what it's centered on and at what scale, and its view's size in px.
 * @typedef {{
 *   view: Vec, matrix: Float32Array, across: Vec, up: Vec, target: Vec, scale: number, width: number,
 *   height: number, light: Vec, project: (p: Vec) => number[],
 * }} ModelCamera
 */

/**
 * @param {Scene} scene @param {number} width @param {number} height @param {number} scale @param {Vec} target
 * @returns {ModelCamera}
 */
function modelCamera(scene, width, height, scale, target) {
  const [turn, tilt] = [state.mapAngle, state.mapTilt].map((d) => (d * Math.PI) / 180);
  const toward = [Math.sin(turn), Math.cos(turn)];
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const view = [toward[0] * cos, toward[1] * cos, sin].map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
  const across = [toward[1], -toward[0], 0];
  const up = [-toward[0] * sin, -toward[1] * sin, cos];
  const c = target;
  /** @param {Vec} u @param {Vec} v */
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const [kx, ky, kz] = [(2 * scale) / width, (2 * scale) / height, -1 / scene.radius];
  const rows = /** @type {[Vec, number, Vec][]} */ ([[across, kx, c], [up, ky, c], [view, kz, scene.center]]).map(([v, k, from]) => [...v.map((x) => x * k), -dot(v, from) * k]);
  const matrix = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 3; row++) matrix[col * 4 + row] = rows[row][col];
  }
  matrix[15] = 1;
  // Light from over the viewer's left shoulder, so faces turned to the left are lighter, as in the 3D view.
  const light = [0, 1, 2].map((k) => 0.5 * view[k] + 0.55 * up[k] - 0.45 * across[k]);
  const norm = Math.hypot(...light);
  return {
    view, matrix, across, up, target: c, scale, width, height,
    light: light.map((v) => v / norm),
    project: ([x, y, z]) => {
      const d = [x - c[0], y - c[1], z - c[2]];
      return [width / 2 + dot(across, d) * scale, height / 2 - dot(up, d) * scale];
    },
  };
}

// Draw the scene, the parts with ids in `focus`, first to last, lit up, or its ids for picking; with the
// sprinklers' coverage shown, the lawn and planted beds, last in the buffer, by how many heads reach each spot.
/** @param {ModelGL} m @param {ModelCamera} camera @param {number[] | null} focus @param {boolean} picking */
function renderModel(m, camera, focus, picking) {
  const { gl, uniforms: u } = m;
  gl.uniformMatrix4fv(u.matrix, false, camera.matrix);
  gl.uniform3fv(u.light, camera.light);
  gl.uniform2fv(u.focus, focus ?? [-1, -1]);
  gl.uniform3fv(u.focusColor, m.focusColor);
  gl.uniform3fv(u.focusTint, m.focusColor);
  gl.uniform3fv(u.coverageColors, m.coverageColors);
  gl.uniform1f(u.picking, picking ? 1 : 0);
  gl.uniform1f(u.coverage, 0);
  // The grid, bound every time: never the picking buffer's texture, which a pick draws into.
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, m.counts.texture);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const plain = m.coverage && !picking ? m.wet : m.count;
  gl.drawArrays(gl.TRIANGLES, 0, plain);
  if (plain < m.count) {
    gl.uniform1f(u.coverage, 1);
    gl.drawArrays(gl.TRIANGLES, plain, m.count - plain);
  }
}

// How many sprinkler heads and drip lines reach each spot of the lot, or only those of a zone, head or drip line, or
// with `measure` "water", which step of MODEL_WATER_STEPS the water they put on it comes to (0 for none): a grid of
// them, a cell MODEL_COVERAGE_CELL ft across, or wider where the lot is too big for MODEL_COVERAGE_CELLS of them along
// a side, each from the heads whose throw, out to its radius and within its arc, reaches its middle, and each run of
// drip line whose strip does: half its width either side of the tubing, and past its ends, square.
/** @param {Scene} scene @param {Item | null} [part] @param {Measure} [measure] @returns {Coverage} */
function modelCoverage(scene, part = null, measure = "heads") {
  const [x0, y0, , x1, y1] = scene.lawn.bbox;
  const cell = Math.max(MODEL_COVERAGE_CELL, (x1 - x0) / MODEL_COVERAGE_CELLS, (y1 - y0) / MODEL_COVERAGE_CELLS);
  const [w, h] = [Math.max(1, Math.ceil((x1 - x0) / cell)), Math.max(1, Math.ceil((y1 - y0) / cell))];
  const counts = new Uint8Array(w * h);
  const water = measure === "water" ? new Float32Array(w * h) : null;
  /** @param {number} k @param {number} rate */
  const reach = (k, rate) => {
    if (water) water[k] += rate;
    else counts[k] = Math.min(255, counts[k] + 1);
  };
  for (const { heads, drips } of part ? [/** @type {Water} */ (part.water)] : scene.sprinklers.map((z) => /** @type {Water} */ (z.item.water))) {
    for (const { x, y, radius, arc, rate } of heads) {
      const within = modelArc(arc);
      // Row by row, the cells whose middles are within its throw.
      const [j0, j1] = [Math.max(0, Math.ceil((y - radius - y0) / cell - 0.5)), Math.min(h - 1, Math.floor((y + radius - y0) / cell - 0.5))];
      for (let j = j0; j <= j1; j++) {
        const dy = y0 + (j + 0.5) * cell - y;
        const half = Math.sqrt(Math.max(0, radius * radius - dy * dy));
        const [i0, i1] = [Math.max(0, Math.ceil((x - half - x0) / cell - 0.5)), Math.min(w - 1, Math.floor((x + half - x0) / cell - 0.5))];
        for (let i = i0; i <= i1; i++) if (within(x0 + (i + 0.5) * cell - x, dy)) reach(j * w + i, rate);
      }
    }
    for (const { runs, width, rate } of drips) {
      for (const run of runs) {
        const half = width / 2;
        const [rx, ry] = [run.map((p) => p[0]), run.map((p) => p[1])];
        const [i0, i1] = [Math.max(0, Math.ceil((Math.min(...rx) - half - x0) / cell - 0.5)), Math.min(w - 1, Math.floor((Math.max(...rx) + half - x0) / cell - 0.5))];
        const [j0, j1] = [Math.max(0, Math.ceil((Math.min(...ry) - half - y0) / cell - 0.5)), Math.min(h - 1, Math.floor((Math.max(...ry) + half - y0) / cell - 0.5))];
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const [px, py] = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell];
            if (run.some((q, k) => k > 0 && inStrip(px, py, run[k - 1], q, half))) reach(j * w + i, rate);
          }
        }
      }
    }
  }
  if (water) water.forEach((inches, k) => (counts[k] = inches > 0 ? 1 + MODEL_WATER_STEPS.filter((step) => inches >= step).length : 0));
  return { box: [x0, y0, 1 / (w * cell), 1 / (h * cell)], w, h, counts };
}

// Whether a point on the plan is in the strip along the segment a to b, `half` either side of it and past its ends.
/** @param {number} px @param {number} py @param {number[]} a @param {number[]} b @param {number} half */
function inStrip(px, py, a, b, half) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = length ? [(b[0] - a[0]) / length, (b[1] - a[1]) / length] : [1, 0];
  const [dx, dy] = [px - a[0], py - a[1]];
  const along = dx * ux + dy * uy;
  return -half <= along && along <= length + half && Math.abs(dx * uy - dy * ux) <= half;
}

// Whether a spot dx, dy from a sprinkler head is within its arc, [first direction, how far round] the way the angles
// count, from the right toward the front: past its first end and short of its last, by which side of each the spot
// is on, or for an arc of more than half a turn, not within the rest of the way round.
/** @param {number[] | null} arc @returns {(dx: number, dy: number) => boolean} */
function modelArc(arc) {
  if (!arc) return () => true;
  const [a, b] = [arc[0], arc[0] + arc[1]].map((d) => (d * Math.PI) / 180);
  const [sx, sy, ex, ey] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  if (arc[1] <= 180) return (dx, dy) => sx * dy - sy * dx >= 0 && dx * ey - dy * ex >= 0;
  return (dx, dy) => !(ex * dy - ey * dx > 0 && dx * sy - dy * sx > 0);
}

// Show the coverage of every zone, or of the zone or head focused, by heads or water (`measure`): its grid, worked
// out once a scene, in the texture.
/** @param {ModelGL} m @param {Scene} scene @param {Item | null} part @param {Measure} measure */
function useCoverage(m, scene, part, measure) {
  const key = `${measure} ${part?.key ?? "all"}`;
  if (m.counts.scene === scene && m.counts.key === key) return;
  scene.coverage ??= new Map();
  if (!scene.coverage.has(key)) scene.coverage.set(key, modelCoverage(scene, part, measure));
  const { box, w, h, counts } = /** @type {Coverage} */ (scene.coverage.get(key));
  const gl = m.gl;
  gl.bindTexture(gl.TEXTURE_2D, m.counts.texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); // rows of one byte a cell, any width
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, w, h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, counts);
  gl.uniform4fv(m.uniforms.coverageBox, box);
  Object.assign(m.counts, { scene, key });
}

// The id of what's drawn at a pixel, from a render of ids to a buffer of their own.
/** @param {ModelGL} m @param {ModelCamera} camera @param {number} x @param {number} y */
function pickModel(m, camera, x, y) {
  const { gl } = m;
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  if (!m.pick || m.pick.w !== w || m.pick.h !== h) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    m.pick = { w, h, buffer };
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, m.pick.buffer);
  renderModel(m, camera, null, true);
  const pixel = new Uint8Array(4);
  const ratio = w / /** @type {HTMLCanvasElement} */ (gl.canvas).clientWidth;
  gl.readPixels(Math.floor(x * ratio), Math.floor(h - y * ratio), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return pixel[0] + pixel[1] * 256 + pixel[2] * 65536;
}

// --- The view on the map

// Draw the detailed view at this width, returning the map's layout: its
// height, the keys arrow keys step through, and how to find, describe and
// highlight each thing in it.
/** @param {number} width @param {number | null} [fill] */
function drawModel(width, fill = null) {
  const map = state.map;
  // A Scene from here on but for a note, which goes no further than the note's return below.
  const scene = /** @type {Scene} */ (state.modelScene ??= pageModelScene());
  if (map.gl === undefined) map.gl = scene.note ? null : modelGL(map.canvas);
  const note = scene.note ?? (map.gl ? null : "The detailed view needs WebGL, which this browser has turned off.");
  map.note.textContent = note ?? "";
  map.note.hidden = !note;
  map.canvas.style.display = note ? "none" : "";
  renderModelCuts(scene);
  renderModelCoverage(scene, !note);
  if (note) return { height: 0, keys: [], anchorOf: () => null, highlight() {}, pick: () => null };

  const m = /** @type {ModelGL} */ (map.gl); // there with no note
  // As large as fits, up to MODEL_SIZE; full screen, filling the height given.
  const scale = Math.min(width - 2 * MODEL_PAD, fill ? fill - 2 * MODEL_PAD : MODEL_SIZE) / (2 * scene.radius);
  const height = fill ?? Math.ceil(2 * scene.radius * scale + 2 * MODEL_PAD);
  const ratio = window.devicePixelRatio || 1;
  map.canvas.style.height = `${height}px`;
  if (map.canvas.width !== Math.round(width * ratio) || map.canvas.height !== Math.round(height * ratio)) {
    [map.canvas.width, map.canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
  }
  m.gl.viewport(0, 0, map.canvas.width, map.canvas.height);
  const mode = scene.levels.some(([floor]) => floor === state.modelCut) ? state.modelCut : "outside";
  // Framing the house until zoomed, then centered on what was zoomed to, or the whole lot at 1.
  const zoom = state.modelZoom ?? scene.fit;
  const camera = modelCamera(scene, width, height, scale * zoom, state.modelTarget ?? (zoom <= 1 ? scene.center : scene.houseCenter));
  map.camera = { ...camera, base: scale }; // for zooming about the pointer: its turn, size, and scale unzoomed
  // Walls are cut by which way they face, so the geometry changes only when the view turns past an axis, and the
  // trees, in their season, are only there for the whole house.
  const [trees, season] = [state.modelTrees, state.modelSeason];
  const built = mode === "outside" ? `${mode} ${trees} ${season}` : `${mode} ${Math.sign(camera.view[0])} ${Math.sign(camera.view[1])}`;
  if (m.scene !== scene) renderModelList(scene);
  if (m.built !== built || m.scene !== scene) {
    const { data, wet } = buildModel(scene, mode, camera.view, { trees, season });
    m.gl.bufferData(m.gl.ARRAY_BUFFER, data, m.gl.STATIC_DRAW);
    [m.count, m.wet, m.built, m.scene, m.focusColor] = [data.length / 10, wet, built, scene, scene.colors.focus];
  }
  m.coverage = modelCoverageShown(scene);
  const measure = state.modelCoverageBy;
  m.coverageColors = new Float32Array(MODEL_COVERAGE_TOKENS[measure].flatMap((token) => scene.colors[token]));
  const shows = modelShows(scene, mode, trees);
  const visible = scene.items.filter((item) => shows(item) && item !== scene.lawn);
  /** @type {Map<string | null, Item>} */
  const byKey = new Map(scene.items.map((item) => [item.key, item]));
  /** @type {ModelLayout} */
  const layout = {
    height,
    keys: visible.map((item) => item.key),
    item: (key) => byKey.get(key),
    // Focusing a sprinkler zone or head, the coverage shown is its own.
    highlight: (key) => {
      const item = byKey.get(key);
      if (m.coverage) {
        const part = item?.water ? item : null;
        useCoverage(m, scene, part, measure);
        renderModelCoverageOf(part);
      }
      renderModel(m, camera, item ? item.ids ?? [item.id, item.id] : null, false);
    },
    centerOf: (key) => byKey.has(key) && modelCenter(/** @type {Item} */ (byKey.get(key)), mode),
    pick: (x, y) => {
      const item = scene.items[pickModel(m, camera, x, y) - 1];
      map.pointer = item ? { key: item.key, x, y } : null; // the readout goes beside it
      return item && item !== scene.lawn ? item.key : null;
    },
    anchorOf: (key) => {
      const item = byKey.get(key);
      if (!item || !shows(item)) return null;
      const pointer = map.pointer;
      if (pointer?.key === key) return { x: pointer.x - 1, y: pointer.y - 1, width: 2, height: 2 };
      const [x, y] = camera.project(modelCenter(item, mode));
      return { x: x - 1, y: y - 1, width: 2, height: 2 };
    },
  };
  return layout;
}

// Zoom the detailed view in by a factor, out to the whole lot at 1, and
// center it on a point if given; at 1 it centers on the whole lot again.
/** @param {number} factor @param {Vec | false | "" | null} [target] */
function zoomModel(factor, target = null) {
  const fit = state.modelScene?.fit ?? 1;
  state.modelZoom = Math.min(fit * MODEL_ZOOM_MAX, Math.max(1, (state.modelZoom ?? fit) * factor));
  if (target) state.modelTarget = target;
  if (state.modelZoom === 1) state.modelTarget = null;
  state.map.pointer = null;
  drawMapSoon();
}

// Zooming about a point on the canvas, x and y from its top left, so what's under it stays there, as the wheel
// does: false at the end of the zoom, where it can't go further that way.
/** @param {number} factor @param {number} x @param {number} y */
function zoomModelAt(factor, x, y) {
  const [camera, scene] = [state.map.camera, state.modelScene];
  if (!camera || !scene || scene.note) return false;
  const before = state.modelZoom ?? scene.fit;
  const after = Math.min(scene.fit * MODEL_ZOOM_MAX, Math.max(1, before * factor));
  if (Math.abs(after - before) < 1e-9) return false;
  // As it stands now, which steps of a fast wheel come quicker than the frames that draw them: its scale and target.
  const scale = camera.base * before;
  const target = modelTargetNow(scene);
  // The point under it, in the plane across the view through the target, keeps its place as it zooms.
  const [u, v] = [(x - camera.width / 2) / scale, (camera.height / 2 - y) / scale];
  const k = 1 - before / after;
  zoomModel(after / before, target.map((t, i) => t + (camera.across[i] * u + camera.up[i] * v) * k));
  return true;
}

// Where the detailed view centers, as it stands: what it was zoomed or panned to, else the house, or at 1 the lot.
/** @param {Scene} scene @returns {Vec} */
function modelTargetNow(scene) {
  return state.modelTarget ?? ((state.modelZoom ?? scene.fit) <= 1 ? scene.center : scene.houseCenter);
}

// Panning the detailed view by dx, dy px on the canvas: the scene moves with them, as under a drag.
/** @param {number} dx @param {number} dy */
function panModel(dx, dy) {
  const [camera, scene] = [state.map.camera, state.modelScene];
  if (!camera || !scene || scene.note) return;
  const scale = camera.base * (state.modelZoom ?? scene.fit);
  state.modelTarget = modelTargetNow(scene).map((t, i) => t - (camera.across[i] * dx - camera.up[i] * dy) / scale);
  state.map.pointer = null;
  drawMapSoon();
}

// The buttons that show the house whole, from outside, or cut away to one of
// its levels, highest first, under the detailed view and the 3D view, which
// share the cut, kept for each viewer. Returns the cut shown: the whole house
// for a level this house hasn't got.
/** @param {[string, number][]} levels @returns {string} */
function renderModelLevels(levels) {
  /** @type {[string, string][]} */
  const options = [["outside", "Outside"], ...levels.map(([floor]) => /** @type {[string, string]} */ ([floor, `${floor} level`]))];
  const current = options.some(([id]) => id === state.modelCut) ? state.modelCut : "outside";
  renderModelButtons(/** @type {HTMLElement} */ (state.map.cuts.querySelector(".levels .segmented")), options, current, (id) => {
    state.modelCut = id;
    try {
      localStorage.setItem("house-monitor-model-cut", id);
    } catch {}
    drawMap();
  });
  return current;
}

// The detailed view's levels, and under them the box that shows or hides the
// trees and the buttons for their season, there only for the whole house,
// since cut away they're off. The season isn't kept, so the page always opens
// on today's. Under them, for a house with proposals, the buttons that show
// one in place of things as they are, which isn't kept either, so the page
// opens on the house as it is.
/** @param {Scene | NoScene} scene */
function renderModelCuts(scene) {
  const current = renderModelLevels(scene.levels ?? []);
  const row = /** @type {HTMLElement} */ (state.map.cuts.querySelector(".tree-options"));
  row.hidden = current !== "outside" || !(scene.trees?.length || scene.hedges?.length);
  /** @type {HTMLInputElement} */ (row.querySelector("input")).checked = state.modelTrees;
  const seasons = /** @type {HTMLElement} */ (row.querySelector(".seasons"));
  seasons.hidden = !state.modelTrees || !(scene.hedges?.length || scene.trees?.some((t) => t.kind === "deciduous"));
  const now = seasonOf(new Date());
  renderModelButtons(seasons, MODEL_SEASONS.map((s) => [s, s[0].toUpperCase() + s.slice(1), s === now ? "The season now" : null]), state.modelSeason, (id) => {
    state.modelSeason = /** @type {Season} */ (id); // one of MODEL_SEASONS, its buttons' ids
    drawMap();
  });
  const proposals = scene.note ? [] : (state.details?.proposals ?? []);
  const changes = /** @type {HTMLElement} */ (state.map.cuts.querySelector(".proposals"));
  changes.hidden = !proposals.length;
  /** @type {[string, string, string][]} */
  const choices = [["", "As it is", "The house as it is"], ...proposals.map((p) => /** @type {[string, string, string]} */ ([p.name, p.name, "A change being thought about"]))];
  renderModelButtons(/** @type {HTMLElement} */ (changes.querySelector(".segmented")), choices, modelProposal()?.name ?? "", (id) => {
    state.modelProposal = id;
    state.modelScene = null; // built again with it
    drawMap();
  });
}

// A group of buttons, one pressed: each option its id, label and tooltip, if any, and what a click on it does.
// Made again only when the options change, and otherwise just pressed anew, so a button keeps its focus.
/**
 * @param {HTMLElement} group @param {[string, string, (string | null)?][]} options @param {string} current
 * @param {(id: string) => void} pick
 */
function renderModelButtons(group, options, current, pick) {
  const key = options.map((o) => o.join("/")).join();
  if (group.dataset.options !== key) {
    group.dataset.options = key;
    group.replaceChildren(...options.map(([id, label, title]) => {
      const button = el("button", { type: "button", "data-id": id, ...(title ? { title } : {}) }, label);
      button.addEventListener("click", () => pick(id));
      return button;
    }));
  }
  for (const button of /** @type {HTMLCollectionOf<HTMLElement>} */ (group.children)) button.setAttribute("aria-pressed", String(button.dataset.id === current));
}

// Whether the detailed view shows the sprinklers' coverage: turned on, for a house with sprinklers.
/** @param {Scene | NoScene} scene */
function modelCoverageShown(scene) {
  return state.modelCoverage && (scene.sprinklers?.length ?? 0) > 0;
}

// Whether the sprinklers the detailed view shows have drip lines.
/** @param {Scene | NoScene} scene */
function modelDrips(scene) {
  return (scene.sprinklers ?? []).some((z) => z.drips.length);
}

// The button that shows the sprinklers' coverage, for a house with them, and while it's on, whether it's of the heads
// reaching each spot or the water they put on it, and its key: what each color means, and whose coverage it is, every
// zone's or the one focused. Both keys are laid out in one place, the other hidden, so switching between them moves
// nothing: the buttons stay where they are, and the map keeps its size.
/** @param {Scene | NoScene} scene @param {boolean} drawn */
function renderModelCoverage(scene, drawn) {
  const box = state.map.coverage;
  box.hidden = !(drawn && scene.sprinklers?.length);
  if (box.hidden) return;
  const [on, by] = [state.modelCoverage, state.modelCoverageBy];
  const drips = modelDrips(scene);
  /** @param {Measure} measure */
  const swatches = (measure) => MODEL_COVERAGE_TOKENS[measure].map((token) => `rgb(${/** @type {Scene} */ (scene).colors[token].map((v) => Math.round(v * 255)).join(" ")})`);
  const current = `${on} ${by} ${drips} ${swatches("heads").join()} ${swatches("water").join()}`;
  if (box.dataset.current === current) return;
  box.dataset.current = current;
  /** @param {string} name @param {unknown} value */
  const save = (name, value) => {
    try {
      localStorage.setItem(name, String(value));
    } catch {}
  };
  const button = el("button", { type: "button", "aria-pressed": String(on) }, "Sprinkler coverage");
  button.addEventListener("click", () => {
    state.modelCoverage = !state.modelCoverage;
    save("house-monitor-model-coverage", state.modelCoverage);
    drawMap();
  });
  if (!on) return box.replaceChildren(el("div", { class: "coverage-controls" }, button));
  const choices = /** @type {[Measure, string][]} */ ([["heads", "Heads"], ["water", "Water"]]).map(([id, label]) => {
    const choice = el("button", { type: "button", "aria-pressed": String(id === by) }, label);
    choice.addEventListener("click", () => {
      state.modelCoverageBy = id;
      save("house-monitor-model-coverage-by", id);
      drawMap();
    });
    return choice;
  });
  const keys = /** @type {[Measure, string[], string, string | null][]} */ ([
    drips
      ? ["heads", MODEL_COVERAGE_DRIP_KEY, "Heads and drip lines reaching each spot of the lawn and beds", null]
      : ["heads", MODEL_COVERAGE_KEY, "Heads reaching each spot of the lawn and beds", null],
    ["water", MODEL_WATER_KEY, "Inches of water each spot of the lawn and beds gets in an hour of each zone", "per hour each zone runs"],
  ]).map(([measure, labels, about, unit]) => {
    const colors = swatches(measure);
    const key = el("ul", { class: "coverage-key", "aria-label": about },
      ...labels.map((label, n) => el("li", {}, el("span", { class: "swatch", style: `background: ${colors[n]}` }), label)));
    return el("div", { class: "coverage-legend", ...(measure === by ? {} : { "aria-hidden": "true" }) }, key, ...(unit ? [el("span", { class: "coverage-unit" }, unit)] : []));
  });
  box.replaceChildren(
    el("div", { class: "coverage-controls" }, button,
      el("div", { class: "segmented", role: "group", "aria-label": "Show the heads reaching each spot, or the water on it" }, ...choices)),
    el("div", { class: "coverage-details" }, el("div", { class: "coverage-keys" }, ...keys), el("span", { class: "coverage-of" }, "All zones")),
  );
}

// Whose coverage shows, in the key: every zone's, or a zone's or head's.
/** @param {Item | null} part */
function renderModelCoverageOf(part) {
  const of = state.map.coverage.querySelector(".coverage-of");
  if (of) of.textContent = part ? /** @type {Water} */ (part.water).of : "All zones";
}

// The list of everything placed, by kind, as a table: the view's text
// alternative, and the place to check the guesses, but in a made-up house.
/** @param {Scene} scene */
function renderModelList(scene) {
  const guesses = !scene.details.example;
  /** @type {HTMLElement} */ (state.map.list.querySelector("summary")).textContent = `Everything in the detailed view${guesses ? ", known or guessed" : ""}`;
  const rows = MODEL_GROUPS.flatMap((group) => {
    const items = scene.items.filter((item) => item.group === group);
    if (!items.length) return [];
    return [
      el("tr", { class: "group" }, el("th", { colspan: guesses ? 4 : 3, scope: "colgroup" }, `${group} (${items.length})`)),
      ...items.map((item) => {
        const cells = [item.name, item.kind, /** @type {string} */ (item.where), ...(guesses ? [item.known ? "Known" : "Guess"] : [])];
        const row = el("tr", {}, ...cells.map((text) => el("td", {}, text)));
        row.addEventListener("pointerenter", () => setMapFocus(item.key));
        row.addEventListener("pointerleave", () => setMapFocus(null));
        return row;
      }),
    ];
  });
  const head = el("tr", {}, ...["Name", "Kind", "Where", ...(guesses ? ["Placed"] : [])].map((name) => el("th", { scope: "col" }, name)));
  state.map.listWrap.replaceChildren(el("table", {}, el("thead", {}, head), el("tbody", {}, ...rows)));
}

// How far a head throws and over what arc, or a zone's heads, for the readout; a throw the house file doesn't give is
// its kind's, by guess.
/** @param {SceneHead[]} heads */
function modelThrow(heads) {
  const radii = [...new Set(heads.map((h) => h.radius))].sort((a, b) => a - b);
  const far = radii.length === 1 ? `${radii[0]} ft` : `${radii[0]} to ${radii.at(-1)} ft`;
  const arc = heads.length > 1 ? "" : heads[0].arc ? ` over ${Math.round(heads[0].arc[1])}°` : " all the way round";
  const guessed = heads.every((h) => h.guessed) ? ", by guess" : heads.some((h) => h.guessed) ? ", some by guess" : "";
  return `Throws ${far}${arc}${guessed}`;
}

// The water heads or drip lines put down, each on its area, in inches an hour, for the readout, after what puts it
// down (as "Each puts down").
/** @param {number[]} rates @param {string} lead */
function modelRate(rates, lead) {
  /** @param {number} v */
  const inches = (v) => (v < 1 ? v.toFixed(2) : v.toFixed(1));
  const [lo, hi] = [Math.min(...rates), Math.max(...rates)];
  return `${lead} ${inches(lo)}${hi - lo >= 0.005 ? ` to ${inches(hi)}` : ""} in an hour`;
}

// How much tubing a drip line has, or a zone's drip lines, and for one, its emitters, for the readout.
/** @param {SceneDrip[]} drips */
function modelTubing(drips) {
  const tubing = `${Math.round(drips.reduce((sum, d) => sum + d.length, 0))} ft of drip line`;
  return drips.length > 1 ? tubing : `${tubing}, an emitter every ${drips[0].spacing} in, ${drips[0].flow} gal an hour each`;
}

// The readout for a thing in the detailed view other than a room.
/** @param {Item} item */
function modelReadout(item) {
  const rows = [el("div", { class: "head" }, el("strong", {}, item.name), " ", el("span", {}, item.kind))];
  if (item.place && !item.sensor) rows.push(el("div", { class: "time" }, `${item.place.floor} level, no sensor`));
  if (item.where && item.where !== "Outside" && item.where !== "Roof") rows.push(el("div", { class: "row" }, el("span", { class: "name" }, item.where)));
  /** @param {string} text */
  const row = (text) => el("div", { class: "row" }, el("span", { class: "name" }, text));
  // A zone's heads, then its drip lines, each said for what it is where a zone has both.
  const [heads, drips] = [item.water?.heads ?? [], item.water?.drips ?? []];
  if (heads.length) {
    const lead = heads.length > 1 ? (drips.length ? "Each head puts down" : "Each puts down") : drips.length ? "Its head puts down" : "Puts down";
    rows.push(row(modelThrow(heads)), row(modelRate(heads.map((h) => h.rate), lead)));
  }
  if (drips.length) {
    const lead = drips.length > 1 ? "Each drip line puts down" : heads.length ? "Its drip line puts down" : "Puts down";
    rows.push(row(modelTubing(drips)), row(modelRate(drips.map((d) => d.rate), lead)));
  }
  if (item.falls) rows.push(el("div", { class: "row" }, el("span", { class: "name" }, item.falls)));
  if (!item.place && !item.known) rows.push(el("div", { class: "time" }, "Placed by guess"));
  return rows;
}
