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
/* Juega un partido entero respondiendo a todo al azar. */
function jugarEntero(s, r) {
  const cuenta = { decision: {}, tiros: 0 };
  let k = 0, vuelo = null;
  for (; k < 90000 && s.estado !== 'fin'; k++) {
    if (s.estado === 'decision') { cuenta.decision[s.panel.clase] = (cuenta.decision[s.panel.clase] || 0) + 1; assert.ok(s.elegir(s.panel.opciones[Math.floor(r() * s.panel.opciones.length)].id)); }
    else if (s.estado === 'barra') { s.barra.pos = r(); s.detenerBarra(); }
    else if (s.estado === 'descanso') s.seguirTrasDescanso();
    else if (s.estado === 'saque' && s.ladoSaque === 0) { const q = s.jugadores.find(p => !p.lado && p !== s.dueno && !p.por); s.pasar(q, false, q); }
    s.actualizar(1 / 30);
    if (s.vuelo && s.vuelo.tipo === 'tiro' && s.vuelo !== vuelo) { vuelo = s.vuelo; cuenta.tiros++; }
  }
  assert.strictEqual(s.estado, 'fin');
  assert.strictEqual(s.cronica.length, s.goles[0] + s.goles[1]);
  assert.ok(s.jugadores.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && p.pe >= 0));
  return cuenta;
}

test('partidos enteros solos: terminan y con marcadores razonables', () => {
  const m = mundo();
  const N = 30;
  let goles = 0, tiros = 0;
  for (let i = 1; i <= N; i++) {
    const s = J.crear(m, 0, 1 + i % 9, semilla(i * 97), true);
    tiros += jugarEntero(s, semilla(i)).tiros;
    goles += s.goles[0] + s.goles[1];
  }
  console.log('goles', goles / N, 'tiros', tiros / N);
  assert.ok(goles / N >= 1.5 && goles / N <= 8);
});

test('con persona: aparecen choques, bloqueos y paradas y siempre se sale', () => {
  const total = {};
  for (let i = 1; i <= 12; i++) {
    const s = J.crear(mundo(), 0, 1 + i % 9, semilla(i * 31));
    const c = jugarEntero(s, semilla(i + 5));
    for (const k in c.decision) total[k] = (total[k] || 0) + c.decision[k] / 12;
  }
  console.log('decisiones por partido', total);
  assert.ok(total.ataque > 0 && total.defensa > 2 && total.parada > 1 && total.bloqueo > 0);
});

test('órdenes: saque, pase, tiro con barra y cambios', () => {
  const s = J.crear(mundo(), 0, 1, semilla(5));
  assert.strictEqual(s.estado, 'saque');
  const autor = s.dueno;
  const companero = s.jugadores.find(p => p.lado === 0 && p !== autor && !p.por);
  assert.ok(s.pasar(companero, false, companero));
  assert.strictEqual(s.estado, 'juego');
  s.dueno = autor; s.vuelo = null; autor.x = 120; autor.y = 60;
  assert.ok(s.disparar());
  if (s.estado === 'decision') s.elegir('normal');
  s.barra.pos = 0.5;
  s.detenerBarra();
  assert.strictEqual(s.vuelo.tipo, 'tiro');
  const fuera = s.jugadores.filter(p => !p.lado).map(p => p.bicho.id);
  const reservas = M.once(mundo().equipos[0]) && mundo().equipos[0].plantilla.filter(b => !fuera.includes(b.id));
  assert.ok(s.cambiar(autor.n, reservas[0].id));
  assert.strictEqual(s.cambios, 2);
});

test('el resultado jugado es el que cuenta en la jornada', () => {
  const m = mundo();
  const b = m.equipos[0].plantilla[0];
  M.registrarPartido(m, 0, [3, 1], [0, 1, 2].map(i => ({ minuto: i + 1, lado: 0, id: b.id, autor: b.nombre })));
  assert.strictEqual(M.registrarPartido(m, 0, [9, 0], []), null);
  assert.strictEqual(b.goles, 3);
  const r = M.jugarJornada(m).find(x => x.local === 0 || x.visitante === 0);
  assert.strictEqual(r.goles[r.local === 0 ? 0 : 1], 3);
  assert.strictEqual(m.jugados.length, 0);
});

test('con dos tipos: dos técnicas y el partido termina', () => {
  const m = mundo();
  const claves = Object.keys(M.TIPOS);
  m.equipos.forEach(e => e.plantilla.forEach((b, i) => { b.tipo = claves[i % 18]; b.tipo2 = claves[(i + 7) % 18]; }));
  let dobles = 0;
  for (let i = 1; i <= 6; i++) {
    const s = J.crear(m, 0, 1 + i, semilla(i * 41)), r = semilla(i + 9);
    for (let k = 0; k < 90000 && s.estado !== 'fin'; k++) {
      if (s.estado === 'decision') { const o = s.panel.opciones; if (o.some(x => x.id === 'tec2')) dobles++; assert.ok(s.elegir(o[Math.floor(r() * o.length)].id)); }
      else if (s.estado === 'barra') { s.barra.pos = r(); s.detenerBarra(); }
      else if (s.estado === 'descanso') s.seguirTrasDescanso();
      else if (s.estado === 'saque' && s.ladoSaque === 0) { const q = s.jugadores.find(p => !p.lado && p !== s.dueno && !p.por); s.pasar(q, false, q); }
      s.actualizar(1 / 30);
    }
    assert.strictEqual(s.estado, 'fin');
  }
  assert.ok(dobles > 0);
});

test('química de 0 a 100, suma atributos y permite el tiro en dúo', () => {
  const m = mundo();
  const e = m.equipos[0];
  const poner = tipos => e.plantilla.forEach((b, i) => { b.tipo = tipos(i); b.tipo2 = ''; });
  const claves = Object.keys(M.TIPOS);
  poner(() => 'fuego');
  M.once(e).forEach(x => { x.b.puesto = x.puesto; x.b.rol = x.et; });
  assert.strictEqual(M.nivelQuimica(e), 100);
  const con = M.fuerza(e).ataque, atq = J.crear(m, 0, 1).jugadores.find(p => !p.lado && !p.por).atq;
  e.titulares.forEach((id, i) => { const b = e.plantilla.find(x => x.id === id); b.tipo = claves[i]; });
  e.parejas = [];
  assert.strictEqual(M.nivelQuimica(e), 45);
  assert.strictEqual(M.quimica(e).length, 0);
  assert.ok(con > M.fuerza(e).ataque);
  assert.ok(atq > J.crear(m, 0, 1).jugadores.find(p => !p.lado && !p.por).atq);
});
