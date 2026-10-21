const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const pool = require('../config/db');
const { normalizeMexicanPhone } = require('../utils/mexicanPhone');

const ROLES_PERMITIDOS = ['cliente', 'proveedor'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // bcrypt solo considera los primeros 72 bytes
const BCRYPT_ROUNDS = 10;

// Tabla oficial: usuarios (id, nombre, email, telefono, password_hash, rol, estatus).
// El frontend espera "role", asi que la columna rol se expone con ese nombre.
const usuarioPublico = (u) => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  role: u.rol,
});

const crearToken = (u) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET debe estar configurada para emitir tokens de sesion.');
  }
  return jwt.sign(
    { role: u.rol },
    process.env.JWT_SECRET,
    { subject: String(u.id), expiresIn: '7d' }
  );
};

const register = async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const { password, role } = req.body;
  const nombreIngresado = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
  const nombre = nombreIngresado || email.split('@')[0];

  if (!email || !password || !role) {
    return res.status(400).json({ error: 'Correo, contrasena y tipo de cuenta son obligatorios' });
  }
  if (!EMAIL_REGEX.test(email) || email.length > 150) {
    return res.status(400).json({ error: 'Correo electronico invalido' });
  }
  if (nombre.length > 100) {
    return res.status(400).json({ error: 'El nombre no debe superar 100 caracteres' });
  }
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    return res.status(400).json({ error: `La contrasena debe tener al menos ${PASSWORD_MIN} caracteres` });
  }
  if (password.length > PASSWORD_MAX) {
    return res.status(400).json({ error: `La contrasena no debe superar los ${PASSWORD_MAX} caracteres` });
  }
  if (!ROLES_PERMITIDOS.includes(role)) {
    return res.status(400).json({ error: 'Tipo de cuenta invalido' });
  }

  let telefono = null;
  if (typeof req.body.telefono === 'string' && req.body.telefono.trim()) {
    telefono = normalizeMexicanPhone(req.body.telefono);
    if (!telefono) {
      return res.status(400).json({ error: 'Ingresa un telefono mexicano valido de 10 digitos, con o sin +52' });
    }
  }

  try {
    const [existente] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (existente.length > 0) {
      return res.status(409).json({ error: 'El correo ya esta registrado' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await db.transaction(async (conn) => {
      const [result] = await conn.query(
        'INSERT INTO usuarios (nombre, email, telefono, password_hash, rol) VALUES (?, ?, ?, ?, ?)',
        [nombre, email, telefono, passwordHash, role]
      );
      if (role === 'proveedor') {
        await conn.query(
          'INSERT INTO perfiles_proveedor (usuario_id, telefono) VALUES (?, ?)',
          [result.insertId, telefono]
        );
      }
      return { id: result.insertId, nombre, email, rol: role };
    });

    return res.status(201).json({
      mensaje: 'Registro exitoso. Inicia sesion para continuar.',
      user: usuarioPublico(user),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      const campo = String(err.message).includes('telefono') ? 'telefono' : 'correo';
      return res.status(409).json({ error: `Ya existe una cuenta con ese ${campo}` });
    }
    console.error('Error al registrar usuario:', err);
    return res.status(500).json({ error: 'No fue posible completar el registro' });
  }
};

const login = async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const { password } = req.body;

  if (!email || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Correo y contrasena son obligatorios' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, nombre, email, password_hash, rol, estatus FROM usuarios WHERE email = ?',
      [email]
    );
    const user = rows[0];

    if (!user || user.estatus !== 'activo' || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Correo o contrasena incorrectos' });
    }

    return res.status(200).json({
      token: crearToken(user),
      user: usuarioPublico(user),
    });
  } catch (err) {
    console.error('Error al iniciar sesion:', err);
    return res.status(500).json({ error: 'No fue posible iniciar sesion.' });
  }
};

// GET /api/auth/perfil - requiere token valido
const perfil = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, nombre, email, rol FROM usuarios WHERE id = ? AND estatus = 'activo'",
      [req.user.id]
    );
    if (!rows[0]) {
      return res.status(401).json({ error: 'La sesion ya no es valida' });
    }
    return res.json({ user: usuarioPublico(rows[0]) });
  } catch (err) {
    console.error('Error al obtener perfil:', err);
    return res.status(500).json({ error: 'No fue posible obtener el perfil' });
  }
};

// registrar / iniciarSesion se mantienen como alias porque authRoutes.js los importa.
module.exports = { register, login, perfil, registrar: register, iniciarSesion: login };