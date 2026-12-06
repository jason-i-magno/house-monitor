// @ts-check
"use strict";

// Squircle corners: the outline every page's SVG drawings give their cards and tiles (smoothRect), and in a browser
// that can't draw them in CSS with corner-shape (Safari and Firefox, so far), the corners this draws for each rounded
// element (drawCorners). Loaded before the pages' other scripts.

// How far a squircle corner runs along each side, times the radius of the round corner it stands for, so it looks as
// rounded: --corner-run in style.css, where CSS draws them.
const CORNER_RUN = 1.6;
// A squircle corner, from where it leaves a side to the middle of its turn, as a share of its run: two handles along
// the side, the nearer twice the middle's inset, so the curve crosses the diagonal square to it, and the farther
// where its curvature there is a superellipse's (|x|⁴ + |y|⁴ = 1, as CSS's squircle), and the middle, its inset on
// each side. All three on the side's line makes the curve leave it straight (no curvature), and the turn's two halves
// mirror each other, so their curvature matches where they meet: it's G2 all round.
const CORNER_CURVE = [0.5891, 0.3182, 0.1591];
// Where corners.js draws them, an element's own round corner, as border-radius draws it, has this share of its
// squircle's run (--corner-run is CORNER_RUN times it), and the squircle is cut out of it: a round corner fits wholly
// outside a squircle up to 0.5432 of its run (CORNER_OWN_MOST), so it's cut back all round, never short.
const CORNER_OWN = 0.5;
const CORNER_OWN_MOST = 0.54;
// How far past an element its clip reaches, so it cuts nothing but its corners: not its outline, its shadow, or
// anything of its own that stands out past it.
const CORNER_MARGIN = 4096;
// How far out from what an element paints its clip's cut starts, so the cut's edge never runs along an edge of the
// element's own, as its background's at its box, snapped to the screen's pixels: there the two would leave a hairline
// between them. So a focus ring stands at least this far out (style.css's are 2px out).
const CORNER_GAP = 1;

/** @param {number} v */
const cornerNumber = (v) => Math.round(v * 100) / 100;

// A rectangle's outline as SVG path data, clockwise from its top side, each corner a squircle running as far as
// runs gives, along x and along y, top-left, top-right, bottom-right, bottom-left, each within its sides.
/** @param {number} x @param {number} y @param {number} width @param {number} height @param {[number, number][]} runs */
function squirclePath(x, y, width, height, runs) {
  const n = cornerNumber;
  const [far, near, middle] = CORNER_CURVE;
  // The corner at (cx, cy), from the side back along (ax, ay), run ra, to the one on along (bx, by), run rb.
  /** @param {number} cx @param {number} cy @param {number} ax @param {number} ay @param {number} bx @param {number} by @param {number} ra @param {number} rb */
  const corner = (cx, cy, ax, ay, bx, by, ra, rb) => {
    /** @param {number} a @param {number} b */
    const at = (a, b) => `${n(cx + a * ra * ax + b * rb * bx)},${n(cy + a * ra * ay + b * rb * by)}`;
    return `C${at(far, 0)} ${at(near, 0)} ${at(middle, middle)}C${at(0, near)} ${at(0, far)} ${at(0, 1)}`;
  };
  const [[leftTopX, leftTopY], [rightTopX, rightTopY], [rightBottomX, rightBottomY], [leftBottomX, leftBottomY]] = runs;
  const [right, bottom] = [x + width, y + height];
  return `M${n(x + leftTopX)},${n(y)}H${n(right - rightTopX)}${corner(right, y, -1, 0, 0, 1, rightTopX, rightTopY)}` +
    `V${n(bottom - rightBottomY)}${corner(right, bottom, 0, -1, -1, 0, rightBottomY, rightBottomX)}` +
    `H${n(x + leftBottomX)}${corner(x, bottom, 1, 0, 0, -1, leftBottomX, leftBottomY)}` +
    `V${n(y + leftTopY)}${corner(x, y, 0, 1, 1, 0, leftTopY, leftTopX)}Z`;
}

