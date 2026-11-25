import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Briefcase, Eye, EyeOff, Wrench } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { homeForRole, useAuth } from '../context/AuthContext';
import { Alert } from '../components/ui';
import GoogleAuthButton from '../components/GoogleAuthButton';

// HU 01: el rol se obtiene de la cuenta y cada usuario llega a su panel.
const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [googlePending, setGooglePending] = useState(null);
  const [googleRole, setGoogleRole] = useState('cliente');

  const completarSesion = (data) => {
    login(data.token, data.user);
    const destino = location.state?.from && data.user.rol === 'cliente'
      ? location.state.from
      : homeForRole(data.user.rol);
    navigate(destino, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/login', formData);
      completarSesion(data);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible iniciar sesión.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential, rol = '') => {
    setError('');
    setSubmitting(true);
    try {
      const payload = rol ? { credential, rol } : { credential };
      const { data } = await api.post('/auth/google', payload);
      if (data.requiresRoleSelection) {
        setGooglePending({ credential, profile: data.profile });
        return;
      }
      completarSesion(data);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible iniciar sesión con Google.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex justify-center px-4 py-12">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-center text-2xl font-bold">Iniciar sesión</h1>
        <p className="mt-1 text-center text-sm text-gray-500">Ingresa para gestionar tus servicios o solicitudes</p>

        {location.state?.mensaje && <Alert type="info" className="mt-4">{location.state.mensaje}</Alert>}
        {error && <Alert className="mt-4">{error}</Alert>}

        {googlePending ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
              <p className="font-semibold">¡Hola, {googlePending.profile?.nombre}!</p>
              <p className="mt-1 text-xs text-blue-800">
                Tu correo <strong>{googlePending.profile?.email}</strong> aún no tiene cuenta en Proveo. Elige cómo deseas registrarte:
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => setGoogleRole('cliente')}
                className={`flex items-center gap-3 rounded-lg border-2 p-3.5 text-left ${googleRole === 'cliente' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
              >
                <div className={`rounded-full p-2 ${googleRole === 'cliente' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Busco proveedores y servicios</p>
                  <p className="text-xs text-gray-500">Cuenta de cliente</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setGoogleRole('proveedor')}
                className={`flex items-center gap-3 rounded-lg border-2 p-3.5 text-left ${googleRole === 'proveedor' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
              >
                <div className={`rounded-full p-2 ${googleRole === 'proveedor' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Ofrezco mis servicios</p>
                  <p className="text-xs text-gray-500">Cuenta de proveedor</p>
                </div>
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleGoogleCredential(googlePending.credential, googleRole)}
                className="btn-primary flex-1"
              >
                {submitting ? 'Creando cuenta...' : 'Completar con Google'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setGooglePending(null)}
                className="btn-secondary"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label htmlFor="email" className="label">Correo electrónico</label>
                <input id="email" type="email" required autoComplete="email" className="input" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="label">Contraseña</label>
                  <Link to="/recuperar-password" className="text-sm text-blue-600 hover:underline">¿La olvidaste?</Link>
                </div>
                <div className="relative">
                  <input id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" className="input pr-12" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute inset-y-0 right-0 mt-1 flex items-center px-3 text-gray-500 hover:text-blue-600">
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full">{submitting ? 'Ingresando...' : 'Continuar'}</button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-gray-400">
              <div className="h-px flex-1 bg-gray-200" />
              <span>o continúa con</span>
              <div className="h-px flex-1 bg-gray-200" />
            </div>

            <GoogleAuthButton text="signin_with" onCredential={(cred) => handleGoogleCredential(cred)} disabled={submitting} />
          </>
        )}

        <p className="mt-6 text-center text-sm text-gray-500">
          ¿No tienes cuenta? <Link to="/register" className="font-medium text-blue-600 hover:underline">Regístrate gratis</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
