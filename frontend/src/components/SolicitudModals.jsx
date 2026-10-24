import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { Alert, StarInput } from './ui';
import { formatMoney } from '../utils/format';
import { MARCAS } from '../utils/tarjetas';

// HU 23: calificación de 1 a 5 estrellas con comentario opcional.
export const ResenaForm = ({ solicitud, onDone }) => {
  const [calificacion, setCalificacion] = useState(0);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!calificacion) {
      setError('Selecciona de 1 a 5 estrellas.');
      return;
    }
    setSaving(true);
    try {
      await api.post(`/solicitudes/${solicitud.id}/resena`, { calificacion, comentario });
      onDone('¡Gracias por tu reseña!');
    } catch (err) {
      setError(errorMessage(err, 'No fue posible guardar la reseña.'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-gray-600">¿Cómo fue el servicio de <strong>{solicitud.proveedor_mostrado}</strong>?</p>
      {error && <Alert>{error}</Alert>}
      <StarInput value={calificacion} onChange={setCalificacion} />
      <div>
        <label htmlFor="comentario" className="label">Comentario (opcional)</label>
        <textarea id="comentario" rows="3" maxLength="1000" className="input" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      </div>
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? 'Enviando...' : 'Publicar reseña'}</button>
    </form>
  );
};

// Pago simulado con una tarjeta guardada.
export const PagoForm = ({ solicitud, onDone }) => {
  const [metodos, setMetodos] = useState(null);
  const [metodoId, setMetodoId] = useState('');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    api.get('/pagos/metodos').then(({ data }) => {
      setMetodos(data);
      setMetodoId(data.find((m) => m.predeterminado)?.id || data[0]?.id || '');
    }).catch((err) => setError(errorMessage(err)));
  }, []);

  const pagar = async () => {
    setPaying(true);
    setError('');
    try {
      const { data } = await api.post(`/solicitudes/${solicitud.id}/pago`, { metodo_pago_id: metodoId });
      onDone(`Pago aprobado. Referencia ${data.referencia}`);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible procesar el pago.'));
      setPaying(false);
    }
  };

  if (!metodos) return <p className="text-sm text-gray-500">Cargando tarjetas...</p>;

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-gray-50 p-4">
        <p className="text-sm text-gray-600">Total a pagar a {solicitud.proveedor_mostrado}</p>
        <p className="text-3xl font-bold">{formatMoney(solicitud.costo_acordado)}</p>
      </div>
      {error && <Alert>{error}</Alert>}
      {metodos.length === 0 ? (
        <Alert type="info">No tienes tarjetas guardadas. <Link to="/pagos" className="font-medium underline">Agrega una tarjeta</Link> para pagar.</Alert>
      ) : (
        <fieldset className="space-y-2">
          <legend className="label mb-2">Paga con</legend>
          {metodos.map((m) => (
            <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${metodoId === m.id ? 'border-blue-500 bg-blue-50' : ''}`}>
              <input type="radio" name="metodo" checked={metodoId === m.id} onChange={() => setMetodoId(m.id)} />
              <span className="text-sm font-medium">{MARCAS[m.marca].nombre} •••• {m.ultimos4}</span>
              <span className="ml-auto text-xs text-gray-500">{String(m.exp_mes).padStart(2, '0')}/{String(m.exp_anio).slice(-2)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <button type="button" onClick={pagar} disabled={paying || !metodoId} className="btn-primary w-full">
        {paying ? 'Procesando pago...' : `Pagar ${formatMoney(solicitud.costo_acordado)}`}
      </button>
      <p className="text-center text-xs text-gray-400">Pago simulado con fines de prueba: no se realiza ningún cargo real.</p>
    </div>
  );
};

// Cambio de estado que pide un dato extra: costo al aceptar/finalizar o motivo al rechazar/cancelar.
export const EstadoForm = ({ solicitud, estado, onDone }) => {
  const pideCosto = estado === 'aceptada' || estado === 'finalizada';
  const [costo, setCosto] = useState(solicitud.costo_acordado ?? '');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/solicitudes/${solicitud.id}/estado`, { estado, costo_acordado: pideCosto ? costo : undefined, motivo });
      onDone('Solicitud actualizada.');
    } catch (err) {
      setError(errorMessage(err, 'No fue posible actualizar la solicitud.'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {pideCosto ? (
        <div>
          <label htmlFor="costo" className="label">Costo acordado en MXN {estado === 'finalizada' ? '*' : '(opcional)'}</label>
          <input id="costo" type="number" min="1" step="0.01" required={estado === 'finalizada'} className="input" value={costo} onChange={(e) => setCosto(e.target.value)} />
          <p className="mt-1 text-xs text-gray-500">El cliente podrá pagar este monto en línea.</p>
        </div>
      ) : (
        <div>
          <label htmlFor="motivo" className="label">Motivo (opcional)</label>
          <textarea id="motivo" rows="3" maxLength="500" className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
      )}
      <button type="submit" disabled={saving} className={estado === 'rechazada' || estado === 'cancelada' ? 'btn-danger w-full' : 'btn-primary w-full'}>
        {saving ? 'Guardando...' : 'Confirmar'}
      </button>
    </form>
  );
};