// A rounded rectangle's outline as SVG path data, its corners squircles, as CSS draws them with corner-shape, for the
// SVG drawings' cards and tiles (rx would draw round ones, G1). The radius is a round corner's, as border-radius is.
/** @param {number} x @param {number} y @param {number} width @param {number} height @param {number} radius */
function smoothRect(x, y, width, height, radius) {
  const run = Math.max(0, Math.min(radius * CORNER_RUN, width / 2, height / 2));
  return squirclePath(x, y, width, height, [[run, run], [run, run], [run, run], [run, run]]);
}

// A rounded rectangle's outline as SVG path data, counterclockwise, its corners round with radii, along x and along y,
// top-left, top-right, bottom-right, bottom-left, as border-radius draws them, grown by gap all round.
/** @param {number} width @param {number} height @param {[number, number][]} radii @param {number} gap */
function roundedHole(width, height, radii, gap) {
  const n = cornerNumber;
  const [[leftTopX, leftTopY], [rightTopX, rightTopY], [rightBottomX, rightBottomY], [leftBottomX, leftBottomY]] = radii.map(([x, y]) => [x + gap, y + gap]);
  const [left, top, right, bottom] = [-gap, -gap, width + gap, height + gap];
  /** @param {number} rx @param {number} ry @param {number} x @param {number} y */
  const arc = (rx, ry, x, y) => `A${n(rx)},${n(ry)} 0 0 0 ${n(x)},${n(y)}`;
  return `M${n(left + leftTopX)},${n(top)}${arc(leftTopX, leftTopY, left, top + leftTopY)}V${n(bottom - leftBottomY)}` +
    `${arc(leftBottomX, leftBottomY, left + leftBottomX, bottom)}H${n(right - rightBottomX)}` +
    `${arc(rightBottomX, rightBottomY, right, bottom - rightBottomY)}V${n(top + rightTopY)}` +
    `${arc(rightTopX, rightTopY, right - rightTopX, top)}Z`;
}

