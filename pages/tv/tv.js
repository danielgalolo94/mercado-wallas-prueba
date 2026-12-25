// Pantalla de TV: rota las diapositivas y se rearma en vivo cuando el panel cambia algo.
import { esc } from '../../ui/dom.js';
import { leer, catalogo, escuchar, POPULARIDAD } from '../../ui/estado.js';
import { destacadosTV } from '../../lib/rentabilidad.js';
import { foto } from '../../ui/foto.js';
import { diapositivasTV } from '../../lib/catalogo.js';
import { pesos, precioFinal } from '../../lib/pedido.js';

const params = new URLSearchParams(location.search);
const n = params.get('pantalla') || '1';
if (params.has('vista')) document.body.classList.add('vista');

let diapos = [];
let i = 0;
let timer;
let huella = '';
let auto = false;

const qr = () => '<img class="qr-img" src="img/qr-tienda.svg" alt="Código QR para abrir la tienda" width="300" height="300">';

function render() {
  const d = diapos[i % diapos.length];
  const esc_ = document.getElementById('escena');
  if (d.tipo === 'whatsapp') {
    esc_.innerHTML = `<div class="cartel">${qr()}<div><h2>Pedí desde<br>la playa.</h2><p>Escaneá, elegí a qué hora pasás y retiralo armado, sin hacer fila.</p><small>QR de ejemplo</small></div></div>`;
  } else if (d.tipo === 'vacia') {
    esc_.innerHTML = '<div class="vacia">Muy pronto, nuevas ofertas 🛒</div>';
  } else {
    esc_.innerHTML = `<div class="diapo" style="--n:${d.productos.length}">${d.productos.map(p => `
      <div class="item">
        ${p.oferta ? `<span class="etq">${esc(p.oferta.etiqueta || 'OFERTA')}</span>` : ''}${auto && !p.oferta ? '<span class="sello">Recomendado</span>' : ''}
        ${foto(p, 'em')}
        <div><div class="nom">${esc(p.nombre)}</div>
        ${p.oferta ? `<div class="antes">${pesos(p.precio)}</div>` : ''}
        <div class="ahora">${pesos(precioFinal(p))}</div>${p.porKg ? '<div class="kg">el kg</div>' : ''}</div>
      </div>`).join('')}</div>`;
  }
  document.getElementById('puntos').innerHTML = diapos.map((_, k) => `<i class="${k === i % diapos.length ? 'on' : ''}"></i>`).join('');
}

function cargar() {
  const e = leer();
  const cfg = e.tv[n] || e.tv[1];
  document.getElementById('titulo').textContent = cfg.titulo || 'Ofertas';
  const cat = catalogo(e);
  auto = cfg.muestra === 'auto';
  const nuevas = diapositivasTV(cat, { ...cfg, porDiapositiva: 4, destacados: auto ? destacadosTV(cat, POPULARIDAD, 8) : [] });
  const h = JSON.stringify([nuevas, cfg.segundos]);
  if (h === huella) return;
  huella = h;
  diapos = nuevas;
  if (i >= diapos.length) i = 0;
  render();
  clearInterval(timer);
  timer = setInterval(() => { i = (i + 1) % diapos.length; render(); }, (cfg.segundos || 8) * 1000);
}

const reloj = () => { document.getElementById('reloj').textContent = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); };
setInterval(reloj, 10000); reloj();

document.getElementById('completa').addEventListener('click', () => document.documentElement.requestFullscreen?.());
escuchar(cargar);
cargar();
