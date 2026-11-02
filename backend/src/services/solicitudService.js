const crypto = require('crypto');
const db = require('../db');
const { HttpError } = require('../utils/http');
const {
  ESTADOS, ESTADOS_CON_CHAT, ESTADOS_PAGABLES, validarTransicion, accionesDisponibles,
} = require('../utils/estados');
const { procesarCargoSimulado } = require('../utils/metodoPago');
const { notificar } = require('./notificacionService');

const SELECT_SOLICITUD = `
  SELECT s.id, s.descripcion, s.fecha_servicio, s.direccion, s.costo_acordado, s.estado, s.motivo,
         s.creado_en, s.actualizado_en, s.servicio_id, sv.titulo AS servicio,
         s.cliente_id, uc.nombre AS cliente_nombre, uc.telefono AS cliente_telefono,
         s.proveedor_id, up.nombre AS proveedor_nombre, p.nombre_negocio, p.foto_perfil_url,
         p.telefono AS proveedor_telefono,
         (SELECT r.calificacion FROM resenas r WHERE r.solicitud_id = s.id) AS calificacion,
         EXISTS (SELECT 1 FROM pagos pg WHERE pg.solicitud_id = s.id AND pg.estado = 'aprobado') AS pagada,
         (SELECT COUNT(*) FROM mensajes_chat m
          WHERE m.solicitud_id = s.id AND m.emisor_id <> ? AND m.leido_en IS NULL) AS mensajes_no_leidos
  FROM solicitudes s
  JOIN usuarios uc ON uc.id = s.cliente_id
  JOIN usuarios up ON up.id = s.proveedor_id
  JOIN perfiles_proveedor p ON p.usuario_id = s.proveedor_id
  LEFT JOIN servicios sv ON sv.id = s.servicio_id`;

// Agrega a cada solicitud lo que el usuario puede hacer con ella, para que la interfaz
// no tenga que duplicar las reglas de la máquina de estados.
const presentar = (solicitud, user) => {
  const esCliente = solicitud.cliente_id === user.id;
  const pagada = Boolean(solicitud.pagada);
  const contactoVisible = ESTADOS_CON_CHAT.includes(solicitud.estado);
  return {
    ...solicitud,
    pagada,
    mensajes_no_leidos: Number(solicitud.mensajes_no_leidos),
    // Los teléfonos se comparten solo cuando el proveedor aceptó la solicitud.
    cliente_telefono: contactoVisible ? solicitud.cliente_telefono : null,
    proveedor_telefono: contactoVisible ? solicitud.proveedor_telefono : null,
    proveedor_mostrado: solicitud.nombre_negocio || solicitud.proveedor_nombre,
    acciones: accionesDisponibles(solicitud.estado, esCliente ? 'cliente' : 'proveedor'),
    chat_habilitado: ESTADOS_CON_CHAT.includes(solicitud.estado),
    puede_resenar: esCliente && solicitud.estado === 'finalizada' && solicitud.calificacion == null,
    puede_pagar: esCliente && !pagada && solicitud.costo_acordado != null && ESTADOS_PAGABLES.includes(solicitud.estado),
  };
};

