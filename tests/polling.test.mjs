// Pruebas de la lectura de pedidos de Fudo en la pantalla (etapa 2, 09/12/2026).
// Correr con:  node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function extraer(inicio, fin) {
  const i = html.indexOf(inicio);
  assert.ok(i >= 0, `no se encontro: ${inicio}`);
  const j = html.indexOf(fin, i);
  assert.ok(j > i, `no se encontro el fin de: ${inicio}`);
  return html.slice(i, j + fin.length);
}

const { hayPedidosNuevos } = vm.runInNewContext(
  extraer('function hayPedidosNuevos(data){', '\n}') + '\n;({ hayPedidosNuevos });'
);

test('recarga solo si la funcion avisa pedidos nuevos', () => {
  assert.equal(hayPedidosNuevos({ nuevos: 1, guardado: true }), true);
  assert.equal(hayPedidosNuevos({ nuevos: 3 }), true);
  assert.equal(hayPedidosNuevos({ nuevos: 0, guardado: true }), false);
});

test('respuestas raras o viejas no provocan recargas', () => {
  for (const data of [null, undefined, {}, { nuevos: 'x' }, { nuevos: -2 }, { pedidos: [{}, {}] }]) {
    assert.equal(hayPedidosNuevos(data), false, JSON.stringify(data));
  }
});

test('la pantalla ya no escribe pedidos de Fudo en la base', () => {
  const poll = extraer('async function pollFudoOrders(){', '\n}');
  assert.ok(!poll.includes('upsert'), 'pollFudoOrders no debe hacer upsert');
  assert.ok(!poll.includes(".from('orders')"), 'pollFudoOrders no debe tocar la tabla orders');
  assert.ok(!poll.includes('data.pedidos'), 'pollFudoOrders no debe depender de la lista de pedidos');
});

test('si la funcion no pudo guardar, la pantalla lo muestra', () => {
  const poll = extraer('async function pollFudoOrders(){', '\n}');
  assert.ok(poll.includes('data.guardado === false'));
  assert.ok(poll.includes('showOnScreenError'));
});
