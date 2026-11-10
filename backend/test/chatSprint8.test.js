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
