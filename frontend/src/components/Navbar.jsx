import React, { useCallback, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, Menu, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePolling } from './ui';
import { timeAgo } from '../utils/format';

const LINKS = {
  cliente: [['/buscar', 'Buscar'], ['/panel', 'Mis solicitudes'], ['/mensajes', 'Mensajes'], ['/historial', 'Historial'], ['/pagos', 'Pagos']],
  proveedor: [['/panel', 'Panel'], ['/perfil', 'Mi perfil'], ['/mensajes', 'Mensajes'], ['/historial', 'Historial']],
  administrador: [['/admin', 'Administración']],
};

// Campana de notificaciones (HU 10): se actualiza cada 20 segundos.
const Notificaciones = () => {
  const [data, setData] = useState({ items: [], no_leidas: 0 });
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    api.get('/notificaciones').then((r) => setData(r.data)).catch(() => {});
  }, []);
  usePolling(load, 20000);

  const toggle = () => {
    setOpen(!open);
    if (!open && data.no_leidas) {
      api.post('/notificaciones/leer', {}).then(load).catch(() => {});
    }
  };

  return (
    <div className="relative">
      <button type="button" onClick={toggle} aria-label={`Notificaciones (${data.no_leidas} sin leer)`} className="relative rounded-lg p-2 text-gray-600 hover:bg-gray-100">
        <Bell className="h-5 w-5" />
        {data.no_leidas > 0 && (
          <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{data.no_leidas}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 max-h-96 w-80 overflow-y-auto rounded-xl border bg-white shadow-lg">
          <p className="border-b px-4 py-2 text-sm font-semibold">Notificaciones</p>
          {data.items.length === 0 && <p className="p-4 text-sm text-gray-500">No tienes notificaciones.</p>}
          {data.items.map((n) => (
            <Link key={n.id} to={n.enlace || '#'} onClick={() => setOpen(false)} className={`block border-b px-4 py-3 text-sm hover:bg-gray-50 ${n.leida ? '' : 'bg-blue-50'}`}>
              <p className="font-medium">{n.titulo}</p>
              <p className="text-gray-600">{n.mensaje}</p>
              <p className="mt-1 text-xs text-gray-400">{timeAgo(n.creado_en)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = user ? LINKS[user.rol] || [] : [['/buscar', 'Buscar servicios']];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:text-blue-700'}`;

  return (
    <header className="sticky top-0 z-30 border-b bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold text-blue-700">
          <img src="/img/logo_proveo_transparente.png" alt="" className="h-8 w-auto" />
          Proveo
        </Link>

        <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Principal">
          {links.map(([to, label]) => <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>)}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Notificaciones />
              <span className="hidden text-sm text-gray-700 lg:inline">Hola, {user.nombre.split(' ')[0]}</span>
              <button type="button" onClick={handleLogout} className="hidden text-sm font-medium text-red-600 hover:text-red-800 md:inline">Salir</button>
            </>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link to="/login" className="btn-ghost">Iniciar sesión</Link>
              <Link to="/register" className="btn-primary">Regístrate gratis</Link>
            </div>
          )}
          <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menú" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 md:hidden">
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="flex flex-col gap-1 border-t px-4 py-3 md:hidden" onClick={() => setMenuOpen(false)}>
          {links.map(([to, label]) => <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>)}
          {user ? (
            <button type="button" onClick={handleLogout} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600">Salir</button>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>Iniciar sesión</NavLink>
              <NavLink to="/register" className={linkClass}>Regístrate gratis</NavLink>
            </>
          )}
        </nav>
      )}
    </header>
  );
};

export default Navbar;
