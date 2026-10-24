import React, { useEffect } from 'react';
import { Star, X } from 'lucide-react';
import { assetUrl } from '../services/api';
import { ESTADOS } from '../utils/estados';
import { initials } from '../utils/format';

export const Loading = ({ label = 'Cargando...' }) => (
  <p className="py-16 text-center text-sm text-gray-500" role="status">{label}</p>
);

const ALERT_STYLES = {
  error: 'border-red-200 bg-red-50 text-red-700',
  success: 'border-green-200 bg-green-50 text-green-700',
  info: 'border-blue-200 bg-blue-50 text-blue-800',
};

export const Alert = ({ type = 'error', children, className = '' }) => (
  <div role={type === 'error' ? 'alert' : 'status'} className={`rounded-lg border p-3 text-sm ${ALERT_STYLES[type]} ${className}`}>
    {children}
  </div>
);

export const Empty = ({ title, children }) => (
  <div className="card px-6 py-12 text-center">
    <h3 className="font-semibold text-gray-900">{title}</h3>
    {children && <div className="mt-1 text-sm text-gray-500">{children}</div>}
  </div>
);

export const EstadoBadge = ({ estado }) => {
  const info = ESTADOS[estado] || { label: estado, className: 'bg-gray-100 text-gray-700' };
  return <span className={`badge ${info.className}`}>{info.label}</span>;
};

const AVATAR_SIZES = { sm: 'h-10 w-10 text-sm', md: 'h-14 w-14 text-base', lg: 'h-24 w-24 text-2xl' };

export const Avatar = ({ src, name, size = 'md' }) => (src ? (
  <img src={assetUrl(src)} alt={name} className={`${AVATAR_SIZES[size]} shrink-0 rounded-full object-cover`} />
) : (
  <div className={`${AVATAR_SIZES[size]} flex shrink-0 items-center justify-center rounded-full bg-blue-600 font-semibold text-white`} aria-hidden="true">
    {initials(name)}
  </div>
));

export const StarRating = ({ value = 0, count }) => (
  <span className="inline-flex items-center gap-1" aria-label={`Calificación ${Number(value).toFixed(1)} de 5`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} aria-hidden="true" className={`h-4 w-4 ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-gray-200 text-gray-200'}`} />
    ))}
    <span className="text-sm font-medium text-gray-700">{Number(value).toFixed(1)}</span>
    {count != null && <span className="text-sm text-gray-500">({count})</span>}
  </span>
);

export const StarInput = ({ value, onChange }) => (
  <div className="flex gap-1" role="radiogroup" aria-label="Calificación">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} estrellas`} onClick={() => onChange(n)}>
        <Star className={`h-8 w-8 ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
      </button>
    ))}
  </div>
);

export const RatingBreakdown = ({ promedio, total, desglose }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
    <div className="text-center sm:w-32">
      <p className="text-4xl font-bold">{Number(promedio).toFixed(1)}</p>
      <p className="text-sm text-gray-500">{total} {total === 1 ? 'reseña' : 'reseñas'}</p>
    </div>
    <div className="flex-1 space-y-1">
      {[5, 4, 3, 2, 1].map((n) => {
        const count = desglose?.[n] || 0;
        return (
          <div key={n} className="flex items-center gap-2 text-sm">
            <span className="w-6 text-gray-600">{n}★</span>
            <div className="h-2 flex-1 rounded-full bg-gray-100">
              <div className="h-2 rounded-full bg-amber-400" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
            </div>
            <span className="w-6 text-right text-gray-500">{count}</span>
          </div>
        );
      })}
    </div>
  </div>
);

export const Modal = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

// Ejecuta `load` al montar y cada `ms` milisegundos (sustituye al tiempo real).
export const usePolling = (load, ms) => {
  useEffect(() => {
    load();
    const id = setInterval(load, ms);
    return () => clearInterval(id);
  }, [load, ms]);
};
