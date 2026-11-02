import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MessageCircle } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Alert, Empty, EstadoBadge, Loading, Modal, RatingBreakdown, StarRating, usePolling } from '../components/ui';
import { EstadoForm, PagoForm, ResenaForm } from '../components/SolicitudModals';
import { ACCIONES } from '../utils/estados';
import { formatDate, formatMoney, timeAgo } from '../utils/format';

// HU 12: grupos de solicitudes del cliente por estado.
const GRUPOS_CLIENTE = [
  ['pendientes', 'Pendientes', ['pendiente']],
  ['aceptadas', 'Aceptadas', ['aceptada', 'en_proceso']],
  ['finalizadas', 'Finalizadas', ['finalizada']],
  ['cerradas', 'Canceladas y rechazadas', ['cancelada', 'rechazada']],
];

const GRUPOS_PROVEEDOR = [
  ['pendientes', 'Nuevas', ['pendiente']],
  ['activas', 'En curso', ['aceptada', 'en_proceso']],
  ['finalizadas', 'Finalizadas', ['finalizada']],
  ['cerradas', 'Rechazadas y canceladas', ['cancelada', 'rechazada']],
];

// Acciones que se confirman en un modal porque piden costo o motivo.
const CON_FORMULARIO = ['aceptada', 'rechazada', 'finalizada', 'cancelada'];

const SolicitudCard = ({ s, esCliente, onAccion }) => (
  <article className="card p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="font-semibold">{esCliente ? s.proveedor_mostrado : s.cliente_nombre}</h3>
        <p className="text-sm text-gray-500">{s.servicio || 'Solicitud general'} · enviada {timeAgo(s.creado_en)}</p>
      </div>
      <EstadoBadge estado={s.estado} />
    </div>
    <p className="mt-3 text-sm text-gray-700">{s.descripcion}</p>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
      <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" aria-hidden="true" />{formatDate(s.fecha_servicio)}</span>
      {s.costo_acordado != null && <span>Costo: <strong>{formatMoney(s.costo_acordado)}</strong></span>}
      {s.pagada && <span className="badge bg-green-100 text-green-800">Pagado</span>}
      {s.calificacion && <StarRating value={s.calificacion} />}
      {!esCliente && s.cliente_telefono && <span>Tel. {s.cliente_telefono}</span>}
      {s.direccion && !esCliente && <span>{s.direccion}</span>}
    </div>
    {s.motivo && <p className="mt-2 text-sm text-gray-500">Motivo: {s.motivo}</p>}

    <div className="mt-4 flex flex-wrap gap-2">
      {s.acciones.map((estado) => (
        <button key={estado} type="button" onClick={() => onAccion(s, estado)} className={`${ACCIONES[estado].className} btn-sm`}>
          {ACCIONES[estado].label}
        </button>
      ))}
      {s.puede_pagar && <button type="button" onClick={() => onAccion(s, 'pagar')} className="btn-primary btn-sm">Pagar {formatMoney(s.costo_acordado)}</button>}
      {s.puede_resenar && <button type="button" onClick={() => onAccion(s, 'resenar')} className="btn-primary btn-sm">Calificar servicio</button>}
      {s.chat_habilitado && (
        <Link to={`/mensajes/${s.id}`} className="btn-secondary btn-sm">
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> Chat
          {s.mensajes_no_leidos > 0 && <span className="rounded-full bg-red-600 px-1.5 text-[10px] text-white">{s.mensajes_no_leidos}</span>}
        </Link>
      )}
      {esCliente && s.estado === 'aceptada' && <span className="self-center text-xs text-gray-500">Ya fue aceptada: no se puede cancelar.</span>}
    </div>
  </article>
);

// HU 26: resumen de desempeño del proveedor.
const ResumenProveedor = ({ resumen }) => (
  <div className="grid gap-4 lg:grid-cols-3">
    <div className="grid grid-cols-2 gap-4 lg:col-span-1">
      {[
        ['Calificación', Number(resumen.promedio_calificacion).toFixed(1)],
        ['Reseñas', resumen.total_resenas],
        ['Servicios finalizados', resumen.solicitudes.finalizada],
        ['Ingresos en línea', formatMoney(resumen.ingresos)],
      ].map(([label, value]) => (
        <div key={label} className="card p-4">
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      ))}
    </div>
    <div className="card p-5 lg:col-span-2">
      <h2 className="mb-3 font-semibold">Tus calificaciones</h2>
      <RatingBreakdown promedio={resumen.promedio_calificacion} total={resumen.total_resenas} desglose={resumen.resenas.desglose} />
      {resumen.resenas.lista.slice(0, 3).map((r) => (
        <p key={r.id} className="mt-3 border-t pt-3 text-sm text-gray-700">
          <StarRating value={r.calificacion} /> <span className="ml-2">“{r.comentario || 'Sin comentario'}” — {r.cliente}</span>
        </p>
      ))}
    </div>
  </div>
);

