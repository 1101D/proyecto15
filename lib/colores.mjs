// Lógica de colores (la misma de la app ColorFoto, proyecto 12):
// conversiones, nombre en español más parecido (CIELAB), contraste WCAG y paletas.

export const NOMBRES = {
  'Negro': '#000000', 'Blanco': '#FFFFFF', 'Gris': '#808080', 'Gris claro': '#D3D3D3',
  'Gris oscuro': '#404040', 'Plateado': '#C0C0C0', 'Gris azulado': '#6C7A89',
  'Rojo': '#FF0000', 'Rojo oscuro': '#8B0000', 'Granate': '#800000', 'Carmesí': '#DC143C',
  'Vino': '#722F37', 'Rosado': '#FFC0CB', 'Rosa fuerte': '#FF69B4', 'Rosa palo': '#E8B4B8',
  'Fucsia': '#FF00FF', 'Morado': '#800080', 'Violeta': '#EE82EE', 'Lila': '#C8A2C8',
  'Lavanda': '#E6E6FA', 'Índigo': '#4B0082', 'Azul': '#0000FF', 'Azul marino': '#000080',
  'Azul rey': '#4169E1', 'Azul acero': '#4682B4', 'Azul cielo': '#87CEEB', 'Celeste': '#B0E0F6',
  'Azul petróleo': '#1F4E5F', 'Turquesa': '#40E0D0', 'Cian': '#00FFFF', 'Verde azulado': '#008080',
  'Verde agua': '#7FFFD4', 'Verde': '#008000', 'Verde bosque': '#228B22', 'Verde lima': '#32CD32',
  'Verde fosforescente': '#39FF14', 'Verde menta': '#98FF98', 'Verde oliva': '#808000',
  'Verde musgo': '#8A9A5B', 'Verde oscuro': '#013220', 'Amarillo': '#FFFF00',
  'Amarillo limón': '#FFF44F', 'Mostaza': '#E1AD01', 'Dorado': '#FFD700', 'Crema': '#FFFDD0',
  'Beige': '#F5F5DC', 'Arena': '#C2B280', 'Naranja': '#FFA500', 'Naranja oscuro': '#FF8C00',
  'Coral': '#FF7F50', 'Salmón': '#FA8072', 'Durazno': '#FFDAB9', 'Terracota': '#E2725B',
  'Ocre': '#CC7722', 'Marrón': '#8B4513', 'Café': '#6F4E37', 'Chocolate': '#D2691E',
  'Caramelo': '#AF6E4D', 'Piel': '#F1C27D',
};

const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const POR_NOMBRE = new Map(Object.entries(NOMBRES).map(([n, h]) => [sinTildes(n), h]));
const limitar = (n, a, b) => Math.min(b, Math.max(a, n));

/** Lee "#008080", "008080", "0a8", "0,128,128", "rgb(0,128,128)" o un nombre ("verde azulado"). */
export function leerColor(texto) {
  const t = String(texto ?? '').trim();
  const nombre = POR_NOMBRE.get(sinTildes(t));
  if (nombre) return hexARgb(nombre);
  let h = t.replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  if (/^[0-9a-f]{6}$/i.test(h)) return hexARgb(h);
  const m = t.match(/^(?:rgb\s*\()?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)?$/i);
  if (m) {
    const [r, g, b] = m.slice(1, 4).map(Number);
    if ([r, g, b].every((c) => c <= 255)) return { r, g, b };
  }
  return null;
}

