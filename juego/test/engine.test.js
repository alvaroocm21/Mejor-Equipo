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
  assert.strictEqual(M.jugarJornada(m).length, 10);
  assert.strictEqual(m.jornada, 1);
  assert.strictEqual(a.listo, false);
});

test('varias temporadas completas sin romper la partida', () => {
  const m = M.nuevoMundo(3);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  let goles = 0, partidos = 0;
  for (let i = 0; m.temporada < 7 && i < 70 * 6; i++) {
    M.resolverEvento(m, e, 0);
    e.listo = true;
    M.autoAlinear(e);
    M.jugarJornada(m).forEach(r => { goles += r.goles[0] + r.goles[1]; partidos++; });
  }
  assert.strictEqual(m.temporada, 7);
  assert.strictEqual(m.historial.length, 6);
  assert.ok(goles / partidos > 1.2 && goles / partidos < 5, 'goles por partido: ' + goles / partidos);
  assert.ok(m.equipos.every(x => M.once(x).length === 11));
  assert.ok(e.plantilla.every(b => b.media >= 30 && b.media <= 125));
});

test('el calendario enfrenta a todos dos veces', () => {
  const m = M.nuevoMundo(4);
  const cruces = new Set(m.calendario.flat().map(p => p.join('-')));
  assert.strictEqual(cruces.size, 380);
  assert.strictEqual(m.calendario.length, 38);
  m.calendario.forEach(j => assert.strictEqual(new Set(j.flat()).size, 20));
});

test('fichar y vender mueven el dinero', () => {
  const m = M.nuevoMundo(5);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const b = e.mercado[0];
  e.dinero = 100000;
  assert.strictEqual(M.fichar(m, e, b.id), '');
  assert.strictEqual(e.dinero, 100000 - M.compra(b));
  assert.strictEqual(M.vender(m, e, b.id), '');
  assert.ok(e.dinero < 100000);
});

test('líneas, cofre y códigos', () => {
  const m = M.nuevoMundo(14);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const def = e.plantilla.filter(b => b.puesto === 'DEF'), antes = def.map(b => b.mas.def);
  assert.strictEqual(M.entrenarLinea(m, e, 'DEF', 1).puntos, 3);
  def.forEach((b, i) => assert.strictEqual(b.mas.def, antes[i] + 3));
  assert.ok(M.entrenarLinea(m, e, 'DEF', 1).error);
  const n = e.plantilla.length, id = e.plantilla[n - 1].id;
  assert.strictEqual(M.alCofre(e, id), '');
  assert.strictEqual(e.plantilla.length, n - 1);
  assert.strictEqual(M.delCofre(e, id), '');
  e.sobres = 9;
  while (e.plantilla.length < M.MAX_PLANTILLA) { if (!(e.porVer || []).length) M.abrirSobre(m, e); M.decidirCarta(m, e, true); }
  if (!e.porVer.length) M.abrirSobre(m, e);
  assert.strictEqual(M.decidirCarta(m, e, true), '');
  assert.strictEqual(e.cofre.length, 1);
  const caja = e.dinero;
  assert.ok(M.canjear(e, ' vestuario ').premio);
  assert.strictEqual(e.dinero, caja + 1000);
  assert.ok(M.canjear(e, 'VESTUARIO').error);
  assert.ok(M.canjear(e, 'nada').error);
});

