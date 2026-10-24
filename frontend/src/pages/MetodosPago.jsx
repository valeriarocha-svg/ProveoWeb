import React, { useEffect, useState } from 'react';
import { CreditCard, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Alert, Loading, Modal } from '../components/ui';
import { formatDate, formatMoney } from '../utils/format';
import {
  MARCAS, TARJETAS_PRUEBA, detectarMarca, formatearNumero, formatearVencimiento, onlyDigits, tokenizarTarjeta,
} from '../utils/tarjetas';

// Vista previa de la tarjeta mientras se captura.
const TarjetaVisual = ({ marca, numero, titular, vencimiento }) => (
  <div className={`relative h-48 w-full max-w-sm rounded-2xl bg-gradient-to-br p-6 text-white shadow-lg ${MARCAS[marca]?.gradient || 'from-gray-500 to-gray-700'}`}>
    <div className="flex justify-between">
      <div className="h-8 w-11 rounded-md bg-amber-200/80" />
      <span className="font-semibold">{MARCAS[marca]?.nombre || ''}</span>
    </div>
    <p className="mt-8 font-mono text-xl tracking-widest">{numero || '•••• •••• •••• ••••'}</p>
    <div className="mt-4 flex justify-between text-sm uppercase">
      <span className="truncate">{titular || 'NOMBRE DEL TITULAR'}</span>
      <span>{vencimiento || 'MM/AA'}</span>
    </div>
  </div>
);

const AgregarTarjeta = ({ onSaved }) => {
  const [form, setForm] = useState({ numero: '', titular: '', vencimiento: '', cvv: '', predeterminado: false });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const marca = detectarMarca(form.numero);

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      // El número completo y el CVV se quedan en el navegador: solo viaja el token.
      const datos = await tokenizarTarjeta(form);
      const { data } = await api.post('/pagos/metodos', { ...datos, predeterminado: form.predeterminado });
      onSaved(data);
    } catch (err) {
      if (err.errores) setErrores(err.errores);
      else setError(errorMessage(err, 'No fue posible guardar la tarjeta.'));
      setSaving(false);
    }
  };

  const campo = (name) => errores[name] && <p className="mt-1 text-xs text-red-600">{errores[name]}</p>;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <TarjetaVisual marca={marca} numero={form.numero} titular={form.titular} vencimiento={form.vencimiento} />
      {error && <Alert>{error}</Alert>}
      <div>
        <label htmlFor="numero" className="label">Número de tarjeta</label>
        <input id="numero" inputMode="numeric" autoComplete="cc-number" className="input font-mono" placeholder="4242 4242 4242 4242"
          value={form.numero} onChange={(e) => set('numero', formatearNumero(e.target.value))} />
        {campo('numero')}
      </div>
      <div>
        <label htmlFor="titular" className="label">Nombre del titular</label>
        <input id="titular" autoComplete="cc-name" className="input uppercase" value={form.titular} onChange={(e) => set('titular', e.target.value)} />
        {campo('titular')}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="vencimiento" className="label">Vencimiento</label>
          <input id="vencimiento" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" className="input" value={form.vencimiento} onChange={(e) => set('vencimiento', formatearVencimiento(e.target.value))} />
          {campo('vencimiento')}
        </div>
        <div>
          <label htmlFor="cvv" className="label">CVV</label>
          <input id="cvv" inputMode="numeric" autoComplete="cc-csc" type="password" className="input" maxLength={marca === 'amex' ? 4 : 3} value={form.cvv} onChange={(e) => set('cvv', onlyDigits(e.target.value))} />
          {campo('cvv')}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.predeterminado} onChange={(e) => set('predeterminado', e.target.checked)} />
        Usar como tarjeta predeterminada
      </label>
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? 'Verificando tarjeta...' : 'Guardar tarjeta'}</button>
      <details className="text-xs text-gray-500">
        <summary className="cursor-pointer">Tarjetas de prueba</summary>
        <ul className="mt-2 space-y-1">
          {TARJETAS_PRUEBA.map((t) => <li key={t.numero}><code>{t.numero}</code> · {t.marca} · {t.resultado}</li>)}
        </ul>
        <p className="mt-1">Usa cualquier fecha futura y cualquier CVV.</p>
      </details>
    </form>
  );
};

const MetodosPago = () => {
  const toast = useToast();
  const [metodos, setMetodos] = useState(null);
  const [pagos, setPagos] = useState([]);
  const [agregando, setAgregando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/pagos/metodos').then(({ data }) => setMetodos(data)).catch((err) => setError(errorMessage(err)));
    api.get('/pagos').then(({ data }) => setPagos(data)).catch(() => {});
  }, []);

  const accion = async (request, mensaje) => {
    try {
      const { data } = await request;
      setMetodos(data);
      toast(mensaje);
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  return (
    <div className="page space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Métodos de pago</h1>
          <p className="text-sm text-gray-500">Pagos simulados para pruebas: no se realizan cargos reales.</p>
        </div>
        <button type="button" onClick={() => setAgregando(true)} className="btn-primary"><CreditCard className="h-4 w-4" /> Agregar tarjeta</button>
      </div>

      {error && <Alert>{error}</Alert>}
      {!metodos && !error && <Loading />}
      {metodos?.length === 0 && <Alert type="info">Aún no tienes tarjetas guardadas.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metodos?.map((m) => (
          <div key={m.id} className="card p-4">
            <TarjetaVisual marca={m.marca} numero={`•••• •••• •••• ${m.ultimos4}`} titular={m.titular} vencimiento={`${String(m.exp_mes).padStart(2, '0')}/${String(m.exp_anio).slice(-2)}`} />
            <div className="mt-3 flex items-center justify-between">
              {m.predeterminado ? (
                <span className="badge bg-blue-100 text-blue-800">Predeterminada</span>
              ) : (
                <button type="button" onClick={() => accion(api.patch(`/pagos/metodos/${m.id}/predeterminado`), 'Tarjeta predeterminada actualizada.')} className="text-sm text-blue-600 hover:underline">Hacer predeterminada</button>
              )}
              <button type="button" onClick={() => window.confirm(`¿Eliminar la tarjeta terminada en ${m.ultimos4}?`) && accion(api.delete(`/pagos/metodos/${m.id}`), 'Tarjeta eliminada.')}
                className="flex items-center gap-1 text-sm text-red-600 hover:underline">
                <Trash2 className="h-4 w-4" /> Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>

      <section>
        <h2 className="text-lg font-semibold">Historial de pagos</h2>
        {pagos.length === 0 ? <p className="mt-2 text-sm text-gray-500">Todavía no has hecho pagos.</p> : (
          <div className="card mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Proveedor</th><th className="px-4 py-3">Tarjeta</th><th className="px-4 py-3">Monto</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Referencia</th></tr>
              </thead>
              <tbody className="divide-y">
                {pagos.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">{formatDate(p.creado_en)}</td>
                    <td className="px-4 py-3">{p.proveedor_nombre}</td>
                    <td className="px-4 py-3">{MARCAS[p.marca]?.nombre} •••• {p.ultimos4}</td>
                    <td className="px-4 py-3">{formatMoney(p.monto)}</td>
                    <td className="px-4 py-3"><span className={`badge ${p.estado === 'aprobado' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>{p.estado}</span></td>
                    <td className="px-4 py-3 font-mono text-xs">{p.referencia}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={agregando} onClose={() => setAgregando(false)} title="Agregar tarjeta">
        {agregando && <AgregarTarjeta onSaved={(data) => { setMetodos(data); setAgregando(false); toast('Tarjeta guardada.'); }} />}
      </Modal>
    </div>
  );
};

export default MetodosPago;
