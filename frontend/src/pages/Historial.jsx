import React, { useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Alert, Empty, EstadoBadge, Loading, Modal } from '../components/ui';
import { ESTADOS } from '../utils/estados';
import { formatDate, formatDateTime, formatMoney } from '../utils/format';

// HU 15: historial de servicios pasados y activos con su detalle.
const Historial = () => {
  const { user } = useAuth();
  const [solicitudes, setSolicitudes] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState('');
  const esCliente = user.rol === 'cliente';

  useEffect(() => {
    api.get('/solicitudes').then(({ data }) => setSolicitudes(data))
      .catch((err) => setError(errorMessage(err, 'No fue posible cargar el historial.')));
  }, []);

  const verDetalle = (id) => {
    api.get(`/solicitudes/${id}`).then(({ data }) => setDetalle(data)).catch((err) => setError(errorMessage(err)));
  };

  return (
    <div className="page">
      <h1 className="page-title">Historial de servicios</h1>
      {error && <Alert className="mt-4">{error}</Alert>}
      {!solicitudes && !error && <Loading />}
      {solicitudes?.length === 0 && <div className="mt-6"><Empty title="Aún no tienes servicios" /></div>}
      {solicitudes?.length > 0 && (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-3">{esCliente ? 'Proveedor' : 'Cliente'}</th>
                <th className="px-4 py-3">Servicio</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Costo</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3"><span className="sr-only">Detalle</span></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {solicitudes.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium">{esCliente ? s.proveedor_mostrado : s.cliente_nombre}</td>
                  <td className="px-4 py-3">{s.servicio || 'General'}</td>
                  <td className="px-4 py-3">{formatDate(s.fecha_servicio)}</td>
                  <td className="px-4 py-3">{formatMoney(s.costo_acordado)} {s.pagada && <span className="badge bg-green-100 text-green-800">Pagado</span>}</td>
                  <td className="px-4 py-3"><EstadoBadge estado={s.estado} /></td>
                  <td className="px-4 py-3 text-right"><button type="button" onClick={() => verDetalle(s.id)} className="text-blue-600 hover:underline">Ver detalle</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(detalle)} onClose={() => setDetalle(null)} title="Detalle del servicio">
        {detalle && (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-2 gap-3">
              <div><dt className="text-gray-500">{esCliente ? 'Proveedor' : 'Cliente'}</dt><dd className="font-medium">{esCliente ? detalle.proveedor_mostrado : detalle.cliente_nombre}</dd></div>
              <div><dt className="text-gray-500">Estado</dt><dd><EstadoBadge estado={detalle.estado} /></dd></div>
              <div><dt className="text-gray-500">Fecha solicitada</dt><dd>{formatDate(detalle.fecha_servicio)}</dd></div>
              <div><dt className="text-gray-500">Costo acordado</dt><dd>{formatMoney(detalle.costo_acordado)}</dd></div>
            </dl>
            <p className="text-gray-700">{detalle.descripcion}</p>
            <div>
              <h3 className="font-semibold">Línea de tiempo</h3>
              <ol className="mt-2 space-y-1 border-l pl-4">
                {detalle.eventos.map((e, i) => (
                  <li key={i}><span className="font-medium">{ESTADOS[e.estado_nuevo]?.label}</span> · {formatDateTime(e.creado_en)} {e.usuario && <span className="text-gray-500">por {e.usuario}</span>}</li>
                ))}
              </ol>
            </div>
            {detalle.pagos.length > 0 && (
              <div>
                <h3 className="font-semibold">Pagos</h3>
                {detalle.pagos.map((p) => (
                  <p key={p.id}>{formatMoney(p.monto)} · {p.estado} · {p.marca} •••• {p.ultimos4} · ref. {p.referencia}</p>
                ))}
              </div>
            )}
            {detalle.resena && <p><strong>Reseña:</strong> {detalle.resena.calificacion}★ {detalle.resena.comentario}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Historial;
