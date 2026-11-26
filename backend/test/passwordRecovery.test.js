const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');

const db = require('../src/db');
const { createApp } = require('../src/app');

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

test('HU 29: flujo completo de recuperación y restablecimiento de contraseña de un solo uso', async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalSmtpHost = process.env.SMTP_HOST;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalQuery = db.query;
  const originalTransaction = db.transaction;

  process.env.JWT_SECRET = 'test-recovery-secret';
  delete process.env.SMTP_HOST;
  process.env.NODE_ENV = 'test';

  const user = {
    id: 'u-rec-1',
    nombre: 'Ana Recuperación',
    email: 'ana@proveo.mx',
    password_hash: await bcrypt.hash('OldPass123!', 10),
    rol: 'cliente',
    estatus: 'activo',
  };
  const resets = [];
  let resetSeq = 1;

  const handleQuery = async (sql, params = []) => {
    if (sql.includes("FROM usuarios WHERE email = ? AND estatus = 'activo'")) {
      return params[0] === user.email && user.estatus === 'activo' ? [{ id: user.id, nombre: user.nombre }] : [];
    }
    if (sql.includes('UPDATE password_resets SET usado_en = NOW() WHERE usuario_id = ?')) {
      resets.forEach((r) => {
        if (r.usuario_id === params[0] && r.usado_en === null) r.usado_en = new Date();
      });
      return { affectedRows: 1 };
    }
    if (sql.includes('INSERT INTO password_resets')) {
      resets.push({
        id: resetSeq++,
        usuario_id: params[0],
        token_hash: params[1],
        expira_en: new Date(Date.now() + Number(params[2]) * 60000),
        usado_en: null,
      });
      return { affectedRows: 1 };
    }
    if (sql.includes('FROM password_resets')) {
      const now = Date.now();
      const found = resets.find((r) => r.token_hash === params[0] && r.usado_en === null && r.expira_en.getTime() > now);
      return found ? [{ id: found.id, usuario_id: found.usuario_id }] : [];
    }
    if (sql.includes('UPDATE usuarios SET password_hash = ? WHERE id = ?')) {
      if (params[1] === user.id) user.password_hash = params[0];
      return { affectedRows: 1 };
    }
    if (sql.includes('UPDATE password_resets SET usado_en = NOW() WHERE id = ?')) {
      const found = resets.find((r) => r.id === params[0]);
      if (found) found.usado_en = new Date();
      return { affectedRows: 1 };
    }
    if (sql.includes('FROM usuarios WHERE email = ?')) {
      return params[0] === user.email ? [{ ...user }] : [];
    }
    if (sql.includes('UPDATE usuarios SET ultimo_acceso')) {
      return { affectedRows: 1 };
    }
    throw new Error(`Unexpected SQL in passwordRecovery.test: ${sql}`);
  };

  db.query = handleQuery;
  db.transaction = async (callback) => callback({ query: handleQuery });

  const srv = await startServer();

  try {
    // 1. Correo inexistente devuelve mensaje genérico sin revelar existencia
    const unknownRes = await fetch(`${srv.baseUrl}/auth/recuperar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'noexiste@proveo.mx' }),
    });
    const unknownBody = await unknownRes.json();
    assert.equal(unknownRes.status, 200);
    assert.equal(unknownBody.enlace_desarrollo, undefined);

    // 2. Correo existente genera token y devuelve enlace_desarrollo sin SMTP
    const req1Res = await fetch(`${srv.baseUrl}/auth/recuperar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ANA@proveo.mx' }),
    });
    const req1Body = await req1Res.json();
    assert.equal(req1Res.status, 200);
    assert.equal(req1Body.mensaje, unknownBody.mensaje);
    assert.ok(req1Body.enlace_desarrollo);
    const token1 = new URL(req1Body.enlace_desarrollo).searchParams.get('token');
    assert.match(token1, /^[a-f0-9]{64}$/);

    // 3. Solicitar un segundo enlace invalida el primero
    const req2Res = await fetch(`${srv.baseUrl}/auth/recuperar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@proveo.mx' }),
    });
    const req2Body = await req2Res.json();
    const token2 = new URL(req2Body.enlace_desarrollo).searchParams.get('token');
    assert.notEqual(token1, token2);

    const oldTokenRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token1, password: 'NewPassword1!' }),
    });
    assert.equal(oldTokenRes.status, 400);

    // 4. Contraseña débil rechazada con 400
    const weakRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token2, password: 'debil' }),
    });
    assert.equal(weakRes.status, 400);

    // 5. Restablecer con token vigente actualiza contraseña
    const resetRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token2, password: 'NewPassword1!' }),
    });
    assert.equal(resetRes.status, 200);

    // 6. Reutilizar el mismo token falla (un solo uso)
    const reuseRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token2, password: 'OtraPassword1!' }),
    });
    assert.equal(reuseRes.status, 400);

    // 7. Token expirado es rechazado con 400
    const req3Res = await fetch(`${srv.baseUrl}/auth/recuperar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@proveo.mx' }),
    });
    const req3Body = await req3Res.json();
    const expiredToken = new URL(req3Body.enlace_desarrollo).searchParams.get('token');
    resets[resets.length - 1].expira_en = new Date(Date.now() - 60000);

    const expiredRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: expiredToken, password: 'ExpPassword1!' }),
    });
    assert.equal(expiredRes.status, 400);

    // 8. Usuario suspendido no genera enlace de recuperación
    user.estatus = 'suspendido';
    const suspReqRes = await fetch(`${srv.baseUrl}/auth/recuperar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@proveo.mx' }),
    });
    const suspReqBody = await suspReqRes.json();
    assert.equal(suspReqRes.status, 200);
    assert.equal(suspReqBody.enlace_desarrollo, undefined);
    user.estatus = 'activo';

    // 9. Login con contraseña anterior falla y con la nueva funciona
    const oldLoginRes = await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@proveo.mx', password: 'OldPass123!' }),
    });
    assert.equal(oldLoginRes.status, 401);

    const newLoginRes = await fetch(`${srv.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@proveo.mx', password: 'NewPassword1!' }),
    });
    assert.equal(newLoginRes.status, 200);
    const newLogin = await newLoginRes.json();
    assert.ok(newLogin.token);
  } finally {
    await srv.close();
    db.query = originalQuery;
    db.transaction = originalTransaction;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = originalSmtpHost;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
});