test('sobre gratis cada 6 horas, sin acumularse', () => {
  const m = M.nuevoMundo(13);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const hora = 3600000, n = e.sobres;
  M.sobreGratis(e, hora);
  M.sobreGratis(e, 6.9 * hora);
  assert.strictEqual(e.sobres, n);
  M.sobreGratis(e, 100 * hora);
  M.sobreGratis(e, 100 * hora + 1);
  assert.strictEqual(e.sobres, n + 1);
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
  assert.strictEqual(e.plantilla.length, antes);
  const caja = e.dinero, precio = M.triturado(e.porVer[0]);
  assert.strictEqual(M.decidirCarta(m, e, false), '');
  assert.strictEqual(e.dinero, caja + precio);
  assert.strictEqual(M.decidirCarta(m, e, true), '');
  assert.strictEqual(M.decidirCarta(m, e, true), '');
  M.abrirSobre(m, e);
  e.sobres++;
  assert.strictEqual(M.decidirCarta(m, e, true), '');
  assert.strictEqual(e.plantilla.length, antes + 3);
  assert.strictEqual(e.sobres, 2);
  const viejo = M.nuevoMundo(7);
  viejo.version = 1;
  viejo.equipos = viejo.equipos.filter(x => !x.extranjero);
  viejo.equipos.forEach(x => { x.plantilla.length = 11; delete x.formacion; });
  assert.strictEqual(M.migrar(viejo).version, 7);
  const D = require('../src/main/assets/dex.js');
  assert.ok(viejo.equipos.filter(x => !x.extranjero).every(x => x.plantilla.every(b => D.especie(b.especie).tux)));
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
  for (let i = 0; i < 72; i++) {
    e.listo = true;
    M.autoAlinear(e);
    const r = M.jugarJornada(m).find(x => x.relato);
    if (!r) continue;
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
  const b = e.plantilla[0], especie = b.especie;
  D.ajustes({ [b.especie]: { min: 90, max: 92, precio: 1234 } });
  M.aplicarAjuste(m, b.especie);
  assert.ok(b.media >= 90 && b.media <= 92);
  assert.strictEqual(M.valor(b), 1234);
  for (let i = 0; i < 18; i++) { e.listo = true; M.jugarJornada(m); assert.ok(e.plantilla.filter(x => x.especie === especie).every(x => x.media >= 90 && x.media <= 92)); }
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

test('copas: se juegan entre jornadas, tienen campeón y no tocan la liga', () => {
  const C = require('../src/main/assets/copas.js'), H = require('../src/main/assets/historias.js');
  const m = M.nuevoMundo(12);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const vistos = { rey: 0, supercopa: 0, uefa: 0 }, campeones = new Set();
  let ligas = 0;
  while (m.temporada < 4) {
    const copa = m.ronda && m.ronda.copa;
    if (M.enTurno(m, e.id)) { assert.ok(M.rivalDe(m, e.id).rival !== null); e.listo = true; } else assert.strictEqual(M.rivalDe(m, e.id).rival, null);
    const antes = m.jornada, puntos = m.resultados.length;
    const r = M.jugarJornada(m);
    assert.ok(r);
    if (copa) {
      vistos[copa]++;
      assert.ok(r.every(x => x.liga || x.pasa === x.local || x.pasa === x.visitante));
      assert.strictEqual(m.jornada, antes);
      assert.strictEqual(m.resultados.length, puntos);
      m.copas.forEach(c => { if (c.campeon !== null) campeones.add(c.id + m.temporada); });
    } else ligas++;
    for (let x; (x = H.actual(e)); ) H.resolver(m, e, 0);
    assert.strictEqual(M.clasificacion(m).length, 20);
  }
  assert.strictEqual(ligas, 114);
  assert.deepStrictEqual(vistos, { rey: 15, supercopa: 6, uefa: 39 });
  assert.strictEqual(campeones.size, 15);
  assert.strictEqual(m.ultimaRey.length, 2);
  assert.strictEqual(m.premios.length, 3);
});

test('18 tipos: tabla completa, criaturas repartidas y partidas anteriores', () => {
  const D = require('../src/main/assets/dex.js');
  const tipos = Object.keys(M.TIPOS);
  assert.strictEqual(tipos.length, 18);
  tipos.forEach(a => {
    const x = M.TIPOS[a], todos = x.gana.concat(x.poco, x.nulo);
    assert.ok(todos.every(b => M.TIPOS[b]), a);
    assert.strictEqual(new Set(todos).size, todos.length, a);
    assert.ok(D.especies.filter(e => e.tipo === a).length >= 20, a);
  });
  assert.strictEqual(tipos.reduce((n, a) => n + M.TIPOS[a].gana.length, 0), 51);
  assert.strictEqual(tipos.reduce((n, a) => n + M.TIPOS[a].poco.length, 0), 61);
  assert.strictEqual(tipos.reduce((n, a) => n + M.TIPOS[a].nulo.length, 0), 8);
  assert.ok(D.especies.every(x => M.TIPOS[x.tipo]));
  const m = M.nuevoMundo(16);
  const p = M.crearPerfil(m, 'Uno', '#000000', '').equipo.plantilla;
  p.forEach(b => { b.tipo = D.especie(b.especie).tipo0; });
  p[0].tipo = D.especie(p[0].especie).tipo0 === 'rayo' ? 'agua' : 'rayo';      // cambiado con un prisma
  const prisma = p[0].tipo;
  m.version = 5;
  M.migrar(m);
  assert.strictEqual(m.version, 7);
  assert.strictEqual(p[0].tipo, prisma);
  assert.ok(p.slice(1).every(b => b.tipo === D.especie(b.especie).tipo));
});

test('estado de forma: sube y baja la media y se deshace', () => {
  const m = M.nuevoMundo(30);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const b = e.plantilla[0];
  b.media = 70; b.forma = 0;
  assert.strictEqual(M.cambiarForma(b, 3), 3);
  assert.strictEqual(M.cambiarForma(b, 9), 2);
  assert.deepStrictEqual([b.media, b.forma], [75, 5]);
  M.cambiarForma(b, -5);
  assert.deepStrictEqual([b.media, b.forma], [70, 0]);
  b.media = 123;
  M.cambiarForma(b, 4);
  assert.deepStrictEqual([b.media, b.forma], [125, 2]);
  b.media = 60; b.forma = 0; b.potencial = 70;
  const vistos = new Set();
  for (let i = 0; i < 40; i++) {
    e.listo = true; M.autoAlinear(e); M.jugarJornada(m);
    e.plantilla.forEach(x => { assert.ok(Math.abs(x.forma || 0) <= 5 && x.media >= 30 && x.media <= 125); if (x.forma) vistos.add(Math.sign(x.forma)); });
  }
  assert.strictEqual(vistos.size, 2);
});

test('objetos: efectos según puesto y tipo', () => {
  const m = M.nuevoMundo(40);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const b = e.plantilla.find(x => x.puesto === 'DEL');
  const base = M.atributos(b);
  assert.ok(Object.keys(M.OBJETOS).length >= 36);
  b.objeto = 'guantes';
  assert.deepStrictEqual(M.atributos(b), base);
  b.objeto = 'punteras';
  assert.ok(M.atributos(b)[0] > base[0]);
  b.objeto = 'gema_' + b.tipo;
  assert.strictEqual(M.objetoDe(b).fuerza, 1.1);
  b.objeto = 'gema_' + (b.tipo === 'fuego' ? 'agua' : 'fuego');
  assert.deepStrictEqual(M.objetoDe(b), {});
  e.dinero = 50000;
  assert.strictEqual(M.comprar(m, e, 'objeto', 'lente'), '');
  assert.strictEqual(e.objetos.lente, 1);
  e.plantilla.forEach(x => { x.objeto = 'talisman'; x.forma = 0; });
  for (let i = 0; i < 10; i++) { e.listo = true; M.jugarJornada(m); }
  assert.ok(e.plantilla.filter(x => x.objeto === 'talisman').every(x => (x.forma || 0) >= 0));
});

test('cualquiera puede jugar en cualquier puesto, rindiendo menos, y cambiar de imagen', () => {
  const D = require('../src/main/assets/dex.js');
  const m = M.nuevoMundo(60);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  e.plantilla.forEach(b => { b.puesto = 'DEL'; b.media = 70; b.energia = 100; b.moral = 70; });
  const todos = M.fuerza(e);
  e.plantilla.forEach((b, i) => { b.puesto = ['POR', 'DEF', 'MED', 'DEL'][i % 4]; });
  M.autoAlinear(e);
  assert.ok(M.fuerza(e).media >= todos.media);
  assert.strictEqual(new Set(e.titulares).size, 11);
  const b = e.plantilla[0];
  assert.ok(M.atributos(b, 'POR')[1] > M.atributos(b, 'DEL')[1]);
  const antes = D.especie(b.especie).img;
  D.ajustes({ [b.especie]: { img: 'data:mia' } });
  assert.strictEqual(D.especie(b.especie).img, 'data:mia');
  D.ajustes({});
  assert.strictEqual(D.especie(b.especie).img, antes);
});

test('Balón de Oro al acabar la temporada, con cinco nominados', () => {
  const m = M.nuevoMundo(90);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  for (let i = 0; i < 80 && m.temporada === 1; i++) { e.listo = true; M.jugarJornada(m); }
  assert.strictEqual(m.temporada, 2);
  const p = m.premios[0];
  assert.strictEqual(p.temporada, 1);
  assert.strictEqual(p.nominados.length, 5);
  assert.strictEqual(p.nominados[0].nombre, p.balon);
  assert.ok(p.nominados.every((x, i) => !i || x.puntos <= p.nominados[i - 1].puntos));
});

test('once ideal de cada copa y de la temporada', () => {
  const m = M.nuevoMundo(91);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  let copa = null;
  for (let i = 0; i < 80 && m.temporada === 1; i++) { e.listo = true; M.jugarJornada(m); copa = copa || m.copas.find(c => c.once); }
  for (const once of [copa.once, m.premios[0].once]) {
    assert.strictEqual(once.length, 11);
    assert.strictEqual(new Set(once.map(x => x.id)).size, 11);
  }
});

test('una partida anterior recibe la Copa del Rey', () => {
  const m = M.nuevoMundo(92);
  m.copas = m.copas.filter(c => c.id !== 'rey');
  assert.ok(M.migrar(m).copas.some(c => c.id === 'rey'));
});

test('plantilla con la media pedida, en la misma liga', () => {
  const m = M.nuevoMundo(94);
  const a = M.crearPerfil(m, 'Uno', '#000000', '').equipo, b = M.crearPerfil(m, 'Dos', '#111111', '').equipo;
  assert.strictEqual(M.ponerMedia(m, a, 90), '');
  assert.strictEqual(M.ponerMedia(m, b, 55), '');
  assert.ok(a.plantilla.some(x => x.media > 90) && a.plantilla.some(x => x.media < 90) && a.plantilla.some(x => x.media === 90));
  assert.ok(Math.abs(M.fuerza(a).media - 90) <= 1);
  assert.ok(Math.abs(M.fuerza(b).media - 55) <= 1);
  assert.strictEqual(a.plantilla.length, 16);
  assert.ok(m.calendario.some(j => j.some(p => p.includes(a.id) && p.includes(b.id))));
  assert.ok(M.ponerMedia(m, a, 500));
});

test('economía: quien queda donde se espera acaba casi como empezó; borrar deja la plaza limpia', () => {
  const saldos = [];
  for (let s = 100; s < 130; s++) {
    const m = M.nuevoMundo(s), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
    if (s % 2) M.ponerMedia(m, e, 95);
    for (let i = 0; i < 80 && m.temporada === 1; i++) { e.listo = true; e.dinero = 100000; M.jugarJornada(m).forEach(() => {}); saldos.push(null); if (e.resumen && !e.resumen.copa && e.resumen.movimientos.some(x => x[0] === 'Sueldos')) saldos.push([s % 2, e.resumen.movimientos.filter(x => x[0] !== 'Taquilla extra del Clásico').reduce((t, x) => t + x[1], 0)]); delete e.resumen; }
  }
  for (const alta of [0, 1]) {
    const v = saldos.filter(x => x && x[0] === alta).map(x => x[1]), media = v.reduce((a, b) => a + b, 0) / v.length;
    console.log('# balance medio', alta, Math.round(media));
    assert.ok(Math.abs(media) < 200, 'balance ' + media);         // con cambios, un equipo fuerte gana algo más
  }
  const m = M.nuevoMundo(5), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 99);
  M.borrarPerfil(m, e.id);
  assert.ok(!e.humano && e.plantilla.every(b => b.media < 90));
});

test('fuera de su puesto rinde menos', () => {
  const m = M.nuevoMundo(95), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 80);
  assert.ok(M.once(e).every(x => x.b.puesto === x.puesto));
  const antes = M.fuerza(e).media, por = e.titulares[0], del = e.titulares[10];
  M.ponerTitular(e, 0, del);
  assert.ok(M.fuerza(e).media < antes);
  const b = e.plantilla.find(x => x.id === por);
  assert.strictEqual(M.mediaEn(b, 'DEL'), b.media - 20);
});

test('la edad mueve la media y el rango', () => {
  const D = require('../src/main/assets/dex.js');
  const m = M.nuevoMundo(96), b = M.crearPerfil(m, 'Uno', '#000000', '').equipo.plantilla[0];
  D.ajustes({ [b.especie]: { min: 60, max: 70 } });
  Object.assign(b, { media: 65, potencial: 70, edad: 19 });
  M.cumplirAnos(m, b, true);
  assert.ok(b.media > 65 && M.rango(b)[0] > 60 && M.rango(b)[1] > 70);
  const joven = M.valor(b);
  Object.assign(b, { edad: 34 });
  assert.ok(M.valor(b) < joven);
  const media = b.media, max = M.rango(b)[1];
  M.cumplirAnos(m, b, true);
  assert.ok(b.media < media && M.rango(b)[1] < max);
  D.ajustes({});
});

test('posición concreta: dentro de la misma línea también baja', () => {
  const m = M.nuevoMundo(97), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 80);
  assert.ok(M.once(e).every(x => !M.castigo(x.b, x.puesto, x.et)));
  const antes = M.fuerza(e).media, hs = M.huecos(e), li = hs.findIndex(h => h.et === 'LI'), dfc = hs.findIndex(h => h.et === 'DFC');
  M.ponerTitular(e, li, e.titulares[dfc]);
  const x = M.once(e);
  assert.strictEqual(M.castigo(x[li].b, x[li].puesto, x[li].et), 3);
  assert.strictEqual(M.castigo(x[dfc].b, x[dfc].puesto, x[dfc].et), 3);
  assert.ok(M.fuerza(e).media <= antes);
  const vieja = JSON.parse(JSON.stringify(m));
  delete vieja.roles; vieja.equipos.forEach(q => q.plantilla.forEach(b => delete b.rol));
  const v = M.migrar(vieja).equipos[e.id];
  assert.ok(M.once(v).every(y => y.b.puesto !== y.puesto || !M.castigo(y.b, y.puesto, y.et)));
});

test('una partida con la antigua Copa de la Liga a medias sigue sin ella', () => {
  const m = M.nuevoMundo(98), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  m.copas.push({ id: 'copa', ronda: 0, vivos: [0, 1], campeon: null, partidos: [] });
  m.ronda = { copa: 'copa', nombre: 'Copa de la Liga', fase: 'Final', cruces: [[e.id, 1]] };
  m.jornada = 2;
  const v = M.migrar(JSON.parse(JSON.stringify(m)));
  assert.ok(!v.ronda && v.copas.every(c => c.id !== 'copa'));
  v.equipos[e.id].listo = true;
  assert.ok(M.jugarJornada(v));
});

