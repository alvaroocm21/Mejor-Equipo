const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const M = require('../src/main/assets/engine.js');
const D = require('../src/main/assets/dex.js');
const I = require('../src/main/assets/importar.js');

test('importa el CSV de ejemplo, con imágenes y evolución', () => {
  const { filas, errores } = I.leer(fs.readFileSync(__dirname + '/../ejemplo-criaturas.csv', 'utf8'), M.TIPOS);
  assert.deepStrictEqual(errores, []);
  const r = I.aplicar(filas, [], {}, D.especies, { rayito: 'data:x', murallon: 'data:y', sobra: 'data:z' });
  assert.strictEqual(r.nuevas, 5);
  const [a, b, c] = r.propias;
  assert.deepStrictEqual([a.tipo, a.base, a.img, c.img], ['rayo', 70, 'data:x', 'data:y']);
  assert.strictEqual(r.avisos.length, 3);
  assert.ok(Object.values(r.ajustes).every(x => !x.a));                 // falta rayazo.png y sobra una imagen
  const otra = I.aplicar(filas, r.propias, r.ajustes, D.especies, {});
  assert.strictEqual(otra.nuevas, 0);
  assert.strictEqual(otra.propias.length, 5);
});

test('errores claros y cambios a criaturas de serie', () => {
  const serie = D.especies.find(e => !e.propia);
  const { filas, errores } = I.leer(`Nombre,Tipo,Minima,Maxima\n"${serie.nombre}",Fuego,90,92\nMalo,Chocolate,1,2\nPeor,Agua,90,80\n,Agua,50,60`, M.TIPOS);
  assert.strictEqual(filas.length, 1);
  assert.strictEqual(errores.length, 3);
  const r = I.aplicar(filas, [], {}, D.especies, {});
  assert.deepStrictEqual(r.ajustes[serie.id], { tipo: 'fuego', tipo2: null, min: 90, max: 92 });
  assert.strictEqual(I.leer('a;b\n1;2', M.TIPOS).errores.length, 1);
});

test('el equipo nuevo recibe cada criatura propia una sola vez', () => {
  const { filas } = I.leer(fs.readFileSync(__dirname + '/../ejemplo-criaturas.csv', 'utf8'), M.TIPOS);
  const r = I.aplicar(filas, [], {}, D.especies, {});
  D.propias(r.propias);
  D.ajustes(r.ajustes);
  const m = M.nuevoMundo(50);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ficharPropias(m, e, r.propias.map(p => p.id));
  r.propias.forEach(p => assert.strictEqual(e.plantilla.filter(b => b.especie === p.id).length, 1, p.nombre));
  assert.ok(e.plantilla.length <= 22 && M.once(e).length === 11);
  D.propias([]);
  D.ajustes({});
});

test('la imagen puede ser un enlace https, y se rechaza lo que no lo sea', () => {
  const { filas } = I.leer('nombre;tipo;imagen\nUno;Agua;https://ejemplo.com/uno.png\nDos;Agua;http://ejemplo.com/dos.png', M.TIPOS);
  const r = I.aplicar(filas, [], {}, D.especies, {});
  assert.deepStrictEqual(r.propias.map(p => p.img), ['https://ejemplo.com/uno.png', '']);
  assert.strictEqual(r.avisos.length, 1);
  assert.strictEqual(D.imagenValida('https://a.com/x.png" onerror="alert(1)'), '');
  assert.strictEqual(D.imagenValida('javascript:alert(1)'), '');
});

test('tipos dobles', () => {
  const { filas, errores } = I.leer('nombre;tipo\nAaa;Planta/Veneno\nBbb;Agua\nCcc;Agua/Chocolate', M.TIPOS);
  assert.strictEqual(errores.length, 1);
  const r = I.aplicar(filas, [], {}, D.especies, {});
  assert.deepStrictEqual(r.propias.map(p => [p.tipo, p.tipo2]), [['hoja', 'veneno'], ['agua', '']]);
});

