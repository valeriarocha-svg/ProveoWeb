import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Alert, Empty, Loading, StarRating } from '../components/ui';
import { ESTADOS } from '../utils/estados';
import { formatDate, formatMoney } from '../utils/format';

// HU 27: panel general de administración y métricas globales.
const Metricas = ({ m, onRefresh, refreshing }) => {
  const maxMes = Math.max(1, ...(m.por_mes || []).map((row) => row.solicitudes));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Resumen operativo y actividad global de la plataforma</p>
        <button type="button" onClick={onRefresh} disabled={refreshing} className="btn-secondary btn-sm flex items-center gap-1.5">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Actualizando...' : 'Actualizar'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Usuarios registrados', m.usuarios.total, `${m.usuarios.clientes} clientes · ${m.usuarios.proveedores} proveedores`],
          ['Proveedores activos', m.proveedores_activos, 'con perfil completo'],
          ['Servicios gestionados', m.solicitudes.total, `${m.solicitudes.por_estado.finalizada} finalizados`],
          ['Pagos aprobados', formatMoney(m.pagos.monto), `${m.pagos.total} pagos`],
        ].map(([label, value, sub]) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
            <p className="mt-0.5 text-xs text-gray-500">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-gray-500">Reseñas en la plataforma</p>
          <p className="mt-1 text-xl font-bold">{m.resenas.total} <span className="text-sm font-normal text-amber-600">({m.resenas.promedio.toFixed(1)}★)</span></p>
          <p className="text-xs text-gray-500">{m.resenas.ocultas} ocultas por moderación</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-500">Nuevos usuarios (30 días)</p>
          <p className="mt-1 text-xl font-bold text-blue-700">{m.usuarios.nuevos_30_dias}</p>
          <p className="text-xs text-gray-500">Altas recientes de clientes y proveedores</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-500">Cuentas suspendidas</p>
          <p className="mt-1 text-xl font-bold text-red-600">{m.usuarios.suspendidos}</p>
          <p className="text-xs text-gray-500">Bloqueadas para acceso y búsqueda</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Solicitudes por estado</h2>
          <div className="space-y-2.5">
            {Object.entries(m.solicitudes.por_estado).map(([estado, total]) => (
              <div key={estado} className="flex items-center gap-3 text-sm">
                <span className="w-24 text-gray-600">{ESTADOS[estado]?.label || estado}</span>
                <div className="h-3 flex-1 rounded-full bg-gray-100">
                  <div className="h-3 rounded-full bg-blue-500 transition-all" style={{ width: `${m.solicitudes.total ? (total / m.solicitudes.total) * 100 : 0}%` }} />
                </div>
                <span className="w-8 text-right font-medium">{total}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Evolución mensual (últimos 6 meses)</h2>
          {!m.por_mes?.length ? (
            <p className="text-sm text-gray-500">Aún no hay solicitudes registradas en los últimos meses.</p>
          ) : (
            <div className="space-y-3">
              {m.por_mes.map((row) => (
                <div key={row.mes} className="space-y-1 text-sm">
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span className="font-medium">{row.mes}</span>
                    <span>{row.solicitudes} solicitudes · {row.finalizadas} finalizadas</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-gray-100">
                    <div className="h-2.5 rounded-full bg-blue-500" style={{ width: `${(row.solicitudes / maxMes) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-semibold">Top proveedores activos</h2>
        {!m.top_proveedores?.length ? (
          <p className="text-sm text-gray-500">No hay proveedores activos registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-2.5">Proveedor</th>
                  <th className="px-4 py-2.5">Calificación</th>
                  <th className="px-4 py-2.5">Reseñas</th>
                  <th className="px-4 py-2.5 text-right">Servicios finalizados</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {m.top_proveedores.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-medium">{p.nombre}</td>
                    <td className="px-4 py-2.5"><StarRating value={Number(p.promedio_calificacion || 0)} /></td>
                    <td className="px-4 py-2.5 text-gray-600">{p.total_resenas}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-blue-700">{p.finalizados}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// HU 28: búsqueda, filtrado y baja/reactivación de usuarios o proveedores.
const Usuarios = () => {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [rol, setRol] = useState('');
  const [estatusFiltro, setEstatusFiltro] = useState('');
  const [usuarios, setUsuarios] = useState(null);

  const buscar = useCallback((params = {}) => {
    const query = {};
    if (params.q) query.q = params.q;
    if (params.rol) query.rol = params.rol;
    if (params.estatus) query.estatus = params.estatus;
    api.get('/admin/usuarios', { params: query })
      .then(({ data }) => setUsuarios(data))
      .catch((e) => toast(errorMessage(e), 'error'));
  }, [toast]);

  useEffect(() => {
    buscar({ q, rol, estatus: estatusFiltro });
  }, [buscar, rol, estatusFiltro]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarEstatus = async (u) => {
    const estatus = u.estatus === 'activo' ? 'suspendido' : 'activo';
    let motivo = '';
    if (estatus === 'suspendido') {
      const respuesta = window.prompt(
        `¿Dar de baja a ${u.nombre}? Ya no podrá iniciar sesión ni aparecerá en búsquedas.\nMotivo de la baja (opcional):`,
        ''
      );
      if (respuesta === null) return;
      motivo = respuesta.trim();
    }
    try {
      await api.patch(`/admin/usuarios/${u.id}/estatus`, { estatus, motivo });
      setUsuarios((lista) => lista.map((x) => (x.id === u.id ? { ...x, estatus } : x)));
      toast(estatus === 'activo' ? 'Cuenta reactivada.' : 'Cuenta dada de baja.');
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  return (
    <div className="card overflow-hidden">
      <form onSubmit={(e) => { e.preventDefault(); buscar({ q, rol, estatus: estatusFiltro }); }} className="flex flex-wrap gap-2 border-b p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, correo, teléfono o negocio" aria-label="Buscar usuarios" className="input mt-0 min-w-[220px] flex-1" />
        <select aria-label="Filtrar por rol" value={rol} onChange={(e) => setRol(e.target.value)} className="input mt-0 w-auto">
          <option value="">Todos los roles</option>
          <option value="cliente">Clientes</option>
          <option value="proveedor">Proveedores</option>
        </select>
        <select aria-label="Filtrar por estatus" value={estatusFiltro} onChange={(e) => setEstatusFiltro(e.target.value)} className="input mt-0 w-auto">
          <option value="">Todos los estatus</option>
          <option value="activo">Activos</option>
          <option value="suspendido">Suspendidos</option>
        </select>
        <button type="submit" className="btn-primary">Buscar</button>
      </form>
      {!usuarios ? <Loading /> : !usuarios.length ? (
        <div className="p-6"><Empty title="Sin resultados">No se encontraron usuarios con los filtros seleccionados.</Empty></div>
      ) : (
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

// HU 28: moderación, filtrado y baja de reseñas.
const Resenas = () => {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [visibleFiltro, setVisibleFiltro] = useState('');
  const [resenas, setResenas] = useState(null);

  const cargar = useCallback((params = {}) => {
    const query = {};
    if (params.q) query.q = params.q;
    if (params.visible) query.visible = params.visible;
    api.get('/admin/resenas', { params: query })
      .then(({ data }) => setResenas(data))
      .catch((e) => toast(errorMessage(e), 'error'));
  }, [toast]);

  useEffect(() => {
    cargar({ q, visible: visibleFiltro });
  }, [cargar, visibleFiltro]); // eslint-disable-line react-hooks/exhaustive-deps

  const ejecutar = async (request, mensaje) => {
    try {
      await request;
      toast(mensaje);
      cargar({ q, visible: visibleFiltro });
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  const moderarVisibilidad = (r) => {
    if (r.visible) {
      const motivo = window.prompt('Motivo para ocultar esta reseña (opcional):', 'Infringe las normas de convivencia');
      if (motivo === null) return;
      ejecutar(api.patch(`/admin/resenas/${r.id}`, { visible: false, motivo: motivo.trim() }), 'Reseña oculta.');
    } else {
      ejecutar(api.patch(`/admin/resenas/${r.id}`, { visible: true }), 'Reseña visible nuevamente.');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); cargar({ q, visible: visibleFiltro }); }} className="card flex flex-wrap gap-2 p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por comentario, cliente o proveedor" aria-label="Buscar reseñas" className="input mt-0 min-w-[220px] flex-1" />
        <select aria-label="Filtrar visibilidad" value={visibleFiltro} onChange={(e) => setVisibleFiltro(e.target.value)} className="input mt-0 w-auto">
          <option value="">Todas las reseñas</option>
          <option value="true">Visibles</option>
          <option value="false">Ocultas</option>
        </select>
        <button type="submit" className="btn-primary">Buscar</button>
      </form>

      {!resenas ? <Loading /> : !resenas.length ? (
        <Empty title="Sin reseñas">No hay reseñas que coincidan con tu búsqueda.</Empty>
      ) : (
        <div className="space-y-3">
          {resenas.map((r) => (
            <div key={r.id} className={`card p-4 ${r.visible ? '' : 'opacity-70 border-red-200'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm"><strong>{r.cliente}</strong> calificó a <strong>{r.proveedor}</strong> · {formatDate(r.creado_en)}</p>
                <StarRating value={r.calificacion} />
              </div>
              <p className="mt-2 text-sm text-gray-700">{r.comentario || <em>Sin comentario</em>}</p>
              {!r.visible && <p className="mt-1 text-xs text-red-600">Oculta: {r.motivo_moderacion}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => moderarVisibilidad(r)} className="btn-secondary btn-sm">
                  {r.visible ? 'Ocultar' : 'Mostrar'}
                </button>
                <button type="button" onClick={() => window.confirm('¿Eliminar esta reseña definitivamente?') && ejecutar(api.delete(`/admin/resenas/${r.id}`), 'Reseña eliminada.')} className="btn-danger btn-sm">Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const TABS = [['metricas', 'Métricas'], ['usuarios', 'Usuarios'], ['resenas', 'Reseñas']];

const Admin = () => {
  const [tab, setTab] = useState('metricas');
  const [metricas, setMetricas] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const cargarMetricas = useCallback(() => {
    setRefreshing(true);
    setError('');
    api.get('/admin/metricas')
      .then(({ data }) => setMetricas(data))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setRefreshing(false));
  }, []);

  useEffect(() => {
    if (tab === 'metricas') {
      cargarMetricas();
    }
  }, [tab, cargarMetricas]);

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
      {tab === 'metricas' && (metricas ? <Metricas m={metricas} onRefresh={cargarMetricas} refreshing={refreshing} /> : <Loading />)}
      {tab === 'usuarios' && <Usuarios />}
      {tab === 'resenas' && <Resenas />}
    </div>
  );
};

export default Admin;
