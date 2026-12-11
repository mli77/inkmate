// Motifs de tatouage de démonstration (repris de la maquette HTML).
// Une publication dont image_path vaut « demo:<motif>:<peau> » est dessinée ici en SVG.
export const DEMO_DESIGNS = ['rose', 'mandala', 'wave', 'dagger', 'moon', 'snake', 'geo', 'swallow', 'heart'] as const;
export type DemoDesign = (typeof DEMO_DESIGNS)[number];

const SKINS = [
  ['#f3cfae', '#d9a47f'],
  ['#e2ae86', '#b97f58'],
  ['#c68a5e', '#8f5a37'],
  ['#8d5a3b', '#5a3722'],
  ['#f6dbc6', '#e0ae93'],
];
const G = '#2f6b3a';
const R = '#b3262d';

const star4 = (x: number, y: number, r: number) =>
  `M${x},${y - r} L${x + r / 4},${y - r / 4} L${x + r},${y} L${x + r / 4},${y + r / 4} L${x},${y + r} L${x - r / 4},${y + r / 4} L${x - r},${y} L${x - r / 4},${y - r / 4}Z`;

function hexPoints(r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return [200 + r * Math.cos(a), 200 + r * Math.sin(a)].map((v) => v.toFixed(1)).join(',');
  });
}

