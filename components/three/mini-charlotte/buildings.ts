import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Org } from "@/lib/communityData";

/**
 * Building shapes for the mini Charlotte, made entirely from code (no 3D model files).
 * The silhouette tells you what kind of listing it is, so colour is never the only clue:
 *
 *   club       stepped tower with an antenna
 *   nonprofit  tall tower with a crown of fins
 *   service    corner shop with an awning
 *   event      round arena with a dome and a flag
 *   class      school house with a pitched roof and a bell tower
 *
 * Each shape comes back as three merged geometries (walls, trim, windows), so a whole building
 * is only three draw calls however detailed it is.
 */

export type BuildingShape = { walls: THREE.BufferGeometry; trim: THREE.BufferGeometry; windows: THREE.BufferGeometry };

/** Steady pseudo-random number from 0 to 1 for a name, so the city looks the same on every visit. */
export function seeded(text: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export function heightFor(org: Org) {
  const r = seeded(org.name);
  if (org.kind === "nonprofit") return 2.7 + r * 1.0;
  if (org.kind === "club") return 2.0 + r * 1.0;
  if (org.kind === "event") return 1.0 + r * 0.3;
  if (org.kind === "service") return 1.0 + r * 0.35;
  return 0.85; // class
}

/* ---------- small geometry helpers (all sit on y, not centred on it) ---------- */

function box(w: number, h: number, d: number, x = 0, y = 0, z = 0, radius = 0.035) {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.1, h / 2.1, d / 2.1));
  return g.translate(x, y + h / 2, z);
}

function cylinder(rTop: number, rBottom: number, h: number, y = 0, segments = 40) {
  return new THREE.CylinderGeometry(rTop, rBottom, h, segments).translate(0, y + h / 2, 0);
}

/** Merge parts into one geometry. They must agree on indexing, so every part is un-indexed first. */
function merge(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat);
  parts.forEach((g) => g.dispose());
  flat.forEach((g) => g.dispose());
  if (!merged) throw new Error("Mini Charlotte: building parts could not be merged");
  return merged;
}

/** A cols x rows grid of flat panes on all four sides of a box. `fill` is the share of wall covered. */
function panes(w: number, h: number, d: number, y: number, cols: number, rows: number, fill: Point2 = [0.56, 0.52]) {
  const out: THREE.BufferGeometry[] = [];
  const sides = [
    { length: w, offset: d / 2, angle: 0 },
    { length: d, offset: w / 2, angle: Math.PI / 2 },
    { length: w, offset: d / 2, angle: Math.PI },
    { length: d, offset: w / 2, angle: -Math.PI / 2 },
  ];
  for (const { length, offset, angle } of sides) {
    const usable = length * 0.86;
    const stepX = usable / cols;
    const stepY = (h * 0.88) / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        out.push(
          new THREE.PlaneGeometry(stepX * fill[0], stepY * fill[1])
            .translate(-usable / 2 + (c + 0.5) * stepX, y + h * 0.06 + (r + 0.5) * stepY, offset + 0.006)
            .rotateY(angle)
        );
      }
    }
  }
  return out;
}
type Point2 = [number, number];

/* ---------- one function per kind ---------- */

function clubTower(h: number): BuildingShape {
  const tiers = [
    { w: 1.14, h: h * 0.52 },
    { w: 0.86, h: h * 0.3 },
    { w: 0.56, h: h * 0.18 },
  ];
  const walls: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  let y = 0;
  tiers.forEach((t, i) => {
    walls.push(box(t.w, t.h, t.w, 0, y));
    windows.push(...panes(t.w, t.h, t.w, y, 4 - i, Math.max(1, Math.round(t.h / 0.25))));
    y += t.h;
    trim.push(box(t.w + 0.07, 0.05, t.w + 0.07, 0, y - 0.03, 0, 0.02)); // ledge on every setback
  });
  trim.push(cylinder(0.012, 0.03, 0.5, y, 8));
  return { walls: merge(walls), trim: merge(trim), windows: merge(windows) };
}

function nonprofitTower(h: number): BuildingShape {
  const w = 1.0;
  const shaft = h * 0.8;
  const cap = h * 0.1;
  const walls = [box(w + 0.16, 0.3, w + 0.16), box(w, shaft, w), box(w * 0.8, cap, w * 0.8, 0, shaft)];
  // long horizontal ribbons of glass
  const windows = panes(w, shaft - 0.36, w, 0.34, 1, Math.max(3, Math.round(shaft / 0.27)), [0.98, 0.44]);
  const trim = [box(w + 0.06, 0.05, w + 0.06, 0, shaft - 0.03, 0, 0.02)];
  // crown: fins on every side, tallest in the middle, like a row of organ pipes
  const top = shaft + cap;
  const finHeights = [0.2, 0.34, 0.48, 0.34, 0.2];
  finHeights.forEach((fh, i) => {
    const along = (i - 2) * 0.17;
    trim.push(
      box(0.07, fh, 0.05, along, top - 0.04, 0.36, 0.015),
      box(0.07, fh, 0.05, along, top - 0.04, -0.36, 0.015),
      box(0.05, fh, 0.07, 0.36, top - 0.04, along, 0.015),
      box(0.05, fh, 0.07, -0.36, top - 0.04, along, 0.015)
    );
  });
  return { walls: merge(walls), trim: merge(trim), windows: merge(windows) };
}

