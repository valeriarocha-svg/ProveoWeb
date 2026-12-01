import React, { useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Alert, StarInput } from './ui';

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
          <p className="mt-1 text-xs text-gray-500">Monto de referencia acordado para el servicio.</p>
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
