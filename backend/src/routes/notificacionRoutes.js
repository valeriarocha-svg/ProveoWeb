const express = require('express');
const autenticar = require('../middlewares/auth');
const db = require('../db');
const { asyncHandler } = require('../utils/http');

const router = express.Router();
router.use(autenticar);

router.get('/', asyncHandler(async (req, res) => {
  const [items, [conteo]] = await Promise.all([
    db.query(
      `SELECT id, tipo, titulo, mensaje, enlace, leida, creado_en
       FROM notificaciones WHERE usuario_id = ?
       ORDER BY creado_en DESC, id DESC LIMIT 30`,
      [req.user.id]
    ),
    db.query('SELECT COUNT(*) AS total FROM notificaciones WHERE usuario_id = ? AND leida = FALSE', [req.user.id]),
  ]);
  res.json({ no_leidas: Number(conteo.total), items });
}));

// Sin ids marca todas como leídas.
router.post('/leer', asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.filter(Number.isInteger) : [];
  if (ids.length) {
    await db.query('UPDATE notificaciones SET leida = TRUE WHERE usuario_id = ? AND id IN (?)', [req.user.id, ids]);
  } else {
    await db.query('UPDATE notificaciones SET leida = TRUE WHERE usuario_id = ?', [req.user.id]);
  }
  res.status(204).end();
}));

module.exports = router;
