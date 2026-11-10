// Chat vinculado a una solicitud (HU 17 a HU 22). Los mensajes se guardan en MySQL,
// se registra la actividad de cada participante y se soporta reconexión idempotente con client_id.
const crypto = require('crypto');
const db = require('../db');
const { HttpError, isDuplicate } = require('../utils/http');
const { ESTADOS_CON_CHAT } = require('../utils/estados');

// HU 21: segundos durante los cuales se considera activa/conectada a la contraparte en el chat.
const VENTANA_ACTIVO_SEG = 30;

const registrarActividad = (userId) => db.query(
  'UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?',
  [userId]
);

// HU 17: solo el cliente y el proveedor de una solicitud aceptada acceden a su conversación.
const verificarAcceso = async (user, solicitudId) => {
  const [solicitud] = await db.query(
    'SELECT id, cliente_id, proveedor_id, estado FROM solicitudes WHERE id = ?',
    [solicitudId]
  );
  if (!solicitud) throw new HttpError(404, 'La conversación no existe.');
  if (solicitud.cliente_id !== user.id && solicitud.proveedor_id !== user.id) {
    throw new HttpError(403, 'No tienes acceso a esta conversación.');
  }
  if (!ESTADOS_CON_CHAT.includes(solicitud.estado)) {
    throw new HttpError(409, 'El chat se habilita cuando el proveedor acepta la solicitud.');
  }
  return solicitud;
};

// HU 19, HU 20 y HU 21: bandeja ordenada por el mensaje más reciente, con contador de no leídos
// e indicador de actividad/conexión de la contraparte.
const listarConversaciones = async (user) => {
  await registrarActividad(user.id);
  const filas = await db.query(
    `SELECT s.id AS solicitud_id, s.estado, s.descripcion,
            IF(s.cliente_id = ?, COALESCE(p.nombre_negocio, up.nombre), uc.nombre) AS contraparte_nombre,
            IF(s.cliente_id = ?, up.ultimo_acceso, uc.ultimo_acceso) AS contraparte_ultimo_acceso,
            TIMESTAMPDIFF(SECOND, IF(s.cliente_id = ?, up.ultimo_acceso, uc.ultimo_acceso), NOW()) <= ? AS contraparte_activa,
            (SELECT m.contenido FROM mensajes_chat m WHERE m.solicitud_id = s.id
             ORDER BY m.creado_en DESC LIMIT 1) AS ultimo_mensaje,
            (SELECT COUNT(*) FROM mensajes_chat m
             WHERE m.solicitud_id = s.id AND m.emisor_id <> ? AND m.leido_en IS NULL) AS no_leidos,
            COALESCE((SELECT MAX(m.creado_en) FROM mensajes_chat m WHERE m.solicitud_id = s.id), s.actualizado_en) AS actividad
     FROM solicitudes s
     JOIN usuarios uc ON uc.id = s.cliente_id
     JOIN usuarios up ON up.id = s.proveedor_id
     JOIN perfiles_proveedor p ON p.usuario_id = s.proveedor_id
     WHERE (s.cliente_id = ? OR s.proveedor_id = ?) AND s.estado IN (?)
     ORDER BY actividad DESC`,
    [user.id, user.id, user.id, VENTANA_ACTIVO_SEG, user.id, user.id, user.id, ESTADOS_CON_CHAT]
  );
  return filas.map((f) => ({
    ...f,
    contraparte_activa: Boolean(f.contraparte_activa),
  }));
};

// HU 18: mensajes en orden cronológico. Al abrir la conversación se marcan como leídos (HU 20)
// y se actualiza la marca de actividad del usuario (HU 21).
const obtenerMensajes = async (user, solicitudId) => {
  await verificarAcceso(user, solicitudId);
  await registrarActividad(user.id);
  await db.query(
    `UPDATE mensajes_chat SET leido_en = CURRENT_TIMESTAMP(3)
     WHERE solicitud_id = ? AND emisor_id <> ? AND leido_en IS NULL`,
    [solicitudId, user.id]
  );
  return db.query(
    `SELECT id, emisor_id, contenido, client_id, creado_en, leido_en
     FROM mensajes_chat WHERE solicitud_id = ? ORDER BY creado_en ASC`,
    [solicitudId]
  );
};

// HU 22: guarda el mensaje en la base de datos e impide duplicados cuando el cliente
// reenvía automáticamente mensajes pendientes tras recuperar la conexión (client_id).
const enviarMensaje = async (user, solicitudId, contenido, clientId = null) => {
  const texto = typeof contenido === 'string' ? contenido.trim() : '';
  if (!texto || texto.length > 2000) throw new HttpError(400, 'Escribe un mensaje de hasta 2000 caracteres.');
  const normalClientId = typeof clientId === 'string' && clientId.trim() && clientId.trim().length <= 64
    ? clientId.trim()
    : null;

  await verificarAcceso(user, solicitudId);
  await registrarActividad(user.id);

  if (normalClientId) {
    const [existente] = await db.query(
      'SELECT id, emisor_id, contenido, client_id, creado_en, leido_en FROM mensajes_chat WHERE emisor_id = ? AND client_id = ?',
      [user.id, normalClientId]
    );
    if (existente) return existente;
  }

  const id = crypto.randomUUID();
  try {
    await db.query(
      'INSERT INTO mensajes_chat (id, solicitud_id, emisor_id, contenido, client_id) VALUES (?, ?, ?, ?, ?)',
      [id, solicitudId, user.id, texto, normalClientId]
    );
  } catch (error) {
    if (normalClientId && isDuplicate(error, 'uq_mensajes_client_id')) {
      const [existente] = await db.query(
        'SELECT id, emisor_id, contenido, client_id, creado_en, leido_en FROM mensajes_chat WHERE emisor_id = ? AND client_id = ?',
        [user.id, normalClientId]
      );
      if (existente) return existente;
    }
    throw error;
  }

  return {
    id,
    emisor_id: user.id,
    contenido: texto,
    client_id: normalClientId,
    creado_en: new Date().toISOString(),
    leido_en: null,
  };
};

module.exports = { listarConversaciones, obtenerMensajes, enviarMensaje, VENTANA_ACTIVO_SEG };
