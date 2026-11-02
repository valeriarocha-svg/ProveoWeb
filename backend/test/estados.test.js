const test = require('node:test');
const assert = require('node:assert/strict');
const { validarTransicion, accionesDisponibles } = require('../src/utils/estados');

test('allows the happy path only for the provider', () => {
  assert.equal(validarTransicion('pendiente', 'aceptada', 'proveedor').ok, true);
  assert.equal(validarTransicion('aceptada', 'en_proceso', 'proveedor').ok, true);
  assert.equal(validarTransicion('en_proceso', 'finalizada', 'proveedor').ok, true);
});

test('only the client cancels, and only while pending', () => {
  assert.equal(validarTransicion('pendiente', 'cancelada', 'cliente').ok, true);
  assert.equal(validarTransicion('pendiente', 'cancelada', 'proveedor').status, 403);
  assert.equal(validarTransicion('aceptada', 'cancelada', 'cliente').status, 409);
});

test('rejects skipping steps of the flow', () => {
  assert.equal(validarTransicion('pendiente', 'finalizada', 'proveedor').status, 409);
  assert.equal(validarTransicion('aceptada', 'finalizada', 'proveedor').status, 409);
  assert.equal(validarTransicion('finalizada', 'en_proceso', 'proveedor').status, 409);
  assert.equal(validarTransicion('cancelada', 'aceptada', 'proveedor').status, 409);
});

test('rejects actions by the wrong role and unknown states', () => {
  assert.equal(validarTransicion('en_proceso', 'finalizada', 'cliente').status, 403);
  assert.equal(validarTransicion('pendiente', 'aceptada', 'cliente').status, 403);
  assert.equal(validarTransicion('pendiente', 'pagada', 'proveedor').status, 400);
});

test('lists the actions available to each role', () => {
  assert.deepEqual(accionesDisponibles('pendiente', 'proveedor'), ['aceptada', 'rechazada']);
  assert.deepEqual(accionesDisponibles('pendiente', 'cliente'), ['cancelada']);
  assert.deepEqual(accionesDisponibles('aceptada', 'cliente'), []);
  assert.deepEqual(accionesDisponibles('finalizada', 'proveedor'), []);
});