test('solo mis criaturas: las del juego desaparecen de toda la partida', () => {
  const tipos = Object.values(M.TIPOS).map(t => t.nombre);
  const csv = 'nombre;tipo\n' + Array.from({ length: 40 }, (_, i) => `Mia${i};${tipos[i % 18]}/${tipos[(i + 5) % 18]}`).join('\n');
  const r = I.aplicar(I.leer(csv, M.TIPOS).filas, [], {}, D.especies, {});
  const m = M.nuevoMundo(70);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  D.propias(r.propias);
  D.ajustes(Object.assign({ solo: { on: 1 } }, r.ajustes));
  assert.ok(M.soloPropias(m) > 100);
  const todos = () => m.equipos.flatMap(q => q.plantilla.concat(q.cantera || []));
  assert.ok(todos().every(b => D.especie(b.especie).propia && b.tipo2));
  M.ficharPropias(m, e, r.propias.map(p => p.id));
  for (let i = 0; i < 6; i++) { e.listo = true; e.sobres = 1; M.abrirSobre(m, e); M.jugarJornada(m); }
  assert.ok(todos().concat(e.porVer).every(b => D.especie(b.especie).propia));
  assert.ok(M.once(M.nuevoMundo(71).equipos[0]).every(x => D.especie(x.b.especie).propia));
  D.propias([]);
  D.ajustes({});
});

test('megaevoluciones del archivo: se activan solas, solo en quien la tiene', () => {
  const J = require('../src/main/assets/juego.js');
  const { filas, errores } = I.leer(fs.readFileSync(__dirname + '/../ejemplo-criaturas.csv', 'utf8'), M.TIPOS);
  assert.deepStrictEqual(errores, []);
  const r = I.aplicar(filas, [], {}, D.especies, { mega: 'data:mega' });
  D.propias(r.propias);
  D.ajustes(r.ajustes);
  const [rayito, rayazo] = r.propias;
  assert.deepStrictEqual(D.especie(rayazo.id).mega, { nombre: 'Mega Rayazo', tipo: 'rayo', tipo2: 'dragon', img: 'data:mega' });
  assert.strictEqual(D.especie(rayito.id).mega, null);
  const m = M.nuevoMundo(80);
  const e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  M.ficharPropias(m, e, [rayito.id, rayazo.id]);
  e.titulares[1] = e.plantilla.find(b => b.especie === rayito.id).id;
  e.titulares[2] = e.plantilla.find(b => b.especie === rayazo.id).id;
  const otro = e.plantilla.find(b => b.especie === rayazo.id);
  assert.strictEqual(M.megaDe(otro), null);                              // sin la piedra no hay mega
  e.objetos[M.claveMega(rayazo.id, 0)] = 1;
  assert.strictEqual(M.equipar(e, otro.id, M.claveMega(rayazo.id, 0)), '');
  const s = J.crear(m, e.id, (e.id + 1) % 10);
  const de = id => s.jugadores.find(p => !p.lado && p.bicho.especie === id);
  const p = de(rayazo.id);
  assert.deepStrictEqual([p.mega, p.bicho.nombre, p.bicho.tipo2, p.bicho.imgMega], [true, 'Mega Rayazo', 'dragon', 'data:mega']);
  assert.ok(!de(rayito.id).mega);
  assert.strictEqual(e.plantilla.find(b => b.especie === rayazo.id).nombre, 'Rayazo');
  assert.ok(!s.poder(p.n, 'mega'));
  const con = M.fuerza(e).ataque;
  D.ajustes({});
  D.propias(r.propias.map(x => Object.assign({}, x, { mega: null })));
  assert.ok(con > M.fuerza(e).ataque);
  D.propias([]);
  D.ajustes({});
});

