// ---------------------------------------------------------------------------
// games/PixelArt.tsx - the Games section's blocky pictures, drawn as SVG
// squares from small text maps (one character = one square). Original art:
// a shield mascot, an envelope, a key, a padlock, an XP gem and a flame.
//
// Each map uses single letters for colours (see PALETTE) and "." for empty.
// The pictures are decorative: screen readers skip them (aria-hidden).
// ---------------------------------------------------------------------------

const PALETTE: Record<string, string> = {
  K: "#1d2330", // outline
  B: "#3d7be0", // shield blue
  L: "#8fc1ff", // light blue
  W: "#ffffff",
  R: "#e0483d", // red
  O: "#f59a23", // orange
  Y: "#ffd23f", // gold
  D: "#b5841a", // dark gold
  G: "#3fbf5f", // green
  H: "#9ff0a8", // light green
  S: "#8a8f99", // stone
  T: "#5d626b", // dark stone
  P: "#c79bff", // purple
};

const ART = {
  mascot: [
    "KKKKKKKKKKKK",
    "KBBBBBBBBBBK",
    "KBLLBBBBBBBK",
    "KBLBWWBBWWBK",
    "KBBBWKBBWKBK",
    "KBBBBBBBBBBK",
    "KBBBKBBBBKBK",
    ".KBBBKKKKBK.",
    ".KBBBBBBBBK.",
    "..KBBBBBBK..",
    "...KBBBBK...",
    "....KKKK....",
  ],
  envelope: [
    "..........RR",
    "..........RR",
    "KKKKKKKKKK..",
    "KWKWWWWWKWK.",
    "KWWKWWWKWWK.",
    "KWWWKWKWWWK.",
    "KWWWWKWWWWK.",
    "KWWWWWWWWWK.",
    "KWWWWWWWWWK.",
    "KKKKKKKKKKK.",
  ],
  key: [
    "...KKKKKK...",
    "..KYYYYYYK..",
    "..KYDKKDYK..",
    "..KYK..KYK..",
    "..KYDKKDYK..",
    "..KYYYYYYK..",
    "...KKYYKK...",
    ".....KYK....",
    ".....KYYYK..",
    ".....KYKK...",
    ".....KYYYK..",
    ".....KKKK...",
  ],
  padlock: [
    "....KKKK....",
    "...KTTTTK...",
    "..KTK..KTK..",
    "..KTK..KTK..",
    ".KKKKKKKKKK.",
    ".KYYYYYYYYK.",
    ".KYYYKKYYYK.",
    ".KYYYKKYYYK.",
    ".KYYYYKYYYK.",
    ".KDYYYYYYDK.",
    ".KKKKKKKKKK.",
  ],
  locked: [
    "....KKKK....",
    "...KTTTTK...",
    "..KTK..KTK..",
    "..KTK..KTK..",
    ".KKKKKKKKKK.",
    ".KSSSSSSSSK.",
    ".KSSSKKSSSK.",
    ".KSSSKKSSSK.",
    ".KSSSSKSSSK.",
    ".KTSSSSSSTK.",
    ".KKKKKKKKKK.",
  ],
  gem: [
    "...K...",
    "..KHK..",
    ".KHGGK.",
    "KHGWGGK",
    ".KGGGK.",
    "..KGK..",
    "...K...",
  ],
  flame: [
    "...R...",
    "..RR...",
    "..ROR..",
    ".ROOR..",
    ".ROYOR.",
    "ROYYYOR",
    "ROYYYOR",
    ".RRRRR.",
  ],
  star: [
    "...Y...",
    "...Y...",
    "YYYYYYY",
    ".YYYYY.",
    "..YYY..",
    ".YY.YY.",
    "Y.....Y",
  ],
} satisfies Record<string, string[]>;

export type PixelName = keyof typeof ART;

export function Pixel({ name, size = 48, className = "" }: { name: PixelName; size?: number; className?: string }) {
  const rows = ART[name];
  const width = Math.max(...rows.map((row) => row.length));
  const cells: Array<{ x: number; y: number; fill: string }> = [];
  rows.forEach((row, y) =>
    [...row].forEach((character, x) => {
      const fill = PALETTE[character];
      if (fill) cells.push({ x, y, fill });
    }),
  );
  return (
    <svg
      aria-hidden="true"
      className={`pixel ${className}`.trim()}
      focusable="false"
      height={(size * rows.length) / width}
      shapeRendering="crispEdges"
      viewBox={`0 0 ${width} ${rows.length}`}
      width={size}
    >
      {cells.map(({ x, y, fill }) => (
        <rect key={`${x}-${y}`} fill={fill} height="1" width="1" x={x} y={y} />
      ))}
    </svg>
  );
}
