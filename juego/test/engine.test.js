const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/main/assets/engine.js');

test('cada cuenta se queda un equipo distinto de la misma liga', () => {
  const m = M.nuevoMundo(1);
  const a = M.crearPerfil(m, 'Uno', '#000000', '1234').equipo;
  const b = M.crearPerfil(m, 'Dos', '#ffffff', '').equipo;
  assert.notStrictEqual(a.id, b.id);
  assert.ok(M.crearPerfil(m, 'uno', '#000000', '').error);
  assert.ok(M.crearPerfil(m, 'Tres', '#000000', '12').error);
});

test('la jornada espera a que todas las cuentas estén listas', () => {
  const m = M.nuevoMundo(2);
  const a = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const b = M.crearPerfil(m, 'Dos', '#000000', '').equipo;
  a.listo = true;
  assert.strictEqual(M.jugarJornada(m), null);
  b.listo = true;
  assert.strictEqual(M.jugarJornada(m).length, m.equipos.length / 2);
  assert.strictEqual(m.jornada, 1);
  assert.strictEqual(a.listo, false);
});

test('varias temporadas completas sin romper la partida', () => {
  const m = M.nuevoMundo(3);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  let goles = 0, partidos = 0;
  for (let i = 0; i < 18 * 6; i++) {
    M.resolverEvento(m, e, 0);
    e.listo = true;
    M.autoAlinear(e);
    M.jugarJornada(m).forEach(r => { goles += r.goles[0] + r.goles[1]; partidos++; });
  }
  assert.strictEqual(m.temporada, 7);
  assert.strictEqual(m.historial.length, 6);
  assert.ok(goles / partidos > 1.2 && goles / partidos < 5, 'goles por partido: ' + goles / partidos);
  assert.ok(m.equipos.every(x => M.once(x).length === 11));
  assert.ok(e.plantilla.every(b => b.media >= 30 && b.media <= 99));
});

test('el calendario enfrenta a todos dos veces', () => {
  const m = M.nuevoMundo(4);
  const cruces = new Set(m.calendario.flat().map(p => p.join('-')));
  assert.strictEqual(cruces.size, 90);
  m.calendario.forEach(j => assert.strictEqual(new Set(j.flat()).size, 10));
});

test('fichar y vender mueven el dinero', () => {
  const m = M.nuevoMundo(5);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const b = m.mercado[0];
  e.dinero = 100000;
  assert.strictEqual(M.fichar(m, e, b.id), '');
  assert.strictEqual(e.dinero, 100000 - M.valor(b));
  assert.strictEqual(M.vender(m, e, b.id), '');
  assert.ok(e.dinero < 100000);
});

test('formaciones, química, sobres y partidas antiguas', () => {
  const m = M.nuevoMundo(6);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  for (const f of Object.keys(M.FORMACIONES)) {
    M.cambiarFormacion(e, f);
    assert.strictEqual(M.FORMACIONES[f].length, 11);
    assert.strictEqual(new Set(e.titulares).size, 11);
  }
  e.plantilla.forEach(b => { b.tipo = 'agua'; });
  assert.ok(M.quimica(e).length > 5);
  const antes = e.plantilla.length;
  assert.ok(M.abrirSobre(m, e).bicho);
  assert.strictEqual(e.plantilla.length, antes + 3);
  assert.strictEqual(e.sobres, 2);
  const viejo = M.nuevoMundo(7);
  viejo.version = 1;
  viejo.equipos.forEach(x => { x.plantilla.length = 11; delete x.formacion; });
  assert.strictEqual(M.migrar(viejo).version, 4);
  const D = require('../src/main/assets/dex.js');
  assert.ok(viejo.equipos.every(x => x.plantilla.every(b => D.especie(b.especie).tux)));
  assert.ok(viejo.equipos.every(x => M.once(x).length === 11));
});

