import axios from 'axios';

// Por defecto se usa la misma URL del sitio: Vite (desarrollo) o el proxy inverso (producción)
// reenvían /api al backend. VITE_API_URL permite apuntar a otro servidor.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Una sesión expirada o suspendida cierra la sesión en toda la aplicación.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      window.dispatchEvent(new Event('proveo:sesion-expirada'));
    }
    return Promise.reject(error);
  }
);

export const errorMessage = (error, fallback = 'Ocurrió un error. Intenta de nuevo.') => (
  error?.response?.data?.error || (error?.response ? fallback : 'No hay conexión con el servidor. Revisa tu red.')
);

// Las imágenes subidas viven en /uploads del backend.
export const assetUrl = (path) => {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:')) return path;
  const base = import.meta.env.VITE_API_URL;
  return base && /^https?:\/\//i.test(base) ? `${new URL(base).origin}${path}` : path;
};

export default api;