const fechaLocalHoy = () => {
  const hoy = new Date();
  return new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const validarCosto = (valor) => {
  if (valor === '' || valor == null) return null;
  const costo = Number(valor);
  if (!Number.isFinite(costo) || costo <= 0 || costo > 1000000) {
    throw new HttpError(400, 'El costo acordado debe ser mayor que cero.');
  }
  return Math.round(costo * 100) / 100;
};

const cargarParaUsuario = async (executor, solicitudId, user, { bloquear = false } = {}) => {
  const [solicitud] = await executor.query(
    `SELECT s.*, uc.nombre AS cliente_nombre, COALESCE(p.nombre_negocio, up.nombre) AS proveedor_mostrado
     FROM solicitudes s
     JOIN usuarios uc ON uc.id = s.cliente_id
     JOIN usuarios up ON up.id = s.proveedor_id
     JOIN perfiles_proveedor p ON p.usuario_id = s.proveedor_id
     WHERE s.id = ? ${bloquear ? 'FOR UPDATE' : ''}`,
    [solicitudId]
  );
  if (!solicitud) throw new HttpError(404, 'La solicitud no existe.');
  if (solicitud.cliente_id !== user.id && solicitud.proveedor_id !== user.id && user.rol !== 'administrador') {
    throw new HttpError(403, 'No tienes acceso a esta solicitud.');
  }
  return solicitud;
};

// HU 09
const crearSolicitud = async (user, body) => {
  const proveedorId = typeof body.proveedor_id === 'string' ? body.proveedor_id : '';
  const servicioId = typeof body.servicio_id === 'string' && body.servicio_id ? body.servicio_id : null;
  const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
  const direccion = typeof body.direccion === 'string' ? body.direccion.trim() : '';
  const fecha = typeof body.fecha_servicio === 'string' ? body.fecha_servicio : '';

  if (descripcion.length < 10 || descripcion.length > 2000) {
    throw new HttpError(400, 'Describe el trabajo que necesitas (entre 10 y 2000 caracteres).');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(fecha))) {
    throw new HttpError(400, 'Selecciona una fecha válida para el servicio.');
  }
  if (fecha < fechaLocalHoy()) {
    throw new HttpError(400, 'La fecha deseada no puede estar en el pasado.');
  }
  if (direccion.length > 255) {
    throw new HttpError(400, 'La dirección no debe superar 255 caracteres.');
  }
  if (proveedorId === user.id) {
    throw new HttpError(400, 'No puedes solicitarte un servicio a ti mismo.');
  }

  const [proveedor] = await db.query(
    `SELECT u.id, COALESCE(p.nombre_negocio, u.nombre) AS nombre
     FROM usuarios u JOIN perfiles_proveedor p ON p.usuario_id = u.id
     WHERE u.id = ? AND u.rol = 'proveedor' AND u.estatus = 'activo'`,
    [proveedorId]
  );
  if (!proveedor) throw new HttpError(404, 'El proveedor no existe o no está disponible.');

  if (servicioId) {
    const [servicio] = await db.query(
      'SELECT id FROM servicios WHERE id = ? AND proveedor_id = ?',
      [servicioId, proveedorId]
    );
    if (!servicio) throw new HttpError(400, 'El servicio seleccionado no pertenece a este proveedor.');
  }

  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO solicitudes (id, cliente_id, proveedor_id, servicio_id, descripcion, fecha_servicio, direccion)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, user.id, proveedorId, servicioId, descripcion, fecha, direccion || null]
    );
    await tx.query(
      `INSERT INTO solicitud_eventos (solicitud_id, estado_anterior, estado_nuevo, usuario_id)
       VALUES (?, NULL, 'pendiente', ?)`,
      [id, user.id]
    );
  });

  // HU 10: el proveedor recibe el aviso con los datos del cliente, la fecha y el problema.
  await notificar({
    usuarioId: proveedorId,
    tipo: 'solicitud_nueva',
    titulo: 'Nueva solicitud de servicio',
    mensaje: `${user.nombre} solicita servicio para el ${fecha}: ${descripcion}`,
    enlace: '/panel',
  });

  return obtenerSolicitud(user, id);
};

const listarSolicitudes = async (user, { estado } = {}) => {
  const columna = user.rol === 'proveedor' ? 's.proveedor_id' : 's.cliente_id';
  const params = [user.id, user.id];
  let filtro = '';
  if (estado) {
    if (!ESTADOS.includes(estado)) throw new HttpError(400, 'El estado no es válido.');
    filtro = 'AND s.estado = ?';
    params.push(estado);
  }

  const rows = await db.query(
    `${SELECT_SOLICITUD}
     WHERE ${columna} = ? ${filtro}
     ORDER BY s.actualizado_en DESC
     LIMIT 300`,
    params
  );
  return rows.map((row) => presentar(row, user));
};

const obtenerSolicitud = async (user, solicitudId) => {
  const [row] = await db.query(`${SELECT_SOLICITUD} WHERE s.id = ?`, [user.id, solicitudId]);
  if (!row) throw new HttpError(404, 'La solicitud no existe.');
  if (row.cliente_id !== user.id && row.proveedor_id !== user.id && user.rol !== 'administrador') {
    throw new HttpError(403, 'No tienes acceso a esta solicitud.');
  }

  const [eventos, [resena], pagos] = await Promise.all([
    db.query(
      `SELECT e.estado_anterior, e.estado_nuevo, e.nota, e.creado_en, u.nombre AS usuario
       FROM solicitud_eventos e LEFT JOIN usuarios u ON u.id = e.usuario_id
       WHERE e.solicitud_id = ?
       ORDER BY e.creado_en ASC, e.id ASC`,
      [solicitudId]
    ),
    db.query('SELECT calificacion, comentario, creado_en, visible FROM resenas WHERE solicitud_id = ?', [solicitudId]),
    db.query(
      `SELECT id, monto, estado, referencia, marca, ultimos4, mensaje, creado_en
       FROM pagos WHERE solicitud_id = ? ORDER BY creado_en DESC`,
      [solicitudId]
    ),
  ]);

  return { ...presentar(row, user), eventos, resena: resena || null, pagos };
};

