const crypto = require('crypto');
const proveedorRepo = require('../repositories/proveedorRepository');
const { normalizeMexicanPhone } = require('../utils/mexicanPhone');
const { HttpError, asyncHandler, isDuplicate, text } = require('../utils/http');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SERVICIOS = 30;
const MAX_CATEGORIAS = 5;

const validImageUrl = (value) => (
  typeof value === 'string' &&
  (value.startsWith('/uploads/') || /^https?:\/\/[^\s]+$/i.test(value))
);

const isGoogleMapsUrl = (value) => {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      (url.hostname === 'maps.google.com' ||
        url.hostname === 'maps.app.goo.gl' ||
        url.hostname === 'goo.gl' ||
        url.hostname === 'www.google.com' && url.pathname.startsWith('/maps'));
  } catch {
    return false;
  }
};

const enteroPositivo = (value) => {
  const numero = Number(value);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
};

// HU 05 y HU 06: búsqueda por código postal o zona, con filtro de categoría y orden.
// Un código postal conocido se traduce a su zona para incluir a todos los proveedores de esa área.
const buscar = asyncHandler(async (req, res) => {
  const codigoPostal = text(req.query.cp);
  const zonaIdParam = req.query.zona_id ? enteroPositivo(req.query.zona_id) : null;
  const categoriaId = req.query.categoria_id ? enteroPositivo(req.query.categoria_id) : null;
  const texto = text(req.query.q).slice(0, 100);
  const orden = text(req.query.orden) || 'calificacion';

  if (codigoPostal && !/^\d{5}$/.test(codigoPostal)) {
    throw new HttpError(400, 'El código postal debe tener cinco dígitos.');
  }
  if ((req.query.zona_id && !zonaIdParam) || (req.query.categoria_id && !categoriaId)) {
    throw new HttpError(400, 'Los filtros de zona o categoría no son válidos.');
  }

  let zona = null;
  if (codigoPostal) {
    zona = await proveedorRepo.buscarZonaPorCodigoPostal(codigoPostal);
  } else if (zonaIdParam) {
    zona = await proveedorRepo.buscarZonaPorId(zonaIdParam);
    if (!zona) throw new HttpError(404, 'La zona seleccionada no existe.');
  }

  const resultados = await proveedorRepo.buscarProveedores({
    zonaId: zona?.id || null,
    codigoPostal: codigoPostal || null,
    categoriaId,
    texto,
    orden,
  });

  return res.json({
    zona,
    codigo_postal: codigoPostal || null,
    codigo_postal_reconocido: codigoPostal ? Boolean(zona) : null,
    total: resultados.length,
    resultados,
  });
});

// HU 07: perfil público con servicios, zona y reseñas.
const obtenerPerfilPublico = asyncHandler(async (req, res) => {
  if (!UUID_PATTERN.test(req.params.id)) throw new HttpError(404, 'El proveedor no existe.');
  const perfil = await proveedorRepo.obtenerPerfilPublico(req.params.id);
  if (!perfil) throw new HttpError(404, 'El proveedor no existe o no está disponible.');
  return res.json(perfil);
});

const obtenerPerfil = asyncHandler(async (req, res) => {
  const perfil = await proveedorRepo.obtenerPerfil(req.user.id);
  return res.status(200).json(perfil || {});
});

