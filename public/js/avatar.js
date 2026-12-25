// Little original characters, drawn from five numbers: [colour, body, eyes, mouth, hat]
const COL = ["#ef4a2f", "#ffb91d", "#12938c", "#ff8db0", "#5cc3ea", "#9ccb3b", "#8d5bd6", "#f4824a", "#f7efe0", "#3f6fe0"];
const DK = ["#b52d18", "#d68f00", "#0a6660", "#dc5c85", "#2e93bb", "#6f9a1c", "#6237a8", "#c65820", "#cdbb99", "#2748a8"];
const BODY = [
  "M50 14C78 14 88 40 88 66C88 90 74 100 50 100C26 100 12 90 12 66C12 40 22 14 50 14Z",
  "M24 20H76Q88 20 88 32V88Q88 100 76 100H24Q12 100 12 88V32Q12 20 24 20Z",
  "M50 12Q58 12 63 22L92 86Q97 100 82 100H18Q3 100 8 86L37 22Q42 12 50 12Z",
  "M50 14C66 14 70 26 70 40C70 52 92 58 92 78C92 94 76 100 50 100C24 100 8 94 8 78C8 58 30 52 30 40C30 26 34 14 50 14Z",
  "M18 100V46C18 26 32 14 50 14C68 14 82 26 82 46V100L71 90L60 100L50 90L40 100L29 90Z",
  "M50 13L62 21L77 20L81 34L93 43L88 57L93 72L81 80L77 95L60 93L50 100L40 93L23 95L19 80L7 72L12 57L7 43L19 34L23 20L38 21Z",
];
const eye = (x, r, p, dx, dy) => `<circle cx="${x}" cy="48" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${48 + dy}" r="${p}" fill="#2a1230"/>`;
const EYES = [
  eye(38, 9, 4.5, 1, 1) + eye(62, 9, 4.5, -1, 1),
  eye(50, 15, 7, 0, 1),
  `<circle cx="38" cy="48" r="5" fill="#2a1230"/><circle cx="62" cy="48" r="5" fill="#2a1230"/>`,
  eye(38, 10, 4.5, 4, 0) + eye(62, 10, 4.5, 4, 0) + `<path d="M27 42L49 42M51 42L73 42" stroke="#2a1230" stroke-width="5"/>`,
  `<rect x="24" y="40" width="23" height="15" rx="5" fill="#2a1230"/><rect x="53" y="40" width="23" height="15" rx="5" fill="#2a1230"/><path d="M46 44H54" stroke="#2a1230" stroke-width="4"/><path d="M29 44L34 44M58 44L63 44" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
  `<path d="M30 50Q38 40 46 50M54 50Q62 40 70 50" fill="none" stroke="#2a1230" stroke-width="5" stroke-linecap="round"/>`,
  eye(34, 7, 4, 0, 0) + eye(50, 7, 4, 0, 0) + eye(66, 7, 4, 0, 0),
  eye(38, 12, 3, 0, 0) + eye(62, 8, 3, 0, 0),
];
const MOUTH = [
  `<path d="M36 68Q50 82 64 68" fill="none" stroke="#2a1230" stroke-width="5" stroke-linecap="round"/>`,
  `<path d="M34 66H66Q64 84 50 84Q36 84 34 66Z" fill="#2a1230"/><path d="M42 80Q50 72 58 80Q54 84 50 84Q46 84 42 80Z" fill="#ff8db0"/>`,
  `<path d="M38 74H62" stroke="#2a1230" stroke-width="5" stroke-linecap="round"/>`,
  `<path d="M38 72Q52 78 64 66" fill="none" stroke="#2a1230" stroke-width="5" stroke-linecap="round"/>`,
  `<circle cx="50" cy="74" r="6.5" fill="#2a1230"/>`,
  `<path d="M34 67H66V77Q50 83 34 77Z" fill="#fff" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><path d="M45 68V79M55 68V79" stroke="#2a1230" stroke-width="2.5"/>`,
  `<path d="M50 65C42 58 30 64 25 73C36 76 45 74 50 69C55 74 64 76 75 73C70 64 58 58 50 65Z" fill="#2a1230"/><path d="M43 80H57" stroke="#2a1230" stroke-width="4" stroke-linecap="round"/>`,
  `<path d="M38 70H62" stroke="#2a1230" stroke-width="5" stroke-linecap="round"/><path d="M50 71V79Q50 84 55 84Q60 84 60 79V71Z" fill="#ff8db0"/>`,
];
const HAT = [
  "",
  `<path d="M22 20H78V26H22Z" fill="#2a1230"/><path d="M34 -10H66V20H34Z" fill="#2a1230"/><path d="M34 10H66V17H34Z" fill="#ef4a2f"/>`,
  `<path d="M50 -16L68 20H32Z" fill="#5cc3ea"/><path d="M44 -4L60 6M38 8L64 18" stroke="#fff3dc" stroke-width="5"/><circle cx="50" cy="-16" r="6" fill="#ffb91d"/>`,
  `<path d="M26 20V-4L38 8L50 -10L62 8L74 -4V20Z" fill="#ffb91d" stroke="#d68f00" stroke-width="2"/><circle cx="50" cy="12" r="4" fill="#ef4a2f"/>`,
  `<path d="M22 22Q22 -4 50 -4Q78 -4 78 22Z" fill="#12938c"/><path d="M18 18H82V27H18Z" fill="#fff3dc"/><circle cx="50" cy="-7" r="7" fill="#fff3dc"/>`,
  `<path d="M14 21Q50 11 86 21Q80 28 50 26Q20 28 14 21Z" fill="#7a4a23"/><path d="M30 18Q32 -6 42 0Q50 5 58 0Q68 -6 70 18Q50 13 30 18Z" fill="#9c6232"/>`,
  `<path d="M50 18V2" stroke="#2a1230" stroke-width="4"/><circle cx="50" cy="-4" r="7" fill="#ef4a2f"/>`,
  `<path d="M34 20Q24 2 30 -12Q44 -2 46 16ZM66 20Q76 2 70 -12Q56 -2 54 16Z" fill="#fff" stroke="#ff8db0" stroke-width="4"/>`,
  `<path d="M24 22L36 -10L48 4L58 -14L64 4L78 0L74 22Q50 12 24 22Z" fill="#8d5bd6"/>`,
  `<path d="M24 22Q30 -8 58 -8Q84 -4 82 12Q74 2 68 8L74 22Z" fill="#ef4a2f"/><path d="M20 17H78V26H20Z" fill="#fff"/><circle cx="83" cy="14" r="7" fill="#fff"/>`,
  `<ellipse cx="50" cy="8" rx="26" ry="9" fill="none" stroke="#ffb91d" stroke-width="5"/>`,
  `<path d="M28 20L30 4Q50 -8 70 4L72 20Z" fill="#fff"/><path d="M26 2Q24 -14 38 -12Q48 -22 58 -13Q76 -16 74 2Q50 -6 26 2Z" fill="#fff" stroke="#d8cbb0" stroke-width="2"/>`,
];
export const PARTS = [COL.length, BODY.length, EYES.length, MOUTH.length, HAT.length];
export const PART_NAMES = ["Colour", "Shape", "Eyes", "Mouth", "Hat"];
export const randomAv = () => PARTS.map((n) => Math.floor(Math.random() * n));
export const colour = (av) => COL[((av && av[0]) || 0) % COL.length];
export function avatar(av, cls) {
  const a = PARTS.map((n, i) => ((av && av[i]) || 0) % n), hy = [0, 5, -1, 0, 0, 4][a[1]];
  return `<svg class="av ${cls || ""}" viewBox="0 -24 100 126" style="--d:${(a[0] * 7 + a[4] * 3) % 10}"><g class="bod" style="animation-delay:-${(a[0] + a[2] * 0.37).toFixed(1)}s"><path d="${BODY[a[1]]}" fill="${COL[a[0]]}"/><path d="M20 84Q50 100 80 84" fill="none" stroke="${DK[a[0]]}" stroke-width="5" stroke-linecap="round" opacity=".55"/><g class="eyes" style="animation-delay:-${(a[3] * 0.9 + a[0] * 0.5).toFixed(1)}s">${EYES[a[2]]}</g>${MOUTH[a[3]]}<g transform="translate(0 ${hy})">${HAT[a[4]]}</g></g></svg>`;
}
