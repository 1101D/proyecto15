// Mini framework sin dependencias para APIs JSON con Node 18+.
// Rutas, CORS, límite de pedidos por IP, token para escribir y errores en español.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export class ErrorApi extends Error {
  constructor(estado, mensaje, detalle) {
    super(mensaje);
    this.estado = estado;
    this.detalle = detalle;
  }
}

/** Compara el token sin filtrar información por el tiempo de respuesta. */
function tokenValido(recibido, esperado) {
  if (!esperado || !recibido) return false;
  const a = Buffer.from(recibido), b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Exige "Authorization: Bearer <API_TOKEN>". */
export function exigirToken(req) {
  const cabecera = req.headers.authorization || '';
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7).trim() : '';
  if (!tokenValido(token, process.env.API_TOKEN)) {
    throw new ErrorApi(401, 'Falta el token o no es válido. Envía la cabecera Authorization: Bearer <token>.');
  }
}

function compilar(patron) {
  const nombres = [];
  const re = patron.replace(/:([a-zA-Z_]+)/g, (_, n) => (nombres.push(n), '([^/]+)'));
  return { re: new RegExp(`^${re}/?$`), nombres };
}

async function leerCuerpo(req, maximo = 64 * 1024) {
  let tamano = 0;
  const partes = [];
  for await (const parte of req) {
    tamano += parte.length;
    if (tamano > maximo) throw new ErrorApi(413, `El cuerpo supera el máximo de ${maximo / 1024} KB.`);
    partes.push(parte);
  }
  if (!tamano) return {};
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'));
  } catch {
    throw new ErrorApi(400, 'El cuerpo no es JSON válido.');
  }
}

/**
 * Crea el servidor.
 * rutas: [['GET', '/palabras/:id', async ({ params, query, body, req }) => resultado], ...]
 * Un resultado puede ser un objeto (se responde 200 JSON) o { estado, json } / { estado, tipo, crudo }.
 */
export function crearApi({ nombre, rutas, docs, limitePorMinuto = 120, limiteEscrituraPorMinuto = 20 }) {
  const tabla = rutas.map(([metodo, patron, fn]) => ({ metodo, ...compilar(patron), fn }));
  const origenes = (process.env.CORS_ORIGENES || '*').split(',').map((s) => s.trim()).filter(Boolean);
  const confiarProxy = process.env.DETRAS_DE_PROXY === '1';
  const contadores = new Map(); // ip → { ventana, lecturas, escrituras }

  setInterval(() => {
    const ahora = Date.now();
    for (const [ip, c] of contadores) if (ahora - c.ventana > 60_000) contadores.delete(ip);
  }, 60_000).unref();

  function ipDe(req) {
    if (confiarProxy) {
      const xff = req.headers['x-forwarded-for'];
      if (xff) return String(xff).split(',')[0].trim();
    }
    return req.socket.remoteAddress || '?';
  }

  function limitar(req, escritura) {
    const ip = ipDe(req), ahora = Date.now();
    let c = contadores.get(ip);
    if (!c || ahora - c.ventana > 60_000) contadores.set(ip, (c = { ventana: ahora, lecturas: 0, escrituras: 0 }));
    const usado = escritura ? ++c.escrituras : ++c.lecturas;
    const tope = escritura ? limiteEscrituraPorMinuto : limitePorMinuto;
    if (usado > tope) {
      throw new ErrorApi(429, `Demasiados pedidos: máximo ${tope} por minuto. Espera un momento.`, {
        reintentar_en_segundos: Math.ceil((c.ventana + 60_000 - ahora) / 1000),
      });
    }
  }

  function cors(req, res) {
    const origen = req.headers.origin;
    if (origenes.includes('*')) res.setHeader('Access-Control-Allow-Origin', '*');
    else if (origen && origenes.includes(origen)) {
      res.setHeader('Access-Control-Allow-Origin', origen);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  function responder(res, estado, json, inicio) {
    res.writeHead(estado, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Tiempo-Respuesta-ms': String(Date.now() - inicio),
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(json, null, 2));
  }

  return http.createServer(async (req, res) => {
    const inicio = Date.now();
    cors(req, res);
    try {
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      const url = new URL(req.url, 'http://local');
      const ruta = decodeURI(url.pathname);

      if (req.method === 'GET' && (ruta === '/' || ruta === '/docs') && docs) {
        const html = await readFile(docs, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      let metodoEquivocado = false;
      for (const r of tabla) {
        const m = r.re.exec(ruta);
        if (!m) continue;
        if (r.metodo !== req.method) {
          metodoEquivocado = true;
          continue;
        }
        const escritura = req.method !== 'GET';
        limitar(req, escritura);
        const params = Object.fromEntries(r.nombres.map((n, i) => [n, m[i + 1]]));
        const query = Object.fromEntries(url.searchParams);
        const body = escritura ? await leerCuerpo(req) : {};
        const resultado = await r.fn({ params, query, body, req });
        if (resultado && resultado.crudo !== undefined) {
          res.writeHead(resultado.estado || 200, { 'Content-Type': resultado.tipo || 'text/plain; charset=utf-8' });
          return res.end(resultado.crudo);
        }
        if (resultado && resultado.json !== undefined) return responder(res, resultado.estado || 200, resultado.json, inicio);
        return responder(res, 200, resultado ?? { ok: true }, inicio);
      }
      if (metodoEquivocado) throw new ErrorApi(405, `El método ${req.method} no está permitido en ${ruta}.`);
      throw new ErrorApi(404, `No existe la ruta ${ruta}. Mira la documentación en /`);
    } catch (e) {
      if (e instanceof ErrorApi) {
        return responder(res, e.estado, { error: e.message, ...(e.detalle ? { detalle: e.detalle } : {}) }, inicio);
      }
      console.error(`[${nombre}]`, e);
      return responder(res, 500, { error: 'Error interno del servidor.' }, inicio);
    }
  });
}

/** Arranca en PUERTO (o el indicado) y cierra ordenado con Ctrl+C / systemctl stop. */
export function arrancar(servidor, puertoPorDefecto, nombre) {
  const puerto = Number(process.env.PUERTO || puertoPorDefecto);
  const host = process.env.HOST || '127.0.0.1';
  servidor.listen(puerto, host, () => console.log(`${nombre} escuchando en http://${host}:${puerto}`));
  const cerrar = () => servidor.close(() => process.exit(0));
  process.on('SIGINT', cerrar);
  process.on('SIGTERM', cerrar);
}