test('el ánimo depende de la posición y los minutos, y hay lesiones', () => {
  const m = M.nuevoMundo(99), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 80);
  const titular = M.once(e)[5].b, suplente = e.plantilla.find(b => !e.titulares.includes(b.id));
  const bien = M.animoDe(e, titular).delta;
  M.darPapel(e, suplente, 'titular');
  assert.ok(bien > M.animoDe(e, suplente).delta);
  titular.puesto = titular.puesto === 'DEL' ? 'DEF' : 'DEL';
  assert.ok(M.animoDe(e, titular).delta < bien);
  let lesiones = 0, partidos = 0;
  for (let s = 0; s < 20; s++) {
    const w = M.nuevoMundo(200 + s), q = M.crearPerfil(w, 'Uno', '#000000', '').equipo;
    for (let i = 0; i < 10; i++) { q.listo = true; M.jugarJornada(w); partidos++; lesiones += q.plantilla.filter(b => b.baja && b.baja.motivo === 'lesión' && q.avisos.some(a => a.includes(b.nombre + ' se retira'))).length ? 1 : 0; }
  }
  assert.ok(lesiones > partidos * 0.05 && lesiones < partidos * 0.5, lesiones + '/' + partidos);
  console.log('# lesiones', lesiones, 'en', partidos);
});

test('el papel en la plantilla decide cuánto le molesta no jugar', () => {
  const m = M.nuevoMundo(100), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 80);
  const suplente = e.plantilla.find(b => !e.titulares.includes(b.id) && !b.baja);
  M.darPapel(e, suplente, 'suplente');
  const tranquilo = M.animoDe(e, suplente).delta, moral = suplente.moral;
  M.darPapel(e, suplente, 'estrella');
  assert.ok(M.animoDe(e, suplente).delta < tranquilo);
  assert.strictEqual(suplente.moral, moral);
  M.darPapel(e, suplente, 'rotacion');
  assert.strictEqual(suplente.moral, moral - 8);
  M.darPapel(e, suplente, '');
  assert.strictEqual(M.papelDe(e, suplente), M.exigencia(e, suplente).papel);
  assert.strictEqual(e.plantilla.filter(b => M.papelNatural(e, b) === 'estrella').length, 3);
});

test('una partida de 10 equipos pasa a 20 al acabar la temporada o al pedirlo', () => {
  const vieja = () => {
    const m = M.nuevoMundo(101), fuera = m.equipos.filter(e => e.extranjero);
    m.equipos = m.equipos.slice(0, 10).concat(fuera);
    m.equipos.forEach((e, i) => { e.id = i; });
    const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
    const ids = [...Array(10).keys()];
    let rot = ids.slice(); const ida = [];
    for (let j = 0; j < 9; j++) { ida.push([0, 1, 2, 3, 4].map(i => [rot[i], rot[9 - i]])); rot = [rot[0], rot[9]].concat(rot.slice(1, 9)); }
    m.calendario = ida.concat(ida.map(j => j.map(([a, b]) => [b, a])));
    for (let i = 0; i < 4; i++) { e.listo = true; M.jugarJornada(m); }
    return JSON.parse(JSON.stringify(m));
  };
  const a = M.migrar(vieja()), q = a.equipos.find(x => x.humano);
  assert.strictEqual(M.nacionales(a).length, 10);
  for (let i = 0; i < 60 && a.temporada === 1; i++) { q.listo = true; assert.ok(M.jugarJornada(a)); }
  assert.strictEqual(M.nacionales(a).length, 20);
  assert.strictEqual(a.calendario.length, 38);
  assert.ok(a.equipos.every((x, i) => x.id === i));
  q.listo = true; assert.strictEqual(M.jugarJornada(a).length, a.ronda ? 4 : 10);
  const b = vieja(), dinero = b.equipos.find(x => x.humano).dinero;
  M.empezarLiga20(b);
  assert.deepStrictEqual([M.nacionales(b).length, b.jornada, b.resultados.length, b.equipos.find(x => x.humano).dinero], [20, 0, 0, dinero]);
});

test('el gran rival puede ser otra cuenta y el Clásico no le toca nada', () => {
  const E = require('../src/main/assets/eventos.js');
  const m = M.nuevoMundo(102), a = M.crearPerfil(m, 'Uno', '#000000', '').equipo, b = M.crearPerfil(m, 'Dos', '#000000', '').equipo;
  a.rival = b.id;
  assert.strictEqual(E.elegirRival(m, a), b);
  const antes = JSON.stringify(b);
  assert.ok(!E.simular(m, a, 'clasico').error);
  assert.strictEqual(JSON.stringify(b), antes);
});

test('la cuenta nace con la formación elegida y cumplir el objetivo da dinero', () => {
  Object.keys(M.FORMACIONES).forEach((f, k) => {
    const m = M.nuevoMundo(300 + k), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
    M.empezarCon(e, f);
    assert.strictEqual(e.formacion, f);
    assert.strictEqual(new Set(e.titulares).size, 11);
    assert.ok(M.once(e).every(x => !M.castigo(x.b, x.puesto, x.et)), f);
  });
  const m = M.nuevoMundo(103), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 130);
  assert.strictEqual(M.objetivoDe(m, e), 1);
  let antes = 0;
  for (let i = 0; i < 60 && m.temporada === 1; i++) { e.listo = true; M.autoAlinear(e); antes = e.dinero; M.jugarJornada(m); }
  const premio = e.libro.find(x => x.concepto === 'Premios de fin de temporada');
  assert.ok(premio && premio.cantidad === M.premioObjetivo(m, 1), JSON.stringify(premio));
});

test('líneas de las formaciones: sin cruces y sin nadie suelto', () => {
  const giro = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  Object.entries(M.FORMACIONES).forEach(([k, f]) => {
    const l = [];
    f.forEach(a => a.junto.forEach(n => { assert.ok(f[n].junto.includes(a.n), k); if (n > a.n) l.push([a, f[n]]); }));
    l.forEach(([a, b]) => l.forEach(([c, d]) => assert.ok(!(giro(a, b, c) * giro(a, b, d) < 0 && giro(c, d, a) * giro(c, d, b) < 0), k)));
    const visto = new Set([0]);
    visto.forEach(n => f[n].junto.forEach(x => visto.add(x)));
    assert.strictEqual(visto.size, 11, k);
    assert.ok(f.every(h => h.et === 'POR' ? h.junto.length >= 1 : h.junto.length >= 2), k);
  });
});

test('un partido a mano entre dos cuentas deja la jornada lista', () => {
  const m = M.nuevoMundo(104), a = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const rival = M.rivalDe(m, a.id).rival;
  m.equipos.find(e => !e.humano && !e.extranjero && e.id !== rival);
  // La segunda cuenta ocupa justo el club con el que toca jugar.
  Object.assign(m.equipos[rival], { humano: true, listo: false, correo: [], redes: [], libro: [], dinero: 3000, sobres: 0, nombre: 'Dos' });
  assert.ok(!M.todosListos(m));
  assert.ok(M.registrarPartido(m, a.id, [1, 0], []));
  assert.ok(M.todosListos(m));
  assert.ok(M.jugarJornada(m));
});

test('química: en su sitio cuenta entero, en otro de su línea 0,7 y en otra línea nada', () => {
  const m = M.nuevoMundo(105), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.empezarCon(e, "4-3-3");
  M.once(e).forEach(x => { x.b.tipo = 'fuego'; x.b.tipo2 = ''; });
  assert.strictEqual(M.nivelQuimica(e), 100);
  M.once(e).forEach(x => { x.b.puesto = x.puesto === 'DEL' ? 'DEF' : 'DEL'; });
  assert.strictEqual(M.nivelQuimica(e), 55);
});

test('comodín: química con todos, y la química suma a la media', () => {
  const D = require('../src/main/assets/dex.js');
  const m = M.nuevoMundo(106), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.empezarCon(e, '4-3-3');
  const tipos = Object.keys(M.TIPOS);
  M.once(e).forEach((x, i) => { x.b.tipo = tipos[i]; x.b.tipo2 = ''; });
  assert.strictEqual(M.quimica(e).length, 0);
  const antes = M.fuerza(e).media, x = M.once(e)[5].b;
  D.ajustes({ [x.especie]: { comodin: true } });
  assert.ok(M.quimica(e).length >= M.huecos(e)[5].junto.length);
  assert.ok(M.fuerza(e).media >= antes);
  D.ajustes({});
});

test('dinero como en la referencia: empiezas con 25 millones y cada punto de media vale un 20 % más', () => {
  const m = M.nuevoMundo(107), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  assert.strictEqual(e.dinero, 25000);
  const b = Object.assign({}, e.plantilla[0], { especie: 'sin ficha', edad: 29, forma: 0, variocolor: false, media: 40, potencial: 40 });
  assert.strictEqual(M.valor(b), 300);
  assert.strictEqual(M.valor(Object.assign({}, b, { media: 90, potencial: 90 })), 11500);
  assert.strictEqual(M.eur(11500), '€11,5M');
  const tope = M.valor(Object.assign({}, b, { media: 125, potencial: 125 }));
  assert.ok(tope > 300000 && tope < 450000, 'tope ' + tope);
});

test('simular los entrenos: todo una vez por jornada', () => {
  const m = M.nuevoMundo(108), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const r = M.simularEntrenos(m, e, 'atq');
  assert.strictEqual(r.lineas, 4);
  assert.strictEqual(r.jugadores, e.plantilla.length);
  assert.ok(r.puntos > 0);
  const otra = M.simularEntrenos(m, e, 'atq');
  assert.deepStrictEqual([otra.lineas, otra.jugadores], [0, 0]);
});

