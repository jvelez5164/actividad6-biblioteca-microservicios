/* Interfaz web: llamadas reales a las tres APIs; sin acceso directo a Supabase. */
(() => {
  'use strict';
  const config = window.APP_CONFIG || {};
  const services = ['usuarios', 'libros', 'prestamos'];
  const $ = (selector) => document.querySelector(selector);
  const state = { usuarios: [], libros: [], prestamos: [] };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const shortDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
  };
  let toastTimer;
  function notice(message, error = false) {
    const elem = $('#toast');
    elem.textContent = message;
    elem.classList.toggle('error', error);
    elem.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { elem.hidden = true; }, 5000);
  }
  function status(name, ok) {
    const label = $(`#status-${name}`);
    label.className = `status ${ok ? 'online' : 'offline'}`;
    label.innerHTML = `<i></i>${name[0].toUpperCase() + name.slice(1)}: ${ok ? 'activo' : 'sin conexión'}`;
  }
  async function api(name, endpoint, options = {}) {
    const base = String(config[name] || '').replace(/\/$/, '');
    if (!base) throw new Error(`Falta configurar la URL pública del servicio ${name}.`);
    let response;
    try {
      response = await fetch(`${base}${endpoint}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...options.headers },
        signal: AbortSignal.timeout(110000),
      });
    } catch (error) { throw new Error(`No se pudo conectar con ${name}. Revise que el servidor esté activo y el CORS configurado.`); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Error HTTP ${response.status}`);
    return data;
  }
  const empty = (span, message) => `<tr><td colspan="${span}" class="empty">${esc(message)}</td></tr>`;
  function renderUsuarios() {
    $('#total-usuarios').textContent = state.usuarios.length;
    $('#tabla-usuarios').innerHTML = state.usuarios.length
      ? state.usuarios.map(u => `<tr><td>#${esc(u.id)}</td><td>${esc(u.nombre)}</td><td>${esc(u.correo)}</td></tr>`).join('')
      : empty(3, 'No existen usuarios registrados.');
    $('#usuario_id').innerHTML = '<option value="">Seleccione un usuario</option>' +
      state.usuarios.map(u => `<option value="${esc(u.id)}">${esc(u.nombre)} (#${esc(u.id)})</option>`).join('');
  }
  function renderLibros() {
    $('#total-libros').textContent = state.libros.filter(l => l.disponible).length;
    $('#tabla-libros').innerHTML = state.libros.length
      ? state.libros.map(l => `<tr><td>#${esc(l.id)}</td><td>${esc(l.titulo)}</td><td>${esc(l.autor)}</td><td><span class="chip ${l.disponible ? 'available' : 'unavailable'}">${l.disponible ? 'Disponible' : 'Prestado'}</span></td></tr>`).join('')
      : empty(4, 'No existen libros registrados.');
    $('#libro_id').innerHTML = '<option value="">Seleccione un libro</option>' +
      state.libros.filter(l => l.disponible).map(l => `<option value="${esc(l.id)}">${esc(l.titulo)} (#${esc(l.id)})</option>`).join('');
  }
  function renderPrestamos() {
    $('#total-prestamos').textContent = state.prestamos.length;
    $('#tabla-prestamos').innerHTML = state.prestamos.length
      ? state.prestamos.map(p => `<tr><td>#${esc(p.id)}</td><td>${esc(p.usuario_nombre)}</td><td>${esc(p.libro_titulo)}</td><td>${esc(shortDate(p.fecha_prestamo))}</td></tr>`).join('')
      : empty(4, 'Todavía no se han registrado préstamos.');
  }
  async function refresh(name) {
    try {
      const data = await api(name, `/api/${name}`);
      state[name] = data[name] || [];
      ({ usuarios: renderUsuarios, libros: renderLibros, prestamos: renderPrestamos })[name]();
      status(name, true);
      return true;
    } catch (e) {
      status(name, false);
      const table = $(`#tabla-${name}`);
      if (table) table.innerHTML = empty(name === 'libros' || name === 'prestamos' ? 4 : 3, e.message);
      return false;
    }
  }
  async function refreshAll() { await Promise.all(services.map(refresh)); }
  async function submit(formId, service, extract) {
    const form = $(`#${formId}`);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = 'Guardando…';
      try {
        const payload = extract(new FormData(form));
        const result = await api(service, `/api/${service}`, { method: 'POST', body: JSON.stringify(payload) });
        form.reset();
        notice(result.mensaje || 'Registro completado.');
        await refreshAll();
      } catch (e) { notice(e.message, true); }
      finally {
        button.disabled = false;
        button.textContent = { usuarios: 'Registrar usuario', libros: 'Registrar libro', prestamos: 'Registrar préstamo' }[service];
      }
    });
  }
  document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
    const active = button.dataset.tab;
    document.querySelectorAll('.tab').forEach(b => {
      const selected = b.dataset.tab === active;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-selected', String(selected));
    });
    document.querySelectorAll('.module').forEach(panel => {
      const show = panel.id === `module-${active}`;
      panel.hidden = !show;
      panel.classList.toggle('active', show);
    });
  }));
  document.querySelectorAll('[data-refresh]').forEach(button => button.addEventListener('click', async () => {
    if (!await refresh(button.dataset.refresh)) notice(`No se pudo actualizar ${button.dataset.refresh}.`, true);
  }));
  submit('form-usuario', 'usuarios', data => ({ nombre: data.get('nombre'), correo: data.get('correo') }));
  submit('form-libro', 'libros', data => ({ titulo: data.get('titulo'), autor: data.get('autor') }));
  submit('form-prestamo', 'prestamos', data => ({ usuario_id: Number(data.get('usuario_id')), libro_id: Number(data.get('libro_id')) }));
  refreshAll();
})();
