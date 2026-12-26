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
  assert.strictEqual(r.ajustes[a.id].a, b.id);
  assert.strictEqual(r.avisos.length, 2);                 // falta rayazo.png y sobra una imagen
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
  assert.deepStrictEqual(r.ajustes[serie.id], { tipo: 'fuego', min: 90, max: 92 });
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

test('tipos dobles y varias evoluciones: se usa la primera', () => {
  const { filas, errores } = I.leer('nombre;tipo;evoluciona_a\nAaa;Planta/Veneno;Nada,Bbb\nBbb;Agua;', M.TIPOS);
  assert.deepStrictEqual(errores, []);
  const r = I.aplicar(filas, [], {}, D.especies, {});
  assert.strictEqual(r.propias[0].tipo, 'hoja');
  assert.strictEqual(r.ajustes[r.propias[0].id].a, r.propias[1].id);
});