test('cada cuenta tiene su mercado, también en las partidas empezadas', () => {
  const m = M.nuevoMundo(109);
  const a = M.crearPerfil(m, 'Uno', '#000000', '').equipo, b = M.crearPerfil(m, 'Dos', '#111111', '').equipo;
  assert.strictEqual(a.mercado.length, 10);
  assert.ok(a.mercado.every(x => !b.mercado.some(y => y.id === x.id)));
  assert.ok(M.fichar(m, b, a.mercado[0].id));
  // Partida de una versión anterior: un solo mercado para todos.
  m.mercado = a.mercado; delete a.mercado; delete b.mercado;
  b.dinero = 100000;
  m.pujas.push({ equipo: b.id, id: m.mercado[0].id, cantidad: 5000 });
  M.migrar(m);
  assert.ok(!m.mercado && a.mercado.length === 10 && b.mercado.length === 10);
  assert.ok(a.mercado.every(x => !b.mercado.some(y => y.id === x.id)));
  assert.ok(b.mercado.some(x => x.id === m.pujas[0].id));
});

test('sueldos: se negocian, algunos piden más y eso cambia lo que pagas', () => {
  const m = M.nuevoMundo(110), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 85);
  const b = e.plantilla[0], antes = M.sueldo(b), reparto = M.reparto(m, e);
  const vistos = new Set();
  for (let i = 0; i < 60; i++) {
    delete b.hablado; delete b.pacto; delete e.pide; b.moral = 80;
    const r = M.negociar(m, e, b.id, 'poco');
    vistos.add(r.acepta ? 'acepta' : e.pide ? 'pide' : 'no');
    assert.strictEqual(M.sueldo(b), r.acepta ? Math.round(antes * 0.9) : antes);
  }
  assert.strictEqual(vistos.size, 3);
  assert.ok(M.negociar(m, e, b.id, 'poco').error);
  delete b.pacto; e.pide = { id: b.id, pct: 20 };
  M.responderSubida(m, e, 'si');
  assert.strictEqual(M.sueldo(b), Math.round(antes * 1.2));
  assert.strictEqual(M.reparto(m, e), reparto);      // lo pactado no lo compensa el club
  let alguno = false;
  for (let i = 0; i < 100 && !alguno; i++) { e.plantilla.forEach(x => { x.moral = 90; }); M.pedirSubida(m, e); alguno = !!e.pide; }
  assert.ok(alguno);
  M.vender(m, e, b.id);
  assert.ok(!b.pacto);
});

test('cesiones: se piden y se prestan, no se venden y vuelven al acabar la temporada', () => {
  const m = M.nuevoMundo(111), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const rival = m.equipos.find(q => !q.humano && !q.extranjero);
  const orden = rival.plantilla.slice().sort((a, b) => b.media - a.media), suyo = orden[orden.length - 1];
  assert.ok(M.pedirCesion(m, e, rival.id, orden[0].id));
  const antes = e.dinero, cuota = M.cuotaCesion(suyo), n = rival.plantilla.length;
  assert.strictEqual(M.pedirCesion(m, e, rival.id, suyo.id), '');
  assert.strictEqual(e.dinero, antes - cuota);
  assert.ok(M.vender(m, e, suyo.id) && M.alCofre(e, suyo.id) && M.prestar(m, e, suyo.id).error && M.negociar(m, e, suyo.id, 'poco').error);
  const mio = e.plantilla[12];
  mio.edad = 19; mio.potencial = mio.media + 10;
  const media = mio.media, r = M.prestar(m, e, mio.id);
  assert.ok(!r.error && !e.plantilla.includes(mio) && r.destino.plantilla.includes(mio));
  assert.ok(M.pagarClausula(m, e, r.destino.id, mio.id));
  M.devolverCesiones(m, true);
  assert.ok(e.plantilla.includes(mio) && !e.plantilla.includes(suyo) && rival.plantilla.includes(suyo));
  assert.ok(mio.media > media && !mio.cedido);
  assert.strictEqual(rival.plantilla.length, n);
  // Con temporadas enteras nadie se queda perdido.
  M.prestar(m, e, mio.id);
  for (let i = 0; i < 80 && m.temporada === 1; i++) { e.listo = true; M.jugarJornada(m); }
  assert.strictEqual(m.temporada, 2);
  assert.ok(m.equipos.every(q => q.plantilla.every(b => !b.cedido)) && e.plantilla.some(b => b.id === mio.id));
});

test('traspasos: piden salir, eligen equipo y ese equipo se entera', () => {
  const m = M.nuevoMundo(112);
  const a = M.crearPerfil(m, 'Uno', '#000000', '').equipo, b = M.crearPerfil(m, 'Dos', '#111111', '').equipo;
  const j = a.plantilla[12];
  M.abrirTraspaso(m, j, a, b);
  assert.ok(b.correo.some(c => c.de === j.nombre));
  b.dinero = 1e7;
  assert.ok(M.ficharTraspaso(m, b, j.id, true).error);          // falta el permiso
  assert.ok(M.responderTraspaso(m, a, j.id, 'salir').texto);
  const caja = a.dinero, precio = M.valor(j);
  assert.ok(M.ficharTraspaso(m, b, j.id, true).texto);
  assert.ok(b.plantilla.includes(j) && !a.plantilla.includes(j) && !m.traspasos.length);
  assert.strictEqual(a.dinero, caja + precio);
  // A un club de la máquina se va en el acto, y uno suyo puede pedir venir.
  const rival = m.equipos.find(q => !q.humano && !q.extranjero), k = a.plantilla[11];
  M.abrirTraspaso(m, k, a, rival);
  M.responderTraspaso(m, a, k.id, 'salir');
  assert.ok(rival.plantilla.includes(k));
  M.abrirTraspaso(m, k, rival, a);
  a.dinero = 1e7;
  assert.ok(M.ficharTraspaso(m, a, k.id, true).texto && a.plantilla.includes(k));
  // Con las jornadas llegan peticiones solas y caducan.
  let propias = 0, llegadas = 0;
  for (let i = 0; i < 150; i++) {
    a.plantilla.forEach(x => { x.moral = 20; });
    m.jornada++; M.pedirTraspasos(m);
    propias += m.traspasos.filter(t => t.de === a.id).length; llegadas += m.traspasos.filter(t => t.a === a.id && !m.equipos[t.de].humano).length;
    assert.ok(m.traspasos.every(t => m.jornada + m.temporada * 100 - t.desde < 3));
  }
  assert.ok(propias && llegadas);
});

test('sobres: las probabilidades dependen de la temporada y la jornada', () => {
  const m = M.nuevoMundo(113), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const tirar = n => { const l = []; for (let i = 0; i < n; i++) { e.sobres = 1; e.porVer = []; l.push(...M.abrirSobre(m, e).cartas); } return l; };
  assert.ok(tirar(100).every(b => b.media >= 40 && b.media <= 70));
  m.temporada = 4; m.jornada = 10;
  const cartas = tirar(2000), parte = f => cartas.filter(f).length / cartas.length;
  assert.ok(Math.abs(parte(b => b.media <= 70) - 0.6) < 0.05, 'comunes ' + parte(b => b.media <= 70));
  const estrellas = parte(b => b.media >= 90);
  assert.ok(estrellas > 0.002 && estrellas < 0.025, 'estrellas ' + estrellas);
  e.suerte = 100;
  assert.ok(tirar(50).filter(b => b.media >= 75).length === 150);
});

test('reiniciar todo: mismas cuentas, liga y plantillas nuevas, 25M y cuatro sobres', () => {
  const m = M.nuevoMundo(114), a = M.crearPerfil(m, 'Uno', '#123456', '1234').equipo;
  const b = M.crearPerfil(m, 'Real Marisma 2', '#000000', '').equipo;
  M.empezarCon(a, '3-5-2');
  M.renombrarClub(m, 5, 'Mi Clásico');
  a.rival = 5; a.dinero = 900000; a.estadio.gradas = 3; a.objetos.lente = 2;
  for (let i = 0; i < 3; i++) { a.listo = b.listo = true; M.jugarJornada(m); }
  const n = M.reiniciarTodo(m, 7);
  const x = n.equipos[a.id], y = n.equipos[b.id];
  assert.deepStrictEqual([x.nombre, x.color, x.pin, x.formacion, x.dinero, x.sobres, x.estadio.gradas, x.objetos.lente, y.nombre],
    ['Uno', '#123456', '1234', '3-5-2', 25000, 4, 0, undefined, 'Real Marisma 2']);
  assert.strictEqual(n.jornada, 0);
  assert.strictEqual(n.equipos[x.rival].nombre, 'Mi Clásico');
  assert.strictEqual(n.equipos.filter(q => q.humano).length, 2);
  assert.strictEqual(M.once(x).length, 11);
});

test('con MCO, los MC van por detrás', () => {
  Object.entries(M.FORMACIONES).forEach(([k, f]) => f.filter(h => h.et === 'MCO').forEach(o =>
    f.filter(h => h.et === 'MC').forEach(c => assert.ok(c.y - o.y >= 10, k))));
});

