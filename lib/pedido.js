// Pedido: precios, totales y textos de WhatsApp. Lógica pura.
import { cobro } from './config.js';

export const pesos = n => '$ ' + Math.round(n).toLocaleString('es-AR');

export function precioFinal(p) {
  return p.oferta && p.oferta.precio < p.precio ? p.oferta.precio : p.precio;
}

export function totales(lineas, catalogo) {
  let total = 0, ahorro = 0, unidades = 0;
  for (const l of lineas) {
    const p = catalogo[l.id];
    if (!p) continue;
    const pf = precioFinal(p);
    total += pf * l.cant;
    ahorro += (p.precio - pf) * l.cant;
    unidades += l.cant;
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

export function mensajePedido(pd, catalogo, cfg = {}) {
  const t = totales(pd.lineas, catalogo);
  const c = cobro(t.total, pd.pago, cfg.descuentoEfectivo || 0);
  const lineas = pd.lineas
    .filter(l => catalogo[l.id])
    .map(l => `• ${l.cant} × ${catalogo[l.id].nombre} — ${pesos(precioFinal(catalogo[l.id]) * l.cant)}`);
  return [
    `🛒 *Pedido #${pd.numero}* — Mercado Wallas`,
    `A nombre de: ${pd.nombre}`,
    '',
    ...lineas,
    '',
    c.descuento ? `Subtotal: ${pesos(c.subtotal)}` : '',
    c.descuento ? `Descuento efectivo ${cfg.descuentoEfectivo} %: -${pesos(c.descuento)}` : '',
    `*Total: ${pesos(c.total)}*` + (t.ahorro > 0 ? ` (ahorrás ${pesos(t.ahorro)} en ofertas)` : ''),
    `${ENTREGA[pd.entrega] || ''}${pd.entrega === 'retiro' && pd.franja ? ' · ' + pd.franja : ''}${pd.entrega === 'envio' && pd.direccion ? ': ' + pd.direccion : ''}`,
    pd.pago ? `Pago: ${PAGO[pd.pago] || pd.pago}` : '',
    pd.pago === 'transferencia' && cfg.alias ? `Alias para transferir: ${cfg.alias}${cfg.titular ? ` (${cfg.titular})` : ''}` : '',
    REEMPLAZO[pd.reemplazo] || '',
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trim();
}

export function mensajeListo(pd, cfg = {}) {
  const extra = cfg.reclamos ? `\n¿Algún problema con tu pedido? Escribinos o llamá a reclamos al ${cfg.reclamos}.` : '';
  return (pd.entrega === 'envio'
    ? `Hola ${pd.nombre} 👋 Tu pedido #${pd.numero} de Mercado Wallas ya está en camino 🚚`
    : `Hola ${pd.nombre} 👋 Tu pedido #${pd.numero} ya está listo para retirar en Mercado Wallas ✅`) + extra;
}

export function faltaParaEnviar(pd) {
  const f = [];
  if (!pd.lineas || !pd.lineas.length) f.push('productos');
  if (!pd.nombre || !pd.nombre.trim()) f.push('nombre');
  if ((pd.celular || '').replace(/\D/g, '').length < 8) f.push('celular');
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
