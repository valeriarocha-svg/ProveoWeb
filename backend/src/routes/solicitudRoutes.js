const express = require('express');
const autenticar = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const solicitudService = require('../services/solicitudService');
const { asyncHandler } = require('../utils/http');

const router = express.Router();
router.use(autenticar, permitirRoles('cliente', 'proveedor'));

router.post('/', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  res.status(201).json(await solicitudService.crearSolicitud(req.user, req.body));
}));

router.get('/', asyncHandler(async (req, res) => {
  res.json(await solicitudService.listarSolicitudes(req.user, { estado: req.query.estado }));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await solicitudService.obtenerSolicitud(req.user, req.params.id));
}));

router.patch('/:id/estado', asyncHandler(async (req, res) => {
  res.json(await solicitudService.cambiarEstado(req.user, req.params.id, req.body));
}));

router.post('/:id/resena', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  res.status(201).json(await solicitudService.crearResena(req.user, req.params.id, req.body));
}));

router.post('/:id/pago', permitirRoles('cliente'), asyncHandler(async (req, res) => {
  const pago = await solicitudService.pagar(req.user, req.params.id, req.body);
  if (pago.estado === 'rechazado') return res.status(402).json({ error: pago.mensaje, pago });
  return res.status(201).json(pago);
}));

module.exports = router;
