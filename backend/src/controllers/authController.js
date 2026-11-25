const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { normalizeMexicanPhone } = require('../utils/mexicanPhone');
const { validatePassword, PASSWORD_RULE_MESSAGE } = require('../utils/passwordPolicy');
const { HttpError, asyncHandler, isDuplicate, text } = require('../utils/http');
const { enviarCorreo, correoConfigurado } = require('../services/correoService');
const {
  getGoogleClientId,
  isGoogleAuthConfigured,
  verifyGoogleIdToken,
} = require('../services/googleAuthService');

const RESET_TTL_MINUTES = 30;

const publicUser = (user) => ({
  id: user.id,
  nombre: user.nombre,
  email: user.email,
  rol: user.rol,
});

const crearToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET debe estar configurada para emitir tokens de sesión.');
  }

  return jwt.sign(
    { rol: user.rol },
    process.env.JWT_SECRET,
    { subject: user.id, expiresIn: '7d' }
  );
};

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const registrar = asyncHandler(async (req, res) => {
  const { password, rol } = req.body;
  const nombre = text(req.body.nombre);
  const email = text(req.body.email).toLowerCase();

  if (!nombre || nombre.length > 100) {
    throw new HttpError(400, 'El nombre es obligatorio y no debe superar 100 caracteres.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    throw new HttpError(400, 'Ingresa un correo electrónico válido.');
  }
  if (!validatePassword(password)) {
    throw new HttpError(400, PASSWORD_RULE_MESSAGE);
  }
  const telefono = normalizeMexicanPhone(req.body.telefono);
  if (!telefono) {
    throw new HttpError(400, 'Ingresa un teléfono mexicano válido de 10 dígitos, con o sin el prefijo +52.');
  }
  if (!['cliente', 'proveedor'].includes(rol)) {
    throw new HttpError(400, 'El tipo de cuenta debe ser cliente o proveedor.');
  }

  const [duplicate] = await db.query(
    `SELECT
       EXISTS (SELECT 1 FROM usuarios WHERE email = ?) AS email_exists,
       EXISTS (SELECT 1 FROM usuarios WHERE telefono = ?) AS telefono_exists`,
    [email, telefono]
  );
  if (duplicate.email_exists) {
    throw new HttpError(409, 'Ya existe una cuenta con ese correo electrónico.');
  }
  if (duplicate.telefono_exists) {
    throw new HttpError(409, 'Ya existe una cuenta con ese número de teléfono.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = { id: crypto.randomUUID(), nombre, email, rol };

  try {
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO usuarios (id, nombre, email, telefono, password_hash, rol)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [user.id, nombre, email, telefono, passwordHash, rol]
      );
      if (rol === 'proveedor') {
        await tx.query(
          'INSERT INTO perfiles_proveedor (usuario_id, telefono, fotos_trabajo) VALUES (?, ?, JSON_ARRAY())',
          [user.id, telefono]
        );
      }
    });
  } catch (error) {
    if (isDuplicate(error, 'uq_usuarios_email')) {
      throw new HttpError(409, 'Ya existe una cuenta con ese correo electrónico.');
    }
    if (isDuplicate(error, 'uq_usuarios_telefono')) {
      throw new HttpError(409, 'Ya existe una cuenta con ese número de teléfono.');
    }
    throw error;
  }

  return res.status(201).json({
    mensaje: 'Registro exitoso. Inicia sesión para continuar.',
    user: publicUser(user),
  });
});

