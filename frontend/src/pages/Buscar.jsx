import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import SearchForm from '../components/SearchForm';
import { Alert, Avatar, Empty, Loading, StarRating } from '../components/ui';
import { formatMoney } from '../utils/format';

// HU 05 y HU 06: resultados en tarjetas con nombre, categoría, zona y calificación.
const Buscar = () => {
  const [params, setParams] = useSearchParams();
  const [categorias, setCategorias] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/catalogos/categorias').then(({ data: d }) => setCategorias(d)).catch(() => {});
  }, []);

  useEffect(() => {
    setData(null);
    setError('');
    api.get('/proveedores/buscar', { params: Object.fromEntries(params) })
      .then(({ data: d }) => setData(d))
      .catch((e) => setError(errorMessage(e, 'No fue posible buscar proveedores.')));
  }, [params]);

  const setFiltro = (name, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  };

  const ubicacion = data?.zona
    ? `en ${data.zona.nombre}${data.zona.ciudad && data.zona.ciudad !== data.zona.nombre ? `, ${data.zona.ciudad}` : ''}${data.codigo_postal ? ` (CP ${data.codigo_postal})` : ''}`
    : data?.codigo_postal ? `en el CP ${data.codigo_postal}` : 'en todas las zonas';

  return (
    <div className="page">
      <SearchForm initial={Object.fromEntries(params)} compact />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold">Proveedores {ubicacion}</h1>
          {data && <p className="text-sm text-gray-500">{data.total} resultados</p>}
        </div>
        <div className="flex gap-2">
          <select aria-label="Categoría" value={params.get('categoria_id') || ''} onChange={(e) => setFiltro('categoria_id', e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
            <option value="">Todas las categorías</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <select aria-label="Ordenar" value={params.get('orden') || 'calificacion'} onChange={(e) => setFiltro('orden', e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
            <option value="calificacion">Mejor calificados</option>
            <option value="resenas">Más reseñas</option>
            <option value="precio">Menor precio</option>
            <option value="nombre">Nombre (A-Z)</option>
          </select>
        </div>
      </div>

      <div className="mt-6">
        {error && <Alert>{error}</Alert>}
        {!data && !error && <Loading label="Buscando proveedores..." />}
        {data?.codigo_postal_reconocido === false && (
          <Alert type="info" className="mb-4">No tenemos registrado el código postal {data.codigo_postal}; mostramos solo proveedores con ese mismo CP.</Alert>
        )}
        {data && data.resultados.length === 0 && (
          <Empty title={`No hay proveedores ${ubicacion}`}>Prueba con otra zona, otra categoría o elimina el texto de búsqueda.</Empty>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.resultados.map((p) => (
            <Link key={p.id} to={`/proveedores/${p.id}`} className="card flex flex-col gap-3 p-5 transition hover:border-blue-300 hover:shadow-md">
              <div className="flex items-center gap-3">
                <Avatar src={p.foto_perfil_url} name={p.nombre_negocio || p.nombre} />
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{p.nombre_negocio || p.nombre}</h2>
                  <p className="truncate text-sm text-gray-500">{p.tipo_servicio}</p>
                </div>
              </div>
              <StarRating value={p.promedio_calificacion} count={p.total_resenas} />
              <div className="flex flex-wrap gap-1">
                {p.categorias.map((c) => <span key={c.id} className="badge bg-blue-50 text-blue-700">{c.nombre}</span>)}
              </div>
              <div className="mt-auto flex items-center justify-between text-sm text-gray-600">
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{p.zona} · {p.colonia}</span>
                <span className="font-medium text-gray-900">{p.solo_cotizacion ? 'Cotizable' : `Desde ${formatMoney(p.costo_aproximado)}`}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Buscar;
