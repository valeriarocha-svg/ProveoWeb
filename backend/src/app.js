const fs = require('fs');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const proveedorRoutes = require('./routes/proveedorRoutes');
const catalogoRoutes = require('./routes/catalogoRoutes');
const solicitudRoutes = require('./routes/solicitudRoutes');
const chatRoutes = require('./routes/chatRoutes');
const notificacionRoutes = require('./routes/notificacionRoutes');
const pagoRoutes = require('./routes/pagoRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { uploadsPath } = require('./middlewares/profileImageUpload');

const corsOrigins = () => (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);

const createApp = () => {
  const app = express();
  fs.mkdirSync(uploadsPath, { recursive: true });

  const origins = corsOrigins();
  app.use(cors(origins.length ? { origin: origins } : undefined));
  app.use(express.json({ limit: '100kb' }));
  app.use('/uploads', express.static(uploadsPath));

  app.get('/api/v1/ping', (req, res) => {
    res.status(200).json({ mensaje: 'Backend de Proveo conectado' });
  });
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/catalogos', catalogoRoutes);
  app.use('/api/v1/proveedores', proveedorRoutes);
  app.use('/api/v1/solicitudes', solicitudRoutes);
  app.use('/api/v1/chats', chatRoutes);
  app.use('/api/v1/notificaciones', notificacionRoutes);
  app.use('/api/v1/pagos', pagoRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'El recurso solicitado no existe.' });
  });

  // Manejador central: los HttpError llevan su código; el resto se registra y responde 500.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido.' });
    }
    if (error.status && error.status < 500) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error(`Error en ${req.method} ${req.originalUrl}:`, error);
    return res.status(500).json({ error: 'Ocurrió un error inesperado. Intenta de nuevo.' });
  });

  return app;
};

module.exports = { createApp, corsOrigins };
