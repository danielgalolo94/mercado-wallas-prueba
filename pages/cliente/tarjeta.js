// Tarjeta de producto (grilla y carrusel de ofertas).
import { esc } from '../../ui/dom.js';
import { pesos, precioFinal, textoCant } from '../../lib/pedido.js';
import { foto } from '../../ui/foto.js';

export function tarjeta(p, cant) {
  const oferta = p.oferta && p.oferta.precio < p.precio;
  return `<article class="prod" data-id="${p.id}">
    ${oferta ? `<span class="tag-oferta">${esc(p.oferta.etiqueta || 'Oferta')}</span>` : ''}
    <div class="foto-caja">${foto(p)}</div>
    <div class="nom">${esc(p.nombre)}</div>
    <div class="precios"><span class="precio">${pesos(precioFinal(p))}</span>${oferta ? `<span class="tachado">${pesos(p.precio)}</span>` : ''}${p.porKg ? `<span class="kg">el kg${p.pieza ? ` · cada uno, aprox. ${pesos(precioFinal(p) * p.pieza)}` : ''}</span>` : ''}</div>
    ${control(p, cant)}
  </article>`;
}

export function control(p, cant) {
  return cant > 0
    ? `<div class="cant"><button type="button" data-accion="menos" data-id="${p.id}" aria-label="Quitar uno de ${esc(p.nombre)}">−</button><b aria-live="polite">${p.porKg ? `<small>${textoCant(p, cant)}</small>` : cant}</b><button type="button" data-accion="mas" data-id="${p.id}" aria-label="Agregar uno de ${esc(p.nombre)}">+</button></div>`
    : `<button class="agregar" type="button" data-accion="mas" data-id="${p.id}" aria-label="Agregar ${esc(p.nombre)}">Agregar</button>`;
}
