const crypto = require('crypto');
const path = require('path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env.local') });

const db = require('../db');
const { validatePassword, PASSWORD_RULE_MESSAGE } = require('../utils/passwordPolicy');

const DEFAULT_NOMBRE = 'Administración Proveo';

const main = async () => {
  const [argEmail, argPassword, argNombre] = process.argv.slice(2);
  const email = (argEmail || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = argPassword || process.env.ADMIN_PASSWORD || '';
  const nombreExplicito = (argNombre || process.env.ADMIN_NOMBRE || '').trim();
  const nombre = nombreExplicito || DEFAULT_NOMBRE;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    console.error('Uso: node src/scripts/crearAdmin.js <correo> <contrasena> [nombre]');
    console.error('Error: proporciona un correo electrónico válido.');
    process.exitCode = 1;
    return;
  }

  if (!validatePassword(password)) {
    console.error(`Error: ${PASSWORD_RULE_MESSAGE}`);
    process.exitCode = 1;
    return;
  }

  if (nombre.length > 100) {
    console.error('Error: el nombre no debe superar 100 caracteres.');
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [existente] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);

  if (existente) {
    await db.query(
      `UPDATE usuarios
       SET rol = 'administrador', estatus = 'activo', password_hash = ?, nombre = COALESCE(?, nombre)
       WHERE id = ?`,
      [passwordHash, nombreExplicito || null, existente.id]
    );
    console.log(`Cuenta existente actualizada como administrador activo: ${email}`);
  } else {
    await db.query(
      `INSERT INTO usuarios (id, nombre, email, telefono, password_hash, auth_provider, rol, estatus)
       VALUES (?, ?, ?, NULL, ?, 'local', 'administrador', 'activo')`,
      [crypto.randomUUID(), nombre, email, passwordHash]
    );
    console.log(`Administrador creado correctamente: ${email}`);
  }
};

main()
  .catch((error) => {
    console.error('Error al crear el administrador:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
