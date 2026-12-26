const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/main/assets/engine.js');
const J = require('../src/main/assets/juego.js');

const semilla = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
function mundo() {
  const m = M.nuevoMundo(11);
  M.crearPerfil(m, 'Uno', '#000000', '');
  return m;
}

test('partidos enteros solos: terminan y con marcadores razonables', () => {
  const m = mundo();
  let goles = 0, duelos = 0;
  const N = 30;
  for (let i = 1; i <= N; i++) {
    const s = J.crear(m, 0, 1 + i % 9, semilla(i * 97), true);
    let pasos = 0, libre = null;
    while (s.estado !== 'fin' && pasos < 60000) { s.actualizar(1 / 30); pasos++; if (s.texto.includes(' contra ') && s.texto !== libre) { libre = s.texto; duelos++; } }
    assert.strictEqual(s.estado, 'fin');
    assert.strictEqual(s.cronica.length, s.goles[0] + s.goles[1]);
    assert.ok(s.jugadores.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
    goles += s.goles[0] + s.goles[1];
  }
  console.log('goles por partido', goles / N, 'duelos', duelos / N);
  assert.ok(goles / N >= 1 && goles / N <= 9);
  assert.ok(duelos > N);
});

test('órdenes: pase, tiro con barra y duelo', () => {
  const s = J.crear(mundo(), 0, 1, semilla(5));
  const autor = s.dueno;
  const companero = s.jugadores.find(p => p.lado === 0 && p !== autor && !p.por);
  assert.ok(s.pasar(companero, false, companero));
  assert.strictEqual(s.dueno, null);
  s.dueno = autor; s.vuelo = null; autor.x = 90; autor.y = 40;
  assert.ok(s.disparar());
  s.barra.pos = 0.5;
  s.detenerBarra();
  assert.strictEqual(s.vuelo.tipo, 'tiro');
  s.vuelo = null; s.dueno = autor; s.estado = 'duelo';
  s.duelo = { atacante: autor, defensor: s.jugadores.find(p => p.lado === 1 && !p.por), mio: 'ataque' };
  assert.ok(s.elegir('fuerza').gana);
  assert.strictEqual(s.estado, 'juego');
});

test('el resultado jugado es el que cuenta en la jornada', () => {
  const m = mundo();
  const e = m.equipos[0];
  const b = e.plantilla[0];
  M.registrarPartido(m, 0, [3, 1], [0, 1, 2].map(i => ({ minuto: i + 1, lado: 0, id: b.id, autor: b.nombre })));
  assert.strictEqual(M.registrarPartido(m, 0, [9, 0], []), null);
  assert.strictEqual(b.goles, 3);
  const r = M.jugarJornada(m).find(x => x.local === 0 || x.visitante === 0);
  assert.strictEqual(r.goles[r.local === 0 ? 0 : 1], 3);
  assert.strictEqual(m.jugados.length, 0);
});

test('sin tocar nada el partido no se queda parado', () => {
  for (let i = 1; i <= 10; i++) {
    const s = J.crear(mundo(), 0, 1, semilla(i * 31));
    let quieto = 0, peor = 0, antes = null;
    for (let k = 0; k < 60000 && s.estado !== 'fin'; k++) {
      if (s.estado === 'duelo') s.elegir(Object.keys(J.DUELO[s.duelo.mio])[k % 3]);
      s.actualizar(1 / 30);
      quieto = s.dueno && s.dueno === antes ? quieto + 1 : 0;
      antes = s.dueno;
      peor = Math.max(peor, quieto);
    }
    assert.strictEqual(s.estado, 'fin');
    assert.ok(peor / 30 < 15, 'balón parado ' + peor / 30 + ' s');
  }
});