test('al reiniciar se sabe la media que tenía cada cuenta', () => {
  const m = M.nuevoMundo(115), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ponerMedia(m, e, 90);
  assert.strictEqual(M.mediaPedida(e), 90);
  // Partidas de antes: se deduce de los de salida, sin contar lo que saliera en sobres.
  delete e.mediaPuesta;
  for (let i = 0; i < 3; i++) { M.abrirSobre(m, e); while (e.porVer.length) M.decidirCarta(m, e, true); }
  assert.ok(Math.abs(M.mediaPedida(e) - 90) <= 1, 'media ' + M.mediaPedida(e));
});

test('el banquillo se puede ordenar', () => {
  const m = M.nuevoMundo(116), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const banco = () => M.banquillo(e).map(b => b.id);
  const medias = () => M.banquillo(e).map(b => b.media);
  assert.deepStrictEqual(medias(), medias().sort((a, b) => b - a));
  const antes = banco(), once = e.titulares.slice();
  assert.ok(M.moverReserva(e, antes[3], antes[0]));
  assert.deepStrictEqual(banco(), [antes[3], antes[0], antes[1], antes[2], ...antes.slice(4)]);
  M.moverReserva(e, antes[3], antes[2]);
  assert.deepStrictEqual(banco(), antes);
  assert.deepStrictEqual(e.titulares, once);
});

test('los clubes de la máquina: uno para el título, el 4.º, el 8.º y dos para no descender', () => {
  const m = M.nuevoMundo(117);
  for (let i = 0; i < 15; i++) M.ponerMedia(m, M.crearPerfil(m, 'C' + i, '#000000', '').equipo, 80);
  assert.strictEqual(M.ajustarRivales(m), true);
  assert.strictEqual(M.ajustarRivales(m), false);                       // solo una vez por temporada
  const media = e => M.once(e).reduce((s, x) => s + x.b.media, 0) / 11;
  const ia = m.equipos.filter(e => !e.humano && e.meta).sort((a, b) => media(b) - media(a));
  assert.deepStrictEqual(ia.map(e => e.meta), ['el título', 'el 4.º puesto', 'el 8.º puesto', 'no descender', 'no descender']);
  assert.deepStrictEqual(ia.map(e => Math.round(media(e))), [86, 83, 81, 75, 74]);
  m.temporada++;
  assert.strictEqual(M.ajustarRivales(m), true);
});

test('cantera: se puede bajar a alguien, juegan y entrenan cada jornada y no se pierden al cambiar de temporada', () => {
  const m = M.nuevoMundo(118), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const titular = e.plantilla.find(b => b.id === e.titulares[3]), resto = e.titulares.filter(id => id !== titular.id);
  titular.edad = 24;
  assert.strictEqual(M.bajarACantera(m, e, titular.id), '');
  assert.ok(!e.plantilla.includes(titular) && e.cantera.includes(titular));
  assert.deepStrictEqual(e.titulares.filter((_, i) => i !== 3), resto);
  assert.strictEqual(M.once(e).length, 11);
  const joven = e.cantera[0], antes = joven.media;
  e.listo = true; M.jugarJornada(m);
  while (m.ronda) { e.listo = true; M.jugarJornada(m); }
  assert.strictEqual(titular.partidos, 1);
  assert.strictEqual(e.filial.goles.length, 2);
  while (m.temporada === 1) { e.listo = true; M.jugarJornada(m); }
  assert.ok(joven.media > antes, joven.media + ' ' + antes);
  assert.ok(e.cantera.includes(titular) && titular.edad === 25);
  assert.ok(e.cantera.length <= M.MAX_CANTERA);
  assert.strictEqual(M.subirJuvenil(m, e, titular.id), '');
  assert.ok(e.plantilla.includes(titular) && !titular.bajado);
});

test('del cofre a la cantera', () => {
  const m = M.nuevoMundo(119), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo, id = e.plantilla[12].id;
  M.alCofre(e, id);
  assert.strictEqual(M.cofreACantera(e, id), '');
  assert.ok(!e.cofre.some(b => b.id === id) && e.cantera.some(b => b.id === id && b.bajado));
  assert.ok(M.cofreACantera(e, id));
});

test('echar de la cantera', () => {
  const m = M.nuevoMundo(120), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo, id = e.cantera[1].id, plantilla = e.plantilla.length;
  assert.strictEqual(M.echarDeCantera(e, id), '');
  assert.ok(e.cantera.length === 2 && !e.cantera.some(b => b.id === id) && e.plantilla.length === plantilla);
  assert.ok(M.echarDeCantera(e, id));
});

test('tu once no se cambia solo: vender, guardar o ceder solo toca el puesto que queda libre', () => {
  const m = M.nuevoMundo(121), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  e.titulares.reverse();                                  // un once puesto a tu manera
  const igualMenos = (antes, i) => { assert.deepStrictEqual(e.titulares.filter((_, k) => k !== i), antes.filter((_, k) => k !== i)); assert.strictEqual(new Set(e.titulares).size, 11); };
  let antes = e.titulares.slice();
  M.vender(m, e, e.plantilla.find(b => !antes.includes(b.id)).id);
  assert.deepStrictEqual(e.titulares, antes);
  M.vender(m, e, antes[2]); igualMenos(antes, 2); assert.notStrictEqual(e.titulares[2], antes[2]);
  antes = e.titulares.slice(); M.alCofre(e, antes[5]); igualMenos(antes, 5);
  antes = e.titulares.slice(); assert.ok(!M.prestar(m, e, antes[7]).error); igualMenos(antes, 7);
  antes = e.titulares.slice();
  while (m.temporada === 1) { e.listo = true; M.jugarJornada(m); }
  const siguen = antes.map((id, i) => e.plantilla.some(b => b.id === id) ? i : -1).filter(i => i >= 0);
  siguen.forEach(i => assert.strictEqual(e.titulares[i], antes[i], 'puesto ' + i));
});

test('al cambiar a alguien salen primero los de ese puesto', () => {
  const m = M.nuevoMundo(122), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.huecos(e).forEach(h => {
    const l = M.paraPuesto(e.plantilla, h.puesto, h.et), grupos = l.map(b => b.puesto === h.puesto ? 0 : 1);
    l.forEach((b, i) => { if (!i) assert.strictEqual(b.puesto, h.puesto, h.et); });
    assert.deepStrictEqual(grupos, grupos.slice().sort(), h.et);
  });
});

test('estadísticas: partidos, goles y nota de cada jugador, que se conservan al cambiar de temporada', () => {
  const m = M.nuevoMundo(123), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo, ids = e.titulares.slice();
  e.listo = true; M.jugarJornada(m);
  const jugaron = e.plantilla.filter(b => M.estadisticas(b).pj === 1);
  assert.ok(jugaron.length >= 11 && jugaron.length <= 14, String(jugaron.length));
  jugaron.forEach(b => { const s = M.estadisticas(b); assert.ok(s.nota >= 0 && s.nota <= 10 && s.goles === b.goles, b.nombre); });
  while (m.temporada === 1) { e.listo = true; M.jugarJornada(m); }
  const alguno = e.plantilla.find(b => ids.includes(b.id) && b.hist);
  assert.ok(M.estadisticas(alguno).pj === 0 && M.estadisticas(alguno).total.pj > 1);
});

test('los cuadros de copa están sorteados desde el principio y son los que se juegan', () => {
  const m = M.nuevoMundo(124), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  assert.strictEqual(M.sortearCopas(m), true);
  assert.strictEqual(M.sortearCopas(m), false);
  assert.deepStrictEqual(m.copas.slice(0, 2).map(c => c.vivos.length), [32, 4]);
  assert.deepStrictEqual(m.copas.slice(2).map(c => [c.equipos.length, c.liga.length]), [[36, 8], [36, 8], [36, 6]]);
  assert.ok(m.copas[0].vivos.includes(e.id));
  const rey = m.copas[0].vivos.slice();
  while (!(m.ronda && m.ronda.copa === 'rey')) { e.listo = true; M.jugarJornada(m); }
  assert.deepStrictEqual(m.ronda.cruces.flat(), rey);
});

test('en los partidos simulados hay cambios, sin tocar tu once', () => {
  const m = M.nuevoMundo(125), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo, once = e.titulares.slice();
  const r = M.simularPartido(m, e, m.equipos.find(q => !q.humano));
  const mios = r.cambios.filter(c => c.equipo === e.id);
  assert.ok(mios.length >= 2 && mios.length <= 3);
  mios.forEach(c => assert.ok(once.includes(c.sale) && !once.includes(c.entra) && c.minuto >= 55));
  assert.deepStrictEqual(e.titulares, once);
  e.listo = true; M.jugarJornada(m);
  assert.ok(e.resumen.notas.length >= 13 && e.resumen.notas.some(n => n.min < 90));
  assert.ok(e.resumen.notas.every(n => n.nota >= 0 && n.nota <= 10));
  assert.deepStrictEqual(e.titulares, once);
});

test('los partidos ya jugados sin apuntar reciben nota, una sola vez', () => {
  const m = M.nuevoMundo(126), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  e.listo = true; M.jugarJornada(m);
  m.equipos.forEach(q => q.plantilla.forEach(b => { delete b.est; }));      // como una partida de antes,
  m.resultados.forEach(r => { delete r.cambios; });                          // que tampoco tenía cambios
  assert.strictEqual(M.ponerNotasAtrasadas(m), true);
  const con = e.plantilla.filter(b => M.estadisticas(b).pj === 1);
  assert.strictEqual(con.length, 11);
  assert.ok(con.every(b => M.estadisticas(b).nota !== null));
  assert.strictEqual(M.ponerNotasAtrasadas(m), false);
  delete m.notasAtrasadas; M.ponerNotasAtrasadas(m);                        // lo ya apuntado no se repite
  assert.ok(e.plantilla.every(b => M.estadisticas(b).pj <= 1));
});

