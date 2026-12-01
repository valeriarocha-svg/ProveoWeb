import React, { useEffect, useRef, useState } from 'react';
import api from '../services/api';

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let gsiScriptPromise = null;
const loadGoogleIdentityScript = () => {
  if (typeof window === 'undefined') return Promise.reject(new Error('Sin ventana de navegador'));
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GSI_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () => reject(new Error('No se pudo cargar Google Identity Services.')));
      return;
    }
    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error('No se pudo cargar Google Identity Services.'));
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
};

const GoogleIcon = () => (
  <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.89l-3.88-3.02c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.3v3.11A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.3a12 12 0 0 0 0 10.82l4-3.11Z" />
    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.59l4 3.11c.94-2.83 3.58-4.94 6.7-4.94Z" />
  </svg>
);

const GoogleAuthButton = ({ text = 'signin_with', onCredential, disabled = false }) => {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  const [clientId, setClientId] = useState(() => (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim());
  const [configLoaded, setConfigLoaded] = useState(() => Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()));
  const [scriptError, setScriptError] = useState('');

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (clientId) return;
    let active = true;
    api.get('/auth/google/config')
      .then(({ data }) => {
        if (!active) return;
        if (data?.enabled && data?.clientId) setClientId(data.clientId);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setConfigLoaded(true);
      });
    return () => { active = false; };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then((google) => {
        if (cancelled || !google?.accounts?.id || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential && callbackRef.current) {
              callbackRef.current(response.credential);
            }
          },
        });
        google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          locale: 'es',
          width: Math.min(containerRef.current.offsetWidth || 360, 400),
        });
      })
      .catch(() => {
        if (!cancelled) setScriptError('No se pudo cargar el botón de Google. Revisa tu conexión.');
      });

    return () => { cancelled = true; };
  }, [clientId, text]);

  if (!configLoaded) {
    return (
      <div className="h-11 w-full animate-pulse rounded-lg border border-gray-200 bg-gray-50" />
    );
  }

  if (!clientId) {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          disabled
          className="flex w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-lg border border-gray-300 bg-gray-50 px-4 py-2.5 text-sm font-medium text-gray-500"
        >
          <GoogleIcon />
          {text === 'signup_with' ? 'Registrarse con Google' : 'Continuar con Google'}
        </button>
        <p className="text-center text-xs text-gray-500">
          Configura <code className="rounded bg-gray-100 px-1 py-0.5">GOOGLE_CLIENT_ID</code> en <code className="rounded bg-gray-100 px-1 py-0.5">.env</code> para habilitar el acceso con Google.
        </p>
      </div>
    );
  }

  return (
    <div className={disabled ? 'pointer-events-none opacity-60' : ''}>
      <div ref={containerRef} className="flex min-h-[44px] w-full justify-center" />
      {scriptError && <p className="mt-1 text-center text-xs text-red-600">{scriptError}</p>}
    </div>
  );
};

export default GoogleAuthButton;
