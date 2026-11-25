// Verificación de tokens de identidad de Google (Google Identity Services / OAuth 2.0).
const { OAuth2Client } = require('google-auth-library');
const { HttpError } = require('../utils/http');

let cachedClient = null;
let cachedClientId = '';
let customVerifier = null;

const getGoogleClientId = () => (
  (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim()
);

const isGoogleAuthConfigured = () => Boolean(getGoogleClientId());

const getClient = (clientId) => {
  if (!cachedClient || cachedClientId !== clientId) {
    cachedClient = new OAuth2Client(clientId);
    cachedClientId = clientId;
  }
  return cachedClient;
};

const verifyGoogleIdToken = async (credential) => {
  if (typeof credential !== 'string' || !credential.trim()) {
    throw new HttpError(400, 'Se requiere una credencial válida de Google.');
  }

  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new HttpError(503, 'El inicio de sesión con Google no está configurado en el servidor.');
  }

  let payload;
  try {
    if (customVerifier) {
      payload = await customVerifier(credential.trim(), clientId);
    } else {
      const ticket = await getClient(clientId).verifyIdToken({
        idToken: credential.trim(),
        audience: clientId,
      });
      payload = ticket.getPayload();
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, 'La credencial de Google no es válida o expiró.');
  }

  if (!payload || !payload.sub || !payload.email) {
    throw new HttpError(401, 'No se pudo obtener la información de la cuenta de Google.');
  }
  if (payload.email_verified === false) {
    throw new HttpError(401, 'Tu correo de Google debe estar verificado para continuar.');
  }

  const email = String(payload.email).trim().toLowerCase();
  const nombre = String(payload.name || email.split('@')[0]).trim().slice(0, 100);
  const avatarUrl = typeof payload.picture === 'string' && /^https?:\/\//i.test(payload.picture)
    ? payload.picture.slice(0, 500)
    : null;

  return {
    googleId: String(payload.sub),
    email,
    nombre,
    avatarUrl,
  };
};

// Permite inyectar un verificador en pruebas automatizadas sin depender de red.
const setGoogleTokenVerifier = (verifier) => {
  customVerifier = verifier || null;
};

module.exports = {
  getGoogleClientId,
  isGoogleAuthConfigured,
  verifyGoogleIdToken,
  setGoogleTokenVerifier,
};