test('criaturas propias: se crean, se fichan, se renombran y evolucionan', () => {
  const D = require('../src/main/assets/dex.js');
  D.propias([{ id: 10001, nombre: 'Peque', tipo: 'rayo', puesto: 'DEL', base: 50, a: 10002 }, { id: 10002, nombre: 'Grande', tipo: 'rayo', puesto: 'DEL', base: 70 }]);
  const m = M.nuevoMundo(8);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  assert.strictEqual(M.anadirPropia(m, e, 10001), '');
  const b = e.plantilla[e.plantilla.length - 1];
  assert.strictEqual(b.nombre, 'Peque');
  M.renombrar(b, 'Mi Estrella');
  assert.ok(M.evolucionar(b, true));
  assert.strictEqual(b.especie, 10002);
  assert.strictEqual(b.nombre, 'Mi Estrella');
  M.renombrar(b, '');
  assert.strictEqual(b.nombre, 'Grande');
  D.propias([]);
  assert.strictEqual(D.especie(10001), undefined);
});

test('sucesos: historias, bajas y relato a lo largo de varias temporadas', () => {
  const H = require('../src/main/assets/historias.js');
  const m = M.nuevoMundo(9);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const vistas = new Set();
  let lineas = 0, bajas = 0;
  for (let i = 0; i < 54; i++) {
    e.listo = true;
    M.autoAlinear(e);
    const r = M.jugarJornada(m).find(x => x.relato);
    lineas += r.relato.lineas.length;
    assert.strictEqual(r.relato.lineas.filter(l => l.tipo === 'GOL').length, r.goles[0] + r.goles[1]);
    for (let x; (x = H.actual(e)); ) { vistas.add(e.escenas[0].id); assert.ok(H.resolver(m, e, i % x.opciones.length)); }
    bajas += e.plantilla.filter(b => b.baja).length;
    assert.strictEqual(M.once(e).length, 11);
    assert.ok(M.once(e).every(x => !x.b.baja));
  }
  assert.ok(lineas > 400 && bajas > 0);
  ['flechazo', 'cita', 'visita', 'nota', 'chivato'].forEach(id => assert.ok(vistas.has(id), id));
});

test('rango de media y precio fijados por el usuario', () => {
  const D = require('../src/main/assets/dex.js');
  const m = M.nuevoMundo(10);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const b = e.plantilla[0];
  D.ajustes({ [b.especie]: { min: 90, max: 92, precio: 1234 } });
  M.aplicarAjuste(m, b.especie);
  assert.ok(b.media >= 90 && b.media <= 92);
  assert.strictEqual(M.valor(b), 1234);
  for (let i = 0; i < 18; i++) { e.listo = true; M.jugarJornada(m); assert.ok(e.plantilla.filter(x => x.especie === b.especie).every(x => x.media >= 90 && x.media <= 92)); }
  D.ajustes({ [b.especie]: { min: null, max: null, precio: 0 } });
  assert.strictEqual(M.valor(b), 0);
  D.ajustes({});
  assert.ok(M.valor(b) > 0);
});

test('preevolución elegida por el usuario', () => {
  const D = require('../src/main/assets/dex.js');
  const solas = D.especies.filter(e => !e.de && !e.a);
  const [p, x] = solas;
  D.ajustes({ [x.id]: { de: p.id } });
  assert.strictEqual(p.a, x.id);
  assert.strictEqual(x.de, p.id);
  const m = M.nuevoMundo(11);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.anadirPropia(m, e, p.id);
  const b = e.plantilla[e.plantilla.length - 1];
  assert.ok(M.evolucionar(b, true));
  assert.strictEqual(b.especie, x.id);
  D.ajustes({ [x.id]: { de: p.id }, [p.id]: { de: x.id } });          // círculo: se corta
  let n = 0;
  for (let y = p; y && n < 10; y = D.especie(y.a)) n++;
  assert.ok(n <= 2);
  D.ajustes({});
  assert.strictEqual(p.a, 0);
  assert.strictEqual(x.de, 0);
});

test('evolución elegida por el usuario', () => {
  const D = require('../src/main/assets/dex.js');
  const [p, x, q] = D.especies.filter(e => !e.de && !e.a);
  D.ajustes({ [x.id]: { de: p.id, a: q.id } });
  assert.deepStrictEqual([p.a, x.de, x.a, q.de], [x.id, p.id, q.id, x.id]);
  D.ajustes({ [x.id]: { a: 0 } });
  assert.strictEqual(x.a, 0);
  D.ajustes({});
  assert.deepStrictEqual([p.a, x.de, x.a, q.de], [0, 0, 0, 0]);
});