const Panel = () => {
  const { user } = useAuth();
  const toast = useToast();
  const esCliente = user.rol === 'cliente';
  const grupos = esCliente ? GRUPOS_CLIENTE : GRUPOS_PROVEEDOR;
  const [solicitudes, setSolicitudes] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [tab, setTab] = useState(grupos[0][0]);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');

  // HU 10 y HU 13: el panel se actualiza solo cada 15 segundos.
  const load = useCallback(() => {
    api.get('/solicitudes').then(({ data }) => { setSolicitudes(data); setError(''); })
      .catch((err) => setError(errorMessage(err, 'No fue posible cargar las solicitudes.')));
    if (!esCliente) api.get('/proveedores/resumen').then(({ data }) => setResumen(data)).catch(() => {});
  }, [esCliente]);
  usePolling(load, 15000);

  const onAccion = async (solicitud, accion) => {
    if (CON_FORMULARIO.includes(accion) || accion === 'pagar' || accion === 'resenar') {
      setModal({ solicitud, accion });
      return;
    }
    try {
      await api.patch(`/solicitudes/${solicitud.id}/estado`, { estado: accion });
      toast('Solicitud actualizada.');
      load();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  const cerrarModal = (mensaje) => {
    setModal(null);
    if (mensaje) {
      toast(mensaje);
      load();
    }
  };

  const titulosModal = {
    pagar: 'Pagar servicio', resenar: 'Calificar servicio', aceptada: 'Aceptar solicitud',
    rechazada: 'Rechazar solicitud', finalizada: 'Finalizar servicio', cancelada: 'Cancelar solicitud',
  };

  const grupoActual = grupos.find(([id]) => id === tab);
  const visibles = solicitudes?.filter((s) => grupoActual[2].includes(s.estado)) || [];

  return (
    <div className="page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{esCliente ? 'Mis solicitudes' : 'Panel del proveedor'}</h1>
        {esCliente ? <Link to="/buscar" className="btn-primary">Buscar un servicio</Link> : <Link to="/perfil" className="btn-secondary">Editar perfil y servicios</Link>}
      </div>

      {!esCliente && resumen && !resumen.perfil_completo && (
        <Alert type="info">Completa tu <Link to="/perfil" className="font-medium underline">perfil</Link> (oficio, categorías y zona) para aparecer en las búsquedas.</Alert>
      )}
      {!esCliente && resumen && <ResumenProveedor resumen={resumen} />}
      {error && <Alert>{error}</Alert>}

      <div className="flex gap-1 overflow-x-auto border-b" role="tablist">
        {grupos.map(([id, label, estados]) => {
          const count = solicitudes?.filter((s) => estados.includes(s.estado)).length || 0;
          return (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${tab === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500'}`}>
              {label} <span className="ml-1 rounded-full bg-gray-100 px-2 text-xs">{count}</span>
            </button>
          );
        })}
      </div>

      {!solicitudes && !error && <Loading />}
      {solicitudes && visibles.length === 0 && (
        <Empty title="No hay solicitudes en esta sección">
          {esCliente ? <>Encuentra un proveedor en <Link to="/buscar" className="text-blue-600 underline">Buscar</Link>.</> : 'Aquí aparecerán las solicitudes de tus clientes.'}
        </Empty>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {visibles.map((s) => <SolicitudCard key={s.id} s={s} esCliente={esCliente} onAccion={onAccion} />)}
      </div>

      <Modal open={Boolean(modal)} onClose={() => cerrarModal()} title={modal ? titulosModal[modal.accion] : ''}>
        {modal?.accion === 'pagar' && <PagoForm solicitud={modal.solicitud} onDone={cerrarModal} />}
        {modal?.accion === 'resenar' && <ResenaForm solicitud={modal.solicitud} onDone={cerrarModal} />}
        {modal && CON_FORMULARIO.includes(modal.accion) && <EstadoForm solicitud={modal.solicitud} estado={modal.accion} onDone={cerrarModal} />}
      </Modal>
    </div>
  );
};

export default Panel;
