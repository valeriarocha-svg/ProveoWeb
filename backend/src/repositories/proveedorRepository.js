const db = require('../db');

const CATEGORIAS_JSON = `(
  SELECT JSON_ARRAYAGG(JSON_OBJECT('id', c.id, 'nombre', c.nombre, 'icono', c.icono))
  FROM proveedor_categorias pc
  JOIN categorias c ON c.id = pc.categoria_id
  WHERE pc.proveedor_id = p.usuario_id
)`;

const ORDENES = {
  calificacion: 'p.promedio_calificacion DESC, p.total_resenas DESC, u.nombre ASC',
  resenas: 'p.total_resenas DESC, p.promedio_calificacion DESC',
  nombre: 'COALESCE(p.nombre_negocio, u.nombre) ASC',
  precio: 'p.costo_aproximado IS NULL, p.costo_aproximado ASC',
};

const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&');

const buscarZonaPorCodigoPostal = async (codigoPostal) => {
  const [zona] = await db.query(
    `SELECT z.id, z.nombre, z.ciudad
     FROM codigos_postales cp
     JOIN zonas z ON z.id = cp.zona_id
     WHERE cp.codigo_postal = ?
     LIMIT 1`,
    [codigoPostal]
  );
  return zona || null;
};

const buscarZonaPorId = async (zonaId) => {
  const [zona] = await db.query('SELECT id, nombre, ciudad FROM zonas WHERE id = ?', [zonaId]);
  return zona || null;
};

// Solo aparecen proveedores activos con el perfil completo (oficio y zona capturados).
const buscarProveedores = async ({ zonaId, codigoPostal, categoriaId, texto, orden }) => {
  const condiciones = [
    "u.estatus = 'activo'",
    "u.rol = 'proveedor'",
    'p.tipo_servicio IS NOT NULL',
    'p.zona_id IS NOT NULL',
  ];
  const params = [];

  if (zonaId && codigoPostal) {
    condiciones.push('(p.zona_id = ? OR p.codigo_postal = ?)');
    params.push(zonaId, codigoPostal);
  } else if (zonaId) {
    condiciones.push('p.zona_id = ?');
    params.push(zonaId);
  } else if (codigoPostal) {
    condiciones.push('p.codigo_postal = ?');
    params.push(codigoPostal);
  }
  if (categoriaId) {
    condiciones.push('EXISTS (SELECT 1 FROM proveedor_categorias pc WHERE pc.proveedor_id = p.usuario_id AND pc.categoria_id = ?)');
    params.push(categoriaId);
  }
  if (texto) {
    const like = `%${escapeLike(texto)}%`;
    condiciones.push(`(
      u.nombre LIKE ? OR p.nombre_negocio LIKE ? OR p.tipo_servicio LIKE ? OR p.descripcion LIKE ?
      OR EXISTS (
        SELECT 1 FROM proveedor_categorias pc JOIN categorias c ON c.id = pc.categoria_id
        WHERE pc.proveedor_id = p.usuario_id AND c.nombre LIKE ?
      )
      OR EXISTS (SELECT 1 FROM servicios s WHERE s.proveedor_id = p.usuario_id AND s.titulo LIKE ?)
    )`);
    params.push(like, like, like, like, like, like);
  }

  const rows = await db.query(
    `SELECT u.id, u.nombre, p.nombre_negocio, p.tipo_servicio, p.foto_perfil_url,
            p.colonia, p.codigo_postal, p.servicio_domicilio, p.solo_cotizacion,
            p.costo_aproximado, p.promedio_calificacion, p.total_resenas,
            z.id AS zona_id, z.nombre AS zona,
            ${CATEGORIAS_JSON} AS categorias
     FROM perfiles_proveedor p
     JOIN usuarios u ON u.id = p.usuario_id
     LEFT JOIN zonas z ON z.id = p.zona_id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY ${ORDENES[orden] || ORDENES.calificacion}
     LIMIT 100`,
    params
  );
  return rows.map((row) => ({ ...row, categorias: row.categorias || [] }));
};

const listarServicios = (proveedorId) => db.query(
  `SELECT id, titulo, descripcion, precio, cotizable
   FROM servicios
   WHERE proveedor_id = ?
   ORDER BY creado_en ASC`,
  [proveedorId]
);

