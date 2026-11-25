import React, { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Alert, Loading, StarRating } from '../components/ui';
import { ESTADOS } from '../utils/estados';
import { formatDate, formatMoney } from '../utils/format';

// HU 27: métricas globales.
const Metricas = ({ m }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {[
        ['Usuarios registrados', m.usuarios.total, `${m.usuarios.clientes} clientes · ${m.usuarios.proveedores} proveedores`],
        ['Proveedores activos', m.proveedores_activos, 'con perfil completo'],
        ['Servicios gestionados', m.solicitudes.total, `${m.solicitudes.por_estado.finalizada} finalizados`],
        ['Pagos aprobados', formatMoney(m.pagos.monto), `${m.pagos.total} pagos`],
      ].map(([label, value, sub]) => (
        <div key={label} className="card p-4">
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-gray-500">{sub}</p>
        </div>
      ))}
    </div>
    <div className="card p-5">
      <h2 className="mb-3 font-semibold">Solicitudes por estado</h2>
      <div className="space-y-2">
        {Object.entries(m.solicitudes.por_estado).map(([estado, total]) => (
          <div key={estado} className="flex items-center gap-3 text-sm">
            <span className="w-24 text-gray-600">{ESTADOS[estado].label}</span>
            <div className="h-3 flex-1 rounded-full bg-gray-100">
              <div className="h-3 rounded-full bg-blue-500" style={{ width: `${m.solicitudes.total ? (total / m.solicitudes.total) * 100 : 0}%` }} />
            </div>
            <span className="w-8 text-right">{total}</span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-gray-600">Reseñas: {m.resenas.total} ({m.resenas.ocultas} ocultas) · promedio global {m.resenas.promedio.toFixed(1)}★ · {m.usuarios.nuevos_30_dias} usuarios nuevos en 30 días · {m.usuarios.suspendidos} suspendidos</p>
    </div>
  </div>
);

// HU 28: búsqueda y baja de usuarios o proveedores.
const Usuarios = () => {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [usuarios, setUsuarios] = useState(null);

  const buscar = useCallback((texto = '') => {
    api.get('/admin/usuarios', { params: { q: texto } }).then(({ data }) => setUsuarios(data)).catch((e) => toast(errorMessage(e), 'error'));
  }, [toast]);
  useEffect(() => { buscar(); }, [buscar]);

  const cambiarEstatus = async (u) => {
    const estatus = u.estatus === 'activo' ? 'suspendido' : 'activo';
    if (estatus === 'suspendido' && !window.confirm(`¿Dar de baja a ${u.nombre}? Ya no podrá iniciar sesión ni aparecerá en búsquedas.`)) return;
    try {
      await api.patch(`/admin/usuarios/${u.id}/estatus`, { estatus });
      setUsuarios((lista) => lista.map((x) => (x.id === u.id ? { ...x, estatus } : x)));
      toast(estatus === 'activo' ? 'Cuenta reactivada.' : 'Cuenta dada de baja.');
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  return (
    <div className="card overflow-hidden">
      <form onSubmit={(e) => { e.preventDefault(); buscar(q); }} className="flex gap-2 border-b p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, correo, teléfono o negocio" aria-label="Buscar usuarios" className="input mt-0 flex-1" />
        <button type="submit" className="btn-primary">Buscar</button>
      </form>
      {!usuarios ? <Loading /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600"><tr><th className="px-4 py-3">Usuario</th><th className="px-4 py-3">Rol</th><th className="px-4 py-3">Registro</th><th className="px-4 py-3">Estatus</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y">
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3"><p className="font-medium">{u.nombre_negocio || u.nombre}</p><p className="text-gray-500">{u.email}</p></td>
                  <td className="px-4 py-3 capitalize">{u.rol}</td>
                  <td className="px-4 py-3">{formatDate(u.creado_en)}</td>
                  <td className="px-4 py-3"><span className={`badge ${u.estatus === 'activo' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>{u.estatus}</span></td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => cambiarEstatus(u)} className={u.estatus === 'activo' ? 'btn-danger btn-sm' : 'btn-secondary btn-sm'}>
                      {u.estatus === 'activo' ? 'Dar de baja' : 'Reactivar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// HU 28: moderación de reseñas.
const Resenas = () => {
  const toast = useToast();
  const [resenas, setResenas] = useState(null);

  const cargar = useCallback(() => {
    api.get('/admin/resenas').then(({ data }) => setResenas(data)).catch((e) => toast(errorMessage(e), 'error'));
  }, [toast]);
  useEffect(() => { cargar(); }, [cargar]);

  const ejecutar = async (request, mensaje) => {
    try {
      await request;
      toast(mensaje);
      cargar();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  if (!resenas) return <Loading />;
  return (
    <div className="space-y-3">
      {resenas.map((r) => (
        <div key={r.id} className={`card p-4 ${r.visible ? '' : 'opacity-60'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm"><strong>{r.cliente}</strong> calificó a <strong>{r.proveedor}</strong> · {formatDate(r.creado_en)}</p>
            <StarRating value={r.calificacion} />
          </div>
          <p className="mt-2 text-sm text-gray-700">{r.comentario || <em>Sin comentario</em>}</p>
          {!r.visible && <p className="mt-1 text-xs text-red-600">Oculta: {r.motivo_moderacion}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => ejecutar(api.patch(`/admin/resenas/${r.id}`, { visible: !r.visible }), r.visible ? 'Reseña oculta.' : 'Reseña visible.')} className="btn-secondary btn-sm">
              {r.visible ? 'Ocultar' : 'Mostrar'}
            </button>
            <button type="button" onClick={() => window.confirm('¿Eliminar esta reseña definitivamente?') && ejecutar(api.delete(`/admin/resenas/${r.id}`), 'Reseña eliminada.')} className="btn-danger btn-sm">Eliminar</button>
          </div>
        </div>
      ))}
    </div>
  );
};

const TABS = [['metricas', 'Métricas'], ['usuarios', 'Usuarios'], ['resenas', 'Reseñas']];

const Admin = () => {
  const [tab, setTab] = useState('metricas');
  const [metricas, setMetricas] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (tab === 'metricas') {
      api.get('/admin/metricas').then(({ data }) => setMetricas(data)).catch((e) => setError(errorMessage(e)));
    }
  }, [tab]);

  return (
    <div className="page space-y-6">
      <h1 className="page-title">Administración</h1>
      <div className="flex gap-1 border-b" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500'}`}>
            {label}
          </button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
      {tab === 'metricas' && (metricas ? <Metricas m={metricas} /> : <Loading />)}
      {tab === 'usuarios' && <Usuarios />}
      {tab === 'resenas' && <Resenas />}
    </div>
  );
};

export default Admin;
