// Pruebas de las funciones de seguridad de index.html (esc, safeImageUrl, safeId).
// Correr con:  node --test tests/*.test.mjs
// No necesita instalar nada: extrae las funciones del HTML y las evalua aparte.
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

const codigo = [
  extraer('function esc(s){', '\n}'),
  extraer('const IMG_URL_OK', ';'),
  extraer('function safeImageUrl(u){', '\n}'),
  extraer('function safeId(id){', '}'),
].join('\n') + '\n;({ esc, safeImageUrl, safeId });';

const { esc, safeImageUrl, safeId } = vm.runInNewContext(codigo);

test('esc escapa los 5 caracteres especiales', () => {
  assert.equal(esc(`<b>"Hola" & 'chau'</b>`),
    '&lt;b&gt;&quot;Hola&quot; &amp; &#39;chau&#39;&lt;/b&gt;');
});

test('esc tolera null, undefined y numeros', () => {
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(24500), '24500');
});

test('una comilla no puede cerrar el atributo src', () => {
  const ataque = 'x" onerror="alert(1)';
  const tag = `<img src="${esc(ataque)}">`;
  assert.ok(!tag.includes('" onerror="'), tag);
});

test('safeImageUrl acepta las imagenes reales del repo', () => {
  for (const u of ['./images/bucket-24000.jpg', './images/lenit-16800.jpeg',
                   'images/doble-cheese-30off.jpg']) {
    assert.equal(safeImageUrl(u), u);
  }
});

test('safeImageUrl acepta https (incluido el link convertido de Drive)', () => {
  const u = 'https://drive.google.com/uc?export=view&id=abc123';
  assert.equal(safeImageUrl(u), u);
});

test('safeImageUrl rechaza URLs peligrosas o raras', () => {
  for (const u of [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:image/png;base64,AAAA',
    'http://sitio.com/a.jpg',
    'https://a.com/x.jpg" onerror="alert(1)',
    "https://a.com/x.jpg' onerror='alert(1)",
    'https://a.com/<script>',
    'https://a.com/a b.jpg',
    '../secreto.jpg',
    '//evil.com/a.jpg',
    'https://a.com/' + 'x'.repeat(600),
  ]) {
    assert.equal(safeImageUrl(u), '', `deberia rechazar: ${u.slice(0, 60)}`);
  }
});

test('safeImageUrl devuelve vacio para null o texto vacio', () => {
  assert.equal(safeImageUrl(null), '');
  assert.equal(safeImageUrl(''), '');
});

test('safeId deja intactos los ids reales', () => {
  for (const id of ['p-bucket', 'p-lenit', 'p1765290000000',
                    '3f2b9c1e-8a4d-4e7b-9f0a-1c2d3e4f5a6b']) {
    assert.equal(safeId(id), id);
  }
});

test('safeId impide salir del onclick', () => {
  const ataque = "x');alert(1);('";
  const limpio = safeId(ataque);
  assert.ok(!/['();]/.test(limpio), limpio);
});

test('el JavaScript propio de index.html sigue compilando', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.ok(scripts.length > 0);
  for (const s of scripts) {
    assert.doesNotThrow(() => new vm.Script(s), 'error de sintaxis en un <script>');
  }
});
