// Pedido: precios, totales y textos de WhatsApp. Lógica pura.
import { cobro } from './config.js';

export const pesos = n => '$ ' + Math.round(n).toLocaleString('es-AR');

export function precioFinal(p) {
  return p.oferta && p.oferta.precio < p.precio ? p.oferta.precio : p.precio;
}

const kg = n => n.toLocaleString('es-AR', { maximumFractionDigits: 3 }) + ' kg';
const redondo = n => Math.round(n * 1000) / 1000;

/** Cantidad después de tocar + o −. Por kilo: arranca en medio y va de a cuarto; con `pieza` (kg aprox. de cada una), de a una pieza. */
export function siguiente(p, cant, dir) {
  if (!p.porKg) return Math.max(0, cant + dir);
  if (p.pieza) return redondo(Math.max(0, cant + dir * p.pieza));
  return redondo(Math.max(0, dir > 0 && !cant ? 0.5 : cant + dir * 0.25));
}
export function textoCant(p, cant) {
  if (!p.porKg) return String(cant);
  const n = p.pieza ? cant / p.pieza : 0;
  return n >= 1 && Math.abs(n - Math.round(n)) < 0.001 ? `${Math.round(n)} u (aprox. ${kg(cant)})` : kg(cant);
}
export const hayPeso = (lineas, catalogo) => lineas.some(l => catalogo[l.id]?.porKg);
export const AVISO_PESO = 'Lo que va por peso se cobra según la balanza. Te avisamos el total final antes de que lo pagues.';

export function totales(lineas, catalogo) {
  let total = 0, ahorro = 0, unidades = 0;
  for (const l of lineas) {
    const p = catalogo[l.id];
    if (!p) continue;
    const pf = precioFinal(p);
    total += pf * l.cant;
    ahorro += (p.precio - pf) * l.cant;
    unidades += p.porKg ? 1 : l.cant;
  }
  return { total, ahorro, unidades };
}

const ENTREGA = { retiro: 'Retiro en el local', envio: 'Envío a domicilio' };
const PAGO = { efectivo: 'Efectivo', transferencia: 'Transferencia', mp: 'Mercado Pago', debito: 'Débito al retirar' };
const REEMPLAZO = {
  similar: 'Si falta algo: reemplazar por uno similar',
  llamar: 'Si falta algo: avisarme antes',
  nada: 'Si falta algo: no reemplazar',
};

/**
 * Celular del cliente como lo pide WhatsApp (549 + característica + número), porque ahí le llega el aviso.
 * Acepta 0, 15, +54 y 9; con + de otro país lo deja igual. Si no alcanza para avisar, devuelve ''.
 */
export function celularWA(texto) {
  const t = String(texto || '').trim();
  let n = t.replace(/\D/g, '');
  if (/^(\+|00)/.test(t) && !/^(00)?54/.test(n)) { n = n.replace(/^00/, ''); return n.length >= 10 && n.length <= 15 ? n : ''; }
  n = n.replace(/^00/, '');
  if (n.length > 10) n = n.replace(/^54/, '');
  if (n.length > 10) n = n.replace(/^9/, '');
  n = n.replace(/^0/, '');
  if (n.length === 12) n = n.replace(/^(11|[23]\d{2}|[23]\d{3})15/, '$1');
  return /^(11|[23]\d)\d{8}$/.test(n) ? '549' + n : '';
}

