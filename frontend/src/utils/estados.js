// Etiquetas y colores de los estados de una solicitud. Las reglas de transición viven en el
// backend (src/utils/estados.js); la API indica en `acciones` lo que cada usuario puede hacer.
export const ESTADOS = {
  pendiente: { label: 'Pendiente', className: 'bg-amber-100 text-amber-800' },
  aceptada: { label: 'Aceptada', className: 'bg-blue-100 text-blue-800' },
  en_proceso: { label: 'En proceso', className: 'bg-indigo-100 text-indigo-800' },
  finalizada: { label: 'Finalizada', className: 'bg-green-100 text-green-800' },
  rechazada: { label: 'Rechazada', className: 'bg-red-100 text-red-700' },
  cancelada: { label: 'Cancelada', className: 'bg-gray-200 text-gray-700' },
};

export const ACCIONES = {
  aceptada: { label: 'Aceptar', className: 'btn-primary' },
  rechazada: { label: 'Rechazar', className: 'btn-secondary' },
  en_proceso: { label: 'Iniciar trabajo', className: 'btn-primary' },
  finalizada: { label: 'Marcar como finalizada', className: 'btn-primary' },
  cancelada: { label: 'Cancelar solicitud', className: 'btn-secondary' },
};
