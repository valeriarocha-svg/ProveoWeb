const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');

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

test('HU 27 y HU 28: métricas globales, control de acceso, baja/reactivación de usuarios y moderación de reseñas', async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalQuery = db.query;

  process.env.JWT_SECRET = 'test-admin-secret';

  const users = [
    { id: 'u-admin', nombre: 'Admin Proveo', email: 'admin@proveo.mx', telefono: '+525500000001', rol: 'administrador', estatus: 'activo', creado_en: '2026-10-01', ultimo_acceso: null },
    { id: 'u-cli-1', nombre: 'Laura Cliente', email: 'laura@proveo.mx', telefono: '+525511111111', rol: 'cliente', estatus: 'activo', creado_en: '2026-11-10', ultimo_acceso: null },
    { id: 'u-pro-1', nombre: 'Roberto Pérez', email: 'roberto@proveo.mx', telefono: '+525522222222', rol: 'proveedor', estatus: 'activo', creado_en: '2026-11-12', ultimo_acceso: null, nombre_negocio: 'Plomería Pérez', promedio_calificacion: 4.5, total_resenas: 2 },
  ];
  const resenas = [
    { id: 'r-1', calificacion: 5, comentario: 'Excelente servicio puntual', visible: true, motivo_moderacion: null, creado_en: '2026-11-20', cliente: 'Laura Cliente', proveedor: 'Plomería Pérez', proveedor_id: 'u-pro-1' },
    { id: 'r-2', calificacion: 1, comentario: 'Comentario ofensivo de prueba', visible: true, motivo_moderacion: null, creado_en: '2026-11-21', cliente: 'Laura Cliente', proveedor: 'Plomería Pérez', proveedor_id: 'u-pro-1' },
  ];
  const notificaciones = [];

  db.query = async (sql, params = []) => {
    if (sql.includes('SELECT nombre, rol, estatus FROM usuarios WHERE id = ?')) {
      const found = users.find((u) => u.id === params[0]);
      return found ? [{ nombre: found.nombre, rol: found.rol, estatus: found.estatus }] : [];
    }
    if (sql.includes('SELECT id, nombre, email, rol FROM usuarios WHERE id = ?')) {
      const found = users.find((u) => u.id === params[0]);
      return found ? [{ id: found.id, nombre: found.nombre, email: found.email, rol: found.rol }] : [];
    }
    // Métricas (HU 27)
    if (sql.includes("SUM(rol = 'cliente')")) {
      const nonAdmin = users.filter((u) => u.rol !== 'administrador');
      return [{
        total: nonAdmin.length,
        clientes: nonAdmin.filter((u) => u.rol === 'cliente').length,
        proveedores: nonAdmin.filter((u) => u.rol === 'proveedor').length,
        suspendidos: nonAdmin.filter((u) => u.estatus === 'suspendido').length,
        nuevos_30_dias: nonAdmin.length,
      }];
    }
    if (sql.includes('FROM perfiles_proveedor p JOIN usuarios u')) {
      return [{ total: users.filter((u) => u.rol === 'proveedor' && u.estatus === 'activo').length }];
    }
    if (sql.includes('SELECT estado, COUNT(*) AS total FROM solicitudes')) {
      return [
        { estado: 'pendiente', total: 2 },
        { estado: 'finalizada', total: 5 },
      ];
    }
    if (sql.includes('SUM(visible = FALSE) AS ocultas')) {
      const visibles = resenas.filter((r) => r.visible);
      const promedio = visibles.length ? visibles.reduce((s, r) => s + r.calificacion, 0) / visibles.length : 0;
      return [{ total: resenas.length, ocultas: resenas.length - visibles.length, promedio }];
    }
    if (sql.includes("FROM pagos WHERE estado = 'aprobado'")) {
      return [{ total: 4, monto: 3200 }];
    }
    if (sql.includes("DATE_FORMAT(creado_en, '%Y-%m') AS mes")) {
      return [{ mes: '2026-11', solicitudes: 7, finalizadas: 5 }];
    }
    if (sql.includes('ORDER BY finalizados DESC, p.promedio_calificacion DESC')) {
      return [{ id: 'u-pro-1', nombre: 'Plomería Pérez', promedio_calificacion: 4.5, total_resenas: 2, finalizados: 5 }];
    }
    // Usuarios (HU 28)
    if (sql.includes('FROM usuarios u') && sql.includes('LEFT JOIN perfiles_proveedor p')) {
      let list = users.filter((u) => u.rol !== 'administrador');
      let idx = 0;
      if (sql.includes('u.nombre LIKE ?')) {
        const needle = params[idx].replace(/%/g, '').toLowerCase();
        idx += 4;
        list = list.filter((u) =>
          u.nombre.toLowerCase().includes(needle)
          || u.email.toLowerCase().includes(needle)
          || (u.nombre_negocio || '').toLowerCase().includes(needle)
        );
      }
      if (sql.includes('u.rol = ?')) {
        const rol = params[idx++];
        list = list.filter((u) => u.rol === rol);
      }
      if (sql.includes('u.estatus = ?')) {
        const est = params[idx++];
        list = list.filter((u) => u.estatus === est);
      }
      return list;
    }
    if (sql.includes('SELECT id, rol FROM usuarios WHERE id = ?')) {
      const found = users.find((u) => u.id === params[0]);
      return found ? [{ id: found.id, rol: found.rol }] : [];
    }
    if (sql.includes('UPDATE usuarios SET estatus = ? WHERE id = ?')) {
      const found = users.find((u) => u.id === params[1]);
      if (found) found.estatus = params[0];
      return { affectedRows: found ? 1 : 0 };
    }
    if (sql.includes('INSERT INTO notificaciones')) {
      notificaciones.push({ usuarioId: params[0], tipo: params[1], titulo: params[2], mensaje: params[3] });
      return { affectedRows: 1 };
    }
    // Reseñas (HU 28)
    if (sql.includes('FROM resenas r')) {
      let list = [...resenas];
      let idx = 0;
      if (sql.includes('r.comentario LIKE ?')) {
        const needle = params[idx].replace(/%/g, '').toLowerCase();
        idx += 4;
        list = list.filter((r) =>
          r.comentario.toLowerCase().includes(needle)
          || r.cliente.toLowerCase().includes(needle)
          || r.proveedor.toLowerCase().includes(needle)
        );
      }
      if (sql.includes('r.visible = ?')) {
        const vis = params[idx++];
        list = list.filter((r) => r.visible === vis);
      }
      return list;
    }
    if (sql.includes('UPDATE resenas SET visible = ?, motivo_moderacion = ? WHERE id = ?')) {
      const found = resenas.find((r) => r.id === params[2]);
      if (!found) return { affectedRows: 0 };
      found.visible = params[0];
      found.motivo_moderacion = params[1];
      return { affectedRows: 1 };
    }
    if (sql.includes('DELETE FROM resenas WHERE id = ?')) {
      const index = resenas.findIndex((r) => r.id === params[0]);
      if (index === -1) return { affectedRows: 0 };
      resenas.splice(index, 1);
      return { affectedRows: 1 };
    }
    throw new Error(`Unexpected SQL in adminModeration.test: ${sql}`);
  };

  const tokenFor = (u) => jwt.sign({ rol: u.rol }, process.env.JWT_SECRET, { subject: u.id, expiresIn: '1h' });
  const adminToken = tokenFor(users[0]);
  const clientToken = tokenFor(users[1]);
  const providerToken = tokenFor(users[2]);

  const srv = await startServer();

  try {
    // 1. Control de acceso: sin token -> 401; cliente o proveedor -> 403
    assert.equal((await fetch(`${srv.baseUrl}/admin/metricas`)).status, 401);
    assert.equal((await fetch(`${srv.baseUrl}/admin/metricas`, { headers: { Authorization: `Bearer ${clientToken}` } })).status, 403);
    assert.equal((await fetch(`${srv.baseUrl}/admin/metricas`, { headers: { Authorization: `Bearer ${providerToken}` } })).status, 403);

    // 2. HU 27: Admin obtiene métricas globales completas
    const metRes = await fetch(`${srv.baseUrl}/admin/metricas`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(metRes.status, 200);
    const metricas = await metRes.json();
    assert.equal(metricas.usuarios.total, 2);
    assert.equal(metricas.proveedores_activos, 1);
    assert.equal(metricas.solicitudes.total, 7);
    assert.equal(metricas.solicitudes.por_estado.finalizada, 5);
    assert.equal(metricas.pagos.monto, 3200);
    assert.equal(metricas.por_mes.length, 1);
    assert.equal(metricas.top_proveedores[0].nombre, 'Plomería Pérez');

    // 3. HU 28: Listar y filtrar usuarios por rol y estatus
    const provListRes = await fetch(`${srv.baseUrl}/admin/usuarios?rol=proveedor`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const provList = await provListRes.json();
    assert.equal(provList.length, 1);
    assert.equal(provList[0].id, 'u-pro-1');

    // 4. HU 28: No se puede suspender a un administrador
    const suspAdminRes = await fetch(`${srv.baseUrl}/admin/usuarios/u-admin/estatus`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estatus: 'suspendido' }),
    });
    assert.equal(suspAdminRes.status, 403);

    // 5. HU 28: Dar de baja a un usuario revoca inmediatamente su sesión activa
    const suspClientRes = await fetch(`${srv.baseUrl}/admin/usuarios/u-cli-1/estatus`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estatus: 'suspendido', motivo: 'Incumplimiento de términos' }),
    });
    assert.equal(suspClientRes.status, 200);

    const revokedMe = await fetch(`${srv.baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(revokedMe.status, 401);

    // Filtrar usuarios suspendidos
    const suspList = await (await fetch(`${srv.baseUrl}/admin/usuarios?estatus=suspendido`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })).json();
    assert.equal(suspList.length, 1);
    assert.equal(suspList[0].id, 'u-cli-1');

    // 6. Reactivar usuario restaura acceso y envía notificación
    const reactRes = await fetch(`${srv.baseUrl}/admin/usuarios/u-cli-1/estatus`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estatus: 'activo' }),
    });
    assert.equal(reactRes.status, 200);
    assert.equal(notificaciones.length, 1);
    assert.equal(notificaciones[0].tipo, 'cuenta_reactivada');

    const restoredMe = await fetch(`${srv.baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(restoredMe.status, 200);

    // 7. HU 28: Moderación de reseñas (ocultar con motivo, filtrar, mostrar y eliminar)
    const hideRes = await fetch(`${srv.baseUrl}/admin/resenas/r-2`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ visible: false, motivo: 'Lenguaje inapropiado' }),
    });
    assert.equal(hideRes.status, 200);

    const hiddenList = await (await fetch(`${srv.baseUrl}/admin/resenas?visible=false`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })).json();
    assert.equal(hiddenList.length, 1);
    assert.equal(hiddenList[0].motivo_moderacion, 'Lenguaje inapropiado');

    const delRes = await fetch(`${srv.baseUrl}/admin/resenas/r-2`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 204);
    assert.equal(resenas.length, 1);
  } finally {
    await srv.close();
    db.query = originalQuery;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});
