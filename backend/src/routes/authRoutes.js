const express = require('express');
const authController = require('../controllers/authController');
const autenticar = require('../middlewares/auth');

const router = express.Router();

router.post('/registro', authController.registrar);
router.post('/login', authController.iniciarSesion);
router.get('/google/config', authController.obtenerConfigGoogle);
router.post('/google', authController.autenticarConGoogle);
router.get('/me', autenticar, authController.obtenerSesion);
router.post('/recuperar', authController.solicitarRecuperacion);
router.post('/restablecer', authController.restablecerPassword);

module.exports = router;
