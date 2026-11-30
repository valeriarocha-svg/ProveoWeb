import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/login', formData);
      login(data.token, data.user);
      const destino = location.state?.from && data.user.rol === 'cliente' ? location.state.from : homeForRole(data.user.rol);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'No fue posible iniciar sesión.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/google', { credential });
      login(data.token, data.user);
      navigate(homeForRole(data.user.rol), { replace: true });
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
          <span>o</span>
          <div className="h-px flex-1 bg-gray-200" />
        </div>
        <GoogleAuthButton text="signin_with" onCredential={handleGoogle} disabled={submitting} />

        <p className="mt-6 text-center text-sm text-gray-500">
          ¿No tienes cuenta? <Link to="/register" className="font-medium text-blue-600 hover:underline">Regístrate gratis</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
