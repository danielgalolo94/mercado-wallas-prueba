// Estado compartido de la demo entre pestañas (tienda, panel y TVs) sin servidor.
// En la maqueta vive en localStorage + BroadcastChannel; con NUBE, además se sincroniza entre equipos (ui/nube.js).
import { CATALOGO, generarHistorial } from '../lib/demo-datos.js';
import { aplicarCambios } from '../lib/catalogo.js';
import { reglas } from '../lib/canasta.js';
import { CONFIG_EJEMPLO, sinNumeroViejo } from '../lib/config.js';
import { diferencias } from '../lib/sincro.js';
import { NUBE } from './modo.js';
import { iniciar, subir, avisoLocal } from './nube.js';
import { PREMIOS_EJEMPLO } from '../lib/premios.js';

const CLAVE = 'wallace-demo-v1';
const canal = 'BroadcastChannel' in self ? new BroadcastChannel('wallace-demo') : null;

export const WA_COMERCIO = CONFIG_EJEMPLO.whatsapp;
export const HISTORIAL = generarHistorial(1800, 1);
export const REGLAS = reglas(HISTORIAL, { minVeces: 8 });
// Cuántos pedidos llevan cada producto (para el modo automático de la TV).
export const POPULARIDAD = HISTORIAL.reduce((m, p) => { for (const i of new Set(p.items)) m[i] = (m[i] || 0) + 1; return m; }, {});

const inicial = () => ({
  cambios: {},
  importados: [], // productos nuevos que trajo la lista del sistema del súper
  equilibrio: 0.6, // 0 = sugerir lo que más se vende, 1 = lo que más deja
  aprendizaje: {}, // por producto: sugerencias mostradas y aceptadas
  proximo: 1043,
  config: { ...CONFIG_EJEMPLO },
  premios: structuredClone(PREMIOS_EJEMPLO), // premios por compra que define el dueño
  redes: [], // cola de publicaciones del gestor de redes
  pedidos: NUBE ? [] : [
    { numero: 1040, nombre: 'Clara (ejemplo)', celular: '1100000001', entrega: 'retiro', pago: 'mp', reemplazo: 'similar', estado: 'nuevo', hora: '16:12', franja: 'De 19 a 20 h', lineas: [{ id: 'leche', cant: 2 }, { id: 'cafe', cant: 1 }, { id: 'medialunas', cant: 1 }] },
    { numero: 1041, nombre: 'Tomás (ejemplo)', celular: '1100000002', entrega: 'envio', direccion: 'Calle Falsa 123', pago: 'efectivo', reemplazo: 'llamar', estado: 'armando', hora: '16:30', lineas: [{ id: 'asado', cant: 2 }, { id: 'chorizo', cant: 1 }, { id: 'carbon', cant: 1 }, { id: 'vino', cant: 2 }] },
    { numero: 1042, nombre: 'Lucía (ejemplo)', celular: '1100000003', entrega: 'retiro', pago: 'transferencia', reemplazo: 'nada', estado: 'listo', hora: '15:55', franja: 'De 18 a 19 h', avisado: true, lineas: [{ id: 'detergente', cant: 1 }, { id: 'lavandina', cant: 2 }, { id: 'esponja', cant: 1 }] },
  ],
  tv: {
    1: { muestra: 'ofertas', categoria: '', segundos: 8, avisoWhatsApp: true, titulo: 'Ofertas de la semana' },
    2: { muestra: 'ofertas', categoria: 'Carnicería', segundos: 8, avisoWhatsApp: false, video: true, titulo: 'Carnicería' },
  },
});

export function leer() {
  try {
    const e = { ...inicial(), ...JSON.parse(localStorage.getItem(CLAVE) || '{}') };
    return { ...e, config: sinNumeroViejo(e.config) };
  }
  catch { return inicial(); }
}

export function cambiar(fn) {
  const e = leer(), antes = NUBE && leer();
  fn(e);
  localStorage.setItem(CLAVE, JSON.stringify(e));
  if (NUBE) subir(diferencias(antes, e));
  canal?.postMessage('cambio');
  return e;
}

export function reiniciar() {
  localStorage.removeItem(CLAVE);
  canal?.postMessage('cambio');
}

export function catalogo(e = leer()) {
  return aplicarCambios([...CATALOGO, ...(e.importados || [])], e.cambios);
}

export const porId = cat => Object.fromEntries(cat.map(p => [p.id, p]));

/** Llama a cb cada vez que otra pestaña (o ésta) cambia algo. */
const oyentes = new Set();
export function escuchar(cb) {
  oyentes.add(cb);
  canal?.addEventListener('message', () => cb(leer()));
  addEventListener('storage', ev => { if (ev.key === CLAVE || ev.key === null) cb(leer()); });
}

canal?.addEventListener('message', m => { if (m.data === 'cambio') avisoLocal(); });
iniciar({
  leer,
  guardar: e => localStorage.setItem(CLAVE, JSON.stringify(e)),
  avisar: () => { canal?.postMessage('nube'); const e = leer(); oyentes.forEach(cb => cb(e)); },
});
