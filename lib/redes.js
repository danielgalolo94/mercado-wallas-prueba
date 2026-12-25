// Gestor de redes (CM): textos de publicación, horarios sugeridos y estados de cada pieza. Lógica pura.
import { pesos } from './pedido.js';
import { turnosDel } from './horario.js';

export const ESTADOS = ['borrador', 'aprobada', 'programada', 'publicada'];
export const FORMATOS = ['post', 'historia', 'portada'];
const REDES = ['instagram', 'facebook'];
const DIRECCION = 'Av. 3 y Paseo 144, Villa Gesell';

/** Texto listo para pegar: promos con precio, cómo pedir, horario y dirección. */
export function textoPublicacion(promos, cfg = {}, red = 'instagram', { enlace = '' } = {}) {
  if (!promos.length) throw new Error('Elegí al menos una promo');
  const lineas = promos.map(p => `• ${p.nombre}: ${pesos(p.oferta.precio)} (antes ${pesos(p.precio)})`);
  const pedir = red === 'instagram'
    ? 'Pedí desde la playa: link en la bio. Elegís a qué hora pasás y lo retirás armado, sin fila.'
    : `Pedí desde la playa${enlace ? `: ${enlace}` : ''}. Elegís a qué hora pasás y lo retirás armado, sin fila.`;
  const tags = red === 'instagram' ? '\n\n#VillaGesell #Gesell #MercadoWallas #ofertas #verano' : '';
  return [`Ofertas de hoy en Mercado Wallas`, '', ...lineas, '', pedir, cfg.horario ? `Horario: ${cfg.horario}.` : '', `${DIRECCION}.`]
    .filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim() + tags;
}

/** Cuándo publicar: antes de ir a la playa (9:00) y a la vuelta (18:30), sólo si el súper está abierto. */
export function horariosSugeridos(dia, horario) {
  const turnos = turnosDel(dia, horario);
  const abierto = h => turnos.some(([a, b]) => h >= a && h < b);
  return [{ hora: '09:00', h: 9, motivo: 'Antes de bajar a la playa' }, { hora: '18:30', h: 18.5, motivo: 'A la vuelta de la playa' }]
    .filter(x => abierto(x.h)).map(({ hora, motivo }) => ({ hora, motivo }));
}

let n = 0;
export function nuevaPieza({ promos, formato, redes }) {
  if (!promos?.length) throw new Error('Elegí al menos una promo');
  if (!FORMATOS.includes(formato)) throw new Error('Ese formato no existe');
  if (!redes?.length || !redes.every(r => REDES.includes(r))) throw new Error('Elegí al menos una red');
  return { id: `pz${Date.now().toString(36)}${n++}`, promos: [...promos], formato, redes: [...redes], estado: 'borrador' };
}

/** Pasa una pieza de estado. Nada se programa ni se publica sin aprobación. */
export function avanzar(pieza, estado, { cuando } = {}) {
  const de = ESTADOS.indexOf(pieza.estado), a = ESTADOS.indexOf(estado);
  if (a < 0) throw new Error('Estado desconocido');
  if (a >= 2 && de < 1) throw new Error('Primero hay que aprobar la pieza');
  if (estado === 'programada' && !cuando) throw new Error('Falta la fecha y hora');
  return { ...pieza, estado, ...(cuando ? { cuando } : {}) };
}
