import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearServidor } from '../servidor.mjs';
import { leerColor, describir, contraste, paleta, hslARgb, rgbAHsl, mezclar, NOMBRES } from '../lib/colores.mjs';

const servidor = crearServidor();
let base;
before(() => new Promise((ok) => servidor.listen(0, '127.0.0.1', () => ok((base = `http://127.0.0.1:${servidor.address().port}`)))));
after(() => servidor.close());
const pedir = async (ruta) => {
  const r = await fetch(base + ruta);
  const tipo = r.headers.get('content-type') || '';
  return { estado: r.status, tipo, cuerpo: tipo.includes('json') ? await r.json() : await r.text() };
};

test('lee HEX, HEX corto, RGB y nombres', () => {
  assert.deepEqual(leerColor('#008080'), { r: 0, g: 128, b: 128 });
  assert.deepEqual(leerColor('0a8'), { r: 0, g: 170, b: 136 });
  assert.deepEqual(leerColor('rgb(0, 128, 128)'), { r: 0, g: 128, b: 128 });
  assert.deepEqual(leerColor('VERDE AZULADO'), { r: 0, g: 128, b: 128 });
  assert.deepEqual(leerColor('salmon'), leerColor('Salmón'));
  assert.equal(leerColor('300,0,0'), null);
  assert.equal(leerColor('zzz'), null);
});

test('mismos resultados que la app ColorFoto', () => {
  const rojo = describir({ r: 255, g: 0, b: 0 });
  assert.equal(rojo.css.hsl, 'hsl(0, 100%, 50%)');
  assert.equal(rojo.css.cmyk, 'cmyk(0%, 100%, 100%, 0%)');
  assert.equal(rojo.css.flutter, '0xFFFF0000');
  assert.equal(describir({ r: 70, g: 130, b: 180 }).css.hsv, 'hsv(207, 61%, 71%)');
  assert.equal(describir({ r: 0, g: 128, b: 128 }).nombre.nombre, 'Verde azulado');
  assert.equal(describir({ r: 0, g: 128, b: 128 }).nombre.exacto, true);
});

test('contraste WCAG', () => {
  assert.equal(contraste({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }), 21);
  assert.equal(contraste({ r: 0, g: 128, b: 128 }, { r: 0, g: 128, b: 128 }), 1);
});

test('HSL ida y vuelta, paletas y mezcla', () => {
  for (const hex of Object.values(NOMBRES)) {
    const c = leerColor(hex), { h, s, l } = rgbAHsl(c), vuelta = hslARgb(h, s, l);
    for (const k of ['r', 'g', 'b']) assert.ok(Math.abs(vuelta[k] - c[k]) <= 4, `${hex} ${k}`);
  }
  assert.deepEqual(paleta({ r: 255, g: 0, b: 0 }, 'complementaria'), ['#FF0000', '#00FFFF']);
  assert.deepEqual(paleta({ r: 255, g: 0, b: 0 }, 'triada'), ['#FF0000', '#00FF00', '#0000FF']);
  assert.equal(paleta({ r: 255, g: 0, b: 0 }, 'monocromatica').length, 6);
  assert.equal(paleta({ r: 1, g: 2, b: 3 }, 'inventada'), null);
  assert.deepEqual(mezclar({ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }), { r: 128, g: 0, b: 128 });
});

test('rutas de la API', async () => {
  const c = await pedir('/color/008080');
  assert.equal(c.estado, 200);
  assert.equal(c.cuerpo.hex, '#008080');
  assert.equal(c.cuerpo.texto_recomendado, '#FFFFFF');
  assert.equal((await pedir('/color/verde%20azulado')).cuerpo.hex, '#008080');
  assert.equal((await pedir('/color/no-es-color')).estado, 422);
  const k = await pedir('/contraste?fondo=FFFFFF&texto=000000');
  assert.equal(k.cuerpo.contraste, 21);
  assert.equal(k.cuerpo.aprueba.aaa_texto_normal, true);
  assert.equal((await pedir('/contraste?fondo=FFFFFF')).estado, 422);
  assert.equal((await pedir('/paleta/FF0000?tipo=triada')).cuerpo.colores.length, 3);
  assert.ok((await pedir('/paleta/FF0000')).cuerpo.paletas.monocromatica);
  assert.equal((await pedir('/paleta/FF0000?tipo=xx')).estado, 422);
  assert.equal((await pedir('/mezclar?a=FF0000&b=0000FF')).cuerpo.resultado.hex, '#800080');
  assert.equal((await pedir('/mezclar?a=FF0000&b=0000FF&proporcion=2')).estado, 422);
  assert.match((await pedir('/aleatorio')).cuerpo.hex, /^#[0-9A-F]{6}$/);
  assert.equal((await pedir('/nombres')).cuerpo.total, Object.keys(NOMBRES).length);
  const svg = await pedir('/muestra/008080.svg');
  assert.match(svg.tipo, /image\/svg\+xml/);
  assert.match(svg.cuerpo, /#008080/);
  assert.equal((await pedir('/color')).estado, 404);
});
