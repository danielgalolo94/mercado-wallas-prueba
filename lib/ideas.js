// "Agente" de sugerencias para el comercio: lee las reglas de canasta y propone acciones.
// No cambia nada solo: el comercio aprueba cada idea desde el panel.

export function ideasAgente(rs, catalogo, { maxCombos = 3, maxExhibir = 3 } = {}) {
  const porId = Object.fromEntries(catalogo.map(p => [p.id, p]));
  const activo = id => porId[id] && porId[id].activo;
  const out = [];

  // 1) Reactivar: está apagado y la gente lo lleva con algo que sí se vende.
  const vistos = new Set();
  for (const r of rs) {
    if (r.lift < 1.3 || !porId[r.entonces] || activo(r.entonces) || !activo(r.si) || vistos.has(r.entonces)) continue;
    vistos.add(r.entonces);
    out.push({ tipo: 'reactivar', id: r.entonces, porque: r.si, confianza: r.confianza });
  }

  // 2) Combos: los pares más fuertes entre productos activos, sin repetir el par al revés.
  const pares = new Set();
  const combos = rs
    .filter(r => r.lift >= 1.5 && activo(r.si) && activo(r.entonces))
    .sort((a, b) => b.lift * b.veces - a.lift * a.veces);
  for (const r of combos) {
    const k = [r.si, r.entonces].sort().join('+');
    if (pares.has(k)) continue;
    pares.add(k);
    out.push({ tipo: 'combo', ids: [r.si, r.entonces], confianza: r.confianza, lift: r.lift });
    if (pares.size >= maxCombos) break;
  }

  // 3) Exhibir: al lado de cada oferta, lo que más se lleva con ella.
  const exhibir = [];
  for (const p of catalogo) {
    if (!p.activo || !p.oferta) continue;
    const r = rs.filter(x => x.si === p.id && activo(x.entonces) && x.lift > 1).sort((a, b) => b.confianza - a.confianza)[0];
    if (r) exhibir.push({ tipo: 'exhibir', id: p.id, junto: r.entonces, confianza: r.confianza });
  }
  exhibir.sort((a, b) => b.confianza - a.confianza);
  return out.concat(exhibir.slice(0, maxExhibir));
}