// In a browser without corner-shape, every element with rounded corners gets squircles all the same: each keeps a
// round corner of CORNER_OWN of its squircle's run, which lies wholly outside it, cut back to the squircle by a clip
// (clip-path, reaching CORNER_MARGIN past it, so only the corners go, and its cut starting CORNER_GAP past its own
// round corners), and its border, one solid color and width all round, is drawn along the squircle in an SVG as its
// border image, in place of its own. So its background, its children and its border are all squircles, and its colors
// stay its style sheet's, read again whenever they may have changed: as the pointer comes and goes, focus moves, a box
// is ticked or a class changes, the color scheme changes, or it's resized. An element with a border of more than one
// color, style or width keeps its own round corners, and one that shows nothing its corners shape (a button with no
// background, say, for its focus ring) is left alone.
function drawCorners() {
  if (CSS.supports("corner-shape", "squircle") || !CSS.supports("clip-path", 'path("M0 0H1V1Z")')) return;
  document.documentElement.style.setProperty("--corner-run", String(CORNER_RUN * CORNER_OWN));
  const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"].map((corner) => `border-${corner}-radius`);
  const SIDES = ["top", "right", "bottom", "left"];
  // Elements whose content their corners clip, whatever their overflow.
  const REPLACED = new Set(["img", "canvas", "video", "iframe", "object", "embed"]);
  /** @typedef {{ key: string, ownRadius: boolean, image: string }} Drawn */
  /** @type {Map<Element, Drawn>} */
  const drawn = new Map();
  /** @type {WeakMap<Element, [number, number]>} */
  const sizes = new WeakMap();
  // Border images the browser has decoded, so a new one goes in only once it's ready, and the last stays till then.
  /** @type {Set<string>} */
  const decoded = new Set();

  /** @param {string} color */
  const transparent = (color) => color === "transparent" || /(,\s*0|\/\s*0)\)$/.test(color);
  // A corner's radius in px, along x and y, or null for a percentage, as a circle's 50%.
  /** @param {string} value @returns {[number, number] | null} */
  const radius = (value) => {
    if (value.includes("%")) return null;
    const [x, y = x] = value.split(" ").map(parseFloat);
    return [x || 0, y || 0];
  };

  /** @param {Element} el @param {Drawn} record */
  const clear = (el, record) => {
    if (!record.key) return;
    const style = /** @type {HTMLElement} */ (el).style;
    style.removeProperty("clip-path");
    style.removeProperty("border-image");
    style.removeProperty("border-radius");
    Object.assign(record, { key: "", ownRadius: false, image: "" });
  };

  /** @param {Element} el */
  const draw = (el) => {
    const record = drawn.get(el);
    const size = sizes.get(el);
    if (!record || !size) return;
    const style = /** @type {HTMLElement} */ (el).style;
    // The style sheet's own radius, not the one this set for a corner squeezed (below).
    if (record.ownRadius) style.removeProperty("border-radius");
    const cs = getComputedStyle(el);
    const [width, height] = size;
    const radii = CORNERS.map((corner) => radius(cs.getPropertyValue(corner)));
    const borders = SIDES.map((side) => ({
      width: parseFloat(cs.getPropertyValue(`border-${side}-width`)) || 0,
      style: cs.getPropertyValue(`border-${side}-style`),
      color: cs.getPropertyValue(`border-${side}-color`),
    })).filter((border) => border.width > 0);
    const [border] = borders;
    const plain = borders.every((b) => b.style === "solid" && b.width === border.width && b.color === border.color);
    const shows = borders.length > 0 || REPLACED.has(el.localName) || cs.overflowX !== "visible" || cs.overflowY !== "visible" ||
      cs.backgroundImage !== "none" || !transparent(cs.backgroundColor) || cs.boxShadow.includes("inset");
    const round = radii.every((r) => r && r[0] > 0 && r[1] > 0);
    if (!round || !shows || !plain || (borders.length > 0 && borders.length < 4) || width <= 0 || height <= 0) {
      clear(el, record);
      return;
    }
    const own = /** @type {[number, number][]} */ (radii);
    // Each squircle's run, scaled down together where they'd overlap, as border-radius scales its radii.
    const runs = own.map(([x, y]) => [x / CORNER_OWN, y / CORNER_OWN]);
    /** @param {[number, number][]} r */
    const fit = (r) => Math.min(1, width / (r[0][0] + r[1][0]), width / (r[3][0] + r[2][0]), height / (r[0][1] + r[3][1]), height / (r[1][1] + r[2][1]));
    const scale = fit(/** @type {[number, number][]} */ (runs));
    const used = /** @type {[number, number][]} */ (runs.map(([x, y]) => [x * scale, y * scale]));
    // A corner squeezed, as a short element's, may leave its own round corner too big to lie outside its squircle,
    // so it gets a smaller one.
    const ownScale = fit(own);
    const squeezed = own.some(([x, y], i) => x * ownScale > CORNER_OWN_MOST * used[i][0] || y * ownScale > CORNER_OWN_MOST * used[i][1]);
    const key = [width, height, ...used.flat(), border ? `${border.width} ${border.color}` : ""].join(" ");
    if (squeezed) setOwn(style, used);
    if (key === record.key && squeezed === record.ownRadius) return;
    record.key = key;
    record.ownRadius = squeezed;
    const n = cornerNumber;
    const m = CORNER_MARGIN;
    // Everything CORNER_MARGIN round it, but its own round shape and CORNER_GAP round that, and then the squircle in it.
    const ownUsed = /** @type {[number, number][]} */ (squeezed ? used.map(([x, y]) => [x * CORNER_OWN, y * CORNER_OWN]) : own.map(([x, y]) => [x * ownScale, y * ownScale]));
    style.setProperty("clip-path", `path("M${-m},${-m}H${n(width + m)}V${n(height + m)}H${-m}Z${roundedHole(width, height, ownUsed, CORNER_GAP)}${squirclePath(0, 0, width, height, used)}")`);
    if (!border) {
      style.removeProperty("border-image");
      record.image = "";
      return;
    }
    // Its border, stroked along the squircle, its inner edge its width in, and its outer half CORNER_GAP past it, for
    // the clip to cut, so the clip's edge is the border's and not the two together, which would show lighter, yet
    // clear of where the clip's cut ends; and kept to its box.
    const past = CORNER_GAP / 2;
    const inset = (border.width - past) / 2;
    const inner = /** @type {[number, number][]} */ (used.map(([x, y]) => [Math.max(0, x - inset), Math.max(0, y - inset)]));
    const path = squirclePath(inset, inset, width - 2 * inset, height - 2 * inset, inner);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">` +
      `<clipPath id="box"><rect width="${n(width)}" height="${n(height)}"/></clipPath>` +
      `<path d="${path}" clip-path="url(#box)" fill="none" stroke="${border.color}" stroke-width="${border.width + past}"/></svg>`;
    const source = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    record.image = source;
    const show = () => {
      if (record.image === source) style.setProperty("border-image", `url("${source}") 0 fill / 0 / 0 stretch`);
    };
    // The first at once, so its own round border shows no longer than it must; a change once it's ready.
    if (decoded.has(source) || !style.getPropertyValue("border-image")) {
      show();
      return;
    }
    const image = new Image();
    image.src = source;
    image.decode().catch(() => {}).then(() => {
      if (decoded.size > 500) decoded.clear();
      decoded.add(source);
      show();
    });
  };

  // The own round corners a squeezed element gets, CORNER_OWN of its squircles' runs.
  /** @param {CSSStyleDeclaration} style @param {[number, number][]} used */
  function setOwn(style, used) {
    const n = cornerNumber;
    style.setProperty("border-radius", `${used.map(([x]) => `${n(x * CORNER_OWN)}px`).join(" ")} / ${used.map(([, y]) => `${n(y * CORNER_OWN)}px`).join(" ")}`);
  }

  const resized = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0];
      const rect = entry.target.getBoundingClientRect();
      sizes.set(entry.target, box ? [box.inlineSize, box.blockSize] : [rect.width, rect.height]);
      draw(entry.target);
    }
  });

  // Starts drawing an element's corners if it has any; one already drawn is drawn again with the rest.
  /** @param {EventTarget | null} el */
  const consider = (el) => {
    if (!(el instanceof Element) || drawn.has(el) || el.parentNode instanceof SVGElement) return;
    const cs = getComputedStyle(el);
    if (!CORNERS.some((corner) => parseFloat(cs.getPropertyValue(corner)) > 0)) return;
    drawn.set(el, { key: "", ownRadius: false, image: "" });
    resized.observe(el);
  };
  // An element and everything in it, but what's inside an SVG drawing.
  /** @param {Node} node */
  const scan = (node) => {
    if (!(node instanceof Element) || node.parentNode instanceof SVGElement) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.parentNode instanceof SVGElement ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let el = /** @type {Node | null} */ (node); el; el = walker.nextNode()) consider(el);
  };

  // Every element drawn, drawn again where something of it has changed, once a frame at most; those gone, let go.
  let pending = false;
  const again = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      for (const el of drawn.keys()) {
        if (el.isConnected) {
          draw(el);
        } else {
          resized.unobserve(el);
          drawn.delete(el);
        }
      }
    });
  };

  new MutationObserver((records) => {
    let changed = false;
    for (const record of records) {
      // An SVG drawing's own changes, as a chart's or the map's, are nothing of this.
      if (record.target instanceof SVGElement && (record.type === "childList" || record.target.parentNode instanceof SVGElement)) continue;
      changed = true;
      if (record.type === "childList") record.addedNodes.forEach(scan);
      else consider(record.target);
    }
    if (changed) again();
  }).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "hidden", "disabled", "checked", "open", "aria-pressed", "aria-checked", "aria-selected", "aria-expanded", "aria-hidden"],
  });
  for (const type of ["pointerover", "pointerout", "pointerdown", "pointerup", "focusin", "focusout", "input", "change", "transitionend"]) {
    document.addEventListener(type, (event) => {
      if (type === "focusin") consider(event.target);
      again();
    }, { capture: true, passive: true });
  }
  for (const query of ["(prefers-color-scheme: dark)", "(forced-colors: active)"]) matchMedia(query).addEventListener("change", again);
  scan(document.documentElement);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", drawCorners);
  else drawCorners();
}