export function hexARgb(hex) {
  const v = parseInt(hex.replace('#', ''), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

export const rgbAHex = ({ r, g, b }) => '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();

function tono(r, g, b, max, d) {
  if (d === 0) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (Math.round(h * 60) + 360) % 360;
}

export function rgbAHsl({ r, g, b }) {
  const [rf, gf, bf] = [r / 255, g / 255, b / 255];
  const max = Math.max(rf, gf, bf), min = Math.min(rf, gf, bf), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h: tono(rf, gf, bf, max, d), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function rgbAHsv({ r, g, b }) {
  const [rf, gf, bf] = [r / 255, g / 255, b / 255];
  const max = Math.max(rf, gf, bf), min = Math.min(rf, gf, bf), d = max - min;
  return { h: tono(rf, gf, bf, max, d), s: Math.round((max === 0 ? 0 : d / max) * 100), v: Math.round(max * 100) };
}

export function rgbACmyk({ r, g, b }) {
  const [rf, gf, bf] = [r / 255, g / 255, b / 255];
  const k = 1 - Math.max(rf, gf, bf);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const p = (c) => Math.round(((1 - c - k) / (1 - k)) * 100);
  return { c: p(rf), m: p(gf), y: p(bf), k: Math.round(k * 100) };
}

/** HSL (h 0–360, s y l 0–100) a RGB. */
export function hslARgb(h, s, l) {
  s = limitar(s, 0, 100) / 100;
  l = limitar(l, 0, 100) / 100;
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

const lineal = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export const luminancia = ({ r, g, b }) => 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);

/** Contraste WCAG entre dos colores: 1 (igual) a 21 (negro sobre blanco). */
export function contraste(a, b) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}

function lab({ r, g, b }) {
  const [rl, gl, bl] = [lineal(r), lineal(g), lineal(b)];
  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Distancia perceptual ΔE (CIE76): bajo ~2.3 el ojo casi no nota la diferencia. */
export function distancia(a, b) {
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

const PALETA = Object.entries(NOMBRES).map(([nombre, hex]) => ({ nombre, rgb: hexARgb(hex) }));

export function nombreMasParecido(rgb) {
  let mejor = PALETA[0], menor = Infinity;
  for (const p of PALETA) {
    const d = distancia(rgb, p.rgb);
    if (d < menor) [mejor, menor] = [p, d];
  }
  return { nombre: mejor.nombre, hex: rgbAHex(mejor.rgb), distancia: Math.round(menor * 10) / 10, exacto: menor < 6 };
}

/** Toda la información de un color. */
export function describir(rgb) {
  const hex = rgbAHex(rgb), hsl = rgbAHsl(rgb), hsv = rgbAHsv(rgb), cmyk = rgbACmyk(rgb);
  const conBlanco = contraste(rgb, { r: 255, g: 255, b: 255 }), conNegro = contraste(rgb, { r: 0, g: 0, b: 0 });
  return {
    hex,
    rgb,
    hsl,
    hsv,
    cmyk,
    css: {
      hex,
      rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
      hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      hsv: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`,
      cmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
      flutter: `0xFF${hex.slice(1)}`,
    },
    nombre: nombreMasParecido(rgb),
    luminancia: Math.round(luminancia(rgb) * 1000) / 1000,
    contraste: { con_blanco: conBlanco, con_negro: conNegro },
    texto_recomendado: conNegro >= conBlanco ? '#000000' : '#FFFFFF',
    muestra_svg: `/muestra/${hex.slice(1)}.svg`,
  };
}

export const TIPOS_PALETA = {
  complementaria: [0, 180],
  analoga: [-30, 0, 30],
  triada: [0, 120, 240],
  tetrada: [0, 90, 180, 270],
  dividida: [0, 150, 210],
};

/** Paleta de colores armónicos a partir de uno. */
export function paleta(rgb, tipo) {
  const { h, s, l } = rgbAHsl(rgb);
  if (tipo === 'monocromatica') {
    return [15, 30, 45, 60, 75, 90].map((lum) => rgbAHex(hslARgb(h, s, lum)));
  }
  const giros = TIPOS_PALETA[tipo];
  if (!giros) return null;
  return giros.map((g) => (g === 0 ? rgbAHex(rgb) : rgbAHex(hslARgb(h + g, s, l))));
}

/** Mezcla dos colores: proporcion 0 = todo a, 1 = todo b. */
export function mezclar(a, b, proporcion = 0.5) {
  const p = limitar(proporcion, 0, 1);
  const m = (x, y) => Math.round(x + (y - x) * p);
  return { r: m(a.r, b.r), g: m(a.g, b.g), b: m(a.b, b.b) };
}

/** Muestra del color en SVG, con el HEX escrito en el color de texto que mejor se lee. */
export function muestraSvg(rgb) {
  const { hex, texto_recomendado: texto, nombre } = describir(rgb);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120">` +
    `<rect width="240" height="120" rx="16" fill="${hex}"/>` +
    `<text x="120" y="62" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="${texto}">${hex}</text>` +
    `<text x="120" y="88" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="${texto}" opacity=".85">${nombre.nombre}</text></svg>`;
}
