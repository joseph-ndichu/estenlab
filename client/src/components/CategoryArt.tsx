// ---------------------------------------------------------------------------
// components/CategoryArt.tsx - one illustration per research category.
//
// Each picture shows what its category is about (a network with a shield
// for Network Security, a fingerprint for Digital Forensics...). They are
// drawn in SVG with the site's own colours (CSS variables), so they are
// sharp at any size, tiny to download, and switch with the light/dark theme.
//
//   CategoryArt   one category's picture (2:1), used when a category has
//                 no photo of its own
//   NewsArt       Home's "The news desk" picture while the news loads (3:1)
//
// A new category without its own drawing gets the general shield picture.
// ---------------------------------------------------------------------------

import { useId, type ReactNode } from "react";

// Colours from the theme (styles/main.css), so dark mode just works.
const C = {
  bg: "var(--surface-2)",
  panel: "var(--surface)",
  line: "var(--line-strong)",
  ink: "var(--ink-soft)",
  faint: "var(--faint)",
  accent: "var(--accent)",
  soft: "var(--accent-soft)",
};

// A line style. Shapes without their own fill stay unfilled (see v2.css:
// `.category-art ... :not([fill])`), so outlines never turn black.
const stroke = (color = C.ink, width = 3) =>
  ({ stroke: color, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round" }) as const;

// A soft dotted backdrop shared by every picture.
function Backdrop({ id }: { id: string }) {
  return (
    <>
      <defs>
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill={C.line} />
        </pattern>
      </defs>
      <rect width="320" height="160" fill={C.bg} />
      <rect width="320" height="160" fill={`url(#${id})`} opacity="0.55" />
    </>
  );
}

// A small shield, used by several pictures.
const shieldPath = (x: number, y: number, s: number) =>
  `M${x} ${y - 22 * s} L${x + 18 * s} ${y - 15 * s} V${y + 2 * s} C${x + 18 * s} ${y + 14 * s} ${x + 9 * s} ${y + 21 * s} ${x} ${y + 25 * s} C${x - 9 * s} ${y + 21 * s} ${x - 18 * s} ${y + 14 * s} ${x - 18 * s} ${y + 2 * s} V${y - 15 * s} Z`;

// ---- The drawings (each on a 320 x 160 canvas) --------------------------------

const drawings: Record<string, () => ReactNode> = {
  // Nodes of a network, all routed through a protecting shield.
  "network-security": () => {
    const nodes: Array<[number, number]> = [[56, 44], [52, 116], [118, 26], [118, 134], [202, 26], [202, 134], [268, 44], [264, 116]];
    return (
      <>
        {nodes.map(([x, y], i) => (
          <line key={`l${i}`} x1={x} y1={y} x2="160" y2="80" {...stroke(C.line, 2.5)} strokeDasharray={i % 2 ? "0" : "6 6"} />
        ))}
        <line x1="56" y1="44" x2="118" y2="26" {...stroke(C.line, 2)} />
        <line x1="202" y1="134" x2="264" y2="116" {...stroke(C.line, 2)} />
        {nodes.map(([x, y], i) => (
          <g key={`n${i}`}>
            <rect x={x - 11} y={y - 8} width="22" height="16" rx="3" fill={C.panel} {...stroke(C.ink, 2.5)} />
            <line x1={x - 5} y1={y + 12} x2={x + 5} y2={y + 12} {...stroke(C.ink, 2.5)} />
          </g>
        ))}
        <circle cx="160" cy="80" r="34" fill={C.soft} />
        <path d={shieldPath(160, 80, 1.15)} fill={C.accent} />
        <path d="M149 81 l8 8 l15 -16" {...stroke("var(--on-accent)", 4)} />
      </>
    );
  },

  // Lines of code under a magnifying glass that finds one flawed line.
  "vulnerability-assessment": () => (
    <>
      <rect x="44" y="24" width="190" height="112" rx="8" fill={C.panel} {...stroke(C.ink, 3)} />
      <line x1="44" y1="44" x2="234" y2="44" {...stroke(C.ink, 3)} />
      {[56, 64, 72].map((x) => <circle key={x} cx={x} cy="34" r="3" fill={C.faint} />)}
      {[[60, 60, 130], [74, 72, 150], [74, 96, 110], [60, 108, 140], [74, 120, 90]].map(([x, y, w]) => (
        <line key={y} x1={x} y1={y} x2={x + w} y2={y} {...stroke(C.line, 5)} />
      ))}
      <rect x="66" y="78" width="150" height="12" rx="3" fill={C.soft} />
      <line x1="74" y1="84" x2="190" y2="84" {...stroke(C.accent, 5)} />
      <circle cx="226" cy="84" r="36" fill={C.panel} fillOpacity="0.55" {...stroke(C.ink, 6)} />
      <line x1="252" y1="110" x2="282" y2="140" {...stroke(C.ink, 10)} />
      <circle cx="226" cy="84" r="15" fill={C.accent} />
      <line x1="226" y1="76" x2="226" y2="86" {...stroke("var(--on-accent)", 3.5)} />
      <circle cx="226" cy="92" r="2" fill="var(--on-accent)" />
    </>
  ),

  // A fingerprint, a disk image and an evidence tag.
  "digital-forensics": () => (
    <>
      <g transform="translate(108 80)">
        {[12, 22, 32, 42, 52].map((r, i) => (
          <path
            key={r}
            d={`M${-r} ${10 + i} C${-r} ${-r * 1.15} ${r} ${-r * 1.15} ${r} ${10 + i} ${i % 2 ? "" : `C${r} ${r * 0.7} ${r * 0.4} ${r} 0 ${r}`}`}
            {...stroke(i === 2 ? C.accent : C.ink, 3.5)}
          />
        ))}
      </g>
      <rect x="196" y="40" width="80" height="58" rx="6" fill={C.panel} {...stroke(C.ink, 3)} />
      <circle cx="236" cy="69" r="17" {...stroke(C.ink, 3)} />
      <circle cx="236" cy="69" r="4" fill={C.ink} />
      <line x1="208" y1="90" x2="222" y2="90" {...stroke(C.faint, 3)} />
      <path d="M200 112 h52 l14 12 l-14 12 h-52 z" fill={C.soft} {...stroke(C.accent, 3)} />
      <circle cx="212" cy="124" r="4" fill={C.accent} />
      <line x1="224" y1="124" x2="246" y2="124" {...stroke(C.accent, 3)} />
    </>
  ),

  // An alert pulse feeding a timeline: detect, contain, recover.
  "incident-response": () => (
    <>
      <path d="M32 58 H96 L108 30 L122 86 L134 46 L144 58 H190" {...stroke(C.accent, 4)} />
      <circle cx="240" cy="58" r="30" fill={C.soft} />
      <path d="M226 70 V54 a14 14 0 0 1 28 0 V70 h6 v6 H220 v-6 z" fill={C.accent} />
      <circle cx="240" cy="82" r="4" fill={C.accent} />
      <line x1="232" y1="22" x2="228" y2="14" {...stroke(C.accent, 3)} />
      <line x1="248" y1="22" x2="252" y2="14" {...stroke(C.accent, 3)} />
      <line x1="48" y1="122" x2="272" y2="122" {...stroke(C.line, 4)} />
      {[[60, "1"], [160, "2"], [260, "3"]].map(([x, n], i) => (
        <g key={String(x)}>
          <circle cx={Number(x)} cy="122" r="15" fill={i === 0 ? C.accent : C.panel} {...stroke(i === 0 ? C.accent : C.ink, 3)} />
          <text x={Number(x)} y="127" textAnchor="middle" fontFamily="var(--sans)" fontSize="14" fontWeight="700" fill={i === 0 ? "var(--on-accent)" : C.ink}>
            {n}
          </text>
        </g>
      ))}
    </>
  ),

  // Layered building blocks of a design, locked together.
  "security-architecture": () => (
    <>
      {[[0, C.panel], [1, C.panel], [2, C.soft]].map(([i, fill]) => {
        const y = 108 - Number(i) * 26;
        return (
          <path
            key={String(i)}
            d={`M80 ${y} L160 ${y - 22} L240 ${y} L160 ${y + 22} Z`}
            fill={String(fill)}
            {...stroke(Number(i) === 2 ? C.accent : C.ink, 3)}
          />
        );
      })}
      <line x1="80" y1="108" x2="80" y2="56" {...stroke(C.line, 2.5)} strokeDasharray="4 5" />
      <line x1="240" y1="108" x2="240" y2="56" {...stroke(C.line, 2.5)} strokeDasharray="4 5" />
      <rect x="146" y="20" width="28" height="22" rx="4" fill={C.accent} />
      <path d="M152 20 v-6 a8 8 0 0 1 16 0 v6" {...stroke(C.accent, 4)} />
      <line x1="40" y1="140" x2="280" y2="140" {...stroke(C.line, 2)} strokeDasharray="2 6" />
    </>
  ),

  // A research paper and a laboratory flask.
  "security-research": () => (
    <>
      <path d="M70 22 h88 l22 22 v94 h-110 z" fill={C.panel} {...stroke(C.ink, 3)} />
      <path d="M158 22 v22 h22" {...stroke(C.ink, 3)} />
      {[[84, 56, 70], [84, 70, 82], [84, 84, 60], [84, 98, 80], [84, 112, 50]].map(([x, y, w]) => (
        <line key={y} x1={x} y1={y} x2={x + w} y2={y} {...stroke(C.line, 4)} />
      ))}
      <path d="M220 38 h24 M226 38 v34 l-24 46 a8 8 0 0 0 7 12 h46 a8 8 0 0 0 7 -12 l-24 -46 v-34" fill={C.panel} {...stroke(C.ink, 3)} />
      {/* The liquid follows the flask's sloping sides exactly. */}
      <path d="M208.3 106 H255.7 L262 118 A8 8 0 0 1 255 130 H209 A8 8 0 0 1 202 118 Z" fill={C.accent} />
      <circle cx="236" cy="96" r="4" fill={C.accent} />
      <circle cx="238" cy="84" r="3" fill={C.accent} opacity="0.7" />
    </>
  ),

  // A radar sweep picking up hostile signals.
  "threat-analysis": () => (
    <>
      <circle cx="160" cy="80" r="62" fill={C.panel} {...stroke(C.ink, 3)} />
      <circle cx="160" cy="80" r="42" {...stroke(C.line, 2.5)} />
      <circle cx="160" cy="80" r="22" {...stroke(C.line, 2.5)} />
      <line x1="98" y1="80" x2="222" y2="80" {...stroke(C.line, 2)} />
      <line x1="160" y1="18" x2="160" y2="142" {...stroke(C.line, 2)} />
      <path d="M160 80 L208 41 A62 62 0 0 1 222 80 Z" fill={C.soft} />
      <line x1="160" y1="80" x2="208" y2="41" {...stroke(C.accent, 3.5)} />
      <circle cx="196" cy="62" r="6" fill={C.accent} />
      <circle cx="132" cy="108" r="5" fill={C.accent} opacity="0.8" />
      <circle cx="122" cy="52" r="4" fill={C.accent} opacity="0.55" />
      <circle cx="160" cy="80" r="4" fill={C.ink} />
      <path d="M40 40 l14 0 M47 33 l0 14 M268 116 l14 0 M275 109 l0 14" {...stroke(C.faint, 3)} />
    </>
  ),

  // A likelihood x impact matrix and a gauge.
  "risk-assessment": () => {
    const cells: ReactNode[] = [];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const level = (row + col) / 4; // 0 low ... 1 high
        cells.push(
          <rect key={`${row}${col}`} x={52 + col * 34} y={30 + (2 - row) * 34} width="30" height="30" rx="4" fill={C.accent} fillOpacity={0.12 + level * 0.88} />,
        );
      }
    return (
      <>
        {cells}
        <line x1="44" y1="134" x2="160" y2="134" {...stroke(C.ink, 3)} />
        <line x1="44" y1="134" x2="44" y2="24" {...stroke(C.ink, 3)} />
        <path d="M196 120 a52 52 0 0 1 104 0" {...stroke(C.line, 12)} />
        <path d="M262 74 a52 52 0 0 1 38 46" {...stroke(C.accent, 12)} strokeLinecap="butt" />
        <line x1="248" y1="120" x2="280" y2="86" {...stroke(C.ink, 5)} />
        <circle cx="248" cy="120" r="8" fill={C.ink} />
      </>
    );
  },

  // A clipboard checklist, ticked off.
  "security-auditing": () => (
    <>
      <rect x="96" y="28" width="128" height="118" rx="8" fill={C.panel} {...stroke(C.ink, 3)} />
      <rect x="134" y="18" width="52" height="20" rx="5" fill={C.soft} {...stroke(C.accent, 3)} />
      {[56, 84, 112].map((y, i) => (
        <g key={y}>
          <rect x="114" y={y - 9} width="18" height="18" rx="3" fill={i < 2 ? C.accent : C.panel} {...stroke(i < 2 ? C.accent : C.ink, 2.5)} />
          {i < 2 && <path d={`M118 ${y} l4 4 l7 -8`} {...stroke("var(--on-accent)", 3)} />}
          <line x1="142" y1={y} x2={i === 1 ? 190 : 204} y2={y} {...stroke(C.line, 5)} />
        </g>
      ))}
      <path d="M244 112 l18 18 l36 -44" {...stroke(C.accent, 7)} />
    </>
  ),

  // A dashboard of measurements watched over by a shield.
  "cybersecurity-analysis": () => (
    <>
      <rect x="36" y="26" width="196" height="110" rx="8" fill={C.panel} {...stroke(C.ink, 3)} />
      {[[56, 70], [84, 50], [112, 82], [140, 36], [168, 60]].map(([x, h]) => (
        <rect key={x} x={x} y={120 - h} width="18" height={h} rx="3" fill={C.line} />
      ))}
      <path d="M60 92 L90 74 L118 84 L148 52 L178 62 L208 40" {...stroke(C.accent, 4)} />
      <circle cx="208" cy="40" r="5" fill={C.accent} />
      <circle cx="262" cy="96" r="34" fill={C.soft} />
      <path d={shieldPath(262, 96, 1)} fill={C.accent} />
      <path d="M253 97 l7 7 l13 -14" {...stroke("var(--on-accent)", 3.5)} />
    </>
  ),
};

// Any category without its own drawing: a shield with a tick.
function fallback() {
  return (
    <>
      <circle cx="160" cy="80" r="46" fill={C.soft} />
      <path d={shieldPath(160, 80, 1.5)} fill={C.accent} />
      <path d="M146 82 l10 10 l20 -22" {...stroke("var(--on-accent)", 5)} />
    </>
  );
}

function shapes(slug: string): ReactNode {
  return (drawings[slug] ?? fallback)();
}

// ---- The components -------------------------------------------------------------

export function CategoryArt({ slug, className = "" }: { slug: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`category-art ${className}`} viewBox="0 0 320 160" role="presentation" aria-hidden="true" focusable="false">
      <Backdrop id={`dots-${id}`} />
      {shapes(slug)}
    </svg>
  );
}