function body(design: string): string {
  switch (design) {
    case 'rose':
      return `<g transform="translate(200,175)"><circle r="48" fill="${R}" fill-opacity=".55" stroke="none"/>
<path d="M0,-40 C30,-40 40,-10 25,10 C10,30 -25,25 -30,0 C-35,-25 -15,-45 10,-38"/><path d="M-5,-20 C10,-25 20,-10 10,0 C0,10 -15,5 -12,-8"/>
<path d="M-50,-10 C-60,30 -30,55 0,50 C35,48 60,25 50,-15"/><path d="M-50,-10 C-45,-50 -10,-65 25,-55 C50,-45 58,-30 50,-15"/>
<path d="M0,50 C0,90 -5,130 -10,175"/><path d="M-4,95 C-40,85 -60,100 -72,118 C-45,122 -20,112 -4,95Z" fill="${G}" fill-opacity=".55"/>
<path d="M-7,130 C25,115 50,122 62,135 C35,145 10,143 -7,130Z" fill="${G}" fill-opacity=".55"/></g>`;
    case 'mandala': {
      let petals = '';
      for (let i = 0; i < 12; i++) {
        petals += `<path d="M0,-20 C18,-50 18,-85 0,-115 C-18,-85 -18,-50 0,-20Z" transform="rotate(${i * 30})"/><circle cy="-130" r="4" transform="rotate(${i * 30 + 15})" fill="#1a1414"/>`;
      }
      return `<g transform="translate(200,200)">${petals}<circle r="20"/><circle r="9" fill="#1a1414"/><circle r="62" stroke-dasharray="3 7"/><circle r="145" stroke-width="1.5"/></g>`;
    }
    case 'wave':
      return `<circle cx="300" cy="105" r="42" fill="${R}" fill-opacity=".7" stroke="none"/>
<path d="M20,300 C80,300 90,200 160,190 C220,180 250,240 210,260 C180,275 170,240 195,235 L380,240 L380,400 L20,400Z" fill="#2a4f7a" fill-opacity=".45" stroke="none"/>
<path d="M20,300 C80,300 90,200 160,190 C220,180 250,240 210,260 C180,275 170,240 195,235"/><path d="M20,330 C100,330 130,265 200,262 C270,258 300,300 380,290"/>
<path d="M20,362 C110,362 160,315 240,315 C300,315 330,342 380,333"/><path d="M160,190 C175,150 225,135 262,152"/>`;
    case 'dagger':
      return `<g transform="translate(200,205) rotate(18)"><path d="M0,-160 L15,-40 L0,-26 L-15,-40Z" fill="#cfd6dc" fill-opacity=".55"/><path d="M0,-150 L0,-32"/>
<path d="M-48,-32 L48,-32 L42,-18 L-42,-18Z" fill="#c9a227" fill-opacity=".65"/><rect x="-9" y="-18" width="18" height="74" rx="3" fill="#5a3826" fill-opacity=".6"/>
<circle cy="66" r="13" fill="${R}" fill-opacity=".75"/><path d="M-9,0 L9,8 M-9,16 L9,24 M-9,32 L9,40"/></g>`;
    case 'moon':
      return `<path d="M235,85 A115,115 0 1,0 235,315 A88,88 0 1,1 235,85Z" fill="#1a1414" fill-opacity=".18"/>
<path d="${star4(285, 140, 16)}" fill="#1a1414"/><path d="${star4(320, 215, 10)}" fill="#1a1414"/><path d="${star4(275, 270, 7)}"/>
<circle cx="330" cy="120" r="3" fill="#1a1414"/><circle cx="300" cy="320" r="3" fill="#1a1414"/>`;
    case 'snake': {
      const sp = 'M70,330 C140,335 120,262 190,252 C260,242 282,302 322,282 C362,262 335,200 282,190 C230,180 178,170 198,120 C212,88 252,80 270,98';
      return `<path d="${sp}" stroke="#1a1414" stroke-width="24"/><path d="${sp}" stroke="#3e8a4c" stroke-width="16"/><path d="${sp}" stroke="#1a1414" stroke-width="2" stroke-dasharray="4 10"/>
<ellipse cx="282" cy="104" rx="22" ry="15" fill="#3e8a4c" transform="rotate(30 282 104)"/><circle cx="288" cy="98" r="3" fill="#1a1414"/>`;
    }
    case 'geo': {
      const pts = hexPoints(120);
      const spokes = pts.map((p) => `M200,200 L${p}`).join(' ');
      return `<path d="M${pts.join(' L')}Z"/><path d="${spokes}" stroke-width="1.5"/><path d="M200,95 L291,253 L109,253Z"/><path d="M200,305 L109,147 L291,147Z"/>
<circle cx="200" cy="200" r="38" fill="#1a1414" fill-opacity=".85"/><circle cx="200" cy="200" r="160" stroke-dasharray="1 9" stroke-width="4"/>`;
    }
    case 'swallow':
      return `<g transform="translate(200,195)"><path d="M-125,-25 C-65,-65 -22,-32 0,0 C22,-34 72,-72 135,-52 C85,-32 42,0 22,22 L64,98 L20,58 L2,108 L-12,42 C-42,22 -82,0 -125,-25Z" fill="#1f3a6b" fill-opacity=".55"/>
<circle cx="-4" cy="10" r="17" fill="${R}" fill-opacity=".65"/><circle cx="-60" cy="-28" r="3" fill="#1a1414"/></g>`;
    case 'heart':
    default:
      return `<path d="M200,320 C120,260 70,210 90,150 C105,105 165,100 200,150 C235,100 295,105 310,150 C330,210 280,260 200,320Z" fill="${R}" fill-opacity=".72"/>
<path d="M88,198 L312,198 L334,214 L312,230 L88,230 L66,214Z" fill="#f2e6c8"/>
<path d="M200,150 L200,110 M180,95 L200,110 L220,95"/>`;
  }
}

export function demoArtXml(design: string, skin: number) {
  const [a, b] = SKINS[Math.abs(skin) % SKINS.length];
  return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="sk" cx="38%" cy="32%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
<rect width="400" height="400" fill="url(#sk)"/>
<g fill="none" stroke="#1a1414" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity=".9">${body(design)}</g></svg>`;
}

/** « demo:rose:2 » → { design: 'rose', skin: 2 } */
export function parseDemoPath(path: string) {
  const [, design = 'rose', skin = '0'] = path.split(':');
  return { design, skin: Number(skin) || 0 };
}
