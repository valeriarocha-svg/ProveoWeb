const { once } = require('node:events');
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const db = require('../src/db');
const { createApp } = require('../src/app');

const startServer = async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api/v1`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
};

test('Scrum 10: control de acceso admin (HU 27/28) y validaciones de recuperación de contraseña (HU 29)', async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalQuery = db.query;
  const originalTransaction = db.transaction;

  process.env.JWT_SECRET = 'test-scrum10-secret';
  process.env.NODE_ENV = 'production';

  const users = [
    { id: 'admin-1', nombre: 'Admin', email: 'admin@proveo.mx', rol: 'administrador', estatus: 'activo' },
    { id: 'client-1', nombre: 'Ana', email: 'cliente@proveo.mx', rol: 'cliente', estatus: 'activo' },
  ];

  const handleQuery = async (sql, params = []) => {
    const normalized = sql.replace(/\s+/g, ' ').trim().toUpperCase();

    if (normalized.startsWith('SELECT') && normalized.includes('FROM USUARIOS WHERE ID = ?')) {
      return users.filter((u) => u.id === params[0]);
    }
    if (normalized.startsWith('SELECT') && normalized.includes('FROM USUARIOS WHERE EMAIL = ?')) {
      return users.filter((u) => u.email === params[0]);
    }
    if (normalized.startsWith('UPDATE USUARIOS SET ESTATUS = ? WHERE ID = ?')) {
      const target = users.find((u) => u.id === params[1]);
      if (target) target.estatus = params[0];
      return { affectedRows: target ? 1 : 0 };
    }
    if (normalized.startsWith('INSERT INTO NOTIFICACIONES')) {
      return { affectedRows: 1 };
    }
    if (normalized.startsWith('SELECT') && normalized.includes('FROM PASSWORD_RESETS')) {
      return [];
    }
    return [];
  };

  db.query = handleQuery;
  db.transaction = async (callback) => callback({ query: handleQuery });

  const adminToken = jwt.sign({ sub: 'admin-1', rol: 'administrador' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const clientToken = jwt.sign({ sub: 'client-1', rol: 'cliente' }, process.env.JWT_SECRET, { expiresIn: '1h' });

  const srv = await startServer();

  try {
    // 1. HU 27/28: Acceso sin token a /admin/metricas -> 401
    const noAuthRes = await fetch(`${srv.baseUrl}/admin/metricas`);
    assert.equal(noAuthRes.status, 401);

    // 2. HU 27/28: Usuario con rol cliente intentando entrar a /admin/metricas -> 403
    const forbiddenRes = await fetch(`${srv.baseUrl}/admin/metricas`, {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(forbiddenRes.status, 403);

    // 3. HU 28: El administrador no puede suspender otra cuenta administradora -> 403
    const selfSuspendRes = await fetch(`${srv.baseUrl}/admin/usuarios/admin-1/estatus`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ estatus: 'suspendido' }),
    });
    assert.equal(selfSuspendRes.status, 403);

    // 4. HU 28: Estatus inválido rechazado -> 400
    const badStatusRes = await fetch(`${srv.baseUrl}/admin/usuarios/client-1/estatus`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ estatus: 'eliminado' }),
    });
    assert.equal(badStatusRes.status, 400);

    // 5. HU 28: Baja válida de cliente -> 200 y el estatus cambia en memoria
    const suspendClientRes = await fetch(`${srv.baseUrl}/admin/usuarios/client-1/estatus`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ estatus: 'suspendido', motivo: 'Incumplimiento de términos' }),
    });
    assert.equal(suspendClientRes.status, 200);
    assert.equal(users.find((u) => u.id === 'client-1').estatus, 'suspendido');

    // 6. HU 29: Recuperación para correo inexistente devuelve 200 genérico y NO expone enlace en producción
    const recRes = await fetch(`${srv.baseUrl}/auth/recuperar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'noexiste@proveo.mx' }),
    });
    assert.equal(recRes.status, 200);
    const recBody = await recRes.json();
    assert.equal(recBody.enlace_desarrollo, undefined);

    // 7. HU 29: Token con formato inválido en /auth/restablecer -> 400
    const badTokenRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'token-invalido', password: 'Password2026!' }),
    });
    assert.equal(badTokenRes.status, 400);

    // 8. HU 29: Contraseña débil en /auth/restablecer -> 400
    const weakPwRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'a'.repeat(64), password: '123' }),
    });
    assert.equal(weakPwRes.status, 400);

    // 9. HU 29: Token con formato válido pero inexistente/expirado -> 400
    const expiredTokenRes = await fetch(`${srv.baseUrl}/auth/restablecer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'b'.repeat(64), password: 'Password2026!' }),
    });
    assert.equal(expiredTokenRes.status, 400);
  } finally {
    await srv.close();
    db.query = originalQuery;
    db.transaction = originalTransaction;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
});