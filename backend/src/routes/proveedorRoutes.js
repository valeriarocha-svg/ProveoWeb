const express = require('express');
const router = express.Router();
const proveedorController = require('../controllers/proveedorController');
const autenticar = require('../middlewares/auth');
const permitirRoles = require('../middlewares/roles');
const { uploadProfileImages } = require('../middlewares/profileImageUpload');

const soloProveedor = [autenticar, permitirRoles('proveedor')];

router.get('/buscar', proveedorController.buscar);

router.get('/perfil', soloProveedor, proveedorController.obtenerPerfil);
router.put('/perfil', soloProveedor, proveedorController.actualizarPerfil);
router.post('/perfil/imagenes', soloProveedor, uploadProfileImages, proveedorController.subirImagenesPerfil);

router.get('/servicios', soloProveedor, proveedorController.listarServicios);
router.post('/servicios', soloProveedor, proveedorController.crearServicio);
router.put('/servicios/:servicioId', soloProveedor, proveedorController.actualizarServicio);
router.delete('/servicios/:servicioId', soloProveedor, proveedorController.eliminarServicio);

router.get('/resumen', soloProveedor, proveedorController.obtenerResumen);

// Debe ir al final para no capturar las rutas anteriores.
router.get('/:id', proveedorController.obtenerPerfilPublico);

module.exports = router;