const obtenerResenas = async (proveedorId, { incluirOcultas = false, limite = 100 } = {}) => {
  const resenas = await db.query(
    `SELECT r.id, r.calificacion, r.comentario, r.creado_en, r.visible,
            u.nombre AS cliente_nombre, s.titulo AS servicio
     FROM resenas r
     JOIN usuarios u ON u.id = r.cliente_id
     JOIN solicitudes sol ON sol.id = r.solicitud_id
     LEFT JOIN servicios s ON s.id = sol.servicio_id
     WHERE r.proveedor_id = ? ${incluirOcultas ? '' : 'AND r.visible = TRUE'}
     ORDER BY r.creado_en DESC
     LIMIT ?`,
    [proveedorId, limite]
  );
  const conteo = await db.query(
    `SELECT calificacion, COUNT(*) AS total
     FROM resenas
     WHERE proveedor_id = ? AND visible = TRUE
     GROUP BY calificacion`,
    [proveedorId]
  );
  const desglose = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  conteo.forEach(({ calificacion, total }) => { desglose[calificacion] = Number(total); });

  return {
    desglose,
    // Por privacidad solo se muestra el nombre y la inicial del apellido del cliente.
    lista: resenas.map(({ cliente_nombre: nombre, ...resena }) => {
      const [primerNombre, apellido] = nombre.split(' ');
      return { ...resena, cliente: apellido ? `${primerNombre} ${apellido[0]}.` : primerNombre };
    }),
  };
};

const obtenerPerfilPublico = async (proveedorId) => {
  const [perfil] = await db.query(
    `SELECT u.id, u.nombre, u.creado_en AS miembro_desde, p.nombre_negocio, p.tipo_servicio,
            p.formacion, p.descripcion, p.servicio_domicilio, p.colonia, p.codigo_postal,
            p.telefono, p.foto_perfil_url, p.fotos_trabajo, p.solo_cotizacion,
            p.costo_aproximado, p.direccion_maps, p.promedio_calificacion, p.total_resenas,
            z.id AS zona_id, z.nombre AS zona, z.ciudad,
            ${CATEGORIAS_JSON} AS categorias,
            (SELECT COUNT(*) FROM solicitudes sol
             WHERE sol.proveedor_id = p.usuario_id AND sol.estado = 'finalizada') AS servicios_finalizados
     FROM perfiles_proveedor p
     JOIN usuarios u ON u.id = p.usuario_id
     LEFT JOIN zonas z ON z.id = p.zona_id
     WHERE p.usuario_id = ? AND u.estatus = 'activo' AND u.rol = 'proveedor'`,
    [proveedorId]
  );
  if (!perfil) return null;

  const [servicios, resenas] = await Promise.all([
    listarServicios(proveedorId),
    obtenerResenas(proveedorId),
  ]);

  return {
    ...perfil,
    categorias: perfil.categorias || [],
    fotos_trabajo: perfil.fotos_trabajo || [],
    servicios,
    resenas,
  };
};

const obtenerPerfil = async (usuarioId) => {
  const [perfil] = await db.query(
    `SELECT u.nombre, p.nombre_negocio, p.tipo_servicio, p.formacion,
            p.servicio_domicilio, p.colonia, p.codigo_postal, p.zona_id, p.foto_perfil_url,
            p.fotos_trabajo, p.solo_cotizacion, p.costo_aproximado,
            p.direccion_maps, p.descripcion, p.telefono,
            (SELECT JSON_ARRAYAGG(pc.categoria_id) FROM proveedor_categorias pc
             WHERE pc.proveedor_id = p.usuario_id) AS categorias
     FROM perfiles_proveedor p
     JOIN usuarios u ON u.id = p.usuario_id
     WHERE p.usuario_id = ?`,
    [usuarioId]
  );
  if (!perfil) return null;
  return { ...perfil, fotos_trabajo: perfil.fotos_trabajo || [], categorias: perfil.categorias || [] };
};

const guardarPerfil = async (usuarioId, perfil) => {
  await db.transaction(async (tx) => {
    await tx.query(
      'UPDATE usuarios SET nombre = ?, telefono = COALESCE(?, telefono) WHERE id = ?',
      [perfil.nombre, perfil.telefono, usuarioId]
    );

    await tx.query(
      `INSERT INTO perfiles_proveedor (
         usuario_id, nombre_negocio, tipo_servicio, formacion, servicio_domicilio,
         colonia, codigo_postal, zona_id, foto_perfil_url, fotos_trabajo, solo_cotizacion,
         costo_aproximado, direccion_maps, descripcion, telefono
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nombre_negocio = VALUES(nombre_negocio),
         tipo_servicio = VALUES(tipo_servicio),
         formacion = VALUES(formacion),
         servicio_domicilio = VALUES(servicio_domicilio),
         colonia = VALUES(colonia),
         codigo_postal = VALUES(codigo_postal),
         zona_id = VALUES(zona_id),
         foto_perfil_url = VALUES(foto_perfil_url),
         fotos_trabajo = VALUES(fotos_trabajo),
         solo_cotizacion = VALUES(solo_cotizacion),
         costo_aproximado = VALUES(costo_aproximado),
         direccion_maps = VALUES(direccion_maps),
         descripcion = VALUES(descripcion),
         telefono = VALUES(telefono)`,
      [
        usuarioId,
        perfil.nombre_negocio,
        perfil.tipo_servicio,
        perfil.formacion,
        perfil.servicio_domicilio,
        perfil.colonia,
        perfil.codigo_postal,
        perfil.zona_id,
        perfil.foto_perfil_url,
        JSON.stringify(perfil.fotos_trabajo),
        perfil.solo_cotizacion,
        perfil.costo_aproximado,
        perfil.direccion_maps,
        perfil.descripcion,
        perfil.telefono,
      ]
    );

    await tx.query('DELETE FROM proveedor_categorias WHERE proveedor_id = ?', [usuarioId]);
    await tx.query(
      'INSERT INTO proveedor_categorias (proveedor_id, categoria_id) VALUES ?',
      [perfil.categorias.map((categoriaId) => [usuarioId, categoriaId])]
    );
  });

  return obtenerPerfil(usuarioId);
};

