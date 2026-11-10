import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Alert, Avatar, EstadoBadge, usePolling } from '../components/ui';
import { formatTime, timeAgo } from '../utils/format';

// Chat (HU 17 a HU 21): los mensajes se guardan en la base de datos y la pantalla
// se actualiza cada 4 segundos, mostrando indicadores de lectura y de actividad.
const Mensajes = () => {
  const { solicitudId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversaciones, setConversaciones] = useState([]);
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const finRef = useRef(null);

  const cargarBandeja = useCallback(() => {
    api.get('/chats').then(({ data }) => setConversaciones(data)).catch(() => {});
  }, []);
  usePolling(cargarBandeja, 10000);

  // HU 20: al abrir una conversación los mensajes pendientes se marcan como leídos y
  // se sincroniza de inmediato el contador de no leídos en la bandeja lateral.
  const cargarMensajes = useCallback(() => {
    if (!solicitudId) return;
    api.get(`/chats/${solicitudId}/mensajes`)
      .then(({ data }) => {
        setMensajes(data);
        setError('');
        setConversaciones((actual) => actual.map((c) => (
          c.solicitud_id === solicitudId ? { ...c, no_leidos: 0 } : c
        )));
        cargarBandeja();
      })
      .catch((err) => setError(errorMessage(err, 'No fue posible cargar la conversación.')));
  }, [solicitudId, cargarBandeja]);
  usePolling(cargarMensajes, 4000);

  useEffect(() => { setMensajes([]); }, [solicitudId]);
  useEffect(() => { finRef.current?.scrollIntoView({ block: 'end' }); }, [mensajes.length]);

  const enviar = async (e) => {
    e.preventDefault();
    if (!texto.trim()) return;
    const contenido = texto;
    setTexto('');
    try {
      const { data } = await api.post(`/chats/${solicitudId}/mensajes`, { contenido });
      setMensajes((actual) => [...actual, data]);
      cargarBandeja();
    } catch (err) {
      setTexto(contenido);
      setError(errorMessage(err, 'No se envió el mensaje. Intenta de nuevo.'));
    }
  };

  const actual = conversaciones.find((c) => c.solicitud_id === solicitudId);

  return (
    <div className="page">
      <h1 className="page-title mb-4">Mensajes</h1>
      <div className="card grid h-[70vh] overflow-hidden md:grid-cols-[320px_1fr]">
        <aside className={`overflow-y-auto border-r ${solicitudId ? 'hidden md:block' : ''}`}>
          {conversaciones.length === 0 && <p className="p-4 text-sm text-gray-500">Las conversaciones aparecen cuando un proveedor acepta una solicitud.</p>}
          {conversaciones.map((c) => (
            <Link key={c.solicitud_id} to={`/mensajes/${c.solicitud_id}`} className={`flex gap-3 border-b p-4 hover:bg-gray-50 ${c.solicitud_id === solicitudId ? 'bg-blue-50' : ''}`}>
              <div className="relative shrink-0">
                <Avatar name={c.contraparte_nombre} size="sm" />
                <span
                  title={c.contraparte_activa ? 'En línea' : 'Desconectado'}
                  aria-label={c.contraparte_activa ? 'En línea' : 'Desconectado'}
                  className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${c.contraparte_activa ? 'bg-emerald-500' : 'bg-gray-300'}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-medium">{c.contraparte_nombre}</p>
                  <span className="shrink-0 text-xs text-gray-400">{timeAgo(c.actividad)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm text-gray-500">{c.ultimo_mensaje || c.descripcion}</p>
                  {c.no_leidos > 0 && <span className="rounded-full bg-red-600 px-2 text-xs font-bold text-white">{c.no_leidos}</span>}
                </div>
              </div>
            </Link>
          ))}
        </aside>

        <section className={`flex min-h-0 flex-col ${solicitudId ? '' : 'hidden md:flex'}`}>
          {!solicitudId ? (
            <p className="m-auto text-sm text-gray-500">Selecciona una conversación.</p>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b p-4">
                <button type="button" onClick={() => navigate('/mensajes')} aria-label="Volver" className="md:hidden"><ArrowLeft className="h-5 w-5" /></button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">{actual?.contraparte_nombre || 'Conversación'}</p>
                    {actual && <EstadoBadge estado={actual.estado} />}
                  </div>
                  {actual && (
                    <p className="flex items-center gap-1.5 text-xs" role="status">
                      <span className={`inline-block h-2 w-2 rounded-full ${actual.contraparte_activa ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                      <span className={actual.contraparte_activa ? 'font-medium text-emerald-700' : 'text-gray-500'}>
                        {actual.contraparte_activa
                          ? 'En línea'
                          : actual.contraparte_ultimo_acceso
                            ? `Activo ${timeAgo(actual.contraparte_ultimo_acceso)}`
                            : 'Desconectado'}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto bg-gray-50 p-4">
                {error && <Alert>{error}</Alert>}
                {mensajes.map((m) => {
                  const mio = m.emisor_id === user.id;
                  return (
                    <div key={m.id} className={`flex ${mio ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${mio ? 'bg-blue-600 text-white' : 'border bg-white'}`}>
                        <p className="whitespace-pre-wrap break-words">{m.contenido}</p>
                        <p className={`mt-1 text-right text-[11px] ${mio ? 'text-blue-100' : 'text-gray-400'}`}>
                          {formatTime(m.creado_en)}{mio && (m.leido_en ? ' · Leído' : ' · Enviado')}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={finRef} />
              </div>
              <form onSubmit={enviar} className="flex gap-2 border-t p-3">
                <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength="2000" placeholder="Escribe un mensaje..." aria-label="Mensaje" className="input mt-0 flex-1" />
                <button type="submit" className="btn-primary" aria-label="Enviar"><Send className="h-4 w-4" /></button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default Mensajes;
