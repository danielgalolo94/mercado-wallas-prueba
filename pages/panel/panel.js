// Panel del comercio: navegación y repintado en vivo.
import { medir } from '../../ui/medir.js';
import { $, toast } from '../../ui/dom.js';
import { iniciarTema } from '../../ui/tema.js';
import { leer, catalogo, escuchar, reiniciar } from '../../ui/estado.js';
import { NUBE } from '../../ui/modo.js';
import { salir } from '../../ui/nube.js';
import { pintarPedidos, eventosPedidos } from './pedidos.js';
import { pintarProductos, eventosProductos } from './productos.js';
import { pintarPantallas, eventosPantallas } from './pantallas.js';
import { pintarInteligencia, eventosInteligencia } from './inteligencia.js';
import { pintarRentabilidad, eventosRentabilidad } from './rentabilidad.js';
import { pintarConfiguracion, eventosConfiguracion } from './configuracion.js';
import { eventosImportar } from './importar.js';
import { pintarRedes, eventosRedes } from './redes.js';
import { pintarPremios, eventosPremios } from './premios.js';
import { pintarVentas, eventosVentas } from './ventas.js';

iniciarTema($('#tema'));

function repintar({ productos = true } = {}) {
  const e = leer();
  const cat = catalogo(e);
  pintarPedidos(e, cat);
  if (productos && !$('#tablaProd').contains(document.activeElement)) pintarProductos(cat);
  pintarInteligencia(e, cat);
  pintarRentabilidad(e, cat);
  pintarConfiguracion(e, cat);
  pintarRedes(e, cat);
  pintarPremios(e, cat);
  pintarVentas(e, cat);
  if ($('#pantallas').childElementCount === 0) pintarPantallas(e);
}

function ir(sec) {
  medir('panel_seccion', { seccion: sec });
  document.querySelectorAll('.menu [data-sec]').forEach(b => {
    if (b.dataset.sec === sec) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== 'sec-' + sec; });
  $(`.menu [data-sec="${sec}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  history.replaceState(null, '', '#' + sec);
  scrollTo(0, 0);
}

document.querySelector('.menu').addEventListener('click', ev => {
  const b = ev.target.closest('[data-sec]');
  if (b) ir(b.dataset.sec);
});
if (NUBE) $('#reiniciar').textContent = 'Salir';
$('#reiniciar').addEventListener('click', async () => {
  if (NUBE) { if (!await salir().catch(() => false)) toast('Todavía hay cambios sin subir. Esperá a tener conexión.'); return; }
  reiniciar(); localStorage.removeItem('wallace-carrito'); $('#pantallas').innerHTML = ''; repintar(); toast('Demo reiniciada');
});

eventosPedidos(repintar);
eventosProductos(() => catalogo(), repintar);
eventosPantallas();
eventosInteligencia(() => catalogo(), repintar);
eventosRentabilidad(() => catalogo(), repintar);
eventosConfiguracion(() => catalogo());
eventosImportar(() => catalogo(), repintar);
eventosRedes(repintar);
eventosPremios(() => catalogo(), repintar);
eventosVentas(() => catalogo());

let previos = leer().pedidos.length;
escuchar(e => {
  if (e.pedidos.length > previos) toast(`🔔 Entró el pedido #${e.pedidos[0].numero} de ${e.pedidos[0].nombre}`);
  previos = e.pedidos.length;
  repintar();
});

const inicial = location.hash.slice(1);
ir(['pedidos', 'productos', 'premios', 'pantallas', 'inteligencia', 'redes', 'ventas', 'configuracion'].includes(inicial) ? inicial : 'pedidos');
repintar();