const actualizarPerfil = asyncHandler(async (req, res) => {
  const {
    servicio_domicilio: servicioDomicilio, fotos_trabajo: fotosTrabajo,
    solo_cotizacion: soloCotizacion, costo_aproximado: costoAproximado, telefono, categorias,
  } = req.body;
  const nombre = text(req.body.nombre);
  const tipoServicio = text(req.body.tipo_servicio);
  const colonia = text(req.body.colonia);
  const codigoPostal = text(req.body.codigo_postal);
  const telefonoIngresado = typeof telefono === 'string' ? telefono : '';
  const telefonoNormalizado = telefonoIngresado.trim() ? normalizeMexicanPhone(telefonoIngresado) : null;
  const fotoPerfil = text(req.body.foto_perfil_url);
  const mapsUrl = text(req.body.direccion_maps);
  const descripcion = text(req.body.descripcion);
  const formacion = text(req.body.formacion);
  const nombreNegocio = text(req.body.nombre_negocio);

  if (!Array.isArray(fotosTrabajo)) {
    throw new HttpError(400, 'Las fotos de trabajo deben enviarse como una lista.');
  }
  if (!nombre || nombre.length > 100) {
    throw new HttpError(400, 'El nombre de la persona es obligatorio y no debe superar 100 caracteres.');
  }
  if (!tipoServicio || tipoServicio.length > 150) {
    throw new HttpError(400, 'El tipo de servicio es obligatorio y no debe superar 150 caracteres.');
  }
  if (!Array.isArray(categorias) || categorias.length === 0 || categorias.length > MAX_CATEGORIAS ||
      !categorias.every((id) => enteroPositivo(id))) {
    throw new HttpError(400, `Selecciona entre 1 y ${MAX_CATEGORIAS} categorías de servicio.`);
  }
  const categoriasUnicas = [...new Set(categorias.map(Number))];
  if (typeof servicioDomicilio !== 'boolean') {
    throw new HttpError(400, 'Indica si ofreces servicio a domicilio.');
  }
  if (!colonia || colonia.length > 150) {
    throw new HttpError(400, 'La colonia es obligatoria y no debe superar 150 caracteres.');
  }
  if (!/^\d{5}$/.test(codigoPostal)) {
    throw new HttpError(400, 'Ingresa un código postal mexicano de cinco dígitos.');
  }
  if (!validImageUrl(fotoPerfil)) {
    throw new HttpError(400, 'Sube una foto de perfil válida para continuar.');
  }
  if (fotosTrabajo.length > 5 || !fotosTrabajo.every(validImageUrl)) {
    throw new HttpError(400, 'Puedes agregar hasta cinco fotos de trabajo válidas.');
  }
  if (typeof soloCotizacion !== 'boolean') {
    throw new HttpError(400, 'Indica si trabajas bajo cotización o si mostrarás un costo aproximado.');
  }
  const costo = costoAproximado === '' || costoAproximado == null ? null : Number(costoAproximado);
  if (soloCotizacion ? costo !== null : !Number.isFinite(costo) || costo <= 0 || costo > 1000000) {
    throw new HttpError(400, soloCotizacion
      ? 'No incluyas un costo cuando el servicio es bajo cotización.'
      : 'Ingresa un costo aproximado mayor que cero.');
  }
  if (!isGoogleMapsUrl(mapsUrl)) {
    throw new HttpError(400, 'Ingresa un enlace HTTPS válido de Google Maps.');
  }
  if (nombreNegocio.length > 150 || formacion.length > 500 ||
      descripcion.length > 5000 || telefonoIngresado.length > 20) {
    throw new HttpError(400, 'Uno o más campos superan la longitud permitida.');
  }
  if (telefono != null && typeof telefono !== 'string') {
    throw new HttpError(400, 'El teléfono debe enviarse como texto.');
  }
  if (telefonoIngresado.trim() && !telefonoNormalizado) {
    throw new HttpError(400, 'Ingresa un teléfono mexicano válido de 10 dígitos, con o sin el prefijo +52.');
  }

  // HU 03: zona de cobertura. Si el código postal está en el catálogo, define la zona;
  // si no, el proveedor debe elegirla manualmente.
  const zonaPorCp = await proveedorRepo.buscarZonaPorCodigoPostal(codigoPostal);
  let zonaId = zonaPorCp?.id;
  if (!zonaId) {
    zonaId = enteroPositivo(req.body.zona_id);
    if (!zonaId || !(await proveedorRepo.buscarZonaPorId(zonaId))) {
      throw new HttpError(400, 'Tu código postal no está en el catálogo: selecciona la zona donde trabajas.');
    }
  }
  if (await proveedorRepo.contarCategoriasExistentes(categoriasUnicas) !== categoriasUnicas.length) {
    throw new HttpError(400, 'Una o más categorías seleccionadas no existen.');
  }

  try {
    const perfil = await proveedorRepo.guardarPerfil(req.user.id, {
      nombre,
      nombre_negocio: nombreNegocio || null,
      tipo_servicio: tipoServicio,
      formacion: formacion || null,
      servicio_domicilio: servicioDomicilio,
      colonia,
      codigo_postal: codigoPostal,
      zona_id: zonaId,
      foto_perfil_url: fotoPerfil,
      fotos_trabajo: fotosTrabajo,
      solo_cotizacion: soloCotizacion,
      costo_aproximado: soloCotizacion ? null : costo,
      direccion_maps: mapsUrl || null,
      descripcion: descripcion || null,
      telefono: telefonoNormalizado,
      categorias: categoriasUnicas,
    });
    return res.status(200).json(perfil);
  } catch (error) {
    if (isDuplicate(error, 'uq_usuarios_telefono')) {
      throw new HttpError(409, 'Ese teléfono ya está asociado a otra cuenta.');
    }
    throw error;
  }
});

