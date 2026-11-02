// Validación de métodos de pago simulados.
// El navegador "tokeniza" la tarjeta (como lo haría Stripe, Conekta u OpenPay) y el
// servidor solo recibe el token, la marca, los últimos 4 dígitos y la vigencia.
// El número completo y el CVV nunca llegan al backend ni se guardan.
const MARCAS = ['visa', 'mastercard', 'amex'];
const TOKEN_PATTERN = /^tok_sim_[a-z0-9_]{8,64}$/;

const validarMetodoPago = (body, ahora = new Date()) => {
  const token = typeof body.token === 'string' ? body.token : '';
  const marca = typeof body.marca === 'string' ? body.marca : '';
  const ultimos4 = typeof body.ultimos4 === 'string' ? body.ultimos4 : '';
  const titular = typeof body.titular === 'string' ? body.titular.trim().replace(/\s+/g, ' ') : '';
  const expMes = Number(body.exp_mes);
  const expAnio = Number(body.exp_anio);

  if (!TOKEN_PATTERN.test(token)) return { error: 'El token de la tarjeta no es válido. Vuelve a capturarla.' };
  if (!MARCAS.includes(marca)) return { error: 'Solo se aceptan tarjetas Visa, Mastercard o American Express.' };
  if (!/^\d{4}$/.test(ultimos4)) return { error: 'Los últimos 4 dígitos de la tarjeta no son válidos.' };
  if (titular.length < 3 || titular.length > 100) return { error: 'Escribe el nombre del titular como aparece en la tarjeta.' };
  if (!Number.isInteger(expMes) || expMes < 1 || expMes > 12 || !Number.isInteger(expAnio)) {
    return { error: 'La fecha de vencimiento no es válida.' };
  }
  const anioActual = ahora.getFullYear();
  const mesActual = ahora.getMonth() + 1;
  if (expAnio < anioActual || (expAnio === anioActual && expMes < mesActual)) {
    return { error: 'La tarjeta está vencida.' };
  }
  if (expAnio > anioActual + 20) return { error: 'La fecha de vencimiento no es válida.' };

  return {
    valor: { token, marca, ultimos4, titular: titular.toUpperCase(), exp_mes: expMes, exp_anio: expAnio },
  };
};

// La pasarela simulada rechaza los tokens emitidos para las tarjetas de prueba de rechazo.
const procesarCargoSimulado = (token) => (
  token.includes('_decline_')
    ? { estado: 'rechazado', mensaje: 'El banco emisor rechazó el cargo (tarjeta de prueba de rechazo).' }
    : { estado: 'aprobado', mensaje: 'Pago aprobado' }
);

module.exports = { validarMetodoPago, procesarCargoSimulado, MARCAS };