test('Europa: 5 a Champions, 2 a Europa League y 1 a Conference, y los rivales bajan de nivel', () => {
  const m = M.nuevoMundo(127);
  const cuentas = ['A', 'B', 'C', 'D', 'E', 'F'].map(n => M.crearPerfil(m, n, '#000000', '').equipo);
  M.ajustarRivales(m);
  M.sortearCopas(m);
  const p = M.plazasEuropa(m), media = id => M.once(m.equipos[id]).reduce((s, x) => s + x.b.media, 0) / 11;
  assert.deepStrictEqual([p.champions.length, p.europa.length, p.conferencia.length], [5, 2, 1]);
  assert.strictEqual(p.champions.filter(id => !m.equipos[id].humano).length, 2);
  const todos = [...p.champions, ...p.europa, ...p.conferencia];
  assert.ok(cuentas.every(e => todos.includes(e.id)));
  const fuera = comp => { const l = m.copas.find(c => c.id === comp).equipos.filter(id => m.equipos[id].extranjero); return l.reduce((s, id) => s + media(id), 0) / l.length; };
  assert.ok(fuera('champions') > fuera('europa') && fuera('europa') > fuera('conferencia'));
  // Se puede elegir: el que entra cambia su sitio con el que sale.
  assert.strictEqual(M.ponerPlaza(m, 'conferencia', 0, cuentas[0].id), '');
  M.sortearCopas(m);
  assert.ok(m.copas.find(c => c.id === 'conferencia').equipos.includes(cuentas[0].id));
  const q = M.plazasEuropa(m);
  assert.strictEqual(new Set([...q.champions, ...q.europa, ...q.conferencia]).size, 8);
  // La temporada siguiente va por clasificación.
  while (m.temporada === 1) { m.equipos.forEach(e => { e.listo = true; }); M.jugarJornada(m); }
  M.sortearCopas(m);
  const r = M.plazasEuropa(m);
  assert.deepStrictEqual([...r.champions, ...r.europa, ...r.conferencia], m.ultimaTabla.slice(0, 8));
});

test('Europa: fase de liga, 8 a octavos, del 9.º al 24.º al play-off y un campeón', () => {
  const C = require('../src/main/assets/copas.js');
  const m = M.nuevoMundo(128), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ajustarRivales(m); M.sortearCopas(m);
  const champions = () => m.copas.find(c => c.id === 'champions');
  champions().liga.forEach(j => assert.strictEqual(new Set(j.flat()).size, 36));
  const rivales = champions().equipos.map(id => new Set(champions().liga.map(j => j.find(p => p.includes(id)).find(x => x !== id))));
  assert.ok(rivales.every(r => r.size === 8));
  const jugar = () => { e.listo = true; return M.jugarJornada(m); };
  while (champions().ronda < 8) jugar();
  const tabla = C.clasificacion(champions()).map(x => x.id), c = champions();
  assert.ok(C.clasificacion(c).every(x => x.pj === 8));
  assert.deepStrictEqual(c.directos, tabla.slice(0, 8));
  assert.deepStrictEqual(c.vivos.slice().sort((a, b) => a - b), tabla.slice(8, 24).sort((a, b) => a - b));
  while (champions().ronda < 9) jugar();
  assert.strictEqual(champions().vivos.length, 16);
  assert.ok(tabla.slice(0, 8).every(id => champions().vivos.includes(id)));
  while (champions().campeon === null) jugar();
  assert.strictEqual(champions().ronda, 13);
  assert.ok(m.jornada <= m.calendario.length);
});

test('Copa del Rey con la segunda, y Supercopa a elegir solo la primera temporada', () => {
  const C = require('../src/main/assets/copas.js');
  const m = M.nuevoMundo(129), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.sortearCopas(m);
  const rey = m.copas[0].vivos.map(id => m.equipos[id]);
  assert.strictEqual(rey.filter(q => q.segunda).length, C.SEGUNDA.length);
  assert.strictEqual(rey.filter(q => !q.extranjero).length, 20);
  const media = l => l.reduce((s, q) => s + M.fuerza(q).media, 0) / l.length;
  assert.ok(media(rey.filter(q => q.segunda)) < media(rey.filter(q => !q.extranjero)) - 10);
  const fuera = M.plazasSupercopa(m).includes(e.id) ? m.equipos.find(q => !q.extranjero && !M.plazasSupercopa(m).includes(q.id)).id : e.id;
  assert.strictEqual(M.ponerSupercopa(m, 2, fuera), '');
  M.sortearCopas(m);
  assert.ok(m.copas[1].vivos.includes(fuera));
  assert.strictEqual(new Set(m.copas[1].vivos).size, 4);
  while (m.temporada === 1) { e.listo = true; M.jugarJornada(m); }
  assert.notStrictEqual(M.ponerSupercopa(m, 0, e.id), '');
});

test('asistencias: cada una es de un compañero del goleador, y lo ya jugado se rellena una vez', () => {
  const m = M.nuevoMundo(130), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  for (let i = 0; i < 12; i++) { e.listo = true; M.jugarJornada(m); }
  const total = () => m.equipos.reduce((s, q) => s + q.plantilla.reduce((t, b) => t + (b.asis || 0), 0), 0);
  const goles = m.resultados.reduce((l, r) => l.concat(r.cronica), []).filter(g => g.id);
  assert.ok(goles.every(g => g.asist !== g.id && (!g.asist || m.equipos[g.equipo].plantilla.some(b => b.id === g.asist))));
  const con = goles.filter(g => g.asist).length / goles.length;
  assert.ok(con > 0.7 && con < 0.95, 'con asistencia: ' + con);
  assert.ok(M.asistentes(m).length === 10);
  // Como una partida de antes: sin asistencias apuntadas.
  m.resultados.forEach(r => r.cronica.forEach(g => { delete g.asist; delete g.nAsist; }));
  m.equipos.forEach(q => q.plantilla.forEach(b => { delete b.asis; }));
  delete m.asistencias;
  assert.strictEqual(M.ponerAsistenciasAtrasadas(m), true);
  const n = total();
  assert.ok(n > 0);
  assert.strictEqual(M.ponerAsistenciasAtrasadas(m), false);
  assert.strictEqual(total(), n);
  // En un partido a mano vale el pase que de verdad se dio.
  while (m.ronda) { e.listo = true; M.jugarJornada(m); }
  const [a, b] = M.once(e).slice(-2).map(x => x.b), antes = a.asis || 0;
  M.registrarPartido(m, e.id, [1, 0], [{ minuto: 10, lado: 0, id: b.id, autor: b.nombre, asist: a.id, nAsist: a.nombre }]);
  e.listo = true; M.jugarJornada(m);
  assert.strictEqual(a.asis, antes + 1);
});

test('las fotos de los objetos se leen de la hoja, y las cartas de sobre usan las medias de la referencia', async () => {
  const I = require('../src/main/assets/importar.js');
  const lista = Object.entries(M.OBJETOS).map(([k, o]) => [k, o.nombre]);
  const r = I.objetos([['nombre', 'efecto', 'enlace'], ['cinta elección', 'x', 'https://a.es/c.png'], ['Restos', 'x', ''], ['Nada', '', 'https://a.es/n.png']], lista);
  assert.deepStrictEqual(r, { pares: [['cinta', 'https://a.es/c.png']], sinEnlace: 1, desconocidos: ['Nada'] });
  const m = M.nuevoMundo(131), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  m.temporada = 3;
  const cartas = [];
  for (let i = 0; i < 1500; i++) { e.sobres = 1; e.porVer = []; cartas.push(...M.abrirSobre(m, e).cartas); }
  const moradas = cartas.filter(b => b.media >= 90);
  assert.ok(moradas.length > 0 && moradas.every(b => b.media <= 99), 'moradas: ' + moradas.length);
  assert.ok(cartas.every(b => b.media <= 99));
});

test('consumibles y megapiedras: se usan bien y solo hay una mega puesta', () => {
  const I = require('../src/main/assets/importar.js'), D = require('../src/main/assets/dex.js');
  const r = I.leer('nombre;tipo;mega;mega_valor\nGengar;Fuego;Mega Gengar;100\nBlastoise;Agua;Mega Blastoise;100', M.TIPOS);
  const a = I.aplicar(r.filas, [], {}, D.especies, {});
  D.propias(a.propias); D.ajustes(a.ajustes);
  const m = M.nuevoMundo(132), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  a.propias.forEach(x => M.anadirPropia(m, e, x.id));
  const [g, b] = a.propias.map(x => e.plantilla.find(y => y.especie === x.id));
  assert.strictEqual(M.nombreMega(g.especie, 0), 'Gengarita');
  assert.strictEqual(M.nombreMega(b.especie, 0), 'Blastoisita');
  // Las megapiedras se compran; las que llegaron gratis se retiran una vez.
  e.dinero = 1e6;
  const clave = x => M.claveMega(x.especie, 0);
  assert.notStrictEqual(M.equipar(e, g.id, clave(g)), '');
  assert.strictEqual(M.comprar(m, e, 'objeto', clave(g)), '');
  assert.strictEqual(e.dinero, 1e6 - M.PRECIO_MEGAPIEDRA);
  assert.strictEqual(M.equipar(e, g.id, clave(g)), '');
  e.objetos[clave(b)] = 1;
  m.megapiedras = true; delete m.megasDePago;
  assert.strictEqual(M.cobrarMegapiedras(m), true);
  assert.strictEqual(M.cobrarMegapiedras(m), false);
  assert.ok(!M.megaDe(g) && !e.objetos[clave(b)]);
  [g, b].forEach(x => { M.comprar(m, e, 'objeto', clave(x)); });
  const puestas = () => e.plantilla.filter(x => M.megaDe(x));
  M.equipar(e, g.id, clave(g)); M.equipar(e, b.id, clave(b));
  assert.deepStrictEqual(puestas(), [b]);
  assert.notStrictEqual(M.equipar(e, g.id, clave(b)), '');
  // Consumibles.
  e.dinero = 1e6;
  ['pocion', 'zidra', 'cristalz', 'piedraagua'].forEach(k => assert.strictEqual(M.comprar(m, e, 'medicina', k), ''));
  g.energia = 50; M.usarMedicina(e, g.id, 'pocion'); assert.strictEqual(g.energia, 75);
  assert.ok(M.usarMedicina(e, g.id, 'zidra').error);
  g.baja = { motivo: 'lesión', n: 2 }; M.usarMedicina(e, g.id, 'zidra'); assert.strictEqual(g.baja.n, 1);
  const antes = g.media; M.usarMedicina(e, g.id, 'cristalz'); assert.ok(g.media > antes);
  assert.ok(M.usarMedicina(e, g.id, 'piedraagua').error);
  // La Vidasfera quita la penalización por puesto.
  g.objeto = 'orbe';
  assert.strictEqual(M.mediaEn(g, 'POR'), g.media);
  D.propias([]); D.ajustes({});
});

