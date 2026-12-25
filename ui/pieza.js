// Dibuja una pieza para redes en un canvas: foto de la playa que se mueve, cartulinas de oferta y logo.
// Sirve para la vista previa, para bajar la imagen (PNG) y para grabar la portada en video (WebM).
import { pesos } from '../lib/pedido.js';

export const MEDIDAS = { post: [1080, 1350], historia: [1080, 1920], portada: [1080, 1920] };
const cargar = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
let recursos = null;
async function listos() {
  if (!recursos) recursos = Promise.all([
    cargar('img/gesell/villa-gesell-playa-01.jpg'), cargar('img/logo-wallas.png'),
    document.fonts.load('900 80px Archivo'), document.fonts.load('400 80px "Permanent Marker"'),
  ]);
  const [foto, logo] = await recursos;
  return { foto, logo };
}
const fotoDe = id => cargar(`img/productos/${id}.webp`).catch(() => null);

/** t de 0 a 1: avance de la animación (0 = quieto, para la imagen fija). */
function dibujar(ctx, W, H, { foto, logo, fotos }, promos, t) {
  // Foto de fondo con zoom y paneo lento
  const esc = Math.max(W / foto.width, H / foto.height) * (1.12 + 0.1 * t), fw = foto.width * esc, fh = foto.height * esc;
  ctx.drawImage(foto, (W - fw) / 2 - W * 0.05 * (t - 0.5), (H - fh) / 2, fw, fh);
  ctx.fillStyle = 'rgba(8,47,107,.38)'; ctx.fillRect(0, 0, W, H);
  // Banda azul arriba con el titular
  ctx.fillStyle = '#0B4CA3'; ctx.fillRect(0, 0, W, H * 0.2);
  ctx.drawImage(logo, W * 0.06, H * 0.035, H * 0.13, H * 0.13);
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'top'; ctx.font = `900 ${Math.round(W * 0.085)}px Archivo`;
  ctx.fillText('Ofertas de hoy', W * 0.06 + H * 0.15, H * 0.05);
  ctx.font = `600 ${Math.round(W * 0.034)}px Archivo`; ctx.fillText('Pedí desde la playa, retirá sin fila', W * 0.06 + H * 0.15, H * 0.05 + W * 0.1);
  // Cartulinas: entran de a una
  const n = promos.length, alto = (H * 0.66) / Math.max(n, 2), base = H * 0.24;
  promos.forEach((p, i) => {
    const k = Math.min(1, Math.max(0, (t * (n + 1)) - i)), entra = t === 0 ? 1 : 1 - Math.pow(1 - k, 3);
    const y = base + i * alto + (1 - entra) * H * 0.08, x = W * 0.07, w = W * 0.86, h = alto * 0.88;
    ctx.save(); ctx.globalAlpha = entra; ctx.translate(x + w / 2, y + h / 2); ctx.rotate((i % 2 ? 1.2 : -1.4) * Math.PI / 180);
    ctx.fillStyle = '#FFE600'; ctx.fillRect(-w / 2, -h / 2, w, h);
    const img = fotos[p.id], lado = Math.min(h * 0.8, w * 0.3);
    if (img) ctx.drawImage(img, -w / 2 + h * 0.1, -lado / 2, lado, lado);
    const tx = -w / 2 + (img ? lado + h * 0.2 : h * 0.15);
    ctx.fillStyle = '#1A1A1A'; ctx.font = `800 ${Math.round(Math.min(h * 0.17, W * 0.045))}px Archivo`;
    ctx.fillText(p.nombre.length > 26 ? p.nombre.slice(0, 25) + '…' : p.nombre, tx, -h * 0.36);
    ctx.fillStyle = '#D7141A'; ctx.font = `400 ${Math.round(Math.min(h * 0.36, W * 0.1))}px "Permanent Marker"`;
    ctx.fillText(pesos(p.oferta.precio), tx, -h * 0.14);
    ctx.fillStyle = '#3E4F69'; ctx.font = `600 ${Math.round(Math.min(h * 0.13, W * 0.032))}px Archivo`;
    ctx.fillText(`antes ${pesos(p.precio)}${p.oferta.etiqueta ? ' · ' + p.oferta.etiqueta : ''}`, tx, h * 0.24);
    ctx.restore();
  });
  // Pie
  ctx.fillStyle = '#082F6B'; ctx.fillRect(0, H * 0.93, W, H * 0.07);
  ctx.fillStyle = '#fff'; ctx.font = `600 ${Math.round(W * 0.03)}px Archivo`; ctx.textBaseline = 'middle';
  ctx.fillText('Av. 3 y Paseo 144 · Villa Gesell · precios de ejemplo', W * 0.06, H * 0.965);
}

export async function prepararPieza(canvas, formato, promos) {
  const [W, H] = MEDIDAS[formato]; canvas.width = W; canvas.height = H;
  const r = await listos();
  const fotos = Object.fromEntries(await Promise.all(promos.map(async p => [p.id, await fotoDe(p.id)])));
  const ctx = canvas.getContext('2d');
  const pintar = t => dibujar(ctx, W, H, { ...r, fotos }, promos.slice(0, 4), t);
  pintar(formato === 'portada' ? 1 : 0);
  return pintar;
}

/** Animación en loop para la vista previa de la portada. Devuelve la función para frenarla. */
export function animar(pintar, ms = 6000) {
  let id, t0 = performance.now();
  const paso = ahora => { pintar(((ahora - t0) % ms) / ms); id = requestAnimationFrame(paso); };
  id = requestAnimationFrame(paso);
  return () => cancelAnimationFrame(id);
}

/** Graba la portada animada como video WebM (6 s). */
export function grabarVideo(canvas, pintar, ms = 6000) {
  return new Promise(ok => {
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' }), partes = [];
    rec.ondataavailable = e => partes.push(e.data);
    rec.onstop = () => ok(new Blob(partes, { type: 'video/webm' }));
    const t0 = performance.now();
    const paso = ahora => { const t = (ahora - t0) / ms; pintar(Math.min(t, 1)); if (t < 1.15) requestAnimationFrame(paso); else rec.stop(); };
    rec.start(); requestAnimationFrame(paso);
  });
}
