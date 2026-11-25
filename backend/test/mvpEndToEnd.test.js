const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');

const db = require('../src/db');
const { createApp } = require('../src/app');

const startServer = async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    baseUrl: `http://127.0.0.1:${server.address().port}/api/v1`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
};

// HU 30: Prueba integral de extremo a extremo del flujo completo del MVP:
// Ping -> Registro Cliente & Proveedor -> Login -> Solicitud -> Máquina de estados ->
// Chat -> Finalización -> Pago simulado -> Reseña -> Verificación de notificaciones.
test('HU 30: prueba integral de extremo a extremo del MVP de Proveo', async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalQuery = db.query;
  const originalTransaction = db.transaction;

  process.env.JWT_SECRET = 'test-mvp-e2e-secret';

  const state = {
    usuarios: [],
    perfiles: [],
    solicitudes: [],
    eventos: [],
    notificaciones: [],
    mensajes: [],
    resenas: [],
    metodosPago: [],
    pagos: [],
  };

  const handleQuery = async (sql, params = []) => {
    const q = sql.replace(/\s+/g, ' ').trim();

    // Registro / Auth
    if (q.includes('email_exists')) {
      return [{
        email_exists: state.usuarios.some((u) => u.email === params[0]) ? 1 : 0,
        telefono_exists: state.usuarios.some((u) => u.telefono === params[1]) ? 1 : 0,
      }];
    }
    if (q.startsWith('INSERT INTO usuarios')) {
      state.usuarios.push({
        id: params[0],
        nombre: params[1],
        email: params[2],
        telefono: params[3],
        password_hash: params[4],
        rol: params[5],
        estatus: 'activo',
      });
      return { affectedRows: 1 };
    }
    if (q.startsWith('INSERT INTO perfiles_proveedor')) {
      state.perfiles.push({
        usuario_id: params[0],
        nombre_negocio: null,
        telefono: params[1],
        foto_perfil_url: null,
        promedio_calificacion: 0,
        total_resenas: 0,
      });
      return { affectedRows: 1 };
    }
    if (q.includes('SELECT id, nombre, email, password_hash, rol, estatus FROM usuarios WHERE email = ?')) {
      const found = state.usuarios.find((u) => u.email === params[0]);
      return found ? [{ ...found }] : [];
    }
    if (q.includes('UPDATE usuarios SET ultimo_acceso')) {
      return { affectedRows: 1 };
    }
    if (q.includes('SELECT nombre, rol, estatus FROM usuarios WHERE id = ?')) {
      const found = state.usuarios.find((u) => u.id === params[0]);
      return found ? [{ nombre: found.nombre, rol: found.rol, estatus: found.estatus }] : [];
    }

    // Solicitudes
    if (q.includes("WHERE u.id = ? AND u.rol = 'proveedor' AND u.estatus = 'activo'")) {
      const u = state.usuarios.find((x) => x.id === params[0] && x.rol === 'proveedor' && x.estatus === 'activo');
      const p = state.perfiles.find((x) => x.usuario_id === params[0]);
      return u && p ? [{ id: u.id, nombre: p.nombre_negocio || u.nombre }] : [];
    }
    if (q.startsWith('INSERT INTO solicitudes')) {
      state.solicitudes.push({
        id: params[0],
        cliente_id: params[1],
        proveedor_id: params[2],
        servicio_id: params[3],
        descripcion: params[4],
        fecha_servicio: params[5],
        direccion: params[6],
        costo_acordado: null,
        estado: 'pendiente',
        motivo: null,
        creado_en: new Date().toISOString(),
        actualizado_en: new Date().toISOString(),
      });
      return { affectedRows: 1 };
    }
    if (q.startsWith('INSERT INTO solicitud_eventos')) {
      if (q.includes("NULL, 'pendiente'")) {
        state.eventos.push({
          solicitud_id: params[0],
          estado_anterior: null,
          estado_nuevo: 'pendiente',
          usuario_id: params[1],
          nota: null,
          creado_en: new Date().toISOString(),
        });
      } else {
        state.eventos.push({
          solicitud_id: params[0],
          estado_anterior: params[1],
          estado_nuevo: params[2],
          usuario_id: params[3],
          nota: params[4],
          creado_en: new Date().toISOString(),
        });
      }
      return { affectedRows: 1 };
    }
    if (q.startsWith('INSERT INTO notificaciones')) {
      state.notificaciones.push({
        id: state.notificaciones.length + 1,
        usuario_id: params[0],
        tipo: params[1],
        titulo: params[2],
        mensaje: params[3],
        enlace: params[4],
        leida: false,
      });
      return { affectedRows: 1 };
    }
    if (q.includes('SELECT s.*, uc.nombre AS cliente_nombre')) {
      const s = state.solicitudes.find((x) => x.id === params[0]);
      if (!s) return [];
      const uc = state.usuarios.find((u) => u.id === s.cliente_id);
      const up = state.usuarios.find((u) => u.id === s.proveedor_id);
      const p = state.perfiles.find((x) => x.usuario_id === s.proveedor_id);
      return [{ ...s, cliente_nombre: uc.nombre, proveedor_mostrado: p?.nombre_negocio || up.nombre }];
    }
    if (q.includes('SELECT s.id, s.descripcion, s.fecha_servicio') && q.includes('WHERE s.id = ?')) {
      const [viewerId, solId] = params;
      const s = state.solicitudes.find((x) => x.id === solId);
      if (!s) return [];
      const uc = state.usuarios.find((u) => u.id === s.cliente_id);
      const up = state.usuarios.find((u) => u.id === s.proveedor_id);
      const p = state.perfiles.find((x) => x.usuario_id === s.proveedor_id);
      const resena = state.resenas.find((r) => r.solicitud_id === s.id);
      const pagada = state.pagos.some((pg) => pg.solicitud_id === s.id && pg.estado === 'aprobado');
      const unread = state.mensajes.filter((m) => m.solicitud_id === s.id && m.emisor_id !== viewerId && !m.leido_en).length;
      return [{
        ...s,
        servicio: null,
        cliente_nombre: uc.nombre,
        cliente_telefono: uc.telefono,
        proveedor_nombre: up.nombre,
        nombre_negocio: p?.nombre_negocio || null,
        foto_perfil_url: p?.foto_perfil_url || null,
        proveedor_telefono: p?.telefono || null,
        calificacion: resena ? resena.calificacion : null,
        pagada: pagada ? 1 : 0,
        mensajes_no_leidos: unread,
      }];
    }
    if (q.includes('FROM solicitud_eventos e')) {
      return state.eventos
        .filter((e) => e.solicitud_id === params[0])
        .map((e) => ({
          ...e,
          usuario: state.usuarios.find((u) => u.id === e.usuario_id)?.nombre || null,
        }));
    }
    if (q.includes('SELECT calificacion, comentario, creado_en, visible FROM resenas WHERE solicitud_id = ?')) {
      const r = state.resenas.find((x) => x.solicitud_id === params[0]);
      return r ? [r] : [];
    }
    if (q.includes('FROM pagos WHERE solicitud_id = ? ORDER BY creado_en DESC')) {
      return state.pagos.filter((pg) => pg.solicitud_id === params[0]);
    }
    if (q.startsWith('UPDATE solicitudes SET estado = ?')) {
      const s = state.solicitudes.find((x) => x.id === params[3]);
      if (s) {
        s.estado = params[0];
        s.costo_acordado = params[1];
        if (params[2]) s.motivo = params[2];
        s.actualizado_en = new Date().toISOString();
      }
      return { affectedRows: s ? 1 : 0 };
    }

    // Chat
    if (q === 'SELECT id, cliente_id, proveedor_id, estado FROM solicitudes WHERE id = ?') {
      const s = state.solicitudes.find((x) => x.id === params[0]);
      return s ? [{ id: s.id, cliente_id: s.cliente_id, proveedor_id: s.proveedor_id, estado: s.estado }] : [];
    }
    if (q.startsWith('INSERT INTO mensajes_chat')) {
      state.mensajes.push({
        id: params[0],
        solicitud_id: params[1],
        emisor_id: params[2],
        contenido: params[3],
        creado_en: new Date().toISOString(),
        leido_en: null,
      });
      return { affectedRows: 1 };
    }
    if (q.includes('UPDATE mensajes_chat SET leido_en =')) {
      state.mensajes.forEach((m) => {
        if (m.solicitud_id === params[0] && m.emisor_id !== params[1] && !m.leido_en) {
          m.leido_en = new Date().toISOString();
        }
      });
      return { affectedRows: 1 };
    }
    if (q.includes('FROM mensajes_chat WHERE solicitud_id = ?')) {
      return state.mensajes.filter((m) => m.solicitud_id === params[0]);
    }

    // Métodos de pago y pagos
    if (q.includes('SELECT id FROM metodos_pago WHERE usuario_id = ?')) {
      return state.metodosPago.filter((m) => m.usuario_id === params[0]).map((m) => ({ id: m.id }));
    }
    if (q.includes('UPDATE metodos_pago SET predeterminado = FALSE WHERE usuario_id = ?')) {
      state.metodosPago.forEach((m) => { if (m.usuario_id === params[0]) m.predeterminado = false; });
      return { affectedRows: 1 };
    }
    if (q.includes('SELECT COUNT(*) AS total FROM metodos_pago WHERE usuario_id = ?')) {
      return [{ total: state.metodosPago.filter((m) => m.usuario_id === params[0]).length }];
    }
    if (q.startsWith('INSERT INTO metodos_pago')) {
      state.metodosPago.push({
        id: params[0],
        usuario_id: params[1],
        token: params[2],
        marca: params[3],
        ultimos4: params[4],
        titular: params[5],
        exp_mes: params[6],
        exp_anio: params[7],
        predeterminado: Boolean(params[8]),
      });
      return { affectedRows: 1 };
    }
    if (q.includes("SELECT id FROM pagos WHERE solicitud_id = ? AND estado = 'aprobado'")) {
      const found = state.pagos.find((pg) => pg.solicitud_id === params[0] && pg.estado === 'aprobado');
      return found ? [{ id: found.id }] : [];
    }
    if (q.includes('SELECT id, marca, ultimos4, titular, exp_mes, exp_anio, predeterminado, creado_en FROM metodos_pago')) {
      return state.metodosPago.filter((m) => m.usuario_id === params[0]);
    }
    if (q.includes('SELECT id, token, marca, ultimos4 FROM metodos_pago WHERE id = ? AND usuario_id = ?')) {
      const found = state.metodosPago.find((m) => m.id === params[0] && m.usuario_id === params[1]);
      return found ? [found] : [];
    }
    if (q.startsWith('INSERT INTO pagos')) {
      state.pagos.push({
        id: params[0],
        solicitud_id: params[1],
        cliente_id: params[2],
        metodo_pago_id: params[3],
        monto: params[4],
        estado: params[5],
        referencia: params[6],
        marca: params[7],
        ultimos4: params[8],
        mensaje: params[9],
        creado_en: new Date().toISOString(),
      });
      return { affectedRows: 1 };
    }

    // Reseñas
    if (q.includes('SELECT id FROM resenas WHERE solicitud_id = ?')) {
      const found = state.resenas.find((r) => r.solicitud_id === params[0]);
      return found ? [{ id: found.id }] : [];
    }
    if (q.startsWith('INSERT INTO resenas')) {
      const resena = {
        id: params[0],
        solicitud_id: params[1],
        proveedor_id: params[2],
        cliente_id: params[3],
        calificacion: params[4],
        comentario: params[5],
        visible: true,
        creado_en: new Date().toISOString(),
      };
      state.resenas.push(resena);
      // Simula el disparador trg_resenas_after_insert
      const perfil = state.perfiles.find((p) => p.usuario_id === resena.proveedor_id);
      if (perfil) {
        const visibles = state.resenas.filter((r) => r.proveedor_id === resena.proveedor_id && r.visible);
        perfil.total_resenas = visibles.length;
        perfil.promedio_calificacion = Number((visibles.reduce((s, r) => s + r.calificacion, 0) / visibles.length).toFixed(2));
      }
      return { affectedRows: 1 };
    }
    if (q.includes('SELECT promedio_calificacion, total_resenas FROM perfiles_proveedor WHERE usuario_id = ?')) {
      const p = state.perfiles.find((x) => x.usuario_id === params[0]);
      return p ? [{ promedio_calificacion: p.promedio_calificacion, total_resenas: p.total_resenas }] : [];
    }

    throw new Error(`Unexpected SQL in mvpEndToEnd.test: ${q}`);
  };

  db.query = handleQuery;
  db.transaction = async (callback) => callback({ query: handleQuery });

  const srv = await startServer();

  try {
    // 1. Health check
    const ping = await fetch(`${srv.baseUrl}/ping`);
    assert.equal(ping.status, 200);

    // 2. Registro e inicio de sesión de Cliente y Proveedor
    const regCli = await fetch(`${srv.baseUrl}/auth/registro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Sofía Cliente',
        email: 'sofia@proveo.mx',
        telefono: '5510002000',
        password: 'Cliente2026!',
        rol: 'cliente',
      }),
    });
    assert.equal(regCli.status, 201);

    const regPro = await fetch(`${srv.baseUrl}/auth/registro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Miguel Plomero',
        email: 'miguel@proveo.mx',
        telefono: '5530004000',
        password: 'Proveedor2026!',
        rol: 'proveedor',
      }),
    });
    assert.equal(regPro.status, 201);
    const { user: proveedor } = await regPro.json();

    const { token: clienteToken } = await (await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sofia@proveo.mx', password: 'Cliente2026!' }),
    })).json();

    const { token: proveedorToken } = await (await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'miguel@proveo.mx', password: 'Proveedor2026!' }),
    })).json();

    // 3. Cliente crea solicitud en estado pendiente
    const futureDate = new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10);
    const solRes = await fetch(`${srv.baseUrl}/solicitudes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clienteToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        proveedor_id: proveedor.id,
        descripcion: 'Fuga de agua debajo del fregadero de la cocina',
        fecha_servicio: futureDate,
        direccion: 'Av. Reforma 123',
      }),
    });
    assert.equal(solRes.status, 201);
    const solicitud = await solRes.json();
    assert.equal(solicitud.estado, 'pendiente');
    assert.equal(solicitud.chat_habilitado, false);

    // 4. Máquina de estados (HU 16): cliente no puede aceptar; proveedor no puede saltar a finalizada
    const badClientAccept = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/estado`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${clienteToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'aceptada' }),
    });
    assert.equal(badClientAccept.status, 403);

    const badSkip = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/estado`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${proveedorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'finalizada', costo_acordado: 650 }),
    });
    assert.equal(badSkip.status, 409);

    // 5. Proveedor acepta la solicitud con costo acordado
    const acceptRes = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/estado`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${proveedorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'aceptada', costo_acordado: 650 }),
    });
    assert.equal(acceptRes.status, 200);
    const accepted = await acceptRes.json();
    assert.equal(accepted.estado, 'aceptada');
    assert.equal(accepted.chat_habilitado, true);

    // 6. Chat entre cliente y proveedor
    const msg1 = await fetch(`${srv.baseUrl}/chats/${solicitud.id}/mensajes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clienteToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contenido: 'Hola Miguel, ¿a qué hora podrías llegar?' }),
    });
    assert.equal(msg1.status, 201);

    const chatHistory = await (await fetch(`${srv.baseUrl}/chats/${solicitud.id}/mensajes`, {
      headers: { Authorization: `Bearer ${proveedorToken}` },
    })).json();
    assert.equal(chatHistory.length, 1);
    assert.match(chatHistory[0].contenido, /hora/);

    // 7. Proveedor pasa a en_proceso y luego finalizada
    const inProg = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/estado`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${proveedorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'en_proceso' }),
    });
    assert.equal(inProg.status, 200);

    const finished = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/estado`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${proveedorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'finalizada' }),
    });
    assert.equal(finished.status, 200);

    // 8. Cliente registra tarjeta tokenizada y paga el servicio
    const cardRes = await fetch(`${srv.baseUrl}/pagos/metodos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clienteToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: 'tok_sim_visa_4242_e2e_test',
        marca: 'visa',
        ultimos4: '4242',
        titular: 'Sofía Cliente',
        exp_mes: 12,
        exp_anio: new Date().getFullYear() + 2,
      }),
    });
    assert.equal(cardRes.status, 201);
    const [card] = await cardRes.json();

    const payRes = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/pago`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clienteToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ metodo_pago_id: card.id }),
    });
    assert.equal(payRes.status, 201);
    const pago = await payRes.json();
    assert.equal(pago.estado, 'aprobado');
    assert.equal(pago.monto, 650);

    // 9. Cliente califica al proveedor y se recalcula el promedio
    const revRes = await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}/resena`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clienteToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ calificacion: 5, comentario: 'Trabajo impecable y rápido' }),
    });
    assert.equal(revRes.status, 201);
    const rev = await revRes.json();
    assert.equal(rev.promedio_calificacion, 5);
    assert.equal(rev.total_resenas, 1);

    // 10. Verificar bitácora de eventos y notificaciones generadas en todo el flujo
    const detail = await (await fetch(`${srv.baseUrl}/solicitudes/${solicitud.id}`, {
      headers: { Authorization: `Bearer ${clienteToken}` },
    })).json();
    assert.equal(detail.eventos.length, 4);
    assert.equal(detail.pagada, true);
    assert.equal(detail.resena.calificacion, 5);
    assert.ok(state.notificaciones.length >= 5);
  } finally {
    await srv.close();
    db.query = originalQuery;
    db.transaction = originalTransaction;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});
