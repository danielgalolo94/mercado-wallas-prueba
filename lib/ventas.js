// Tablero de ventas (adicional): resumen, horas, ranking, medios de pago y pedido sugerido al proveedor.
// Un ticket: { hora: 9.25, medio: 'efectivo', items: [{ id, cant, precio, costo }] }

const sumaItems = (t, f) => t.items.reduce((s, i) => s + f(i), 0);
const totalTicket = t => sumaItems(t, i => i.cant * i.precio);
const costoTicket = t => sumaItems(t, i => i.cant * i.costo);

export function resumen(tickets) {
  const ventas = tickets.reduce((s, t) => s + totalTicket(t), 0);
  const costo = tickets.reduce((s, t) => s + costoTicket(t), 0);
  const ganancia = ventas - costo;
  return {
    ventas, costo, ganancia,
    margen: ventas ? ganancia / ventas : 0,
    tickets: tickets.length,
    ticketPromedio: tickets.length ? Math.round(ventas / tickets.length) : 0,
  };
}

/** Venta por hora de 8 a 21; una hora está abierta si algún turno la toca. */
export function porHora(tickets, turnos) {
  const horas = [];
  for (let h = 8; h <= 21; h++) {
    const abierto = turnos.some(([a, b]) => a < h + 1 && b > h);
    const total = tickets.filter(t => Math.floor(t.hora) === h).reduce((s, t) => s + totalTicket(t), 0);
    horas.push({ hora: h, abierto, total });
  }
  return horas;
}

/** @param {'unidades'|'pesos'|'ganancia'} por */
export function ranking(tickets, por = 'unidades') {
  const m = {};
  for (const t of tickets) for (const i of t.items) {
    const r = m[i.id] || (m[i.id] = { id: i.id, unidades: 0, pesos: 0, ganancia: 0 });
    r.unidades += i.cant; r.pesos += i.cant * i.precio; r.ganancia += i.cant * (i.precio - i.costo);
  }
  return Object.values(m).sort((a, b) => b[por] - a[por]);
}

export function porMedio(tickets) {
  const m = {};
  for (const t of tickets) m[t.medio] = (m[t.medio] || 0) + totalTicket(t);
  return m;
}

/** Cantidad a pedir: cubre hasta la próxima entrega más los días de seguridad, redondeada al bulto. */
export function pedidoSugerido({ ventaDiaria, diasHastaEntrega, diasSeguridad = 0, stock = 0, enCamino = 0, bulto = 1 }) {
  const falta = ventaDiaria * (diasHastaEntrega + diasSeguridad) - stock - enCamino;
  if (falta <= 0) return 0;
  return Math.ceil(falta / bulto) * bulto;
}

// Margen de EJEMPLO por rubro, sólo para la demo cuando el producto no trae costo del sistema de caja.
const MARGEN_EJEMPLO = { 'Almacén': 0.28, 'Lácteos': 0.25, 'Panadería': 0.45, 'Carnicería': 0.30, 'Verdulería': 0.40, 'Bebidas': 0.32, 'Limpieza': 0.35, 'Perfumería': 0.38 };
export function costoDe(p) {
  if (p.costo > 0 && p.costo < p.precio) return p.costo;
  return Math.round(p.precio * (1 - (MARGEN_EJEMPLO[p.cat] ?? 0.3)));
}

// Generador determinista (mulberry32) para que la demo siempre muestre los mismos números.
function azar(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Tickets de EJEMPLO de un día, sólo dentro del horario. Más gente a la mañana y a la vuelta de la playa. */
export function ticketsDeEjemplo({ catalogo, turnos, semilla = 1, cantidad = 120, peso = {} }) {
  const r = azar(semilla);
  const prods = catalogo.filter(p => p.activo !== false);
  const pesos = prods.map(p => peso[p.id] ?? 1);
  const totalPeso = pesos.reduce((s, x) => s + x, 0);
  const elegir = () => { let x = r() * totalPeso; for (let k = 0; k < prods.length; k++) { x -= pesos[k]; if (x <= 0) return prods[k]; } return prods.at(-1); };
  const largo = turnos.map(([a, b]) => b - a);
  const tickets = [];
  for (let n = 0; n < cantidad; n++) {
    // 45 % a la mañana, 55 % a la tarde (vuelta de la playa); dentro del turno, pico hacia el medio.
    const k = turnos.length > 1 && r() < 0.55 ? 1 : 0;
    const [a] = turnos[k];
    const hora = Math.min(a + largo[k] - 0.01, a + largo[k] * ((r() + r()) / 2));
    const items = [];
    const nItems = 1 + Math.floor(r() * 4);
    for (let i = 0; i < nItems; i++) {
      const p = elegir();
      const precio = p.oferta && p.oferta.precio < p.precio ? p.oferta.precio : p.precio;
      const ya = items.find(x => x.id === p.id);
      if (ya) ya.cant += 1; else items.push({ id: p.id, cant: 1, precio, costo: Math.min(costoDe(p), Math.round(precio * 0.9)) });   // en oferta se gana menos, pero no se regala
    }
    const x = r();
    tickets.push({ hora: Math.round(hora * 100) / 100, medio: x < 0.45 ? 'efectivo' : x < 0.75 ? 'transferencia' : 'tarjeta', items });
  }
  return tickets;
}

/** Drill-down: rubros con sus totales y, adentro, cada producto. Los rubros suman el total general. */
export function porRubro(tickets, catPorId, por = 'pesos') {
  const g = {};
  for (const r of ranking(tickets, por)) {
    const rubro = catPorId[r.id]?.cat || 'Otros';
    const x = g[rubro] || (g[rubro] = { rubro, unidades: 0, pesos: 0, ganancia: 0, productos: [] });
    x.unidades += r.unidades; x.pesos += r.pesos; x.ganancia += r.ganancia; x.productos.push(r);
  }
  return Object.values(g).sort((a, b) => b[por] - a[por]);
}

// Head to head: dos períodos lado a lado.
const fila = (clave, a, b) => ({ clave, a, b, dif: a - b, pct: b ? (a - b) / b : null });

/** Compara dos resúmenes (de resumen()). pct es null si B es 0. */
export function comparar(a, b) {
  return ['ventas', 'ganancia', 'tickets', 'ticketPromedio'].map(k => fila(k, a[k] || 0, b[k] || 0));
}

/** Compara los rubros de dos períodos por pesos; incluye los que están en uno solo. */
export function compararRubros(ra, rb) {
  const nombres = [...new Set([...ra, ...rb].map(x => x.rubro))];
  const v = (lista, n) => lista.find(x => x.rubro === n)?.pesos || 0;
  return nombres.map(n => { const { clave, ...resto } = fila(n, v(ra, n), v(rb, n)); return { rubro: clave, ...resto }; })
    .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
}

/** Días de un período: 'dia' (AAAA-MM-DD), 'mes' (AAAA-MM) o 'anio' (AAAA). */
export function diasDelPeriodo(tipo, valor) {
  const [y, m = 1, d = 1] = String(valor).split('-').map(Number);
  if (tipo === 'dia') return [new Date(y, m - 1, d)];
  const desde = new Date(y, tipo === 'mes' ? m - 1 : 0, 1);
  const hasta = tipo === 'mes' ? new Date(y, m, 1) : new Date(y + 1, 0, 1);
  const dias = [];
  for (let f = new Date(desde); f < hasta; f.setDate(f.getDate() + 1)) dias.push(new Date(f));
  return dias;
}