// El rol se toma de la cuenta: cada usuario llega a su panel sin elegir el tipo de cuenta.
const iniciarSesion = asyncHandler(async (req, res) => {
  const email = text(req.body.email).toLowerCase();
  const { password } = req.body;

  if (!email || typeof password !== 'string' || !password) {
    throw new HttpError(400, 'El correo y la contraseña son obligatorios.');
  }

  const [user] = await db.query(
    'SELECT id, nombre, email, password_hash, rol, estatus FROM usuarios WHERE email = ?',
    [email]
  );

  if (!user) {
    throw new HttpError(401, 'Correo o contraseña incorrectos.');
  }
  if (!user.password_hash) {
    throw new HttpError(401, 'Esta cuenta usa inicio de sesión con Google. Ingresa con Google o solicita restablecer tu contraseña.');
  }
  if (!(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Correo o contraseña incorrectos.');
  }
  if (user.estatus !== 'activo') {
    throw new HttpError(403, 'Tu cuenta fue suspendida. Escríbenos a soporte@proveo.mx para más información.');
  }

  await db.query('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?', [user.id]);

  return res.status(200).json({
    token: crearToken(user),
    user: publicUser(user),
  });
});

const obtenerConfigGoogle = (req, res) => {
  const clientId = getGoogleClientId();
  return res.status(200).json({
    enabled: isGoogleAuthConfigured(),
    clientId: clientId || null,
  });
};

// Registro e inicio de sesión mediante cuenta de Google (Google Identity Services).
const autenticarConGoogle = asyncHandler(async (req, res) => {
  const { credential } = req.body;
  const rol = text(req.body.rol);

  const googleProfile = await verifyGoogleIdToken(credential);

  const [existingUser] = await db.query(
    `SELECT id, nombre, email, rol, estatus, google_id, auth_provider, avatar_url
     FROM usuarios
     WHERE google_id = ? OR email = ?
     LIMIT 1`,
    [googleProfile.googleId, googleProfile.email]
  );

  if (existingUser) {
    if (existingUser.estatus !== 'activo') {
      throw new HttpError(403, 'Tu cuenta fue suspendida. Escríbenos a soporte@proveo.mx para más información.');
    }

    if (!existingUser.google_id) {
      await db.query(
        'UPDATE usuarios SET google_id = ?, avatar_url = COALESCE(avatar_url, ?), ultimo_acceso = NOW() WHERE id = ?',
        [googleProfile.googleId, googleProfile.avatarUrl, existingUser.id]
      );
    } else {
      await db.query(
        'UPDATE usuarios SET avatar_url = COALESCE(avatar_url, ?), ultimo_acceso = NOW() WHERE id = ?',
        [googleProfile.avatarUrl, existingUser.id]
      );
    }

    return res.status(200).json({
      token: crearToken(existingUser),
      user: publicUser(existingUser),
      isNewUser: false,
    });
  }

  if (!rol) {
    return res.status(200).json({
      requiresRoleSelection: true,
      profile: {
        nombre: googleProfile.nombre,
        email: googleProfile.email,
        avatarUrl: googleProfile.avatarUrl,
      },
    });
  }

  if (!['cliente', 'proveedor'].includes(rol)) {
    throw new HttpError(400, 'El tipo de cuenta debe ser cliente o proveedor.');
  }

  const newUser = {
    id: crypto.randomUUID(),
    nombre: googleProfile.nombre,
    email: googleProfile.email,
    rol,
  };

  try {
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO usuarios (id, nombre, email, telefono, password_hash, google_id, auth_provider, avatar_url, rol, ultimo_acceso)
         VALUES (?, ?, ?, NULL, NULL, ?, 'google', ?, ?, NOW())`,
        [newUser.id, newUser.nombre, newUser.email, googleProfile.googleId, googleProfile.avatarUrl, rol]
      );
      if (rol === 'proveedor') {
        await tx.query(
          'INSERT INTO perfiles_proveedor (usuario_id, foto_perfil_url, fotos_trabajo) VALUES (?, ?, JSON_ARRAY())',
          [newUser.id, googleProfile.avatarUrl]
        );
      }
    });
  } catch (error) {
    if (isDuplicate(error, 'uq_usuarios_email') || isDuplicate(error, 'uq_usuarios_google_id')) {
      throw new HttpError(409, 'Ya existe una cuenta vinculada a este correo de Google.');
    }
    throw error;
  }

  return res.status(201).json({
    token: crearToken(newUser),
    user: publicUser(newUser),
    isNewUser: true,
  });
});

const obtenerSesion = asyncHandler(async (req, res) => {
  const [user] = await db.query('SELECT id, nombre, email, rol FROM usuarios WHERE id = ?', [req.user.id]);
  if (!user) throw new HttpError(404, 'La cuenta no existe.');
  return res.json({ user: publicUser(user) });
});

// HU 29: genera un enlace de un solo uso. La respuesta es la misma exista o no el
// correo, para no revelar qué direcciones están registradas.
const solicitarRecuperacion = asyncHandler(async (req, res) => {
  const email = text(req.body.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Ingresa un correo electrónico válido.');
  }

  const respuesta = {
    mensaje: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. El enlace vence en 30 minutos.',
  };

  const [user] = await db.query(
    "SELECT id, nombre FROM usuarios WHERE email = ? AND estatus = 'activo'",
    [email]
  );
  if (!user) return res.json(respuesta);

  const token = crypto.randomBytes(32).toString('hex');
  await db.transaction(async (tx) => {
    // Un nuevo enlace invalida los anteriores que sigan sin usarse.
    await tx.query(
      'UPDATE password_resets SET usado_en = NOW() WHERE usuario_id = ? AND usado_en IS NULL',
      [user.id]
    );
    await tx.query(
      `INSERT INTO password_resets (usuario_id, token_hash, expira_en)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [user.id, hashToken(token), RESET_TTL_MINUTES]
    );
  });

  const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  const enlace = `${baseUrl}/restablecer-password?token=${token}`;
  await enviarCorreo({
    para: email,
    asunto: 'Restablece tu contraseña de Proveo',
    texto: `Hola ${user.nombre}:\n\nUsa este enlace para crear una nueva contraseña (vence en ${RESET_TTL_MINUTES} minutos y solo funciona una vez):\n${enlace}\n\nSi no lo solicitaste, ignora este correo.`,
    html: `<p>Hola <strong>${user.nombre}</strong>:</p><p>Usa este enlace para crear una nueva contraseña (vence en ${RESET_TTL_MINUTES} minutos y solo funciona una vez):</p><p><a href="${enlace}">${enlace}</a></p><p>Si no lo solicitaste, puedes ignorar este correo.</p>`,
  });

  // Sin servidor de correo en desarrollo, el enlace se devuelve para poder completar el flujo.
  if (!correoConfigurado() && process.env.NODE_ENV !== 'production') {
    respuesta.enlace_desarrollo = enlace;
  }
  return res.json(respuesta);
});

const restablecerPassword = asyncHandler(async (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token : '';
  const { password } = req.body;

  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new HttpError(400, 'El enlace de recuperación no es válido.');
  }
  if (!validatePassword(password)) {
    throw new HttpError(400, PASSWORD_RULE_MESSAGE);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await db.transaction(async (tx) => {
    const [reset] = await tx.query(
      `SELECT id, usuario_id FROM password_resets
       WHERE token_hash = ? AND usado_en IS NULL AND expira_en > NOW()
       FOR UPDATE`,
      [hashToken(token)]
    );
    if (!reset) {
      throw new HttpError(400, 'El enlace de recuperación ya se usó o expiró. Solicita uno nuevo.');
    }
    await tx.query('UPDATE usuarios SET password_hash = ? WHERE id = ?', [passwordHash, reset.usuario_id]);
    await tx.query('UPDATE password_resets SET usado_en = NOW() WHERE id = ?', [reset.id]);
  });

  return res.json({ mensaje: 'Tu contraseña se actualizó. Ya puedes iniciar sesión.' });
});

module.exports = {
  registrar,
  iniciarSesion,
  obtenerConfigGoogle,
  autenticarConGoogle,
  obtenerSesion,
  solicitarRecuperacion,
  restablecerPassword,
};