/** `premio`: el que devuelve calcularPremio, o null. */
export function mensajePedido(pd, catalogo, cfg = {}, premio = null) {
  const t = totales(pd.lineas, catalogo);
  const c = ticketPedido(pd, catalogo, cfg.descuentoEfectivo || 0, premio);
  const lineas = pd.lineas
    .filter(l => catalogo[l.id])
    .map(l => {
      const p = catalogo[l.id], importe = pesos(precioFinal(p) * l.cant);
      return p.porKg ? `• ${textoCant(p, l.cant)} de ${p.nombre} — aprox. ${importe}` : `• ${l.cant} × ${p.nombre} — ${importe}`;
    });
  const estimado = hayPeso(pd.lineas, catalogo);
  return [
    `🛒 *Pedido${pd.numero ? ` #${pd.numero}` : ''}* — Mercado Wallas`,
    !pd.numero && pd.codigo ? `Código de envío: ${pd.codigo}` : '',
    `A nombre de: ${pd.nombre}`,
    pd.celular ? `Avisar por WhatsApp al: ${pd.celular}` : '',
    '',
    ...lineas,
    '',
    c.descuento || c.premio ? `Subtotal: ${pesos(c.subtotal)}` : '',
    c.premio ? `Bonus ${c.premio.nombre} ${textoPct(c.premio.pct)}: -${pesos(c.premio.descuento)}` : '',
    c.descuento ? `Descuento efectivo ${cfg.descuentoEfectivo} %: -${pesos(c.descuento)}` : '',
    `*Total${estimado ? ' estimado' : ''}: ${pesos(c.total)}*` + (t.ahorro > 0 ? ` (ahorrás ${pesos(t.ahorro)} en ofertas)` : ''),
    estimado ? AVISO_PESO : '',
    `${ENTREGA[pd.entrega] || ''}${pd.entrega === 'retiro' && pd.franja ? ' · ' + pd.franja : ''}${pd.entrega === 'envio' && pd.direccion ? ': ' + pd.direccion : ''}`,
    pd.pago ? `Pago: ${PAGO[pd.pago] || pd.pago}` : '',
    pd.pago === 'transferencia' && cfg.alias ? `Alias para transferir: ${cfg.alias}${cfg.titular ? ` (${cfg.titular})` : ''}` : '',
    REEMPLAZO[pd.reemplazo] || '',
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trim();
}

export const textoPct = pct => (pct === 100 ? 'gratis' : `al ${pct} %`);

function cerrarTicket(lineas, premio, pago, pct) {
  const subtotal = lineas.reduce((s, l) => s + l.importe, 0), c = cobro(subtotal - (premio?.descuento || 0), pago, pct);
  return { lineas, subtotal, ...(premio ? { premio } : {}), descuento: c.descuento, total: c.total };
}

/** Ticket del pedido con los precios del momento: si después cambia la lista, el pedido no cambia. No es factura. */
export function ticketPedido(pd, catalogo, pctEfectivo = 0, premio = null) {
  const validas = pd.lineas.filter(l => catalogo[l.id]);
  const lineas = validas.map(l => {
    const p = catalogo[l.id], precio = precioFinal(p);
    return { nombre: p.nombre, cant: l.cant, precio, importe: Math.round(precio * l.cant), ...(p.porKg ? { porKg: true, ...(p.pieza ? { pieza: p.pieza } : {}) } : {}) };
  });
  const bonus = premio && { nombre: catalogo[premio.id].nombre, renglon: validas.findIndex(l => l.id === premio.id), cant: premio.cant, pct: premio.pct, descuento: premio.descuento };
  return { ...cerrarTicket(lineas, bonus, pd.pago, pctEfectivo), ...(lineas.some(l => l.porKg) ? { estimado: true, pct: pd.pago === 'efectivo' ? pctEfectivo : 0 } : {}) };
}

/** kilos: lo que dio la balanza para cada renglón por peso, en orden (0 = no había). Devuelve el ticket final o null si falta o está mal un peso. */
export function pesarTicket(ticket, kilos) {
  let i = 0, mal = false;
  const lineas = ticket.lineas.map(l => {
    if (!l.porKg) return l;
    const real = kilos[i++];
    if (!Number.isFinite(real) || real < 0 || real > 30) mal = true;
    return { ...l, cant: real, pedido: l.pedido ?? l.cant, importe: Math.round(l.precio * real) };
  });
  if (mal) return null;
  const b = ticket.premio, r = b && lineas[b.renglon];
  const premio = b && (r.porKg ? { ...b, descuento: Math.round(r.precio * Math.min(b.cant, r.cant) * b.pct / 100) } : b);
  return { ...ticket, ...cerrarTicket(lineas, premio, 'efectivo', ticket.pct || 0), estimado: false, pesado: true };
}

export function mensajeListo(pd, cfg = {}) {
  const extra = cfg.reclamos ? `\n¿Algún problema con tu pedido? Escribinos o llamá a reclamos al ${cfg.reclamos}.` : '';
  const final = pd.ticket?.pesado ? ` El total final, ya pesado, es ${pesos(pd.ticket.total)}.` : '';
  const hora = pd.entrega !== 'envio' && /^(De|Mañana)/.test(pd.franja || '') ? ` Te esperamos ${pd.franja[0].toLowerCase()}${pd.franja.slice(1)}.` : '';
  return (pd.entrega === 'envio'
    ? `Hola ${pd.nombre} 👋 Tu pedido${pd.numero ? ` #${pd.numero}` : ''} de Mercado Wallas ya está en camino 🚚${final}`
    : `Hola ${pd.nombre} 👋 Tu pedido${pd.numero ? ` #${pd.numero}` : ''} ya está listo para retirar en Mercado Wallas ✅${hora}${final}`) + extra;
}

export function faltaParaEnviar(pd) {
  const f = [];
  if (!pd.lineas || !pd.lineas.length) f.push('productos');
  if (pd.entrega === 'retiro' && !pd.franja) f.push('hora');
  if (!pd.nombre || !pd.nombre.trim()) f.push('nombre');
  if (!celularWA(pd.celular)) f.push('celular');
  if (pd.entrega === 'envio' && !(pd.direccion || '').trim()) f.push('direccion');
  return f;
}

export function linkWhatsApp(numero, texto) {
  return `https://wa.me/${String(numero).replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`;
}

/**
 * Horarios para pasar a buscar el pedido (pensado para la gente que pide desde la playa).
 * Se necesita `preparacion` horas para armarlo; las franjas son de 1 h y terminan al cierre.
 */
export function franjasRetiro(ahora, { cierre = 21, preparacion = 1 } = {}) {
  const out = [{ id: 'ya', texto: 'Lo antes posible (en 1 h)' }];
  const desde = ahora.getHours() + ahora.getMinutes() / 60 + preparacion;
  for (let h = Math.ceil(desde); h + 1 <= cierre; h++) out.push({ id: String(h), texto: `De ${h} a ${h + 1} h` });
  return out;
}

/** Suma un kit (ej. "llegada al alquiler") al carrito: lo que ya está no se duplica. */
export function agregarKit(carrito, ids, activo = () => true) {
  const out = carrito.map(l => ({ ...l }));
  for (const id of ids) if (activo(id) && !out.some(l => l.id === id)) out.push({ id, cant: 1 });
  return out;
}
