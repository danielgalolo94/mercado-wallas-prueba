// Portada: el ticket con un pedido de prueba armado con la misma lógica de la tienda.
import { iniciarTema } from '../../ui/tema.js';
import { esc } from '../../ui/dom.js';
import { CATALOGO, KITS } from '../../lib/demo-datos.js';
import { pesos, precioFinal, totales, mensajePedido, mensajeListo } from '../../lib/pedido.js';
import { franjasDelDia, HORARIO_WALLAS } from '../../lib/horario.js';
import { CONFIG_EJEMPLO, cobro } from '../../lib/config.js';
import { HAY_FOTOS } from '../../ui/foto.js';

iniciarTema(document.getElementById('tema'));
const $ = s => document.querySelector(s);
const mapa = Object.fromEntries(CATALOGO.map(p => [p.id, p]));
const cfg = CONFIG_EJEMPLO;
const NUMERO = 1043;
const lineasDe = kit => kit.ids.filter(id => mapa[id]?.activo).map(id => ({ id, cant: 1 }));

// 1. Pedido de prueba en el ticket
$('#kitsPortada').innerHTML = KITS.map((k, i) => {
  const t = totales(lineasDe(k), mapa).total;
  return `<label class="kit-op"><input type="radio" name="kit" value="${k.id}"${i === 2 ? ' checked' : ''}><span><b>${esc(k.titulo)}</b><small>${pesos(t)}</small></span></label>`;
}).join('');
// Un lunes de enero a las 11:40, en la sombrilla: el súper corta de 14 a 17 h.
$('#franjaPortada').innerHTML = franjasDelDia(new Date(2027, 0, 4, 11, 40), HORARIO_WALLAS).map(f => `<option>${f.texto}</option>`).join('');
$('#franjaPortada').selectedIndex = 3;

function comanda() {
  const kit = KITS.find(k => k.id === new FormData($('#armar')).get('kit'));
  const lineas = lineasDe(kit);
  const t = totales(lineas, mapa);
  const c = cobro(t.total, 'efectivo', cfg.descuentoEfectivo);
  $('#comanda').innerHTML = `
    <ul class="renglones">${lineas.map(l => `<li><span>1 × ${esc(mapa[l.id].nombre)}</span><span>${pesos(precioFinal(mapa[l.id]))}</span></li>`).join('')}</ul>
    <p class="renglon-sub"><span>Subtotal</span><span>${pesos(c.subtotal)}</span></p>
    <p class="renglon-sub"><span>Pagando en efectivo, ${cfg.descuentoEfectivo} % menos</span><span>−${pesos(c.descuento)}</span></p>
    <p class="renglon-total"><span>Total</span><span>${pesos(c.total)}</span></p>
    <div class="retiro"><span>Tu número de retiro</span><b>#${NUMERO}</b><small>${esc($('#franjaPortada').value)} · sin fila</small></div>`;
}
$('#armar').addEventListener('change', comanda);
comanda();

// 2. Tiras: mensajes reales que arma el sistema
const kitDesayuno = KITS.find(k => k.id === 'desayuno');
const base = { numero: NUMERO, nombre: 'Sofía', lineas: lineasDe(kitDesayuno), entrega: 'retiro', franja: 'De 18 a 19 h', reemplazo: 'similar' };
const primerDia = KITS[0];
const tiras = [
  ['El pedido, en efectivo', mensajePedido({ ...base, pago: 'efectivo' }, mapa, cfg)],
  ['El aviso', mensajeListo(base, cfg)],
  ['Por transferencia', mensajePedido({ ...base, numero: NUMERO + 1, nombre: 'Martín', pago: 'transferencia', lineas: [{ id: 'asado', cant: 2 }, { id: 'carbon', cant: 1 }, { id: 'vino', cant: 1 }] }, mapa, cfg)],
  ['La sugerencia', 'Llevás leche.\n¿Te sumamos el desayuno?\n\n+ Café molido 500 g\n+ Medialunas x 6\n+ Manteca 200 g\n\nLo que suelen llevar juntos los clientes del súper.'],
  [primerDia.titulo, primerDia.ids.map(id => '· ' + mapa[id].nombre).join('\n') + '\n\nUn toque y está en el pedido.'],
  ['Retiro', `#${NUMERO}\nSofía\nDe 18 a 19 h\n\nArmado y embolsado.\nPasa, dice su número y se va.`],
];
$('#tiras').innerHTML = tiras.map(([t, txt]) => `<div class="tira"><b>${esc(t)}</b><span class="tira-raya">- - - - - - - - - - - -</span><pre>${esc(txt.replace(/\*/g, ''))}</pre></div>`).join('');

// 3. Carta: pedidos armados y ofertas
const ofertas = CATALOGO.filter(p => p.activo && p.oferta && p.oferta.precio < p.precio);
$('#carta').innerHTML = `
  <div class="grupo"><h3>Armados para las vacaciones</h3>${KITS.map(k => `<div class="item"><span><b>${esc(k.titulo)}</b><small>${esc(k.detalle)}</small></span><span class="precio">${pesos(totales(lineasDe(k), mapa).total)}</span></div>`).join('')}</div>
  <div class="grupo"><h3>Ofertas de la semana</h3>${ofertas.map(p => `<div class="item">${HAY_FOTOS.has(p.id) ? `<img src="img/productos/${p.id}.webp" width="56" height="56" alt="" loading="lazy">` : ''}<span><b>${esc(p.nombre)}</b><small>${esc(p.oferta.etiqueta || 'Oferta')} · antes ${pesos(p.precio)}</small></span><span class="precio cartel">${pesos(p.oferta.precio)}</span></div>`).join('')}</div>`;

// 4. Recorrido: flechas y barra de avance
const fila = $('#momentos');
const paso = () => fila.firstElementChild.getBoundingClientRect().width + 32;
$('#atras').addEventListener('click', () => fila.scrollBy({ left: -paso(), behavior: 'smooth' }));
$('#adelante').addEventListener('click', () => fila.scrollBy({ left: paso(), behavior: 'smooth' }));
const avance = () => { const max = fila.scrollWidth - fila.clientWidth; $('#avance').style.transform = `scaleX(${max > 0 ? Math.max(.08, fila.scrollLeft / max) : 1})`; };
fila.addEventListener('scroll', avance, { passive: true }); avance();

// 5. Entradas: cada sección entra por partes, una sola vez
document.documentElement.classList.add('js');
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { threshold: 0.12 });
document.querySelectorAll('main > section').forEach(s => io.observe(s));