const subirImagenesPerfil = (req, res) => {
  const files = req.files || {};
  return res.status(201).json({
    foto_perfil_url: files.foto_perfil?.[0]?.publicUrl || null,
    fotos_trabajo: (files.fotos_trabajo || []).map((file) => file.publicUrl),
  });
};

// HU 08: catálogo de servicios del proveedor.
const validarServicio = (body) => {
  const titulo = text(body.titulo);
  const descripcion = text(body.descripcion);
  const cotizable = body.cotizable === true;
  const precio = body.precio === '' || body.precio == null ? null : Number(body.precio);

  if (titulo.length < 3 || titulo.length > 150) {
    throw new HttpError(400, 'El título del servicio debe tener entre 3 y 150 caracteres.');
  }
  if (descripcion.length > 500) {
    throw new HttpError(400, 'La descripción breve no debe superar 500 caracteres.');
  }
  if (typeof body.cotizable !== 'boolean') {
    throw new HttpError(400, 'Indica si el servicio tiene precio estimado o es cotizable.');
  }
  if (!cotizable && (!Number.isFinite(precio) || precio <= 0 || precio > 1000000)) {
    throw new HttpError(400, 'Ingresa un precio estimado mayor que cero o marca el servicio como cotizable.');
  }

  return { titulo, descripcion: descripcion || null, cotizable, precio: cotizable ? null : precio };
};

const listarServicios = asyncHandler(async (req, res) => {
  res.json(await proveedorRepo.listarServicios(req.user.id));
});

const crearServicio = asyncHandler(async (req, res) => {
  const servicio = validarServicio(req.body);
  if (await proveedorRepo.contarServicios(req.user.id) >= MAX_SERVICIOS) {
    throw new HttpError(400, `Puedes publicar hasta ${MAX_SERVICIOS} servicios.`);
  }
  const id = crypto.randomUUID();
  await proveedorRepo.crearServicio(req.user.id, { id, ...servicio });
  res.status(201).json({ id, ...servicio });
});

const actualizarServicio = asyncHandler(async (req, res) => {
  const servicio = validarServicio(req.body);
  const actualizado = await proveedorRepo.actualizarServicio(req.user.id, req.params.servicioId, servicio);
  if (!actualizado) throw new HttpError(404, 'El servicio no existe.');
  res.json({ id: req.params.servicioId, ...servicio });
});

const eliminarServicio = asyncHandler(async (req, res) => {
  const eliminado = await proveedorRepo.eliminarServicio(req.user.id, req.params.servicioId);
  if (!eliminado) throw new HttpError(404, 'El servicio no existe.');
  res.status(204).end();
});

// HU 26: resumen de desempeño y calificaciones.
const obtenerResumen = asyncHandler(async (req, res) => {
  res.json(await proveedorRepo.obtenerResumen(req.user.id));
});

module.exports = {
  buscar,
  obtenerPerfilPublico,
  obtenerPerfil,
  actualizarPerfil,
  subirImagenesPerfil,
  listarServicios,
  crearServicio,
  actualizarServicio,
  eliminarServicio,
  obtenerResumen,
};
