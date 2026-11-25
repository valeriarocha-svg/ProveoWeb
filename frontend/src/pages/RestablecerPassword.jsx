import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { Alert } from '../components/ui';

const RestablecerPassword = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const token = params.get('token') || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/auth/restablecer', { token, password });
      navigate('/login', { state: { mensaje: data.mensaje } });
    } catch (err) {
      setError(errorMessage(err, 'No fue posible actualizar la contraseña.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex justify-center px-4 py-12">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-2xl font-bold">Nueva contraseña</h1>
        {!token && <Alert className="mt-4">El enlace no es válido. <Link to="/recuperar-password" className="underline">Solicita uno nuevo</Link>.</Alert>}
        {error && <Alert className="mt-4">{error}</Alert>}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="password" className="label">Nueva contraseña</label>
            <input id="password" type="password" required minLength="10" maxLength="18" pattern="(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\s]).{10,18}" title="10 a 18 caracteres con una mayúscula, un número y un símbolo." className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="mt-1 text-xs text-gray-500">10 a 18 caracteres, con una mayúscula, un número y un símbolo.</p>
          </div>
          <div>
            <label htmlFor="confirmacion" className="label">Confirma la contraseña</label>
            <input id="confirmacion" type="password" required className="input" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} />
          </div>
          <button type="submit" disabled={saving || !token} className="btn-primary w-full">{saving ? 'Guardando...' : 'Guardar contraseña'}</button>
        </form>
      </div>
    </div>
  );
};

export default RestablecerPassword;
