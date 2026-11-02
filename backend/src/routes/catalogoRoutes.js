const express = require('express');
const db = require('../db');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

router.get('/zonas', asyncHandler(async (req, res) => {
  res.json(await db.query('SELECT id, nombre, ciudad, estado FROM zonas ORDER BY ciudad, nombre'));
}));

router.get('/categorias', asyncHandler(async (req, res) => {
  res.json(await db.query(
    `SELECT c.id, c.nombre, c.icono, COUNT(u.id) AS total_proveedores
     FROM categorias c
     LEFT JOIN proveedor_categorias pc ON pc.categoria_id = c.id
     LEFT JOIN perfiles_proveedor p ON p.usuario_id = pc.proveedor_id AND p.zona_id IS NOT NULL
     LEFT JOIN usuarios u ON u.id = p.usuario_id AND u.estatus = 'activo'
     GROUP BY c.id, c.nombre, c.icono
     ORDER BY c.nombre`
  ));
}));

// Autocompletado de colonia y zona al capturar un código postal.
router.get('/codigos-postales/:cp', asyncHandler(async (req, res) => {
  if (!/^\d{5}$/.test(req.params.cp)) return res.json([]);
  return res.json(await db.query(
    `SELECT cp.codigo_postal, cp.colonia, z.id AS zona_id, z.nombre AS zona
     FROM codigos_postales cp
     JOIN zonas z ON z.id = cp.zona_id
     WHERE cp.codigo_postal = ?
     ORDER BY cp.colonia`,
    [req.params.cp]
  ));
}));

module.exports = router;
