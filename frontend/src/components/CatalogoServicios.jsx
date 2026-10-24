import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { Alert } from './ui';
import { formatMoney } from '../utils/format';

const vacio = { titulo: '', descripcion: '', precio: '', cotizable: false };

// HU 08: el proveedor agrega, edita y elimina servicios con precio estimado o cotizable.
const CatalogoServicios = () => {
  const [servicios, setServicios] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [error, setError] = useState('');

  const cargar = () => api.get('/proveedores/servicios').then(({ data }) => setServicios(data)).catch((e) => setError(errorMessage(e)));
  useEffect(() => { cargar(); }, []);

  const guardar = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, precio: form.cotizable ? null : form.precio };
      if (editando) await api.put(`/proveedores/servicios/${editando}`, payload);
      else await api.post('/proveedores/servicios', payload);
      setForm(vacio);
      setEditando(null);
      cargar();
    } catch (err) {
      setError(errorMessage(err, 'No fue posible guardar el servicio.'));
    }
  };

  const editar = (s) => {
    setEditando(s.id);
    setForm({ titulo: s.titulo, descripcion: s.descripcion || '', precio: s.precio ?? '', cotizable: s.cotizable });
  };

  const eliminar = async (s) => {
    if (!window.confirm(`¿Eliminar "${s.titulo}"?`)) return;
    try {
      await api.delete(`/proveedores/servicios/${s.id}`);
      cargar();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <section className="card mx-auto mt-6 max-w-3xl p-8">
      <h2 className="text-xl font-bold">Catálogo de servicios</h2>
      <p className="mb-4 text-sm text-gray-500">Estos servicios aparecen en tu perfil público.</p>
      {error && <Alert className="mb-4">{error}</Alert>}

      <ul className="mb-6 divide-y rounded-lg border">
        {servicios.length === 0 && <li className="p-4 text-sm text-gray-500">Aún no agregas servicios.</li>}
        {servicios.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium">{s.titulo}</p>
              {s.descripcion && <p className="text-sm text-gray-500">{s.descripcion}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-sm font-semibold">{s.cotizable ? 'Cotizable' : formatMoney(s.precio)}</span>
              <button type="button" onClick={() => editar(s)} aria-label={`Editar ${s.titulo}`} className="text-gray-500 hover:text-blue-600"><Pencil className="h-4 w-4" /></button>
              <button type="button" onClick={() => eliminar(s)} aria-label={`Eliminar ${s.titulo}`} className="text-gray-500 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={guardar} className="space-y-3 rounded-lg bg-gray-50 p-4">
        <p className="font-medium">{editando ? 'Editar servicio' : 'Agregar servicio'}</p>
        <input required minLength="3" maxLength="150" placeholder="Título (ej. Reparación de fuga)" aria-label="Título" className="input" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
        <input maxLength="500" placeholder="Descripción breve" aria-label="Descripción breve" className="input" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
        <div className="flex flex-wrap items-center gap-4">
          <input type="number" min="1" step="0.01" required={!form.cotizable} disabled={form.cotizable} placeholder="Precio estimado (MXN)" aria-label="Precio estimado" className="input mt-0 max-w-xs" value={form.cotizable ? '' : form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.cotizable} onChange={(e) => setForm({ ...form, cotizable: e.target.checked })} /> Es cotizable
          </label>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary"><Plus className="h-4 w-4" />{editando ? 'Guardar cambios' : 'Agregar'}</button>
          {editando && <button type="button" onClick={() => { setEditando(null); setForm(vacio); }} className="btn-secondary">Cancelar</button>}
        </div>
      </form>
    </section>
  );
};

export default CatalogoServicios;
