// Panel · pantallas: qué muestra cada TV del local, con vista previa en vivo.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar, leer } from '../../ui/estado.js';
import { CATEGORIAS } from '../../lib/demo-datos.js';

export function pintarPantallas(e) {
  const cont = $('#pantallas');
  if (cont.querySelector(':focus')) return; // no pisar mientras se edita
  cont.innerHTML = Object.entries(e.tv).map(([n, c]) => `
    <article class="tarjeta pantalla" data-tv="${n}">
      <h3><span>📺 TV ${n}</span><span class="en-vivo">EN VIVO</span></h3>
      <iframe class="vista-tv" src="tv.html?pantalla=${n}&vista=1" title="Vista previa de la TV ${n}" loading="lazy"></iframe>
      <label>Título<input type="text" data-campo="titulo" value="${esc(c.titulo)}" maxlength="40"></label>
      <div class="fila">
        <label>Muestra<select data-campo="muestra"><option value="ofertas" ${c.muestra === 'ofertas' ? 'selected' : ''}>Sólo ofertas</option><option value="auto" ${c.muestra === 'auto' ? 'selected' : ''}>Automático: lo que más ganancia trae</option><option value="todo" ${c.muestra === 'todo' ? 'selected' : ''}>Todos los productos</option><option value="video" ${c.muestra === 'video' ? 'selected' : ''}>Sólo el video: cómo comprar por la web</option></select></label>
        <label>Sector<select data-campo="categoria"><option value="">Todo el súper</option>${CATEGORIAS.map(k => `<option ${c.categoria === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
      </div>
      <div class="fila">
        <label>Cambia cada<select data-campo="segundos">${[5, 8, 12, 20].map(s => `<option value="${s}" ${c.segundos === s ? 'selected' : ''}>${s} segundos</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" data-campo="avisoWhatsApp" ${c.avisoWhatsApp ? 'checked' : ''}> Cartel «Pedí por WhatsApp» con QR</label>
        <label class="check"><input type="checkbox" data-campo="video" ${c.video ? 'checked' : ''}> Alternar con el video «Cómo comprar por la web»</label>
      </div>
      <div class="acciones">
        <a class="btn btn-primario" href="tv.html?pantalla=${n}" target="_blank" rel="noopener">Abrir pantalla completa</a>
        <button class="btn" type="button" data-copiar="${n}">Copiar enlace para la TV</button>
      </div>
    </article>`).join('');
}

export function eventosPantallas() {
  const cont = $('#pantallas');
  cont.addEventListener('change', ev => {
    const campo = ev.target.dataset.campo;
    if (!campo) return;
    const n = ev.target.closest('[data-tv]').dataset.tv;
    const v = ev.target.type === 'checkbox' ? ev.target.checked : campo === 'segundos' ? Number(ev.target.value) : ev.target.value;
    cambiar(e => {
      e.tv[n] = { ...e.tv[n], [campo]: v };
      // Título acorde al modo, salvo que el súper haya escrito uno propio.
      const auto = { auto: 'Recomendados de hoy', ofertas: 'Ofertas de la semana' };
      if (campo === 'muestra' && Object.values(auto).includes(e.tv[n].titulo) && auto[v]) e.tv[n].titulo = auto[v];
    });
    if (campo === 'muestra') { const t = ev.target.closest('[data-tv]').querySelector('[data-campo="titulo"]'); t.value = leer().tv[n].titulo; }
    toast(`TV ${n} actualizada`);
  });
  cont.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-copiar]');
    if (!b) return;
    const url = new URL(`tv.html?pantalla=${b.dataset.copiar}`, location.href).href;
    try { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch { toast(url); }
  });
}
