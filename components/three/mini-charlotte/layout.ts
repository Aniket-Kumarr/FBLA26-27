import { ORGS, type Category, type Org } from "@/lib/communityData";
import { heightFor } from "./buildings";

/**
 * The street plan of the mini Charlotte: five districts, one per category, around a central
 * park. All positions are in scene units, with (0, 0) at the middle of the city.
 *
 *        Business (3 x 2)     |    STEM (4 x 2)
 *   ------------------------------------------------
 *     park · crown monument · Classes (3 school houses)
 *   ------------------------------------------------ light rail
 *     Community (4 x 2)       |    Health (3 x 2)
 *
 * Every building stands for exactly one organization in `ORGS`. Building heights are only for
 * looks; they do not represent any number.
 */

const CELL = 1.7;

export const PLATFORM = { width: 14.4, depth: 12.3, thickness: 0.45 };
export const PAD_HEIGHT = 0.1;
export const RAIL_Z = 1.5;

type Point = [x: number, z: number];

export type District = {
  category: Category;
  /** pavement rectangle: centre and size */
  center: Point;
  size: Point;
  /** where buildings stand, back row first so tall ones never hide short ones */
  lots: Point[];
  /** leftover lots, planted with trees */
  greens: Point[];
};

/** Lot centres of a cols x rows block whose back-left corner is at (x0, z0). */
function block(x0: number, z0: number, cols: number, rows: number, greenLots: number[] = []) {
  const all: Point[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) all.push([x0 + (c + 0.5) * CELL, z0 + (r + 0.5) * CELL]);
  }
  return {
    center: [x0 + (cols * CELL) / 2, z0 + (rows * CELL) / 2] as Point,
    size: [cols * CELL, rows * CELL] as Point,
    lots: all.filter((_, i) => !greenLots.includes(i)),
    greens: all.filter((_, i) => greenLots.includes(i)),
  };
}

export const DISTRICTS: District[] = [
  { category: "Business & Leadership", ...block(-6.5, -5.45, 3, 2) },
  { category: "STEM", ...block(-0.3, -5.45, 4, 2, [4, 7]) },
  { category: "Community & Service", ...block(-6.5, 2.05, 4, 2) },
  { category: "Health & Wellness", ...block(1.4, 2.05, 3, 2, [4]) },
  {
    category: "Classes",
    center: [0, 0],
    size: [13, 1.9],
    lots: [
      [2.0, 0],
      [3.8, 0],
      [5.6, 0],
    ],
    greens: [],
  },
];

export const CROWN_SPOT: Point = [-0.9, 0];
export const POND_SPOT: Point = [-3.6, 0];

/** Hand-placed trees along the pavements and in the central park. */
export const TREES: Point[] = [
  // central park
  [-6.1, -0.55], [-6.0, 0.5], [-5.4, -0.1], [-5.0, 0.62], [-4.9, -0.66], [-2.3, 0.62], [-2.2, -0.6], [-1.95, 0.05],
  [0.25, 0.62], [0.3, -0.62], [0.85, 0.0], [2.9, 0.72], [4.7, 0.72], [2.9, -0.72], [4.7, -0.72],
  // green lots
  ...DISTRICTS.flatMap(({ greens }) =>
    greens.flatMap(([x, z]): Point[] => [
      [x - 0.45, z - 0.35], [x + 0.4, z - 0.42], [x + 0.02, z + 0.08], [x - 0.42, z + 0.46], [x + 0.46, z + 0.38],
    ])
  ),
];

export type Site = { org: Org; x: number; z: number; height: number };

/** One site per organization: the tallest building of each district goes to the back row. */
export const SITES: Site[] = DISTRICTS.flatMap(({ category, lots }) =>
  ORGS.filter((org) => org.category === category)
    .map((org) => ({ org, height: heightFor(org) }))
    .sort((a, b) => b.height - a.height)
    .slice(0, lots.length)
    .map((entry, i) => ({ ...entry, x: lots[i][0], z: lots[i][1] }))
);
