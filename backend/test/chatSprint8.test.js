const test = require('node:test');
const assert = require('node:assert/strict');

const dbPath = require.resolve('../src/db');
let db;
try {
  db = require('../src/db');
} catch {
  db = { query: async () => [], transaction: async (fn) => fn(db), close: async () => {} };
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
}

const chatService = require('../src/services/chatService');

test('[HU 20] listarConversaciones devuelve el contador de mensajes no leídos en la bandeja', async () => {
  const originalQuery = db.query;
  const queries = [];

  db.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('FROM solicitudes s')) {
      return [
        {
          solicitud_id: 'sol-1',
          estado: 'aceptada',
          descripcion: 'Reparación de fuga',
          contraparte_nombre: 'Plomería Pérez',
          contraparte_ultimo_acceso: '2026-11-09T18:00:00.000Z',
          contraparte_activa: 1,
          ultimo_mensaje: 'Llego en 20 minutos',
          no_leidos: 3,
          actividad: '2026-11-09T18:00:00.000Z',
        },
      ];
    }
    return { affectedRows: 1 };
  };

  try {
    const user = { id: 'cliente-1', rol: 'cliente' };
    const conversaciones = await chatService.listarConversaciones(user);

    assert.equal(conversaciones.length, 1);
    assert.equal(conversaciones[0].solicitud_id, 'sol-1');
    assert.equal(conversaciones[0].no_leidos, 3);
    const selectQuery = queries.find((q) => q.sql.includes('FROM solicitudes s'));
    assert.ok(selectQuery.sql.includes('m.leido_en IS NULL'), 'Debe contar los mensajes con leido_en IS NULL');
  } finally {
    db.query = originalQuery;
  }
});

test('[HU 20] obtenerMensajes marca automáticamente como leídos los mensajes pendientes al abrir la conversación', async () => {
  const originalQuery = db.query;
  const queries = [];

  db.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('FROM solicitudes WHERE id = ?')) {
      return [{ id: 'sol-1', cliente_id: 'cliente-1', proveedor_id: 'prov-1', estado: 'aceptada' }];
    }
    if (sql.includes('UPDATE mensajes_chat SET leido_en')) {
      return { affectedRows: 2 };
    }
    if (sql.includes('FROM mensajes_chat WHERE solicitud_id = ?')) {
      return [
        {
          id: 'msg-1',
          emisor_id: 'prov-1',
          contenido: 'Hola, ya voy en camino',
          client_id: 'cid-1',
          creado_en: '2026-11-09T18:00:00.000Z',
          leido_en: '2026-11-09T18:05:00.000Z',
        },
      ];
    }
    return { affectedRows: 1 };
  };

  try {
    const user = { id: 'cliente-1', rol: 'cliente' };
    const mensajes = await chatService.obtenerMensajes(user, 'sol-1');

    const updateQuery = queries.find((q) => q.sql.includes('UPDATE mensajes_chat SET leido_en'));
    assert.ok(updateQuery, 'Debe ejecutar UPDATE para marcar mensajes como leídos');
    assert.deepEqual(updateQuery.params, ['sol-1', 'cliente-1']);
    assert.equal(mensajes.length, 1);
    assert.ok(mensajes[0].leido_en, 'El mensaje devuelto tiene marca de lectura');
  } finally {
    db.query = originalQuery;
  }
});

test('[HU 21] registra la actividad del usuario y calcula el estado de conexión de la contraparte', async () => {
  const originalQuery = db.query;
  const queries = [];

  db.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('FROM solicitudes s')) {
      return [
        {
          solicitud_id: 'sol-activa',
          estado: 'en_proceso',
          descripcion: 'Instalar calentador',
          contraparte_nombre: 'Plomería Pérez',
          contraparte_ultimo_acceso: '2026-11-09T18:10:00.000Z',
          contraparte_activa: 1,
          ultimo_mensaje: 'Voy en camino',
          no_leidos: 0,
          actividad: '2026-11-09T18:10:00.000Z',
        },
        {
          solicitud_id: 'sol-inactiva',
          estado: 'aceptada',
          descripcion: 'Closet a la medida',
          contraparte_nombre: 'Carpintería Sánchez',
          contraparte_ultimo_acceso: '2026-11-09T12:00:00.000Z',
          contraparte_activa: 0,
          ultimo_mensaje: 'Paso el lunes',
          no_leidos: 1,
          actividad: '2026-11-09T12:00:00.000Z',
        },
      ];
    }
    return { affectedRows: 1 };
  };

  try {
    const user = { id: 'cliente-1', rol: 'cliente' };
    const conversaciones = await chatService.listarConversaciones(user);

    const activityUpdate = queries.find((q) => q.sql.includes('UPDATE usuarios SET ultimo_acceso = NOW()'));
    assert.ok(activityUpdate, 'Debe actualizar ultimo_acceso del usuario activo en el chat');
    assert.deepEqual(activityUpdate.params, ['cliente-1']);

    assert.equal(conversaciones[0].contraparte_activa, true);
    assert.equal(conversaciones[1].contraparte_activa, false);
    assert.equal(conversaciones[0].contraparte_ultimo_acceso, '2026-11-09T18:10:00.000Z');
  } finally {
    db.query = originalQuery;
  }
});

test('[HU 22] enviarMensaje persiste el mensaje en BD y evita duplicados al reconectar usando client_id', async () => {
  const originalQuery = db.query;
  const mensajesGuardados = [];

  db.query = async (sql, params) => {
    if (sql.includes('FROM solicitudes WHERE id = ?')) {
      return [{ id: 'sol-1', cliente_id: 'cliente-1', proveedor_id: 'prov-1', estado: 'aceptada' }];
    }
    if (sql.includes('UPDATE usuarios SET ultimo_acceso')) {
      return { affectedRows: 1 };
    }
    if (sql.includes('FROM mensajes_chat WHERE emisor_id = ? AND client_id = ?')) {
      const [emisorId, clientId] = params;
      return mensajesGuardados.filter((m) => m.emisor_id === emisorId && m.client_id === clientId);
    }
    if (sql.includes('INSERT INTO mensajes_chat')) {
      const [id, solicitud_id, emisor_id, contenido, client_id] = params;
      const nuevo = {
        id,
        solicitud_id,
        emisor_id,
        contenido,
        client_id,
        creado_en: '2026-11-09T19:00:00.000Z',
        leido_en: null,
      };
      mensajesGuardados.push(nuevo);
      return { affectedRows: 1 };
    }
    return [];
  };

  try {
    const user = { id: 'cliente-1', rol: 'cliente' };
    const primero = await chatService.enviarMensaje(user, 'sol-1', '  Mensaje escrito sin red  ', 'client-uuid-123');
    const reintento = await chatService.enviarMensaje(user, 'sol-1', 'Mensaje escrito sin red', 'client-uuid-123');

    assert.equal(mensajesGuardados.length, 1, 'El mensaje solo debe insertarse una vez aunque se reintente tras reconexión');
    assert.equal(primero.contenido, 'Mensaje escrito sin red');
    assert.equal(primero.client_id, 'client-uuid-123');
    assert.equal(reintento.id, primero.id);
    assert.equal(reintento.client_id, 'client-uuid-123');
  } finally {
    db.query = originalQuery;
  }
});