const contarCategoriasExistentes = async (ids) => {
  const [row] = await db.query('SELECT COUNT(*) AS total FROM categorias WHERE id IN (?)', [ids]);
  return Number(row.total);
};

const obtenerResumen = async (proveedorId) => {
  const [[perfil], porEstado, [pagos], resenas] = await Promise.all([
    db.query(
      `SELECT promedio_calificacion, total_resenas, tipo_servicio, zona_id
       FROM perfiles_proveedor WHERE usuario_id = ?`,
      [proveedorId]
    ),
    db.query(
      'SELECT estado, COUNT(*) AS total FROM solicitudes WHERE proveedor_id = ? GROUP BY estado',
      [proveedorId]
    ),
    db.query(
      `SELECT COALESCE(SUM(pg.monto), 0) AS ingresos, COUNT(*) AS pagos
       FROM pagos pg
       JOIN solicitudes s ON s.id = pg.solicitud_id
       WHERE s.proveedor_id = ? AND pg.estado = 'aprobado'`,
      [proveedorId]
    ),
    obtenerResenas(proveedorId, { limite: 10 }),
  ]);

  const solicitudes = { pendiente: 0, aceptada: 0, rechazada: 0, en_proceso: 0, finalizada: 0, cancelada: 0 };
  porEstado.forEach(({ estado, total }) => { solicitudes[estado] = Number(total); });
  const respondidas = solicitudes.aceptada + solicitudes.en_proceso + solicitudes.finalizada + solicitudes.rechazada;
  const aceptadas = respondidas - solicitudes.rechazada;

  return {
    promedio_calificacion: perfil?.promedio_calificacion ?? 0,
    total_resenas: perfil?.total_resenas ?? 0,
    perfil_completo: Boolean(perfil?.tipo_servicio && perfil?.zona_id),
    solicitudes,
    tasa_aceptacion: respondidas ? Math.round((aceptadas / respondidas) * 100) : null,
    ingresos: Number(pagos.ingresos),
    pagos_recibidos: Number(pagos.pagos),
    resenas,
  };
};

const crearServicio = (proveedorId, servicio) => db.query(
  `INSERT INTO servicios (id, proveedor_id, titulo, descripcion, precio, cotizable)
   VALUES (?, ?, ?, ?, ?, ?)`,
  [servicio.id, proveedorId, servicio.titulo, servicio.descripcion, servicio.precio, servicio.cotizable]
);

const actualizarServicio = async (proveedorId, servicioId, servicio) => {
  const result = await db.query(
    `UPDATE servicios SET titulo = ?, descripcion = ?, precio = ?, cotizable = ?
     WHERE id = ? AND proveedor_id = ?`,
    [servicio.titulo, servicio.descripcion, servicio.precio, servicio.cotizable, servicioId, proveedorId]
  );
  return result.affectedRows > 0;
};

const eliminarServicio = async (proveedorId, servicioId) => {
  const result = await db.query('DELETE FROM servicios WHERE id = ? AND proveedor_id = ?', [servicioId, proveedorId]);
  return result.affectedRows > 0;
};

const contarServicios = async (proveedorId) => {
  const [row] = await db.query('SELECT COUNT(*) AS total FROM servicios WHERE proveedor_id = ?', [proveedorId]);
  return Number(row.total);
};

module.exports = {
  buscarZonaPorCodigoPostal,
  buscarZonaPorId,
  buscarProveedores,
  obtenerPerfilPublico,
  obtenerPerfil,
  guardarPerfil,
  contarCategoriasExistentes,
  obtenerResumen,
  obtenerResenas,
  listarServicios,
  crearServicio,
  actualizarServicio,
  eliminarServicio,
  contarServicios,
};
