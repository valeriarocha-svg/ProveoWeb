const test = require('node:test');
const assert = require('node:assert/strict');
const { validarMetodoPago, procesarCargoSimulado } = require('../src/utils/metodoPago');

const ahora = new Date(2026, 9, 15);
const tarjeta = {
  token: 'tok_sim_abc12345',
  marca: 'visa',
  ultimos4: '4242',
  titular: '  ana   lópez ',
  exp_mes: 12,
  exp_anio: 2028,
};

test('accepts a tokenized card and normalizes the holder name', () => {
  const { error, valor } = validarMetodoPago(tarjeta, ahora);
  assert.equal(error, undefined);
  assert.equal(valor.titular, 'ANA LÓPEZ');
  assert.equal(valor.ultimos4, '4242');
});

test('never accepts a full card number in place of a token', () => {
  assert.match(validarMetodoPago({ ...tarjeta, token: '4242424242424242' }, ahora).error, /token/);
  assert.match(validarMetodoPago({ ...tarjeta, ultimos4: '424242' }, ahora).error, /4 dígitos/);
});

test('rejects expired cards and unsupported brands', () => {
  assert.match(validarMetodoPago({ ...tarjeta, exp_mes: 9, exp_anio: 2026 }, ahora).error, /vencida/);
  assert.equal(validarMetodoPago({ ...tarjeta, exp_mes: 10, exp_anio: 2026 }, ahora).error, undefined);
  assert.match(validarMetodoPago({ ...tarjeta, marca: 'discover' }, ahora).error, /Visa/);
  assert.match(validarMetodoPago({ ...tarjeta, exp_mes: 13 }, ahora).error, /vencimiento/);
});

test('the simulated gateway declines test decline tokens', () => {
  assert.equal(procesarCargoSimulado('tok_sim_decline_abc123').estado, 'rechazado');
  assert.equal(procesarCargoSimulado('tok_sim_abc12345').estado, 'aprobado');
});
