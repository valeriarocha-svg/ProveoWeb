import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Home as HomeIcon, MapPin, Phone } from 'lucide-react';
import api, { assetUrl, errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Alert, Avatar, Loading, Modal, RatingBreakdown, StarRating } from '../components/ui';
import { formatDate, formatMoney, todayISO } from '../utils/format';

// HU 09: formulario de solicitud con fecha deseada y descripción del trabajo.
const SolicitudModal = ({ proveedor, servicioInicial, onClose }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ servicio_id: servicioInicial || '', fecha_servicio: '', descripcion: '', direccion: '' });
  const [error, setError] = useState('');
  const [enviada, setEnviada] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/solicitudes', { ...form, proveedor_id: proveedor.id });
      setEnviada(true);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible enviar la solicitud.'));
    } finally {
      setSaving(false);
    }
  };

  if (enviada) {
    return (
      <div className="text-center">
        <p className="text-4xl">✅</p>
        <h3 className="mt-2 text-lg font-semibold">¡Solicitud enviada!</h3>
        <p className="mt-1 text-sm text-gray-600">{proveedor.nombre_negocio || proveedor.nombre} la verá en su panel. Te avisaremos cuando la acepte; mientras tanto queda como <strong>Pendiente</strong>.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Seguir explorando</button>
          <button type="button" onClick={() => navigate('/panel')} className="btn-primary">Ver mis solicitudes</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {proveedor.servicios.length > 0 && (
        <div>
          <label htmlFor="servicio_id" className="label">Servicio</label>
          <select id="servicio_id" name="servicio_id" value={form.servicio_id} onChange={handleChange} className="input">
            <option value="">Otro / no estoy seguro</option>
            {proveedor.servicios.map((s) => (
              <option key={s.id} value={s.id}>{s.titulo} · {s.cotizable ? 'Cotizable' : formatMoney(s.precio)}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="fecha_servicio" className="label">Fecha deseada *</label>
        <input id="fecha_servicio" type="date" name="fecha_servicio" required min={todayISO()} value={form.fecha_servicio} onChange={handleChange} className="input" />
      </div>
      <div>
        <label htmlFor="descripcion" className="label">Describe el trabajo *</label>
        <textarea id="descripcion" name="descripcion" required minLength="10" maxLength="2000" rows="4" value={form.descripcion} onChange={handleChange} className="input" placeholder="Ej. Tengo una fuga debajo del fregadero de la cocina." />
      </div>
      <div>
        <label htmlFor="direccion" className="label">Dirección (opcional)</label>
        <input id="direccion" name="direccion" maxLength="255" value={form.direccion} onChange={handleChange} className="input" />
      </div>
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? 'Enviando...' : 'Enviar solicitud'}</button>
    </form>
  );
};

// HU 07, HU 08 y HU 25: perfil público con servicios, zona y reseñas.
const ProveedorPerfil = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState('');
  const [solicitar, setSolicitar] = useState(null);

  useEffect(() => {
    api.get(`/proveedores/${id}`)
      .then(({ data }) => setPerfil(data))
      .catch((e) => setError(errorMessage(e, 'No fue posible cargar el perfil.')));
  }, [id]);

  const abrirSolicitud = (servicioId = '') => {
    if (!user) {
      navigate('/login', { state: { from: `/proveedores/${id}`, mensaje: 'Inicia sesión como cliente para solicitar un servicio.' } });
      return;
    }
    setSolicitar({ servicioId });
  };

  if (error) return <div className="page"><Alert>{error}</Alert></div>;
  if (!perfil) return <Loading label="Cargando perfil..." />;

  const nombre = perfil.nombre_negocio || perfil.nombre;
  const esCliente = !user || user.rol === 'cliente';

  return (
    <div className="page grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <section className="card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar src={perfil.foto_perfil_url} name={nombre} size="lg" />
            <div>
              <h1 className="text-2xl font-bold">{nombre}</h1>
              {perfil.nombre_negocio && <p className="text-gray-600">{perfil.nombre}</p>}
              <p className="text-gray-600">{perfil.tipo_servicio}</p>
              <div className="mt-1"><StarRating value={perfil.promedio_calificacion} count={perfil.total_resenas} /></div>
              <div className="mt-2 flex flex-wrap gap-1">
                {perfil.categorias.map((c) => <span key={c.id} className="badge bg-blue-50 text-blue-700">{c.nombre}</span>)}
              </div>
            </div>
          </div>
          {perfil.descripcion && <p className="mt-5 whitespace-pre-line text-gray-700">{perfil.descripcion}</p>}
          {perfil.formacion && <p className="mt-3 text-sm text-gray-600"><strong>Formación y experiencia:</strong> {perfil.formacion}</p>}
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-semibold">Servicios</h2>
          {perfil.servicios.length === 0 && <p className="mt-2 text-sm text-gray-500">Este proveedor aún no publica su catálogo. Puedes enviarle una solicitud general.</p>}
          <ul className="mt-3 divide-y">
            {perfil.servicios.map((s) => (
              <li key={s.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{s.titulo}</p>
                  {s.descripcion && <p className="text-sm text-gray-600">{s.descripcion}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{s.cotizable ? 'Cotizable' : formatMoney(s.precio)}</span>
                  {esCliente && <button type="button" onClick={() => abrirSolicitud(s.id)} className="btn-secondary btn-sm">Solicitar</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {perfil.fotos_trabajo.length > 0 && (
          <section className="card p-6">
            <h2 className="text-lg font-semibold">Trabajos realizados</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {perfil.fotos_trabajo.map((foto) => <img key={foto} src={assetUrl(foto)} alt="Trabajo realizado" className="h-32 w-full rounded-lg object-cover" />)}
            </div>
          </section>
        )}

        <section className="card p-6">
          <h2 className="mb-4 text-lg font-semibold">Reseñas</h2>
          <RatingBreakdown promedio={perfil.promedio_calificacion} total={perfil.total_resenas} desglose={perfil.resenas.desglose} />
          <ul className="mt-6 divide-y">
            {perfil.resenas.lista.length === 0 && <li className="text-sm text-gray-500">Aún no hay reseñas.</li>}
            {perfil.resenas.lista.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{r.cliente}</p>
                  <span className="text-xs text-gray-500">{formatDate(r.creado_en)}</span>
                </div>
                <StarRating value={r.calificacion} />
                {r.servicio && <p className="text-xs text-gray-500">{r.servicio}</p>}
                {r.comentario && <p className="mt-1 text-sm text-gray-700">{r.comentario}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="space-y-4">
        <div className="card space-y-3 p-6 lg:sticky lg:top-20">
          <p className="text-2xl font-bold">{perfil.solo_cotizacion ? 'Bajo cotización' : `Desde ${formatMoney(perfil.costo_aproximado)}`}</p>
          <p className="flex items-center gap-2 text-sm text-gray-600"><MapPin className="h-4 w-4" aria-hidden="true" />{perfil.colonia}, {perfil.zona} (CP {perfil.codigo_postal})</p>
          <p className="flex items-center gap-2 text-sm text-gray-600"><HomeIcon className="h-4 w-4" aria-hidden="true" />{perfil.servicio_domicilio ? 'Ofrece servicio a domicilio' : 'Atiende en su local'}</p>
          {perfil.telefono && <a href={`tel:${perfil.telefono}`} className="flex items-center gap-2 text-sm text-blue-700"><Phone className="h-4 w-4" aria-hidden="true" />{perfil.telefono}</a>}
          {perfil.direccion_maps && <a href={perfil.direccion_maps} target="_blank" rel="noreferrer" className="text-sm text-blue-700 underline">Ver en Google Maps</a>}
          <p className="text-sm text-gray-500">{perfil.servicios_finalizados} servicios completados en Proveo</p>
          {esCliente ? (
            <button type="button" onClick={() => abrirSolicitud()} className="btn-primary w-full">Solicitar servicio</button>
          ) : (
            <p className="text-sm text-gray-500">Inicia sesión como cliente para solicitar este servicio.</p>
          )}
          <Link to="/buscar" className="block text-center text-sm text-gray-500 hover:underline">← Volver a la búsqueda</Link>
        </div>
      </aside>

      <Modal open={Boolean(solicitar)} onClose={() => setSolicitar(null)} title={`Solicitar a ${nombre}`}>
        {solicitar && <SolicitudModal proveedor={perfil} servicioInicial={solicitar.servicioId} onClose={() => setSolicitar(null)} />}
      </Modal>
    </div>
  );
};

export default ProveedorPerfil;
