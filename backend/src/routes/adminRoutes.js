// Panel de administración (HU 27) y moderación (HU 28).
const express = require('express');
const autenticar = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const db = require('../db');
const { HttpError, asyncHandler, text } = require('../utils/http');
const { notificar } = require('../services/notificacionService');

const router = express.Router();
router.use(autenticar, permitirRoles('administrador'));

const like = (value) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

router.get('/metricas', asyncHandler(async (req, res) => {
  const [
    [usuarios], [proveedoresActivos], solicitudesPorEstado, [resenas], [pagos], porMes, topProveedores,
  ] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total,
              SUM(rol = 'cliente') AS clientes,
              SUM(rol = 'proveedor') AS proveedores,
              SUM(estatus = 'suspendido') AS suspendidos,
              SUM(creado_en >= NOW() - INTERVAL 30 DAY) AS nuevos_30_dias
       FROM usuarios WHERE rol <> 'administrador'`
    ),
    db.query(
      `SELECT COUNT(*) AS total
       FROM perfiles_proveedor p JOIN usuarios u ON u.id = p.usuario_id
       WHERE u.estatus = 'activo' AND p.tipo_servicio IS NOT NULL AND p.zona_id IS NOT NULL`
    ),
    db.query('SELECT estado, COUNT(*) AS total FROM solicitudes GROUP BY estado'),
    db.query(
      `SELECT COUNT(*) AS total, SUM(visible = FALSE) AS ocultas,
              COALESCE(ROUND(AVG(IF(visible, calificacion, NULL)), 2), 0) AS promedio
       FROM resenas`
    ),
    db.query("SELECT COUNT(*) AS total, COALESCE(SUM(monto), 0) AS monto FROM pagos WHERE estado = 'aprobado'"),
    db.query(
      `SELECT DATE_FORMAT(creado_en, '%Y-%m') AS mes, COUNT(*) AS solicitudes,
              SUM(estado = 'finalizada') AS finalizadas
       FROM solicitudes
       WHERE creado_en >= DATE_FORMAT(NOW() - INTERVAL 5 MONTH, '%Y-%m-01')
       GROUP BY mes ORDER BY mes`
    ),
    db.query(
      `SELECT u.id, COALESCE(p.nombre_negocio, u.nombre) AS nombre, p.promedio_calificacion, p.total_resenas,
              SUM(s.estado = 'finalizada') AS finalizados
       FROM perfiles_proveedor p
       JOIN usuarios u ON u.id = p.usuario_id
       LEFT JOIN solicitudes s ON s.proveedor_id = p.usuario_id
       WHERE u.estatus = 'activo'
       GROUP BY u.id, p.usuario_id
       ORDER BY finalizados DESC, p.promedio_calificacion DESC
       LIMIT 5`
    ),
  ]);

  const solicitudes = { pendiente: 0, aceptada: 0, rechazada: 0, en_proceso: 0, finalizada: 0, cancelada: 0 };
  solicitudesPorEstado.forEach(({ estado, total }) => { solicitudes[estado] = Number(total); });

  res.json({
    usuarios: {
      total: Number(usuarios.total),
      clientes: Number(usuarios.clientes || 0),
      proveedores: Number(usuarios.proveedores || 0),
      suspendidos: Number(usuarios.suspendidos || 0),
      nuevos_30_dias: Number(usuarios.nuevos_30_dias || 0),
    },
    proveedores_activos: Number(proveedoresActivos.total),
    solicitudes: { total: Object.values(solicitudes).reduce((a, b) => a + b, 0), por_estado: solicitudes },
    resenas: { total: Number(resenas.total), ocultas: Number(resenas.ocultas || 0), promedio: Number(resenas.promedio) },
    pagos: { total: Number(pagos.total), monto: Number(pagos.monto) },
    por_mes: porMes.map((row) => ({ mes: row.mes, solicitudes: Number(row.solicitudes), finalizadas: Number(row.finalizadas) })),
    top_proveedores: topProveedores.map((row) => ({ ...row, finalizados: Number(row.finalizados || 0) })),
  });
}));

router.get('/usuarios', asyncHandler(async (req, res) => {
  const q = text(req.query.q).slice(0, 100);
  const rol = text(req.query.rol);
  const estatus = text(req.query.estatus);
  const condiciones = ["u.rol <> 'administrador'"];
  const params = [];
  if (q) {
    condiciones.push('(u.nombre LIKE ? OR u.email LIKE ? OR u.telefono LIKE ? OR p.nombre_negocio LIKE ?)');
    params.push(like(q), like(q), like(q), like(q));
  }
  if (['cliente', 'proveedor'].includes(rol)) {
    condiciones.push('u.rol = ?');
    params.push(rol);
  }
  if (['activo', 'suspendido'].includes(estatus)) {
    condiciones.push('u.estatus = ?');
    params.push(estatus);
  }
  res.json(await db.query(
    `SELECT u.id, u.nombre, u.email, u.telefono, u.rol, u.estatus, u.creado_en, u.ultimo_acceso,
            p.nombre_negocio, p.promedio_calificacion, p.total_resenas
     FROM usuarios u
     LEFT JOIN perfiles_proveedor p ON p.usuario_id = u.id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY u.creado_en DESC
     LIMIT 100`,
    params
  ));
}));

router.patch('/usuarios/:id/estatus', asyncHandler(async (req, res) => {
  const estatus = text(req.body.estatus);
  const motivo = text(req.body.motivo).slice(0, 300);
  if (!['activo', 'suspendido'].includes(estatus)) throw new HttpError(400, 'El estatus debe ser activo o suspendido.');

  const [usuario] = await db.query('SELECT id, rol FROM usuarios WHERE id = ?', [req.params.id]);
  if (!usuario) throw new HttpError(404, 'El usuario no existe.');
  if (usuario.rol === 'administrador') throw new HttpError(403, 'No es posible modificar cuentas de administración.');

  await db.query('UPDATE usuarios SET estatus = ? WHERE id = ?', [estatus, req.params.id]);
  if (estatus === 'activo') {
    await notificar({
      usuarioId: req.params.id,
      tipo: 'cuenta_reactivada',
      titulo: 'Tu cuenta fue reactivada',
      mensaje: 'Ya puedes volver a usar Proveo con normalidad.',
    });
  } else if (motivo) {
    console.info(`Usuario ${req.params.id} suspendido. Motivo: ${motivo}`);
  }
  res.json({ id: req.params.id, estatus });
}));

router.get('/resenas', asyncHandler(async (req, res) => {
  const q = text(req.query.q).slice(0, 100);
  const visible = text(req.query.visible);
  const condiciones = ['1 = 1'];
  const params = [];
  if (q) {
    condiciones.push('(r.comentario LIKE ? OR uc.nombre LIKE ? OR up.nombre LIKE ? OR p.nombre_negocio LIKE ?)');
    params.push(like(q), like(q), like(q), like(q));
  }
  if (visible === 'true' || visible === 'false') {
    condiciones.push('r.visible = ?');
    params.push(visible === 'true');
  }
  res.json(await db.query(
    `SELECT r.id, r.calificacion, r.comentario, r.visible, r.motivo_moderacion, r.creado_en,
            uc.nombre AS cliente, COALESCE(p.nombre_negocio, up.nombre) AS proveedor, r.proveedor_id
     FROM resenas r
     JOIN usuarios uc ON uc.id = r.cliente_id
     JOIN usuarios up ON up.id = r.proveedor_id
     JOIN perfiles_proveedor p ON p.usuario_id = r.proveedor_id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY r.creado_en DESC
     LIMIT 100`,
    params
  ));
}));

// Ocultar una reseña la saca del promedio sin borrarla (el disparador recalcula).
router.patch('/resenas/:id', asyncHandler(async (req, res) => {
  if (typeof req.body.visible !== 'boolean') throw new HttpError(400, 'Indica si la reseña debe estar visible.');
  const motivo = text(req.body.motivo).slice(0, 500);
  const result = await db.query(
    'UPDATE resenas SET visible = ?, motivo_moderacion = ? WHERE id = ?',
    [req.body.visible, req.body.visible ? null : motivo || 'Infringe las normas de convivencia', req.params.id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'La reseña no existe.');
  res.json({ id: req.params.id, visible: req.body.visible });
}));

router.delete('/resenas/:id', asyncHandler(async (req, res) => {
  const result = await db.query('DELETE FROM resenas WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'La reseña no existe.');
  res.status(204).end();
}));

module.exports = router;
