// API de Colores: le das un color (HEX, RGB o nombre) y te devuelve todos sus
// formatos, el nombre en español más parecido, contraste, paletas y una muestra SVG.
// No guarda nada: cada respuesta se calcula al momento.
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { crearApi, ErrorApi, arrancar } from './lib/api.mjs';
import { leerColor, describir, contraste, paleta, mezclar, muestraSvg, rgbAHex, NOMBRES, TIPOS_PALETA } from './lib/colores.mjs';

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));

function color(texto, campo = 'color') {
  const c = leerColor(texto);
  if (!c) {
    throw new ErrorApi(422, `No entiendo el ${campo} "${texto ?? ''}". Usa HEX (008080), RGB (0,128,128) o un nombre (verde azulado).`);
  }
  return c;
}

const tiposPaleta = [...Object.keys(TIPOS_PALETA), 'monocromatica'];

const descripcion = {
  nombre: 'API de Colores',
  version: '1.0',
  resumen: 'Le das un color y te devuelve HEX, RGB, HSL, HSV, CMYK, su nombre en español, contraste para textos, paletas armónicas y una muestra en SVG.',
  nota: 'Sin token: solo calcula, no guarda nada',
  repo: 'https://github.com/1101D/proyecto15',
  rutas: [
    { metodo: 'GET', ruta: '/color/:valor', titulo: 'Describir un color', descripcion: 'Acepta HEX sin # (008080 o 0a8), RGB separado por comas (0,128,128) o un nombre en español (verde azulado).', ejemplo: '/color/008080' },
    { metodo: 'GET', ruta: '/contraste', titulo: 'Contraste de texto', descripcion: 'Contraste WCAG entre fondo y texto, y si sirve para leer (AA ≥ 4.5, AAA ≥ 7).', ejemplo: '/contraste?fondo=008080&texto=FFFFFF' },
    { metodo: 'GET', ruta: '/paleta/:valor', titulo: 'Paleta armónica', descripcion: `Colores que combinan. ?tipo= ${tiposPaleta.join(', ')}. Sin tipo, entrega todas.`, ejemplo: '/paleta/008080?tipo=triada' },
    { metodo: 'GET', ruta: '/mezclar', titulo: 'Mezclar dos colores', descripcion: 'Mezcla a y b; ?proporcion=0.5 es mitad y mitad.', ejemplo: '/mezclar?a=FF0000&b=0000FF&proporcion=0.5' },
    { metodo: 'GET', ruta: '/aleatorio', titulo: 'Color al azar', descripcion: 'Un color cualquiera con toda su información.' },
    { metodo: 'GET', ruta: '/nombres', titulo: 'Nombres conocidos', descripcion: `Los ${Object.keys(NOMBRES).length} nombres en español que reconoce la API.` },
    { metodo: 'GET', ruta: '/muestra/:valor.svg', titulo: 'Muestra en imagen', descripcion: 'Una imagen SVG del color con su HEX y nombre. Sirve en un <img src="...">.', ejemplo: '/muestra/008080.svg' },
    { metodo: 'GET', ruta: '/salud', titulo: 'Estado del servicio', descripcion: 'Para saber si la API está en línea.' },
  ],
};

export function crearServidor() {
  const encendida = new Date().toISOString();
  return crearApi({
    nombre: 'colores',
    docs: aqui('./docs.html'),
    limitePorMinuto: 240,
    rutas: [
      ['GET', '/api.json', () => descripcion],
      ['GET', '/salud', () => ({ ok: true, servicio: descripcion.nombre, nombres: Object.keys(NOMBRES).length, encendida_desde: encendida })],
      ['GET', '/color/:valor', ({ params }) => ({ entrada: params.valor, ...describir(color(params.valor)) })],
      ['GET', '/contraste', ({ query }) => {
        const fondo = color(query.fondo, 'fondo'), texto = color(query.texto, 'texto');
        const ratio = contraste(fondo, texto);
        return {
          fondo: rgbAHex(fondo),
          texto: rgbAHex(texto),
          contraste: ratio,
          aprueba: { aa_texto_normal: ratio >= 4.5, aa_texto_grande: ratio >= 3, aaa_texto_normal: ratio >= 7, aaa_texto_grande: ratio >= 4.5 },
          veredicto: ratio >= 7 ? 'Excelente' : ratio >= 4.5 ? 'Se lee bien' : ratio >= 3 ? 'Solo para textos grandes' : 'Difícil de leer',
        };
      }],
      ['GET', '/paleta/:valor', ({ params, query }) => {
        const c = color(params.valor);
        if (query.tipo) {
          const colores = paleta(c, query.tipo);
          if (!colores) throw new ErrorApi(422, `Tipo de paleta desconocido. Usa: ${tiposPaleta.join(', ')}.`);
          return { base: rgbAHex(c), tipo: query.tipo, colores };
        }
        return { base: rgbAHex(c), paletas: Object.fromEntries(tiposPaleta.map((t) => [t, paleta(c, t)])) };
      }],
      ['GET', '/mezclar', ({ query }) => {
        const a = color(query.a, 'color a'), b = color(query.b, 'color b');
        const p = query.proporcion === undefined ? 0.5 : Number(query.proporcion);
        if (!Number.isFinite(p) || p < 0 || p > 1) throw new ErrorApi(422, 'La proporción debe estar entre 0 y 1.');
        return { a: rgbAHex(a), b: rgbAHex(b), proporcion: p, resultado: describir(mezclar(a, b, p)) };
      }],
      ['GET', '/aleatorio', () => describir({ r: randomInt(256), g: randomInt(256), b: randomInt(256) })],
      ['GET', '/nombres', () => ({ total: Object.keys(NOMBRES).length, nombres: Object.entries(NOMBRES).map(([nombre, hex]) => ({ nombre, hex })) })],
      ['GET', '/muestra/:valor', ({ params }) => ({
        tipo: 'image/svg+xml; charset=utf-8',
        crudo: muestraSvg(color(params.valor.replace(/\.svg$/i, ''))),
      })],
    ],
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  arrancar(crearServidor(), 3103, 'API de Colores');
}