test('Orbe Teracristal y regate', () => {
  const m = M.nuevoMundo(133), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const [a, b] = e.plantilla, tipo = Object.keys(M.TIPOS).find(t => !M.tiposDe(a).includes(t) && !M.tiposDe(b).includes(t));
  assert.notStrictEqual(M.darTera(e, a.id, tipo), '');
  e.dinero = 1e6;
  assert.strictEqual(M.comprar(m, e, 'tera', 'teraorbe'), '');
  assert.notStrictEqual(M.comprar(m, e, 'tera', 'teraorbe'), '');
  M.darTera(e, a.id, tipo);
  assert.ok(M.tiposDe(a).includes(tipo));
  M.darTera(e, b.id, tipo);
  assert.ok(!M.tiposDe(a).includes(tipo) && M.tiposDe(b).includes(tipo));
  const reg = M.atributos(a)[3];
  a.objeto = 'hierbamental';
  assert.ok(M.atributos(a)[3] > reg);
  const x = M.once(e)[5].b, antes = M.fuerza(e).ataque;
  x.objeto = 'amuleto';
  assert.ok(M.fuerza(e).ataque > antes);
  e.dinero = 1e6; M.comprar(m, e, 'medicina', 'zinc');
  const r = M.atributos(b)[3]; M.usarMedicina(e, b.id, 'zinc');
  assert.ok(M.atributos(b)[3] > r);
});

test('ofertas: llegan de vez en cuando, de clubes que necesitan al jugador y a un precio razonable', () => {
  const m = M.nuevoMundo(134);
  const cuentas = ['A', 'B', 'C', 'D', 'E', 'F'].map(n => M.crearPerfil(m, n, '#000000', '').equipo);
  M.ajustarRivales(m); M.sortearCopas(m);
  const vistas = [], origenes = new Set();
  for (let i = 0; i < 300; i++) {
    m.jornada = i % 30; m.temporada = 1 + Math.floor(i / 30);
    M.llegarOfertas(m);
    m.ofertas.filter(o => !vistas.includes(o)).forEach(o => {
      vistas.push(o); origenes.add(o.origen);
      const b = m.equipos[o.de].plantilla.find(x => x.id === o.id), q = m.equipos[o.a];
      assert.ok(!q.humano && !q.segunda);
      assert.ok(o.precio >= M.valor(b) * 0.88 && o.precio <= Math.max(300, M.valor(b) * 1.42), o.precio / M.valor(b));
      assert.ok(M.once(q).some(x => x.puesto === b.puesto && x.b.media < b.media));
    });
    assert.ok(cuentas.every(e => m.ofertas.filter(o => o.de === e.id).length <= 1));
  }
  const porCuenta = vistas.length / cuentas.length / 300;
  assert.ok(porCuenta > 0.03 && porCuenta < 0.11, 'ofertas por cuenta y jornada: ' + porCuenta);
  assert.strictEqual(origenes.size, 3);
  while (!m.ofertas.length) M.llegarOfertas(m);
  const o = m.ofertas[0], e = m.equipos[o.de], q = m.equipos[o.a], antes = e.dinero, b = e.plantilla.find(x => x.id === o.id);
  assert.ok(!M.responderOferta(m, e, o.id, 'vender').error);
  assert.strictEqual(e.dinero, antes + o.precio);
  assert.ok(q.plantilla.includes(b) && !e.plantilla.includes(b));
  assert.strictEqual(M.once(e).length, 11);
  assert.ok(M.responderOferta(m, e, o.id, 'no').error);
});

test('cofre: se puede vender y ceder sin sacar a nadie', () => {
  const m = M.nuevoMundo(135), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const [a, b] = e.plantilla.filter(x => !e.titulares.includes(x.id));
  assert.strictEqual(M.alCofre(e, a.id), ''); assert.strictEqual(M.alCofre(e, b.id), '');
  const n = e.plantilla.length, dinero = e.dinero;
  assert.ok(!M.vender(m, e, a.id));
  assert.strictEqual(e.dinero, dinero + M.venta(a));
  assert.ok(!e.cofre.includes(a) && e.plantilla.length === n);
  const r = M.prestar(m, e, b.id);
  assert.ok(!r.error, r.error);
  assert.ok(r.destino.plantilla.includes(b) && !e.cofre.includes(b));
  M.devolverCesiones(m, true);
  assert.ok(e.cofre.includes(b) && !e.plantilla.includes(b) && !b.cedido);
});

test('bajas: cada partido descuenta uno, desde el primero que se pierde', () => {
  const m = M.nuevoMundo(136), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const vistas = new Map();
  let comprobadas = 0;
  for (let i = 0; i < 120 && comprobadas < 5; i++) {
    const antes = new Map(e.plantilla.filter(b => b.baja).map(b => [b, b.baja.n]));
    e.listo = true;
    const jornada = m.jornada, temporada = m.temporada;
    if (!M.jugarJornada(m) || (m.jornada === jornada && m.temporada === temporada && !m.resultados.length)) continue;
    antes.forEach((n, b) => {
      if (!e.plantilla.includes(b) || m.temporada !== temporada || m.jornada === jornada) return;
      assert.strictEqual(b.baja ? b.baja.n : 0, n - 1);
      comprobadas++;
    });
  }
  assert.ok(comprobadas >= 3, 'bajas comprobadas: ' + comprobadas);
});

test('la media del equipo es la de las cartas del once', () => {
  const m = M.nuevoMundo(137), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const cartas = () => Math.round(M.once(e).reduce((s, x) => s + M.mediaEn(x.b, x.puesto, x.et), 0) / 11);
  assert.strictEqual(M.fuerza(e).media, cartas());
  const ataque = M.fuerza(e).ataque;
  e.plantilla.forEach(b => { b.energia = 20; b.moral = 10; });
  assert.strictEqual(M.fuerza(e).media, cartas());
  assert.ok(M.fuerza(e).ataque < ataque);
});

test('con la plantilla llena, el fichaje va al cofre', () => {
  const m = M.nuevoMundo(138), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  assert.strictEqual(M.MAX_PLANTILLA, 26); assert.strictEqual(M.MAX_CANTERA, 15);
  e.dinero = 1e9;
  while (e.plantilla.length < 26) e.plantilla.push(Object.assign({}, e.plantilla[12], { id: ++m.ultimoId }));
  const b = e.mercado[0];
  assert.strictEqual(M.fichar(m, e, b.id), '');
  assert.ok(e.cofre.includes(b) && e.plantilla.length === 26);
  const rival = M.nacionales(m).find(q => !q.humano), c = rival.plantilla[0];
  assert.strictEqual(M.pagarClausula(m, e, rival.id, c.id), '');
  assert.ok(e.cofre.includes(c) && e.plantilla.length === 26);
});

test('el lateral está en su sitio sea defensa o medio', () => {
  const m = M.nuevoMundo(139), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo, b = e.plantilla[3];
  for (const puesto of ['DEF', 'MED']) {
    Object.assign(b, { puesto, rol: 'LI', objeto: '' });
    assert.strictEqual(M.castigo(b, 'DEF', 'LI'), 0);
    assert.strictEqual(M.castigo(b, 'MED', 'LI'), 0);
    assert.strictEqual(M.castigo(b, 'DEF', 'LD'), 3);
    assert.strictEqual(M.paraPuesto([b], 'MED', 'LI')[0], b);
  }
  assert.ok(M.castigo(b, 'MED', 'MC') > 0);
});

test('el caramelo sube la media aunque pase el límite de la criatura', () => {
  const D = require('../src/main/assets/dex.js');
  const m = M.nuevoMundo(140), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo, b = e.plantilla[2];
  D.ajustes({ [b.especie]: { min: 40, max: b.media } });
  const antes = b.media;
  e.dinero = 1e6; b.variocolor = false;
  M.comprar(m, e, 'medicina', 'caramelo'); M.comprar(m, e, 'medicina', 'caramelo');
  M.usarMedicina(e, b.id, 'caramelo');
  assert.strictEqual(b.media, antes + 1);
  e.listo = true; M.jugarJornada(m);
  assert.ok(b.media >= antes - 5 && b.dulces === 1);
  // El que se gastó antes y no sumó.
  b.media = antes; delete b.dulces; b.forma = 0; delete m.caramelos;
  assert.strictEqual(M.devolverCaramelos(m), true);
  assert.strictEqual(b.media, antes + 1);
  assert.strictEqual(M.devolverCaramelos(m), false);
  D.ajustes({});
});