test('varias megas en una fila', () => {
  const M = require('../src/main/assets/engine.js'), I = require('../src/main/assets/importar.js'), D = require('../src/main/assets/dex.js');
  const r = I.leer('nombre;tipo;mega;mega_tipo;mega_imagen\nDoble;Fuego;Doble X,Doble Y;Fuego/Dragón,Fuego;https://a.es/x.png,https://a.es/y.png', M.TIPOS);
  assert.deepStrictEqual(r.errores, []);
  const a = I.aplicar(r.filas, [], {}, [], {});
  D.propias(a.propias); D.ajustes(a.ajustes);
  const b = { especie: a.propias[0].id };
  b.objeto = M.claveMega(b.especie, 0);
  assert.deepStrictEqual(M.megasDe(b).map(f => f.nombre), ['Doble X', 'Doble Y']);
  assert.strictEqual(M.megaDe(b).tipo2, 'dragon');
  b.objeto = M.claveMega(b.especie, 1);
  assert.strictEqual(M.megaDe(b).img, 'https://a.es/y.png');
  D.propias([]); D.ajustes({});
});

test('medias hasta 150 y media propia de la mega', () => {
  const M = require('../src/main/assets/engine.js'), I = require('../src/main/assets/importar.js'), D = require('../src/main/assets/dex.js'), J = require('../src/main/assets/juego.js');
  const r = I.leer('nombre;tipo;min;max;mega;mega_valor\nFuerte;Fuego;110;121;Fuerte X;140\nFlojo;Agua;0;15;;', M.TIPOS);
  assert.deepStrictEqual(r.errores, []);
  const a = I.aplicar(r.filas, [], {}, D.especies, {});
  D.propias(a.propias); D.ajustes(a.ajustes);
  const m = M.nuevoMundo(93), e = M.crearPerfil(m, 'Uno', '#000000', '').equipo;
  const [fuerte, flojo] = a.propias;
  M.anadirPropia(m, e, fuerte.id); M.anadirPropia(m, e, flojo.id);
  const f = e.plantilla.find(b => b.especie === fuerte.id), g = e.plantilla.find(b => b.especie === flojo.id);
  assert.ok(f.media >= 110 && f.media <= 121, 'media ' + f.media);
  assert.ok(g.media >= 1 && g.media <= 15, 'media ' + g.media);
  M.cambiarForma(f, 5);
  assert.ok(f.media <= 121 && f.media >= 110);
  e.titulares[1] = f.id;
  f.objeto = M.claveMega(fuerte.id, 0);
  const s = J.crear(m, e.id, (e.id + 1) % 10);
  const p = s.jugadores.find(x => !x.lado && x.bicho.especie === fuerte.id);
  assert.strictEqual(p.bicho.media, 140);
  assert.ok(p.atq > 100 || p.def > 100);
  assert.ok(f.media <= 121);
  D.propias([]); D.ajustes({});
});

test('evoluciones del archivo: con varias, a cada jugador le toca una al azar', () => {
  const { filas } = I.leer('nombre;tipo;minima;maxima;evoluciona_a\nZorro;Normal;50;60;Aqua,Rayo,Pyro\nAqua;Agua;70;80;\nRayo;Eléctrico;70;80;\nPyro;Fuego;70;80;', M.TIPOS);
  const r = I.aplicar(filas, [], {}, D.especies, {});
  D.propias(r.propias);
  D.ajustes(r.ajustes);
  const [zorro, ...hijas] = r.propias.map(p => D.especie(p.id));
  assert.deepStrictEqual(zorro.ramas, hijas.map(h => h.id));
  hijas.forEach(h => assert.strictEqual(h.de, zorro.id, h.nombre));
  const m = M.nuevoMundo(51), salen = new Set();
  for (let i = 0; i < 80; i++) {
    const b = M.crearBicho(m, 'DEL', 55);
    Object.assign(b, { especie: zorro.id, media: 68, potencial: 90, forma: 0 });
    assert.ok(M.evolucionar(b));
    salen.add(b.especie);
  }
  assert.deepStrictEqual([...salen].sort(), hijas.map(h => h.id).sort());
  D.propias([]);
  D.ajustes({});
});
