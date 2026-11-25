const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');

const db = require('../src/db');
const { createApp } = require('../src/app');
const { setGoogleTokenVerifier } = require('../src/services/googleAuthService');

const startServer = async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    baseUrl: `http://127.0.0.1:${server.address().port}/api/v1`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
};

test('Google Auth: config, registro, selección de rol, vinculación de cuenta existente y bloqueo de suspendidos', async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const originalQuery = db.query;
  const originalTransaction = db.transaction;

  process.env.JWT_SECRET = 'test-google-auth-secret';
  process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

  const users = [];
  const profiles = [];

  const tokens = {
    'token-new-user': {
      sub: 'google-sub-001',
      email: 'nuevo.google@proveo.mx',
      email_verified: true,
      name: 'Valeria Google',
      picture: 'https://lh3.googleusercontent.com/a/valeria',
    },
    'token-new-provider': {
      sub: 'google-sub-002',
      email: 'pro.google@proveo.mx',
      email_verified: true,
      name: 'Carlos Electricista',
      picture: 'https://lh3.googleusercontent.com/a/carlos',
    },
    'token-existing-local': {
      sub: 'google-sub-003',
      email: 'local@proveo.mx',
      email_verified: true,
      name: 'Usuario Local',
      picture: 'https://lh3.googleusercontent.com/a/local',
    },
    'token-suspended': {
      sub: 'google-sub-004',
      email: 'suspendido@proveo.mx',
      email_verified: true,
      name: 'Usuario Suspendido',
      picture: null,
    },
  };

  users.push(
    {
      id: 'u-local-1',
      nombre: 'Usuario Local',
      email: 'local@proveo.mx',
      telefono: '+525511112222',
      password_hash: 'hashed-pw',
      google_id: null,
      auth_provider: 'local',
      avatar_url: null,
      rol: 'cliente',
      estatus: 'activo',
    },
    {
      id: 'u-susp-1',
      nombre: 'Usuario Suspendido',
      email: 'suspendido@proveo.mx',
      telefono: null,
      password_hash: null,
      google_id: 'google-sub-004',
      auth_provider: 'google',
      avatar_url: null,
      rol: 'cliente',
      estatus: 'suspendido',
    }
  );

  setGoogleTokenVerifier(async (credential) => {
    if (!tokens[credential]) throw new Error('Invalid token');
    return tokens[credential];
  });

  const handleQuery = async (sql, params = []) => {
    if (sql.includes('WHERE google_id = ? OR email = ?')) {
      const found = users.find((u) => u.google_id === params[0] || u.email === params[1]);
      return found ? [{ ...found }] : [];
    }
    if (sql.includes('FROM usuarios WHERE email = ?')) {
      const found = users.find((u) => u.email === params[0]);
      return found ? [{ ...found }] : [];
    }
    if (sql.includes('SELECT nombre, rol, estatus FROM usuarios WHERE id = ?')) {
      const found = users.find((u) => u.id === params[0]);
      return found ? [{ nombre: found.nombre, rol: found.rol, estatus: found.estatus }] : [];
    }
    if (sql.includes('SELECT id, nombre, email, rol FROM usuarios WHERE id = ?')) {
      const found = users.find((u) => u.id === params[0]);
      return found ? [{ id: found.id, nombre: found.nombre, email: found.email, rol: found.rol }] : [];
    }
    if (sql.includes('UPDATE usuarios SET google_id = ?')) {
      const found = users.find((u) => u.id === params[2]);
      if (found) {
        found.google_id = params[0];
        found.avatar_url = found.avatar_url || params[1];
      }
      return { affectedRows: found ? 1 : 0 };
    }
    if (sql.includes('UPDATE usuarios SET avatar_url =')) {
      const found = users.find((u) => u.id === params[1]);
      if (found) found.avatar_url = found.avatar_url || params[0];
      return { affectedRows: found ? 1 : 0 };
    }
    if (sql.includes('INSERT INTO usuarios')) {
      users.push({
        id: params[0],
        nombre: params[1],
        email: params[2],
        telefono: null,
        password_hash: null,
        google_id: params[3],
        auth_provider: 'google',
        avatar_url: params[4],
        rol: params[5],
        estatus: 'activo',
      });
      return { affectedRows: 1 };
    }
    if (sql.includes('INSERT INTO perfiles_proveedor')) {
      profiles.push({ usuario_id: params[0], foto_perfil_url: params[1] });
      return { affectedRows: 1 };
    }
    throw new Error(`Unexpected SQL in googleAuth.test: ${sql}`);
  };

  db.query = handleQuery;
  db.transaction = async (callback) => callback({ query: handleQuery });

  const srv = await startServer();

  try {
    // 1. Config endpoint
    const cfgRes = await fetch(`${srv.baseUrl}/auth/google/config`);
    const cfg = await cfgRes.json();
    assert.equal(cfgRes.status, 200);
    assert.equal(cfg.enabled, true);
    assert.equal(cfg.clientId, 'test-client-id.apps.googleusercontent.com');

    // 2. Nuevo usuario sin rol -> pide selección de rol
    const noRoleRes = await fetch(`${srv.baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'token-new-user' }),
    });
    const noRole = await noRoleRes.json();
    assert.equal(noRoleRes.status, 200);
    assert.equal(noRole.requiresRoleSelection, true);
    assert.equal(noRole.profile.email, 'nuevo.google@proveo.mx');

    // 3. Registro de nuevo cliente con Google
    const regClientRes = await fetch(`${srv.baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'token-new-user', rol: 'cliente' }),
    });
    const regClient = await regClientRes.json();
    assert.equal(regClientRes.status, 201);
    assert.equal(regClient.isNewUser, true);
    assert.equal(regClient.user.rol, 'cliente');
    assert.equal(regClient.user.email, 'nuevo.google@proveo.mx');
    const decoded = jwt.verify(regClient.token, process.env.JWT_SECRET);
    assert.equal(decoded.sub, regClient.user.id);

    // 4. La sesión emitida funciona en /auth/me
    const meRes = await fetch(`${srv.baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${regClient.token}` },
    });
    assert.equal(meRes.status, 200);
    const me = await meRes.json();
    assert.equal(me.user.email, 'nuevo.google@proveo.mx');

    // 5. Intentar login local sin contraseña en cuenta Google responde 401 amigable (no 500)
    const localLoginRes = await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nuevo.google@proveo.mx', password: 'Password1!' }),
    });
    assert.equal(localLoginRes.status, 401);
    const localLoginBody = await localLoginRes.json();
    assert.match(localLoginBody.error, /Google/i);

    // 6. Registro de nuevo proveedor con Google crea su perfil en perfiles_proveedor
    const regProvRes = await fetch(`${srv.baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'token-new-provider', rol: 'proveedor' }),
    });
    const regProv = await regProvRes.json();
    assert.equal(regProvRes.status, 201);
    assert.equal(regProv.user.rol, 'proveedor');
    assert.equal(profiles.length, 1);
    assert.equal(profiles[0].usuario_id, regProv.user.id);

    // 7. Usuario local existente se vincula automáticamente por correo al entrar con Google
    const linkRes = await fetch(`${srv.baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'token-existing-local' }),
    });
    const linked = await linkRes.json();
    assert.equal(linkRes.status, 200);
    assert.equal(linked.isNewUser, false);
    assert.equal(linked.user.id, 'u-local-1');
    assert.equal(users.find((u) => u.id === 'u-local-1').google_id, 'google-sub-003');

    // 8. Usuario suspendido es bloqueado con 403
    const suspRes = await fetch(`${srv.baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'token-suspended' }),
    });
    assert.equal(suspRes.status, 403);

    // 9. Token de Google inválido es rechazado con 401
    const badRes = await fetch(`${srv.baseUrl}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'invalid-google-jwt' }),
    });
    assert.equal(badRes.status, 401);
  } finally {
    await srv.close();
    setGoogleTokenVerifier(null);
    db.query = originalQuery;
    db.transaction = originalTransaction;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalGoogleClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalGoogleClientId;
  }
});
