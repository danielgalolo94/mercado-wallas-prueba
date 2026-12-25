// Ingreso con usuario y clave: el dueño abre todo; la caja, sólo las cajas.
import { $ } from '../../ui/dom.js';
import { NUBE } from '../../ui/modo.js';

const m = /^(panel|caja|cliente)(\?[\w=&.-]*)?$/.exec(new URLSearchParams(location.search).get('ir') || '');
const destino = rol => (m && (rol === 'dueno' || m[1] !== 'panel') ? m[0] : rol === 'caja' ? 'caja' : 'panel').replace(/^(\w+)/, '$1.html') + location.hash;
if (!NUBE) location.replace('panel.html');

$('#ingreso').addEventListener('submit', async ev => {
  ev.preventDefault();
  $('#error').textContent = '';
  try {
    const r = await fetch('/api/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ usuario: $('#usuario').value, clave: $('#clave').value }) });
    const j = await r.json();
    if (r.ok) { location.replace(destino(j.rol)); return; }
    $('#error').textContent = j.error;
  } catch { $('#error').textContent = 'No hay conexión. Revisá internet y probá de nuevo.'; }
  $('#clave').select();
});
