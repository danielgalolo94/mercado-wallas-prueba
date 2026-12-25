// Panel · Redes: el gestor de CM. Arma la pieza con las promos, el texto y la cola para aprobar.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar, leer } from '../../ui/estado.js';
import { ofertas } from '../../lib/catalogo.js';
import { textoPublicacion, horariosSugeridos, nuevaPieza, avanzar } from '../../lib/redes.js';
import { HORARIO_WALLAS } from '../../lib/horario.js';
import { prepararPieza, animar, grabarVideo, MEDIDAS } from '../../ui/pieza.js';

let cat = [], frenar = null, pintarActual = null, textoTocado = false, firma = '';
const NOMBRE_ESTADO = { borrador: 'Borrador', aprobada: 'Aprobada', programada: 'Programada', publicada: 'Publicada (demo)' };
const elegidas = () => [...document.querySelectorAll('#redesPromos input:checked')].map(i => cat.find(p => p.id === i.value)).filter(Boolean);
const formato = () => $('#formRedes').elements.formato.value;
const redes = () => [...document.querySelectorAll('#formRedes input[name="red"]:checked')].map(i => i.value);

async function vista() {
  const promos = elegidas();
  frenar?.(); frenar = null;
  const [W, H] = MEDIDAS[formato()];
  $('#redesMarco').style.aspectRatio = `${W} / ${H}`;
  $('#redesMedida').textContent = { portada: 'Portada con movimiento · 1080 × 1920 · 6 s (historia o reel)', historia: 'Historia · 1080 × 1920', post: 'Post · 1080 × 1350' }[formato()];
  if (!promos.length) { pintarActual = null; const c = $('#redesCanvas').getContext('2d'); c.fillStyle = '#EEF2F7'; c.fillRect(0, 0, W, H); return; }
  pintarActual = await prepararPieza($('#redesCanvas'), formato(), promos);
  if (formato() === 'portada' && !matchMedia('(prefers-reduced-motion: reduce)').matches) frenar = animar(pintarActual);
}

function texto() {
  if (textoTocado) return;
  const promos = elegidas(), red = redes()[0] || 'instagram';
  $('#redesTexto').value = promos.length ? textoPublicacion(promos, leer().config, red) : '';
}

