const test = require('node:test');
const assert = require('node:assert');
const Copia = require('../src/main/assets/copia.js');
const M = require('../src/main/assets/engine.js');

const almacen = () => { const d = {}; return { d, getItem: k => k in d ? d[k] : null, setItem: (k, v) => { d[k] = String(v); }, removeItem: k => { delete d[k]; } }; };

test('la copia lleva todo a otro dispositivo', () => {
  const m = M.nuevoMundo(15);
  M.crearPerfil(m, 'Uno', '#000000', '1234');
  const a = almacen(), b = almacen();
  a.setItem('faunagol.v1', JSON.stringify(m));
  a.setItem('faunagol.propias', '[{"id":10001}]');
  b.setItem('faunagol.ajustes', '{"1":{}}');
  const r = Copia.leer(Copia.crear(a));
  assert.deepStrictEqual(r.cuentas, ['Uno']);
  Copia.restaurar(b, r.copia);
  assert.deepStrictEqual(b.d, a.d);
});

test('rechaza archivos que no son copias', () => {
  ['', 'hola', '{}', '{"juego":"faunagol","mundo":{"equipos":5}}', '{"juego":"faunagol","mundo":{"version":99,"equipos":[]}}']
    .forEach(t => assert.ok(Copia.leer(t).error, t));
});
