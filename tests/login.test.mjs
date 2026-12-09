// Pruebas del login del panel (etapa 3, 09/12/2026).
// Correr con:  node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function cuerpo(firma) {
  const i = html.indexOf(firma);
  assert.ok(i >= 0, `no se encontro: ${firma}`);
  return html.slice(i, html.indexOf('\n}', i) + 2);
}

const ESCRITURAS = [
  'async function submitOrder(){',
  'async function markListo(id){',
  'async function markRetirado(id){',
  'async function deshacerRetiro(id){',
  'async function seedDemo(){',
  'async function submitPromo(){',
  'async function togglePromo(id){',
  'async function deletePromo(id){',
];

test('toda funcion que escribe en la base pide sesion primero', () => {
  for (const f of ESCRITURAS) {
    const c = cuerpo(f);
    const primera = c.split('\n')[1].trim();
    assert.equal(primera, 'if(!requiereSesion()) return;', f);
  }
});

test('no hay escrituras a la base fuera de las funciones protegidas', () => {
  const escrituras = [...html.matchAll(/sb\.from\('(orders|promos)'\)\s*\.(insert|update|upsert|delete)/g)];
  for (const m of escrituras) {
    const antes = html.lastIndexOf('async function ', m.index);
    const firma = html.slice(antes, html.indexOf('{', antes) + 1);
    const ok = ESCRITURAS.includes(firma) || firma === 'async function loadPromos(){';
    assert.ok(ok, `escritura fuera de una funcion protegida: ${firma}`);
  }
});

test('la carga inicial de promos solo escribe con sesion', () => {
  const c = cuerpo('async function loadPromos(){');
  const iSinSesion = c.indexOf('} else if(!sesion){');
  const iInsert = c.indexOf(".insert(");
  assert.ok(iSinSesion > 0 && iInsert > iSinSesion, 'el insert de promos tiene que estar despues del corte sin sesion');
});

test('el panel arranca bloqueado y la TV no pide login', () => {
  assert.ok(html.includes('<div id="view-control" class="view locked">'));
  assert.ok(html.includes('#view-control.locked > :not(#ctrl-login){display:none !important;}'));
  assert.ok(!/id="view-display"[^>]*locked/.test(html), 'la vista de la TV no se bloquea');
});

test('sin sesion se piden solo columnas publicas (sin item)', () => {
  const m = html.match(/const ORDER_COLUMNS_PUBLICAS = '([^']+)'/);
  assert.ok(m);
  const cols = m[1].split(',');
  assert.ok(!cols.includes('item'));
  assert.deepEqual(cols.sort(), ['created_at', 'estado', 'id', 'nombre', 'ts_listo', 'ts_retirado', 'turno']);
  assert.ok(cuerpo('async function loadOrders(){').includes('sesion ? ORDER_COLUMNS : ORDER_COLUMNS_PUBLICAS'));
});

test('no hay mails ni contraseñas en el codigo', () => {
  // Se revisa solo el codigo propio: la libreria de Supabase trae textos con @.
  const propio = html.slice(html.indexOf('let sesion = null;'));
  assert.ok(!/@[a-z0-9-]+\.(com|ar|net)/i.test(propio), 'hay un mail en el codigo del panel');
  assert.ok(!/password\s*[:=]\s*['"`][^'"`]+['"`]/i.test(propio), 'hay una contraseña escrita en el codigo');
});
