// Máquina de estados de las solicitudes de servicio (HU 16).
//
//   pendiente ──(proveedor)──▶ aceptada ──(proveedor)──▶ en_proceso ──(proveedor)──▶ finalizada
//       │ └──────(proveedor)──▶ rechazada
//       └────────(cliente)────▶ cancelada
//
// Cada transición indica el único rol que puede ejecutarla.
const TRANSICIONES = {
  pendiente: { aceptada: 'proveedor', rechazada: 'proveedor', cancelada: 'cliente' },
  aceptada: { en_proceso: 'proveedor' },
  en_proceso: { finalizada: 'proveedor' },
  rechazada: {},
  finalizada: {},
  cancelada: {},
};

const ESTADOS = Object.keys(TRANSICIONES);

const ETIQUETAS = {
  pendiente: 'Pendiente',
  aceptada: 'Aceptada',
  rechazada: 'Rechazada',
  en_proceso: 'En proceso',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
};

// Estados en los que existe la sala de chat privada (HU 17).
const ESTADOS_CON_CHAT = ['aceptada', 'en_proceso', 'finalizada'];
// Estados en los que el cliente puede pagar el costo acordado.
const ESTADOS_PAGABLES = ['aceptada', 'en_proceso', 'finalizada'];

const validarTransicion = (estadoActual, estadoNuevo, rol) => {
  if (!ESTADOS.includes(estadoNuevo)) {
    return { ok: false, status: 400, error: 'El estado solicitado no existe.' };
  }
  const rolRequerido = TRANSICIONES[estadoActual]?.[estadoNuevo];
  if (!rolRequerido) {
    return {
      ok: false,
      status: 409,
      error: `No es posible pasar una solicitud de "${ETIQUETAS[estadoActual]}" a "${ETIQUETAS[estadoNuevo]}".`,
    };
  }
  if (rolRequerido !== rol) {
    return {
      ok: false,
      status: 403,
      error: `Solo el ${rolRequerido} puede cambiar la solicitud a "${ETIQUETAS[estadoNuevo]}".`,
    };
  }
  return { ok: true };
};

// Acciones que el rol puede ejecutar sobre una solicitud en su estado actual.
const accionesDisponibles = (estado, rol) => (
  Object.entries(TRANSICIONES[estado] || {})
    .filter(([, rolRequerido]) => rolRequerido === rol)
    .map(([destino]) => destino)
);

module.exports = {
  TRANSICIONES,
  ESTADOS,
  ETIQUETAS,
  ESTADOS_CON_CHAT,
  ESTADOS_PAGABLES,
  validarTransicion,
  accionesDisponibles,
};
