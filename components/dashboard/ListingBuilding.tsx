import { SECTION_STYLE, type DashboardSection } from "@/lib/communityData";
import { seeded } from "@/lib/seeded";

/**
 * A listing's own little building, drawn as an SVG from its name and category.
 *
 * It ties the dashboard to the 3D mini Charlotte on the home page: same colours, and the shape
 * changes with the category so colour is never the only clue. The windows are dark until the
 * listing is saved, then they light up.
 *
 *   Classes              school house with a pitched roof and a flag
 *   STEM                 stepped tower with an antenna
 *   Health & Wellness    tower with a heart above the windows
 *   Community & Service  corner shop with a striped awning
 *   Other                tower with a flat, stepped roof
 */

const FLOOR = 100; // y of the ground
const LEFT = 8;
const WIDTH = 36; // front wall
const DEPTH = 13; // side wall, drawn slanting back to the right
const RISE = 7; // how far the slant climbs

const LIT = "#FFD27A";

type Box = { x: number; top: number; w: number; bottom: number };

/** One block: front wall, a darker side wall and a lighter roof, so it reads as solid. */
function Block({ x, top, w, bottom, fill }: Box & { fill: string }) {
  const right = x + w;
  const side = `${right},${top} ${right + DEPTH},${top - RISE} ${right + DEPTH},${bottom - RISE} ${right},${bottom}`;
  const roof = `${x},${top} ${x + DEPTH},${top - RISE} ${right + DEPTH},${top - RISE} ${right},${top}`;
  return (
    <>
      <rect x={x} y={top} width={w} height={bottom - top} fill={fill} />
      <polygon points={side} fill={fill} />
      <polygon points={side} fill="#0b1020" opacity="0.3" />
      <polygon points={roof} fill={fill} />
      <polygon points={roof} fill="#ffffff" opacity="0.4" />
    </>
  );
}

/** Rows of windows. When lit, most of them glow, in a pattern that belongs to this listing. */
function Windows({ box, name, lit, rows }: { box: Box; name: string; lit: boolean; rows: number }) {
  const cols = 3;
  const gapX = box.w / cols;
  return (
    <>
      {Array.from({ length: rows * cols }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const on = lit && seeded(name, i + 1) > 0.18;
        return (
          <rect
            key={i}
            x={box.x + gapX * col + gapX / 2 - 3}
            y={box.top + 7 + row * 11}
            width={6}
            height={6.5}
            rx={1}
            fill={on ? LIT : "#0b1020"}
            opacity={on ? 1 : 0.32}
            className="transition-all duration-300"
            style={{ transitionDelay: lit ? `${Math.round(seeded(name, i + 40) * 420)}ms` : "0ms" }}
          />
        );
      })}
    </>
  );
}

type Props = { name: string; section: DashboardSection; lit: boolean; className?: string };

export default function ListingBuilding({ name, section, lit, className = "" }: Props) {
  const fill = SECTION_STYLE[section].building;
  const floors = 3 + Math.round(seeded(name) * 2); // towers are 3 to 5 floors
  const tower: Box = { x: LEFT, top: FLOOR - floors * 11 - 7, w: WIDTH, bottom: FLOOR };
  const low: Box = { ...tower, top: FLOOR - 36 };

  return (
    <svg viewBox="0 0 64 104" aria-hidden="true" className={className}>
      <ellipse cx="35" cy="100" rx="29" ry="3.5" fill="#0b1020" opacity="0.14" />

      {section === "Classes" && (
        <>
          <Block {...low} fill={fill} />
          {/* pitched roof, with its far side in shade */}
          <polygon points={`${LEFT + WIDTH},${low.top} ${LEFT + WIDTH + DEPTH},${low.top - RISE} ${LEFT + WIDTH / 2 + DEPTH},${low.top - 28} ${LEFT + WIDTH / 2},${low.top - 21}`} fill="#1e2140" opacity="0.85" />
          <polygon points={`${LEFT - 3},${low.top} ${LEFT + WIDTH + 1},${low.top} ${LEFT + WIDTH / 2},${low.top - 21}`} fill="#1e2140" />
          <circle cx={LEFT + WIDTH / 2} cy={low.top - 8} r="3.4" fill={lit ? LIT : "#ffffff"} opacity={lit ? 1 : 0.75} />
          <path d={`M${LEFT + WIDTH / 2} ${low.top - 21} v-15`} stroke="#1e2140" strokeWidth="1.6" />
          <polygon points={`${LEFT + WIDTH / 2},${low.top - 36} ${LEFT + WIDTH / 2 + 12},${low.top - 32} ${LEFT + WIDTH / 2},${low.top - 28}`} fill={fill} />
          <Windows box={low} name={name} lit={lit} rows={2} />
        </>
      )}

      {section === "STEM" && (
        <>
          <Block x={LEFT + 9} top={tower.top - 14} w={WIDTH - 18} bottom={tower.top} fill={fill} />
          <Block {...tower} fill={fill} />
          <path d={`M${LEFT + WIDTH / 2 + 6} ${tower.top - 17} v-12`} stroke="#1e2140" strokeWidth="1.8" />
          <circle cx={LEFT + WIDTH / 2 + 6} cy={tower.top - 30} r="2.6" fill={lit ? LIT : fill} />
          <Windows box={tower} name={name} lit={lit} rows={floors} />
        </>
      )}

      {section === "Health & Wellness" && (
        <>
          <Block {...tower} top={tower.top - 10} fill={fill} />
          <path
            d="M0 3.4C-5.4 -.4 -4.6 -4.6 -1.9 -4.6 -.8 -4.6 0 -3.8 0 -3 0 -3.8 .8 -4.6 1.9 -4.6 4.6 -4.6 5.4 -.4 0 3.4Z"
            transform={`translate(${LEFT + WIDTH / 2} ${tower.top - 1}) scale(1.35)`}
            fill="#ffffff"
          />
          <Windows box={{ ...tower, top: tower.top + 1 }} name={name} lit={lit} rows={floors} />
        </>
      )}

      {section === "Community & Service" && (
        <>
          <Block {...low} top={low.top - 5} fill={fill} />
          <Windows box={{ ...low, top: low.top - 6 }} name={name} lit={lit} rows={1} />
          {/* shop window under a striped awning */}
          <rect x={LEFT + 5} y={FLOOR - 16} width={WIDTH - 10} height="12" rx="1" fill={lit ? LIT : "#0b1020"} opacity={lit ? 1 : 0.32} className="transition-all duration-300" />
          {Array.from({ length: 6 }, (_, i) => (
            <path key={i} d={`M${LEFT - 2 + i * 6.7} ${FLOOR - 26} h6.7 v7 a3.35 3.35 0 0 1 -6.7 0 z`} fill={i % 2 ? "#ffffff" : "#1e2140"} />
          ))}
        </>
      )}

      {section === "Other" && (
        <>
          <Block x={LEFT + 5} top={tower.top - 7} w={WIDTH - 10} bottom={tower.top} fill={fill} />
          <Block {...tower} fill={fill} />
          <Windows box={tower} name={name} lit={lit} rows={floors} />
        </>
      )}
    </svg>
  );
}