const MENSAJES_TRANSICION = {
  aceptada: (s) => ({ titulo: 'Solicitud aceptada', mensaje: `${s.proveedor_mostrado} aceptó tu solicitud. Ya puedes chatear para coordinar el servicio.` }),
  rechazada: (s, motivo) => ({ titulo: 'Solicitud rechazada', mensaje: `${s.proveedor_mostrado} rechazó tu solicitud.${motivo ? ` Motivo: ${motivo}` : ''}` }),
  en_proceso: (s) => ({ titulo: 'Servicio en proceso', mensaje: `${s.proveedor_mostrado} comenzó a trabajar en tu servicio.` }),
  finalizada: (s) => ({ titulo: 'Servicio finalizado', mensaje: `${s.proveedor_mostrado} marcó tu servicio como finalizado. ¡Califica su trabajo!` }),
  cancelada: (s, motivo) => ({ titulo: 'Solicitud cancelada', mensaje: `${s.cliente_nombre} canceló su solicitud.${motivo ? ` Motivo: ${motivo}` : ''}` }),
};

// HU 11, HU 13, HU 14 y HU 16: toda transición pasa por la máquina de estados.
const cambiarEstado = async (user, solicitudId, body) => {
  const estadoNuevo = typeof body.estado === 'string' ? body.estado : '';
  const motivo = typeof body.motivo === 'string' ? body.motivo.trim().slice(0, 500) : '';
  const costo = validarCosto(body.costo_acordado);

  const solicitud = await db.transaction(async (tx) => {
    const actual = await cargarParaUsuario(tx, solicitudId, user, { bloquear: true });
    if (actual.cliente_id !== user.id && actual.proveedor_id !== user.id) {
      throw new HttpError(403, 'Solo el cliente o el proveedor de la solicitud pueden cambiar su estado.');
    }
    const rol = actual.cliente_id === user.id ? 'cliente' : 'proveedor';
    const resultado = validarTransicion(actual.estado, estadoNuevo, rol);
    if (!resultado.ok) throw new HttpError(resultado.status, resultado.error);

    const costoFinal = costo ?? actual.costo_acordado;
    if (estadoNuevo === 'finalizada' && costoFinal == null) {
      throw new HttpError(400, 'Indica el costo acordado antes de finalizar el servicio.');
    }

    await tx.query(
      `UPDATE solicitudes
       SET estado = ?, costo_acordado = ?, motivo = COALESCE(?, motivo)
       WHERE id = ?`,
      [estadoNuevo, costoFinal, motivo || null, solicitudId]
    );
    await tx.query(
      `INSERT INTO solicitud_eventos (solicitud_id, estado_anterior, estado_nuevo, usuario_id, nota)
       VALUES (?, ?, ?, ?, ?)`,
      [solicitudId, actual.estado, estadoNuevo, user.id, motivo || null]
    );
    return actual;
  });

  const destinatario = user.id === solicitud.cliente_id ? solicitud.proveedor_id : solicitud.cliente_id;
  const aviso = MENSAJES_TRANSICION[estadoNuevo](solicitud, motivo);
  await notificar({
    usuarioId: destinatario,
    tipo: `solicitud_${estadoNuevo}`,
    titulo: aviso.titulo,
    mensaje: aviso.mensaje,
    enlace: '/panel',
  });

  return obtenerSolicitud(user, solicitudId);
};

