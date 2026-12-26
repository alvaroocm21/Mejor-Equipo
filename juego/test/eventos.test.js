const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/main/assets/engine.js');
const E = require('../src/main/assets/eventos.js');
const J = require('../src/main/assets/juego.js');

test('eventos: premio una vez por jornada y sin tocar la liga', () => {
  const m = M.nuevoMundo(21);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const lista = E.disponibles(m, e);
  assert.strictEqual(lista.length, 5);
  assert.strictEqual(lista[0].id, 'clasico');
  const goles = e.plantilla.map(b => b.goles);
  lista.forEach(x => { const r = E.simular(m, e, x.id); assert.ok(!r.error && r.goles.length === 2); });
  assert.deepStrictEqual(e.plantilla.map(b => b.goles), goles);
  assert.ok(E.simular(m, e, 'clasico').error);
  assert.strictEqual(m.resultados.length, 0);
  E.LISTA.forEach(x => { const r = E.rival(m, e, x); assert.strictEqual(M.once(r).length, 11, x.id); });
});

test('suerte de los sobres y gran rival', () => {
  const m = M.nuevoMundo(24);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const media = suerte => { e.suerte = suerte; e.porVer = []; e.sobres = 60; for (let i = 0; i < 60; i++) M.abrirSobre(m, e); return e.porVer.reduce((n, b) => n + b.media, 0) / e.porVer.length; };
  const nada = media(0), todo = media(100);
  assert.ok(todo > nada + 15, nada + ' ' + todo);
  const r = E.elegirRival(m, e);
  assert.strictEqual(M.hacerGrande(m, r.id), '');
  assert.ok(M.fuerza(r).media > 78);
  assert.strictEqual(M.renombrarClub(m, r.id, 'Blancos'), '');
  assert.ok(M.renombrarClub(m, e.id, 'x'));
  for (let i = 0; i < 18; i++) { e.listo = true; M.jugarJornada(m); }
  assert.ok(e.libro.some(x => JSON.stringify(x).includes('Clásico')));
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
