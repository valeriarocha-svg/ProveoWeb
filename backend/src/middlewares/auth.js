const jwt = require('jsonwebtoken');
const db = require('../db');

const verificarToken = (token) => {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  if (!payload.sub || !payload.rol) throw new Error('Token incompleto');
  return { id: payload.sub, rol: payload.rol };
};

// Además de validar el JWT, comprueba que la cuenta siga activa: una cuenta dada
// de baja por el administrador pierde el acceso de inmediato (HU 28).
const autenticar = async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Se requiere iniciar sesión.' });
  }
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET no está configurada.');
    return res.status(500).json({ error: 'La autenticación no está configurada en el servidor.' });
  }

  let user;
  try {
    user = verificarToken(token);
  } catch {
    return res.status(401).json({ error: 'La sesión no es válida o ha expirado.' });
  }

  try {
    const [cuenta] = await db.query('SELECT nombre, rol, estatus FROM usuarios WHERE id = ?', [user.id]);
    if (!cuenta || cuenta.estatus !== 'activo' || cuenta.rol !== user.rol) {
      return res.status(401).json({ error: 'Tu cuenta no está activa. Inicia sesión de nuevo.' });
    }
    req.user = { ...user, nombre: cuenta.nombre };
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = autenticar;
module.exports.verificarToken = verificarToken;