function serviceShop(h: number): BuildingShape {
  const w = 1.24;
  const d = 1.1;
  const walls = [box(w, h, d), box(w * 0.42, 0.26, d * 0.42, -0.18, h, -0.14)];
  const windows = [...panes(w, 0.42, d, 0.08, 2, 1, [0.84, 0.92]), ...panes(w, h - 0.72, d, 0.7, 4, 1, [0.5, 0.72])];
  const trim = [box(w + 0.08, 0.07, d + 0.08, 0, h - 0.03, 0, 0.02)];
  // awning on all four sides, so the shop looks right from every angle
  const slope = 0.5;
  const awning = (length: number, offset: number, angle: number) =>
    new THREE.BoxGeometry(length, 0.035, 0.26).rotateX(slope).translate(0, 0.62, offset + 0.1).rotateY(angle);
  trim.push(awning(w, d / 2, 0), awning(d, w / 2, Math.PI / 2), awning(w, d / 2, Math.PI), awning(d, w / 2, -Math.PI / 2));
  return { walls: merge(walls), trim: merge(trim), windows: merge(windows) };
}

function eventArena(h: number): BuildingShape {
  const r = 0.6;
  const wallH = h * 0.68;
  const walls = [cylinder(r, r, wallH), cylinder(0.018, 0.018, 0.42, h + 0.02, 8)];
  const dome = new THREE.SphereGeometry(r * 0.96, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, (h - wallH + 0.04) / (r * 0.96), 1).translate(0, wallH, 0);
  const flag = new THREE.BoxGeometry(0.24, 0.14, 0.015).translate(0.13, h + 0.34, 0);
  const trim = [dome, cylinder(r + 0.05, r + 0.05, 0.06, wallH - 0.03), flag];
  const windows: THREE.BufferGeometry[] = [];
  const count = 14;
  for (let i = 0; i < count; i++) {
    windows.push(
      new THREE.PlaneGeometry(0.15, wallH * 0.56).translate(0, wallH * 0.46, r + 0.004).rotateY((i / count) * Math.PI * 2)
    );
  }
  return { walls: merge(walls), trim: merge(trim), windows: merge(windows) };
}

function schoolHouse(h: number): BuildingShape {
  const w = 1.34;
  const d = 0.96;
  const wallH = h * 0.68;
  const gable = new THREE.Shape();
  gable.moveTo(-d / 2 - 0.08, 0);
  gable.lineTo(d / 2 + 0.08, 0);
  gable.lineTo(0, 0.42);
  gable.closePath();
  const roof = new THREE.ExtrudeGeometry(gable, { depth: w + 0.12, bevelEnabled: false });
  roof.translate(0, 0, -(w + 0.12) / 2).rotateY(Math.PI / 2).translate(0, wallH, 0);
  const walls = [box(w, wallH, d), box(0.24, 0.34, 0.24, 0, wallH + 0.26)];
  const spire = new THREE.ConeGeometry(0.22, 0.26, 4).rotateY(Math.PI / 4).translate(0, wallH + 0.73, 0);
  const windows = panes(w, wallH, d, 0, 4, 1, [0.5, 0.56]);
  return { walls: merge(walls), trim: merge([roof, spire]), windows: merge(windows) };
}

export function buildShape(org: Org, height: number): BuildingShape {
  if (org.kind === "club") return clubTower(height);
  if (org.kind === "nonprofit") return nonprofitTower(height);
  if (org.kind === "service") return serviceShop(height);
  if (org.kind === "event") return eventArena(height);
  return schoolHouse(height);
}

/** The gold crown in the central park, for "the Queen City". */
export function buildCrown() {
  const parts: THREE.BufferGeometry[] = [];
  const r = 0.46;
  parts.push(new THREE.TorusGeometry(r, 0.055, 12, 48).rotateX(Math.PI / 2).translate(0, 0.05, 0));
  parts.push(new THREE.CylinderGeometry(r + 0.05, r, 0.26, 48, 1, true).translate(0, 0.18, 0));
  parts.push(new THREE.CylinderGeometry(r + 0.02, r - 0.03, 0.26, 48, 1, true).scale(-1, 1, 1).translate(0, 0.18, 0));
  const points = 7;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const x = Math.sin(a) * (r + 0.05);
    const z = Math.cos(a) * (r + 0.05);
    parts.push(new THREE.ConeGeometry(0.17, 0.42, 4, 1).scale(1, 1, 0.3).translate(0, 0.5, 0).rotateY(a).translate(x, 0, z));
    parts.push(new THREE.SphereGeometry(0.062, 16, 12).translate(x, 0.74, z));
  }
  return merge(parts);
}
