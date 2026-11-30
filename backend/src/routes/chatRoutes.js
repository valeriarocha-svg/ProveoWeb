const express = require('express');
const autenticar = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const chatService = require('../services/chatService');
const { asyncHandler } = require('../utils/http');

const router = express.Router();
router.use(autenticar, permitirRoles('cliente', 'proveedor'));

router.get('/', asyncHandler(async (req, res) => {
  res.json(await chatService.listarConversaciones(req.user));
}));

router.get('/:solicitudId/mensajes', asyncHandler(async (req, res) => {
  res.json(await chatService.obtenerMensajes(req.user, req.params.solicitudId));
}));

router.post('/:solicitudId/mensajes', asyncHandler(async (req, res) => {
  res.status(201).json(
    await chatService.enviarMensaje(req.user, req.params.solicitudId, req.body.contenido, req.body.client_id)
  );
}));

module.exports = router;
