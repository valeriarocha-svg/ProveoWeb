import React from 'react';
import { BrowserRouter as Router, Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Home from './pages/Home';
import Buscar from './pages/Buscar';
import ProveedorPerfil from './pages/ProveedorPerfil';
import Register from './pages/Register';
import Login from './pages/Login';
import RecuperarPassword from './pages/RecuperarPassword';
import RestablecerPassword from './pages/RestablecerPassword';
import Panel from './pages/Panel';
import ProfileEdit from './pages/ProfileEdit';
import Historial from './pages/Historial';
import Mensajes from './pages/Mensajes';
import Admin from './pages/Admin';
import Privacidad from './pages/Privacidad';

const NotFound = () => (
  <div className="page text-center">
    <h1 className="page-title">Página no encontrada</h1>
    <Link to="/" className="btn-primary mt-6">Ir al inicio</Link>
  </div>
);

const ClienteYProveedor = ['cliente', 'proveedor'];

function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/buscar" element={<Buscar />} />
                <Route path="/proveedores/:id" element={<ProveedorPerfil />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/recuperar-password" element={<RecuperarPassword />} />
                <Route path="/restablecer-password" element={<RestablecerPassword />} />
                <Route path="/panel" element={<ProtectedRoute roles={ClienteYProveedor}><Panel /></ProtectedRoute>} />
                <Route path="/historial" element={<ProtectedRoute roles={ClienteYProveedor}><Historial /></ProtectedRoute>} />
                <Route path="/mensajes" element={<ProtectedRoute roles={ClienteYProveedor}><Mensajes /></ProtectedRoute>} />
                <Route path="/mensajes/:solicitudId" element={<ProtectedRoute roles={ClienteYProveedor}><Mensajes /></ProtectedRoute>} />
                <Route path="/perfil" element={<ProtectedRoute roles={['proveedor']}><ProfileEdit /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute roles={['administrador']}><Admin /></ProtectedRoute>} />
                <Route path="/privacidad" element={<Privacidad />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <footer className="border-t bg-white py-6 text-center text-sm text-gray-500">
              © {new Date().getFullYear()} Proveo · Proyecto escolar ·{' '}
              <Link to="/privacidad" className="hover:text-blue-700 hover:underline">Política de privacidad</Link>
            </footer>
          </div>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
