import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import api from '../services/api';

// HU 05: el cliente escribe su código postal o elige su zona en un selector.
const SearchForm = ({ initial = {}, compact = false }) => {
  const navigate = useNavigate();
  const [zonas, setZonas] = useState([]);
  const [q, setQ] = useState(initial.q || '');
  const [cp, setCp] = useState(initial.cp || '');
  const [zonaId, setZonaId] = useState(initial.zona_id || '');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/catalogos/zonas').then(({ data }) => setZonas(data)).catch(() => {});
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (cp && !/^\d{5}$/.test(cp)) {
      setError('El código postal debe tener 5 dígitos.');
      return;
    }
    setError('');
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (cp) params.set('cp', cp);
    else if (zonaId) params.set('zona_id', zonaId);
    if (initial.categoria_id) params.set('categoria_id', initial.categoria_id);
    navigate(`/buscar?${params}`);
  };

  return (
    <form onSubmit={handleSubmit} className={compact ? '' : 'card p-3'}>
      <div className="grid gap-2 md:grid-cols-[1.4fr_0.8fr_1fr_auto]">
        <label className="flex items-center gap-2 rounded-lg border bg-white px-3">
          <Search className="h-4 w-4 text-gray-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué servicio buscas?" aria-label="Servicio" className="w-full py-2.5 text-sm outline-none" />
        </label>
        <label className="flex items-center gap-2 rounded-lg border bg-white px-3">
          <MapPin className="h-4 w-4 text-gray-400" aria-hidden="true" />
          <input value={cp} onChange={(e) => { setCp(e.target.value.replace(/\D/g, '').slice(0, 5)); setZonaId(''); }} inputMode="numeric" placeholder="Código postal" aria-label="Código postal" className="w-full py-2.5 text-sm outline-none" />
        </label>
        <select value={zonaId} onChange={(e) => { setZonaId(e.target.value); setCp(''); }} aria-label="Zona" className="rounded-lg border bg-white px-3 py-2.5 text-sm">
          <option value="">o elige tu zona…</option>
          {[...new Set(zonas.map((z) => z.ciudad))].map((ciudad) => (
            <optgroup key={ciudad} label={ciudad}>
              {zonas.filter((z) => z.ciudad === ciudad).map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
            </optgroup>
          ))}
        </select>
        <button type="submit" className="btn-primary">Buscar</button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
};

export default SearchForm;
