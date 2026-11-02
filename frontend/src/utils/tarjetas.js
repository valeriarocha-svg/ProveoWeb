// Utilidades de la captura de tarjetas para el flujo de pagos simulado.
// En producción esto lo haría el SDK de la pasarela (Stripe, Conekta, OpenPay...): el número
// completo y el CVV se envían a la pasarela y Proveo solo recibe un token.

export const TARJETAS_PRUEBA = [
  { numero: '4242 4242 4242 4242', marca: 'Visa', resultado: 'Pago aprobado' },
  { numero: '5555 5555 5555 4444', marca: 'Mastercard', resultado: 'Pago aprobado' },
  { numero: '3782 822463 10005', marca: 'American Express', resultado: 'Pago aprobado' },
  { numero: '4000 0000 0000 0002', marca: 'Visa', resultado: 'Pago rechazado' },
];

const DECLINE_NUMBERS = new Set(['4000000000000002']);

export const MARCAS = {
  visa: { nombre: 'Visa', longitud: [13, 16, 19], cvv: 3, gradient: 'from-blue-700 via-blue-600 to-indigo-700' },
  mastercard: { nombre: 'Mastercard', longitud: [16], cvv: 3, gradient: 'from-gray-900 via-gray-800 to-orange-700' },
  amex: { nombre: 'American Express', longitud: [15], cvv: 4, gradient: 'from-teal-700 via-cyan-700 to-sky-700' },
};

export const onlyDigits = (value) => value.replace(/\D/g, '');

export const detectarMarca = (numero) => {
  const digits = onlyDigits(numero);
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return null;
};

export const luhnValido = (numero) => {
  const digits = onlyDigits(numero);
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
};

// Agrupa los dígitos como aparecen impresos: 4-4-4-4 o 4-6-5 en American Express.
export const formatearNumero = (numero) => {
  const marca = detectarMarca(numero);
  const digits = onlyDigits(numero).slice(0, marca === 'amex' ? 15 : 19);
  if (marca === 'amex') {
    return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10)].filter(Boolean).join(' ');
  }
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
};

export const formatearVencimiento = (value) => {
  const digits = onlyDigits(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

export const validarTarjeta = ({ numero, titular, vencimiento, cvv }) => {
  const errores = {};
  const marca = detectarMarca(numero);
  const digits = onlyDigits(numero);

  if (!marca) errores.numero = 'Aceptamos Visa, Mastercard y American Express.';
  else if (!MARCAS[marca].longitud.includes(digits.length) || !luhnValido(digits)) {
    errores.numero = 'El número de tarjeta no es válido.';
  }

  if (titular.trim().length < 3) errores.titular = 'Escribe el nombre como aparece en la tarjeta.';

  const [mes, anioCorto] = vencimiento.split('/');
  const expMes = Number(mes);
  const expAnio = 2000 + Number(anioCorto);
  const ahora = new Date();
  if (!/^\d{2}\/\d{2}$/.test(vencimiento) || expMes < 1 || expMes > 12) {
    errores.vencimiento = 'Usa el formato MM/AA.';
  } else if (expAnio < ahora.getFullYear() || (expAnio === ahora.getFullYear() && expMes < ahora.getMonth() + 1)) {
    errores.vencimiento = 'La tarjeta está vencida.';
  }

  const cvvLength = marca ? MARCAS[marca].cvv : 3;
  if (onlyDigits(cvv).length !== cvvLength) errores.cvv = `El CVV debe tener ${cvvLength} dígitos.`;

  return { errores, valido: Object.keys(errores).length === 0, marca, expMes, expAnio };
};

// Simula la llamada al SDK de la pasarela: devuelve un token y descarta el número y el CVV.
export const tokenizarTarjeta = async ({ numero, titular, vencimiento, cvv }) => {
  const { valido, errores, marca, expMes, expAnio } = validarTarjeta({ numero, titular, vencimiento, cvv });
  if (!valido) throw Object.assign(new Error('Tarjeta inválida'), { errores });

  await new Promise((resolve) => setTimeout(resolve, 600));
  const digits = onlyDigits(numero);
  const random = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  return {
    token: `tok_sim_${DECLINE_NUMBERS.has(digits) ? 'decline_' : ''}${random}`,
    marca,
    ultimos4: digits.slice(-4),
    titular: titular.trim(),
    exp_mes: expMes,
    exp_anio: expAnio,
  };
};
