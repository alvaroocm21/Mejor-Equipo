const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/main/assets/engine.js');
const W = require('../src/main/assets/mundial.js');
const J = require('../src/main/assets/juego.js');

test('el Mundial termina siempre con un campeón y no toca la liga', () => {
  const m = M.nuevoMundo(21);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  for (let k = 0; k < 6; k++) {
    W.crear(m, e, 'España');
    const liga = m.resultados.length, caja = e.dinero;
    let turnos = 0;
    while (e.mundial.campeon === null) { assert.ok(W.jugar(m, e) !== null || e.mundial.fuera); assert.ok(++turnos <= 6); }
    assert.strictEqual(turnos, 6);
    assert.strictEqual(m.resultados.length, liga);
    assert.ok(e.dinero === caja || e.dinero === caja + W.PREMIO.dinero);
  }
  W.crear(m, e, 'Japón');
  const p = W.miPartido(e.mundial);
  W.jugar(m, e, [5, 0]);
  const r = e.mundial.resultados.find(x => x.local === p[0] && x.visitante === p[1]);
  assert.deepStrictEqual(r.goles, p[0] === e.mundial.mio ? [5, 0] : [0, 5]);
  assert.strictEqual(W.crear(m, e, 'Narnia'), null);
});

test('poderes: uno de cada por partido', () => {
  const m = M.nuevoMundo(22);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const s = J.crear(m, e.id, (e.id + 1) % 10);
  const [a, b] = s.jugadores.filter(p => !p.lado);
  const atq = a.atq;
  assert.ok(s.poder(a.n, 'mega'));
  assert.ok(a.atq > atq);
  assert.ok(!s.poder(b.n, 'mega'));
  assert.ok(!s.poder(a.n, 'gigante'));
  assert.ok(s.poder(b.n, 'gigante'));
  assert.ok(!s.poder(s.jugadores.find(p => p.lado).n, 'cristal'));
});

test('metas de me gusta', () => {
  const m = M.nuevoMundo(23);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  assert.ok(M.cobrarMeta(e).error);
  e.likes = 600;
  const sobres = e.sobres;
  assert.ok(M.cobrarMeta(e).premio);
  assert.strictEqual(e.sobres, sobres + 1);
  assert.strictEqual(M.metaLikes(e).total, 1500);
});