function pintarCola(e) {
  const cola = e.redes || [];
  $('#redesCola').innerHTML = cola.length ? cola.map(p => {
    const nombres = p.promos.map(id => cat.find(x => x.id === id)?.nombre || id).join(', ');
    const acc = p.estado === 'borrador' ? `<button class="btn chico btn-primario" data-acc="aprobar" data-id="${p.id}">Aprobar</button>`
      : p.estado === 'aprobada' ? `<button class="btn chico btn-primario" data-acc="programar" data-id="${p.id}">Programar ${esc(sugerida().texto)}</button>`
      : p.estado === 'programada' ? `<button class="btn chico" data-acc="publicar" data-id="${p.id}">Publicar ahora (demo)</button>` : '';
    return `<li class="pz est-${p.estado}"><div><b>${esc({ portada: 'Portada con movimiento', historia: 'Historia', post: 'Post' }[p.formato])}</b> · ${esc(p.redes.map(r => r === 'instagram' ? 'Instagram' : 'Facebook').join(' y '))}<small>${esc(nombres)}</small>${p.cuando ? `<small>${esc(new Date(p.cuando).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</small>` : ''}</div><span class="pill">${NOMBRE_ESTADO[p.estado]}</span>${acc}</li>`;
  }).join('') : '<li class="muted">Todavía no hay piezas. Elegí promos y mandalas a la cola.</li>';
}

// Próximo horario sugerido (hoy o los próximos días), dentro del horario del súper
function proximos(n = 4) {
  const turnos = leer().config.turnos || HORARIO_WALLAS, out = [], ahora = new Date();
  for (let d = 0; out.length < n && d < 7; d++) {
    const dia = new Date(ahora); dia.setDate(dia.getDate() + d);
    for (const h of horariosSugeridos(dia, turnos)) {
      const [hh, mm] = h.hora.split(':').map(Number), f = new Date(dia); f.setHours(hh, mm, 0, 0);
      if (f > ahora && out.length < n) out.push({ fecha: f, motivo: h.motivo, texto: f.toLocaleString('es-AR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) });
    }
  }
  return out;
}
const sugerida = () => proximos(1)[0];
const isoLocal = f => new Date(f.getTime() - f.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

export function pintarRedes(e, catalogo) {
  cat = catalogo;
  const of = ofertas(catalogo), f = of.map(p => p.id).join();
  if (f !== firma) {
    firma = f;
    const antes = new Set(elegidas().map(p => p.id));
    $('#redesPromos').innerHTML = of.map((p, i) => `<label class="promo-op"><input type="checkbox" value="${p.id}" ${(antes.size ? antes.has(p.id) : i < 3) ? 'checked' : ''}><img src="img/productos/${p.id}.webp" alt="" width="40" height="40" onerror="this.remove()"><span>${esc(p.nombre)}</span></label>`).join('') || '<p class="muted">No hay ofertas activas: marcá alguna en Productos.</p>';
    texto(); vista();
  }
  $('#redesHoras').innerHTML = proximos().map(h => `<li><b>${esc(h.texto)}</b> <span class="muted">${esc(h.motivo)}</span></li>`).join('');
  pintarCola(e);
}

export function eventosRedes(repintar) {
  const f = $('#formRedes');
  f.addEventListener('change', ev => {
    if (ev.target.closest('#redesPromos') && elegidas().length > 4) { ev.target.checked = false; toast('Hasta 4 promos por pieza'); return; }
    if (ev.target.name !== 'formato') textoTocado = false;
    texto(); vista();
  });
  $('#redesTexto').addEventListener('input', () => { textoTocado = true; });
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    try {
      const pz = { ...nuevaPieza({ promos: elegidas().map(p => p.id), formato: formato(), redes: redes() }), texto: $('#redesTexto').value };
      $('#redesError').textContent = '';
      cambiar(e => { e.redes = [pz, ...(e.redes || [])]; });
      toast('Pieza en la cola: falta aprobarla'); repintar();
    } catch (err) { $('#redesError').textContent = err.message; }
  });
  $('#redesCopiar').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#redesTexto').value); toast('Texto copiado'); } catch { $('#redesTexto').select(); toast('Seleccioné el texto: copialo con Ctrl+C'); }
  });
  const bajar = (blob, nombre) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('#redesBajar').addEventListener('click', () => {
    if (!pintarActual) return toast('Elegí al menos una promo');
    frenar?.(); pintarActual(formato() === 'portada' ? 1 : 0);
    $('#redesCanvas').toBlob(b => { bajar(b, `wallas-${formato()}.png`); vista(); }, 'image/png');
  });
  $('#redesVideo').addEventListener('click', async () => {
    if (!pintarActual) return toast('Elegí al menos una promo');
    if (!('MediaRecorder' in window)) return toast('Este navegador no graba video');
    frenar?.(); toast('Grabando 6 segundos…');
    const b = await grabarVideo($('#redesCanvas'), pintarActual);
    bajar(b, 'wallas-portada.webm'); vista();
  });
  $('#redesCola').addEventListener('click', ev => {
    const b = ev.target.closest('[data-acc]'); if (!b) return;
    cambiar(e => {
      e.redes = (e.redes || []).map(p => {
        if (p.id !== b.dataset.id) return p;
        if (b.dataset.acc === 'aprobar') return avanzar(p, 'aprobada');
        if (b.dataset.acc === 'programar') return avanzar(p, 'programada', { cuando: isoLocal(sugerida().fecha) });
        return avanzar(p, 'publicada');
      });
    });
    repintar(); toast({ aprobar: 'Aprobada', programar: 'Programada', publicar: 'Publicada (en la demo no sale a las redes)' }[b.dataset.acc]);
  });
}
