// Panel · inteligencia: reglas de canasta, misiones de compra e ideas del agente.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar, porId, REGLAS, HISTORIAL } from '../../ui/estado.js';
import { ideasAgente } from '../../lib/ideas.js';
import { MOMENTOS } from '../../lib/demo-datos.js';

const de10 = c => Math.max(1, Math.round(c * 10));

export function pintarInteligencia(e, cat) {
  const m = porId(cat);
  const nom = id => esc(m[id]?.nombre || id);
  $('#baseIA').textContent = `Aprendido de ${HISTORIAL.length.toLocaleString('es-AR')} pedidos de ejemplo. En producción se recalcula solo cada noche con los pedidos reales.`;

  const hechas = new Set(e.ideasHechas || []);
  const ideas = ideasAgente(REGLAS, cat);
  $('#ideas').innerHTML = ideas.map(i => {
    const clave = i.tipo + ':' + (i.id || i.ids.join('+'));
    const hecho = hechas.has(clave);
    const boton = (txt) => hecho ? '<span class="hecho">✔ Hecho</span>' : `<button class="btn btn-primario chico" type="button" data-idea="${esc(clave)}">${txt}</button>`;
    if (i.tipo === 'reactivar') return `<article class="tarjeta idea"><span class="ic">⚠️</span><div><b class="t">Reactivá ${nom(i.id)}</b><p>Está desactivado y ${de10(i.confianza)} de cada 10 que llevan ${nom(i.porque)} también lo llevan. Se están perdiendo ventas.</p>${boton('Activar ahora')}</div></article>`;
    if (i.tipo === 'combo') return `<article class="tarjeta idea"><span class="ic">🎁</span><div><b class="t">Combo ${nom(i.ids[0])} + ${nom(i.ids[1])}</b><p>Se llevan juntos ${i.lift.toFixed(1)} veces más que lo normal. Un 10 % en el segundo empuja el ticket.</p>${boton('Publicar combo')}</div></article>`;
    return `<article class="tarjeta idea"><span class="ic">🧭</span><div><b class="t">Exhibí ${nom(i.junto)} al lado de ${nom(i.id)}</b><p>${nom(i.id)} está en oferta y ${de10(i.confianza)} de cada 10 que la llevan suman ${nom(i.junto)}.</p>${boton('Anotar para el repositor')}</div></article>`;
  }).join('');

  const top = REGLAS.filter(r => r.veces >= 40 && r.lift > 1.4).slice(0, 12);
  $('#reglas').innerHTML = top.map(r => `<div class="regla"><span>${m[r.si]?.emoji || ''} ${nom(r.si)} → ${m[r.entonces]?.emoji || ''} ${nom(r.entonces)}</span><span><b>${de10(r.confianza)}/10</b> · <span class="x">×${r.lift.toFixed(1)}</span></span><div class="barra" aria-hidden="true"><i style="width:${Math.round(r.confianza * 100)}%"></i></div></div>`).join('');

  $('#misiones').innerHTML = MOMENTOS.map(mo => {
    const set = new Set(mo.ids);
    const n = HISTORIAL.filter(p => p.items.filter(i => set.has(i)).length >= 2).length;
    return `<div class="tarjeta mision"><span class="em" aria-hidden="true">${mo.emoji}</span> <b>${mo.titulo.replace('Para ', '').replace(/^\w/, c => c.toUpperCase())}</b><p>${Math.round(n / HISTORIAL.length * 100)} % de los pedidos</p></div>`;
  }).join('');
}

export function eventosInteligencia(cat, repintar) {
  $('#ideas').addEventListener('click', ev => {
    const b = ev.target.closest('[data-idea]');
    if (!b) return;
    const clave = b.dataset.idea;
    const [tipo, ref] = clave.split(':');
    cambiar(e => {
      e.ideasHechas = [...(e.ideasHechas || []), clave];
      if (tipo === 'reactivar') e.cambios[ref] = { ...e.cambios[ref], activo: true };
      if (tipo === 'combo') {
        const [a, bId] = ref.split('+');
        const p = cat().find(x => x.id === bId);
        const pa = cat().find(x => x.id === a);
        e.cambios[bId] = { ...e.cambios[bId], oferta: { precio: Math.round(p.precio * 0.9 / 10) * 10, etiqueta: `Combo con ${pa.nombre.split(' ')[0]}` } };
      }
    });
    toast(tipo === 'reactivar' ? 'Activado: ya se ve en la tienda' : tipo === 'combo' ? 'Combo publicado en la tienda y las TVs' : 'Anotado para el repositor');
    repintar();
  });
}