// HU 23 y HU 24
const crearResena = async (user, solicitudId, body) => {
  const calificacion = Number(body.calificacion);
  const comentario = typeof body.comentario === 'string' ? body.comentario.trim() : '';
  if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
    throw new HttpError(400, 'La calificación debe ser de 1 a 5 estrellas.');
  }
  if (comentario.length > 1000) {
    throw new HttpError(400, 'El comentario no debe superar 1000 caracteres.');
  }

  const solicitud = await db.transaction(async (tx) => {
    const actual = await cargarParaUsuario(tx, solicitudId, user, { bloquear: true });
    if (actual.cliente_id !== user.id) {
      throw new HttpError(403, 'Solo el cliente que contrató el servicio puede calificarlo.');
    }
    if (actual.estado !== 'finalizada') {
      throw new HttpError(409, 'Solo puedes calificar servicios con estado "Finalizada".');
    }
    const [existente] = await tx.query('SELECT id FROM resenas WHERE solicitud_id = ?', [solicitudId]);
    if (existente) throw new HttpError(409, 'Este servicio ya fue calificado.');

    // El disparador trg_resenas_after_insert recalcula el promedio del proveedor.
    await tx.query(
      `INSERT INTO resenas (id, solicitud_id, proveedor_id, cliente_id, calificacion, comentario)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), solicitudId, actual.proveedor_id, user.id, calificacion, comentario || null]
    );
    return actual;
  });

  const [perfil] = await db.query(
    'SELECT promedio_calificacion, total_resenas FROM perfiles_proveedor WHERE usuario_id = ?',
    [solicitud.proveedor_id]
  );
  await notificar({
    usuarioId: solicitud.proveedor_id,
    tipo: 'resena_nueva',
    titulo: 'Recibiste una nueva reseña',
    mensaje: `${user.nombre} calificó tu servicio con ${calificacion} ${calificacion === 1 ? 'estrella' : 'estrellas'}.`,
    enlace: '/panel',
  });

  return { calificacion, comentario: comentario || null, ...perfil };
};

const generarReferencia = () => `PRV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

// Pago simulado del costo acordado con una tarjeta guardada del cliente.
const pagar = async (user, solicitudId, body) => {
  const metodoId = typeof body.metodo_pago_id === 'string' ? body.metodo_pago_id : '';

  const resultado = await db.transaction(async (tx) => {
    const actual = await cargarParaUsuario(tx, solicitudId, user, { bloquear: true });
    if (actual.cliente_id !== user.id) throw new HttpError(403, 'Solo el cliente puede pagar este servicio.');
    if (!ESTADOS_PAGABLES.includes(actual.estado)) {
      throw new HttpError(409, 'Solo puedes pagar servicios aceptados, en proceso o finalizados.');
    }
    if (actual.costo_acordado == null) {
      throw new HttpError(409, 'El proveedor aún no ha definido el costo acordado.');
    }
    const [pagoPrevio] = await tx.query(
      "SELECT id FROM pagos WHERE solicitud_id = ? AND estado = 'aprobado'",
      [solicitudId]
    );
    if (pagoPrevio) throw new HttpError(409, 'Este servicio ya está pagado.');

    const [metodo] = await tx.query(
      'SELECT id, token, marca, ultimos4 FROM metodos_pago WHERE id = ? AND usuario_id = ?',
      [metodoId, user.id]
    );
    if (!metodo) throw new HttpError(400, 'Selecciona una de tus tarjetas guardadas.');

    const cargo = procesarCargoSimulado(metodo.token);
    const pago = {
      id: crypto.randomUUID(),
      monto: actual.costo_acordado,
      estado: cargo.estado,
      referencia: generarReferencia(),
      marca: metodo.marca,
      ultimos4: metodo.ultimos4,
      mensaje: cargo.mensaje,
    };
    await tx.query(
      `INSERT INTO pagos (id, solicitud_id, cliente_id, metodo_pago_id, monto, estado, referencia, marca, ultimos4, mensaje)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [pago.id, solicitudId, user.id, metodo.id, pago.monto, pago.estado, pago.referencia, pago.marca, pago.ultimos4, pago.mensaje]
    );
    return { pago, solicitud: actual };
  });

  if (resultado.pago.estado === 'aprobado') {
    await notificar({
      usuarioId: resultado.solicitud.proveedor_id,
      tipo: 'pago_recibido',
      titulo: 'Pago recibido',
      mensaje: `${user.nombre} pagó $${resultado.pago.monto.toFixed(2)} MXN por el servicio (ref. ${resultado.pago.referencia}).`,
      enlace: '/historial',
    });
  }
  return { ...resultado.pago, creado_en: new Date().toISOString() };
};

module.exports = {
  crearSolicitud,
  listarSolicitudes,
  obtenerSolicitud,
  cambiarEstado,
  crearResena,
  pagar,
  cargarParaUsuario,
};