test('simular: al momento, y la jornada no se repite hasta que jueguen todas las cuentas', () => {
  const m = M.nuevoMundo(141);
  const cuentas = ['A', 'B', 'C'].map(n => M.crearPerfil(m, n, '#000000', '').equipo);
  let vistos = 0;
  for (let i = 0; i < 25; i++) {
    const clave = () => m.temporada + ':' + m.jornada + ':' + m.reloj;
    const antes = clave();
    M.sortearCopas(m);
    const juegan = cuentas.filter(e => M.enTurno(m, e.id));
    juegan.forEach(e => {
      if (M.partidoJugado(m, e.id)) return;
      const rival = m.equipos[M.rivalDe(m, e.id).rival], r = M.simularMio(m, e.id);
      if (rival.humano && !rival.listo) assert.strictEqual(r, null);
      else {
        assert.ok(r && M.partidoJugado(m, e.id) === r);
        assert.strictEqual(M.simularMio(m, e.id), null);          // no se repite
        // Notas, dinero y resumen, al momento.
        assert.ok(e.resumen && e.resumen.notas.length >= 11 && e.resumen.movimientos.length && r.relato);
        vistos++;
      }
    });
    assert.strictEqual(clave(), antes);
    assert.ok(M.todosListos(m));
    assert.ok(M.jugarJornada(m));
  }
  assert.ok(vistos > 20);
  const maquina = M.nacionales(m).filter(q => !q.humano);
  assert.ok(maquina.some(q => q.plantilla.some(b => b.energia < 90)));
  let lesiones = 0;
  for (let i = 0; i < 20; i++) { cuentas.forEach(e => { e.listo = true; }); M.jugarJornada(m); lesiones += maquina.filter(q => q.plantilla.some(b => b.baja)).length; }
  assert.ok(lesiones > 0);
});

test('cada partido se anota una sola vez, y en copa el título se da al momento', () => {
  const m = M.nuevoMundo(142), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  let copas = 0;
  for (let i = 0; i < 60 && m.temporada === 1; i++) {
    M.sortearCopas(m);
    const juega = M.enTurno(m, e.id), copa = m.ronda, pj = () => e.plantilla.reduce((s, b) => s + (b.est ? b.est.pj : 0), 0), antes = pj();
    if (!juega) { e.listo = true; assert.ok(M.jugarJornada(m)); continue; }
    const r = M.simularMio(m, e.id);
    assert.ok(r && e.resumen && r.asentado);
    if (copa) { copas++; assert.ok(r.copa && (r.liga || r.pasa !== undefined)); }
    const anotados = pj();
    assert.ok(anotados > antes);
    M.jugarJornada(m);
    if (m.temporada === 1) assert.strictEqual(pj(), anotados);
  }
  assert.ok(copas > 0);
});

test('estadísticas por competición, tarjetas, y descanso completo para quien no juega', () => {
  const m = M.nuevoMundo(143), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  let descansos = 0;
  for (let i = 0; i < 40 && m.temporada === 1; i++) {
    M.sortearCopas(m);
    if (!M.enTurno(m, e.id)) {
      e.plantilla.forEach(b => { b.energia = 20; });
      e.plantilla[0].baja = { motivo: 'lesión', n: 3 };
      e.plantilla[1].baja = { motivo: 'sanción', n: 1 };
      e.listo = true; M.jugarJornada(m); descansos++;
      assert.ok(e.plantilla.every(b => b.energia === 58 + e.estadio.instalaciones * 2));
      assert.strictEqual(e.plantilla[0].baja.n, 2);
      assert.strictEqual(e.plantilla[1].baja.n, 1);
      delete e.plantilla[0].baja; delete e.plantilla[1].baja;
    } else { e.listo = true; M.jugarJornada(m); }
  }
  assert.ok(descansos > 0);
  if (m.temporada !== 1) return;
  const b = M.lideres(m, 'liga', 'pj', 1)[0].b;
  assert.ok(M.datosDe(b, 'liga').pj > 0 && M.datosDe(b, 'todo').pj >= M.datosDe(b, 'liga').pj);
  assert.ok(M.lideres(m, 'todo', 'am').length && M.lideres(m, 'champions', 'goles').length && M.lideres(m, 'liga', 'enc').length);
});

test('un partido jugado sin anotar (versión anterior) se anota una sola vez', () => {
  const m = M.nuevoMundo(144), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.crearPerfil(m, 'Dos', '#ffffff', '');
  e.listo = true; M.jugarJornada(m);
  m.equipos.forEach(q => { q.listo = false; });
  M.sortearCopas(m);
  const rival = M.rivalDe(m, e.id).rival;
  const viejo = { dif: 0, marcador: 'viejo', rival: '', movimientos: [], total: 0, notas: [] };
  e.resumen = viejo; e.listo = true;
  (m.jugados = []).push({ local: e.id, visitante: rival, goles: [2, 0], cronica: [], cambios: [], onces: {} });
  const dinero = e.dinero;
  assert.strictEqual(M.asentarPendientes(m), true);
  assert.ok(e.resumen !== viejo && e.resumen.marcador === '2 - 0' && e.dinero !== dinero && m.jugados[0].relato);
  assert.strictEqual(M.asentarPendientes(m), false);
});

test('al jugar se actualiza solo lo de los dos equipos del partido, y el cierre no lo repite', () => {
  const m = M.nuevoMundo(145);
  const cuentas = ['A', 'B', 'C', 'D'].map(n => M.crearPerfil(m, n, '#000000', '').equipo);
  M.sortearCopas(m);
  while (m.ronda) { cuentas.forEach(e => { e.listo = true; }); M.jugarJornada(m); M.sortearCopas(m); }
  const e = cuentas[0], rival = M.rivalDe(m, e.id).rival, otra = cuentas.find(q => q !== e && q.id !== rival);
  if (m.equipos[rival].humano) m.equipos[rival].listo = true;
  const ids = q => q.mercado.map(b => b.id).join(), mio = ids(e), suyo = ids(otra), dinero = otra.dinero;
  assert.ok(M.simularMio(m, e.id));
  assert.ok(ids(e) !== mio && M.clasificacion(m).find(f => f.id === e.id).pj === m.jornada + 1);
  assert.strictEqual(ids(otra), suyo);
  assert.strictEqual(otra.dinero, dinero);
  assert.strictEqual(M.clasificacion(m).find(f => f.id === otra.id).pj, m.jornada);
  const despues = ids(e);
  cuentas.forEach(q => { q.listo = true; });
  assert.ok(M.jugarJornada(m));
  assert.strictEqual(ids(e), despues);
});

test('roles pactados: el ego manda lo que piden, aceptar lo pedido es seguro y negarse puede acabar en traspaso', () => {
  const m = M.nuevoMundo(146), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const egos = new Set(m.equipos.flatMap(q => q.plantilla.map(M.egoDe)));
  assert.strictEqual(egos.size, 5);
  const b = e.plantilla.slice().sort((x, y) => y.media - x.media)[0], pide = M.exigencia(e, b).papel;
  assert.strictEqual(M.ganasDeRol(e, b, pide), 1);
  assert.strictEqual(M.ganasDeRol(e, b, 'estrella'), 1);
  assert.ok(M.ganasDeRol(e, b, 'suplente') < M.ganasDeRol(e, b, 'suplente', true));
  assert.ok(M.negociarRol(m, e, b.id, pide).acepta && b.papel === pide);
  assert.ok(M.negociarRol(m, e, b.id, pide).error);
  const ego = e.plantilla.find(x => M.egoDe(x) >= 4 && x !== b) || (b.id && M.egoDe(b) >= 4 ? b : null);
  if (ego) {
    let traspaso = false;
    for (let i = 0; i < 80 && !traspaso; i++) { m.jornada += 3; ego.moral = 20; M.negociarRol(m, e, ego.id, 'suplente'); traspaso = (m.traspasos || []).some(x => x.id === ego.id); }
    assert.ok(traspaso);
  }
  for (let i = 0; i < 60 && !e.exige; i++) { m.jornada++; M.pedirRol(m, e); }
  assert.ok(e.exige);
});

test('todos acaban con rol aunque no cedan, y cada cuenta recibe sus sucesos en partidos distintos', () => {
  const m = M.nuevoMundo(147);
  const cuentas = ['A', 'B', 'C', 'D', 'E', 'F'].map(n => M.crearPerfil(m, n, '#000000', '').equipo);
  const e = cuentas[0];
  e.plantilla.forEach(b => assert.ok(!M.negociarRol(m, e, b.id, 'suplente').error && b.papel));
  assert.ok(e.plantilla.every(b => b.papel === 'suplente' || b.papel === M.exigencia(e, b).papel));
  for (let i = 0; i < 6; i++) { M.sortearCopas(m); cuentas.forEach(q => { q.listo = true; q.escenas = []; }); M.jugarJornada(m); }
  ['flechazo', 'visita', 'clausulas', 'nota'].forEach(id => {
    const cuando = cuentas.map(q => q.plan[id]).filter(x => x !== undefined);
    assert.strictEqual(new Set(cuando).size, cuando.length, id);
  });
});
