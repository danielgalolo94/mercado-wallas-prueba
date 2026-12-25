// Foto del producto: usa img/productos/<id>.webp si existe; si no, el emoji.
import { esc } from './dom.js';

export const HAY_FOTOS = new Set(globalThis.FOTOS_PRODUCTOS || []);

export function foto(p, clase = 'foto') {
  if (p.imagen) return `<img class="${clase} es-foto" src="${esc(p.imagen)}" alt="" loading="lazy" decoding="async" width="300" height="300">`;
  return HAY_FOTOS.has(p.id)
    ? `<img class="${clase} es-foto" src="img/productos/${p.id}.webp" alt="" loading="lazy" decoding="async" width="300" height="300">`
    : `<span class="${clase}" aria-hidden="true">${esc(p.emoji)}</span>`;
}
