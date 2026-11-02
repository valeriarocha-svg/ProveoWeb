import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { Alert } from '../components/ui';

// HU 29: solicitud del enlace de restablecimiento.
const RecuperarPassword = () => {
  const [email, setEmail] = useState('');
  const [respuesta, setRespuesta] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const { data } = await api.post('/auth/recuperar', { email });
      setRespuesta(data);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible enviar el enlace.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex justify-center px-4 py-12">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-2xl font-bold">Recuperar contraseña</h1>
        <p className="mt-1 text-sm text-gray-500">Te enviaremos un enlace de un solo uso para crear una nueva contraseña.</p>
        {error && <Alert className="mt-4">{error}</Alert>}
        {respuesta ? (
          <div className="mt-4 space-y-3">
            <Alert type="success">{respuesta.mensaje}</Alert>
            {respuesta.enlace_desarrollo && (
              <Alert type="info">
                Modo de pruebas (sin servidor de correo): <Link to={respuesta.enlace_desarrollo.replace(/^https?:\/\/[^/]+/, '')} className="font-medium underline">abre aquí el enlace</Link>.
              </Alert>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="label">Correo electrónico registrado</label>
              <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" disabled={sending} className="btn-primary w-full">{sending ? 'Enviando...' : 'Enviar enlace'}</button>
          </form>
        )}
        <Link to="/login" className="mt-6 block text-center text-sm text-blue-600 hover:underline">Volver a iniciar sesión</Link>
      </div>
    </div>
  );
};

export default RecuperarPassword;
