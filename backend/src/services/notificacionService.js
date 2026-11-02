const db = require('../db');

// Guarda una notificación para el usuario (HU 10, HU 11, HU 14). La interfaz las consulta
// periódicamente. Llámala después de confirmar la transacción que originó el aviso.
const notificar = async ({ usuarioId, tipo, titulo, mensaje, enlace = null }) => {
  try {
    await db.query(
      `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, enlace)
       VALUES (?, ?, ?, ?, ?)`,
      [usuarioId, tipo, titulo, mensaje.slice(0, 500), enlace]
    );
  } catch (error) {
    // Una notificación fallida no debe revertir la acción principal.
    console.error('No fue posible guardar la notificación:', error);
  }
};

module.exports = { notificar };
