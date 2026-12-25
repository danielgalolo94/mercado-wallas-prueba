// Google Analytics. Sin ID (maqueta, pruebas) no carga ni manda nada. Qué se mide: docs/medicion.md
import { ANALYTICS } from './modo.js';
import { limpiarEvento } from '../lib/medicion.js';

const pagina = /\/(panel|caja|tienda)(\.html)?\/?$/.exec(location.pathname)?.[1];
const activo = /^G-[A-Z0-9]{4,}$/.test(ANALYTICS) && Boolean(pagina);
export const midiendo = activo;

if (activo) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', ANALYTICS, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.origin + location.pathname, user_properties: { sector: pagina === 'tienda' ? 'cliente' : pagina } });
  document.head.append(Object.assign(document.createElement('script'), { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=' + ANALYTICS }));
}
export function medir(nombre, datos) {
  if (activo) gtag('event', nombre, { ...limpiarEvento(datos), pagina });
}
