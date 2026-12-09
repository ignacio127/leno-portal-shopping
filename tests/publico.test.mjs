// Pruebas de que el repo se puede publicar y forkear sin exponer nada interno.
// Correr con:  node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const RAIZ = new URL('..', import.meta.url).pathname;

function archivosDeTexto(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    if (n === '.git' || n === 'node_modules' || n === 'images') continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...archivosDeTexto(p));
    else if (/\.(html|js|mjs|ts|json|md|sql)$/.test(n)) out.push(p);
  }
  return out;
}

// Código propio del HTML: se excluye la librería de Supabase embebida (líneas muy largas).
function textoPropio(p) {
  return readFileSync(p, 'utf8').split('\n').filter(l => l.length < 400).join('\n');
}

test('no hay mails reales en el repo (solo de ejemplo)', () => {
  const permitidos = [/@ejemplo\.(com|test)$/i, /^noreply@/i];
  for (const f of archivosDeTexto(RAIZ)) {
    if (f.endsWith('.test.mjs') || f.endsWith('_test.ts')) continue;
    for (const m of textoPropio(f).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
      assert.ok(permitidos.some(r => r.test(m[0])), `mail en ${f}: ${m[0]}`);
    }
  }
});

test('no hay referencias internas (cuentas, personas, auditorías)', () => {
  const prohibido = /lenofood|lenooperativo|gmail\.com|ramiro|auditor[ií]a|historial de cambios|etapa \d|HANDOFF|STATE\.md/i;
  for (const f of archivosDeTexto(RAIZ)) {
    if (f.endsWith('publico.test.mjs')) continue;
    const m = textoPropio(f).match(prohibido);
    assert.ok(!m, `referencia interna en ${f}: ${m && m[0]}`);
  }
});

test('no hay claves secretas en ningun archivo', () => {
  for (const f of archivosDeTexto(RAIZ)) {
    const t = readFileSync(f, 'utf8');
    assert.ok(!/sb_secret_[A-Za-z0-9]/.test(t), `clave secreta en ${f}`);
    assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/.test(t), `JWT en ${f}`);
  }
});

test('config.js define los tres valores y solo usa la clave publishable', () => {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(join(RAIZ, 'config.js'), 'utf8'), ctx);
  const c = ctx.window.PANTALLA_CONFIG;
  assert.match(c.supabaseUrl, /^https:\/\/[a-z0-9]+\.supabase\.co$/);
  assert.match(c.supabaseKey, /^sb_publishable_/);
  assert.match(c.fudoFunctionUrl, /^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/fudo-pedidos$/);
});

test('index.html toma la configuracion de config.js (sin datos del proyecto adentro)', () => {
  const html = textoPropio(join(RAIZ, 'index.html'));
  assert.ok(html.includes('<script src="config.js"></script>'));
  assert.ok(html.includes('window.PANTALLA_CONFIG'));
  assert.ok(!/[a-z0-9]{20}\.supabase\.co/.test(html), 'el HTML no debe tener la URL del proyecto');
  assert.ok(!/sb_publishable_/.test(html), 'el HTML no debe tener la clave');
  const iConfig = html.indexOf('<script src="config.js"></script>');
  const iApp = html.indexOf('window.PANTALLA_CONFIG');
  assert.ok(iConfig > 0 && iConfig < iApp, 'config.js tiene que cargarse antes del codigo que lo usa');
});

test('el molde de la base no tiene mails reales y cierra la escritura anonima', () => {
  const sql = readFileSync(join(RAIZ, 'supabase/schema.sql'), 'utf8');
  assert.ok(sql.includes("'USUARIO_DEL_LOCAL@ejemplo.com'"));
  assert.ok(/revoke all on public\.orders, public\.promos from anon;/.test(sql));
  assert.ok(!/using \(true\)/i.test(sql), 'ninguna politica abierta');
});

test('hay licencia MIT', () => {
  assert.match(readFileSync(join(RAIZ, 'LICENSE'), 'utf8'), /^MIT License/);
});