// The news desk: a globe sending headlines down the wire.
export function NewsArt() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="category-art" viewBox="0 0 960 320" role="presentation" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={`news-${id}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill={C.line} />
        </pattern>
      </defs>
      <rect width="960" height="320" fill={C.bg} />
      <rect width="960" height="320" fill={`url(#news-${id})`} opacity="0.55" />
      <g transform="translate(200 160)">
        <circle r="96" fill={C.panel} {...stroke(C.ink, 5)} />
        <ellipse rx="40" ry="96" {...stroke(C.line, 4)} />
        <ellipse rx="96" ry="34" {...stroke(C.line, 4)} />
        <line x1="-96" y1="0" x2="96" y2="0" {...stroke(C.line, 4)} />
        <line x1="0" y1="-96" x2="0" y2="96" {...stroke(C.line, 4)} />
        <circle cx="34" cy="-30" r="10" fill={C.accent} />
      </g>
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${318 + i * 26} ${118 - i * 4} a${60 + i * 26} ${60 + i * 26} 0 0 1 0 ${84 + i * 8}`} {...stroke(C.accent, 6)} opacity={1 - i * 0.28} />
      ))}
      {[[60, true], [140, false], [220, false]].map(([y, first]) => (
        <g key={String(y)}>
          <rect x="460" y={Number(y) - 30} width="440" height="62" rx="8" fill={C.panel} {...stroke(first ? C.accent : C.ink, 4)} />
          <rect x="480" y={Number(y) - 14} width="64" height="30" rx="4" fill={first ? C.accent : C.line} />
          <line x1="564" y1={Number(y) - 6} x2={first ? 860 : 820} y2={Number(y) - 6} {...stroke(C.ink, 7)} />
          <line x1="564" y1={Number(y) + 12} x2={first ? 760 : 720} y2={Number(y) + 12} {...stroke(C.line, 7)} />
        </g>
      ))}
    </svg>
  );
}
