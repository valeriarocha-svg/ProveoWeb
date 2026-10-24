// Métodos de pago e historial de pagos simulados.
const crypto = require('crypto');
const express = require('express');
const autenticar = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const db = require('../db');
const { HttpError, asyncHandler } = require('../utils/http');
const { validarMetodoPago } = require('../utils/metodoPago');

const MAX_TARJETAS = 5;
const router = express.Router();
router.use(autenticar);

const listarMetodos = (usuarioId) => db.query(
  `SELECT id, marca, ultimos4, titular, exp_mes, exp_anio, predeterminado, creado_en
   FROM metodos_pago WHERE usuario_id = ?
   ORDER BY predeterminado DESC, creado_en DESC`,
  [usuarioId]
);

router.get('/metodos', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  res.json(await listarMetodos(req.user.id));
}));

router.post('/metodos', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  const { error, valor } = validarMetodoPago(req.body);
  if (error) throw new HttpError(400, error);

  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const metodos = await tx.query('SELECT id FROM metodos_pago WHERE usuario_id = ? FOR UPDATE', [req.user.id]);
    if (metodos.length >= MAX_TARJETAS) {
      throw new HttpError(400, `Puedes guardar hasta ${MAX_TARJETAS} tarjetas. Elimina una para agregar otra.`);
    }
    // La primera tarjeta siempre queda como predeterminada.
    const predeterminado = metodos.length === 0 || req.body.predeterminado === true;
    if (predeterminado) {
      await tx.query('UPDATE metodos_pago SET predeterminado = FALSE WHERE usuario_id = ?', [req.user.id]);
    }
    await tx.query(
      `INSERT INTO metodos_pago (id, usuario_id, token, marca, ultimos4, titular, exp_mes, exp_anio, predeterminado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.user.id, valor.token, valor.marca, valor.ultimos4, valor.titular, valor.exp_mes, valor.exp_anio, predeterminado]
    );
  });

  res.status(201).json(await listarMetodos(req.user.id));
}));

router.patch('/metodos/:id/predeterminado', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  await db.transaction(async (tx) => {
    const [metodo] = await tx.query(
      'SELECT id FROM metodos_pago WHERE id = ? AND usuario_id = ? FOR UPDATE',
      [req.params.id, req.user.id]
    );
    if (!metodo) throw new HttpError(404, 'La tarjeta no existe.');
    await tx.query('UPDATE metodos_pago SET predeterminado = (id = ?) WHERE usuario_id = ?', [req.params.id, req.user.id]);
  });
  res.json(await listarMetodos(req.user.id));
}));

router.delete('/metodos/:id', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  await db.transaction(async (tx) => {
    const [metodo] = await tx.query(
      'SELECT id, predeterminado FROM metodos_pago WHERE id = ? AND usuario_id = ? FOR UPDATE',
      [req.params.id, req.user.id]
    );
    if (!metodo) throw new HttpError(404, 'La tarjeta no existe.');
    await tx.query('DELETE FROM metodos_pago WHERE id = ?', [req.params.id]);
    if (metodo.predeterminado) {
      await tx.query(
        `UPDATE metodos_pago SET predeterminado = TRUE
         WHERE usuario_id = ? ORDER BY creado_en DESC LIMIT 1`,
        [req.user.id]
      );
    }
  });
  res.json(await listarMetodos(req.user.id));
}));

// Pagos hechos (cliente) o recibidos (proveedor).
router.get('/', permitirRoles('cliente', 'proveedor'), asyncHandler(async (req, res) => {
  const columna = req.user.rol === 'proveedor' ? 's.proveedor_id' : 'pg.cliente_id';
  res.json(await db.query(
    `SELECT pg.id, pg.solicitud_id, pg.monto, pg.estado, pg.referencia, pg.marca, pg.ultimos4,
            pg.mensaje, pg.creado_en, sv.titulo AS servicio, s.descripcion,
            uc.nombre AS cliente_nombre, COALESCE(p.nombre_negocio, up.nombre) AS proveedor_nombre
     FROM pagos pg
     JOIN solicitudes s ON s.id = pg.solicitud_id
     JOIN usuarios uc ON uc.id = s.cliente_id
     JOIN usuarios up ON up.id = s.proveedor_id
     JOIN perfiles_proveedor p ON p.usuario_id = s.proveedor_id
     LEFT JOIN servicios sv ON sv.id = s.servicio_id
     WHERE ${columna} = ? ${req.user.rol === 'proveedor' ? "AND pg.estado = 'aprobado'" : ''}
     ORDER BY pg.creado_en DESC
     LIMIT 200`,
    [req.user.id]
  ));
}));

module.exports = router;
