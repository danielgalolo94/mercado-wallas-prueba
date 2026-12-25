// Modo claro / oscuro con botón. Recuerda la elección.
const CLAVE = 'wallace-tema';

export function iniciarTema(boton) {
  const guardado = localStorage.getItem(CLAVE);
  const inicial = guardado || (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
  aplicar(inicial, boton);
  boton?.addEventListener('click', () => {
    const nuevo = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
    localStorage.setItem(CLAVE, nuevo);
    aplicar(nuevo, boton);
  });
}

function aplicar(tema, boton) {
  document.documentElement.dataset.tema = tema;
  if (boton) {
    const svg = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
    boton.innerHTML = tema === 'oscuro'
      ? svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')
      : svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>');
    boton.setAttribute('aria-label', tema === 'oscuro' ? 'Pasar a modo claro' : 'Pasar a modo oscuro');
  }
}
