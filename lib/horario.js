// Horario del súper por turnos (corte al mediodía) y franjas para pasar a retirar. Lógica pura.

/** Mercado Wallas según Foursquare y Waze (dic. 2026), confirmado por Daniel el 21/12; se edita en Configuración. */
export const HORARIO_WALLAS = { semana: [[8.5, 14], [17, 22]], domingo: [[8.5, 14]] };

const horaDe = f => f.getHours() + f.getMinutes() / 60;
export const turnosDel = (fecha, horario) => (fecha.getDay() === 0 ? horario.domingo : horario.semana) || [];
export const abierto = (fecha, horario) => turnosDel(fecha, horario).some(([a, b]) => horaDe(fecha) >= a && horaDe(fecha) < b);

function franjas(turnos, desde, prefijo = '') {
  const out = [];
  for (const [a, b] of turnos) {
    for (let h = Math.ceil(Math.max(a, desde)); h + 1 <= b; h++) {
      out.push({ id: (prefijo ? 'm' : '') + h, texto: prefijo ? `${prefijo}de ${h} a ${h + 1} h` : `De ${h} a ${h + 1} h` });
    }
  }
  return out;
}

/** Franjas de 1 h dentro de los turnos; si hoy ya no quedan, las de mañana. */
export function franjasDelDia(ahora, horario, { preparacion = 1 } = {}) {
  const desde = horaDe(ahora) + preparacion;
  const hoy = turnosDel(ahora, horario);
  const out = [];
  if (hoy.some(([a, b]) => horaDe(ahora) >= a && desde <= b)) out.push({ id: 'ya', texto: `Lo antes posible (en ${preparacion} h)` });
  out.push(...franjas(hoy, desde));
  if (out.length) return out;
  const manana = new Date(ahora); manana.setDate(manana.getDate() + 1); manana.setHours(0, 0, 0, 0);
  return franjas(turnosDel(manana, horario), 0, 'Mañana, ');
}

const hhmm = h => (h % 1 ? `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}` : String(h));
/** Se piden cosas desde que el súper abre hasta el cierre final, también en el corte del mediodía. */
export function tomaPedidos(ahora, horario) {
  const hoy = turnosDel(ahora, horario), h = horaDe(ahora);
  if (hoy.length && h >= hoy[0][0] && h < hoy.at(-1)[1]) return { abierto: true, texto: '' };
  if (hoy.length && h < hoy[0][0]) return { abierto: false, texto: `Tomamos pedidos desde las ${hhmm(hoy[0][0])} h.` };
  for (let i = 1; i <= 7; i++) {
    const f = new Date(ahora); f.setDate(f.getDate() + i);
    const t = turnosDel(f, horario);
    if (t.length) return { abierto: false, texto: `Por hoy cerramos. Volvemos a tomar pedidos ${i === 1 ? 'mañana' : 'el ' + f.toLocaleDateString('es-AR', { weekday: 'long' })} desde las ${hhmm(t[0][0])} h.` };
  }
  return { abierto: false, texto: 'Por ahora no tomamos pedidos.' };
}

const tramo = t => t.map(([a, b]) => `de ${hhmm(a)} a ${hhmm(b)}`).join(' y ') + ' h';

export function textoHorario(horario) {
  const partes = [];
  if (horario.semana?.length) partes.push('Lun. a sáb. ' + tramo(horario.semana));
  partes.push(horario.domingo?.length ? 'Dom. ' + tramo(horario.domingo) : 'Dom. cerrado');
  return partes.join(' · ');
}
