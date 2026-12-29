/* La colección: familias de criaturas propias, generadas siempre igual a partir de una semilla fija. */
(function (root) {
  'use strict';
  const PREFIJOS = {
    fuego: ['Bras', 'Igni', 'Tiz', 'Fog', 'Mag', 'Chisp', 'Lum', 'Pir', 'Ardi', 'Carbo', 'Candel', 'Volca', 'Cendr', 'Flam'],
    hoja: ['Brot', 'Lian', 'Musg', 'Flor', 'Zarz', 'Hiedr', 'Pétal', 'Ceib', 'Sauc', 'Trébol', 'Cact', 'Semill', 'Fronda', 'Mimbr'],
    agua: ['Got', 'Mar', 'Burbu', 'Coral', 'Ond', 'Perl', 'Rí', 'Alg', 'Fonta', 'Nautil', 'Salpic', 'Laguna', 'Espum', 'Cala'],
    rayo: ['Volt', 'Zig', 'Centell', 'Ampli', 'Fulg', 'Trueni', 'Elec', 'Destell', 'Zumb', 'Relamp', 'Chasqu', 'Neón', 'Tesl', 'Pila'],
    viento: ['Bris', 'Pluma', 'Céfir', 'Nub', 'Silb', 'Ventol', 'Aler', 'Cierz', 'Torbell', 'Vuel', 'Soplo', 'Gaviot', 'Niebl', 'Alis'],
    roca: ['Guij', 'Peñ', 'Grav', 'Cuarz', 'Basalt', 'Risc', 'Terr', 'Canto', 'Pedr', 'Arcill', 'Granit', 'Menhir', 'Lasc', 'Duna']
  };
  const FINALES = [['ín', 'ito', 'ubi', 'ki', 'eto', 'uli', 'pí', 'iti'], ['ón', 'ardo', 'ix', 'urno', 'elo', 'aro', 'uto', 'ena'], ['azo', 'zar', 'odonte', 'aurio', 'ante', 'oloso', 'úrax', 'imán']];
  const LEYENDAS = { fuego: ['Solarión', 'Ignaterra'], hoja: ['Arbóreo', 'Selvaluna'], agua: ['Abisalto', 'Mareón'],
    rayo: ['Keraunos', 'Fulminex'], viento: ['Huracán Rex', 'Celestrix'], roca: ['Titanlito', 'Orogénia'] };
  const RAREZAS = ['Común', 'Rara', 'Épica', 'Leyenda'];
  let s = 2027;
  const al = n => { s = (s * 48271) % 2147483647; return s % n; };
  const especies = [], usados = new Set();
  const nombrar = (tipo, etapa) => {
    for (;;) {
      const n = PREFIJOS[tipo][al(PREFIJOS[tipo].length)] + FINALES[etapa][al(8)];
      if (!usados.has(n)) { usados.add(n); return n; }
    }
  };
  // Las familias de cada grupo se reparten entre tres tipos (los ids y los nombres no cambian).
  const REPARTO = { fuego: ['fuego', 'dragon', 'luz'], hoja: ['hoja', 'insecto', 'veneno'], agua: ['agua', 'hielo', 'mente'],
    rayo: ['rayo', 'metal', 'sonido'], viento: ['viento', 'espectro', 'sombra'], roca: ['roca', 'tierra', 'fuerza'] };
  Object.keys(PREFIJOS).forEach(tipo => {
    // Por tipo: 14 familias de tres etapas, 10 de dos y 6 solitarias, más dos leyendas.
    const planes = [...Array(14).fill(3), ...Array(10).fill(2), ...Array(6).fill(1)];
    planes.forEach((largo, f) => {
      const forma = al(6), rasgos = al(100000), rareza = f % 7 === 0 ? 2 : f % 3 === 0 ? 1 : 0;
      const puesto = ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL', 'DEL'][al(7)];
      let previa = null;
      for (let e = 0; e < largo; e++) {
        const base = (largo === 1 ? 66 : largo === 2 ? [54, 70][e] : [48, 62, 76][e]) + rareza * 3 + al(5) - 2;
        const esp = { id: especies.length + 1, tipo: REPARTO[tipo][f % 3], tipo0: tipo, forma, rasgos, etapa: e, etapas: largo, rareza, puesto, base,
          nombre: nombrar(tipo, largo === 1 ? 1 : e), de: previa ? previa.id : 0, a: 0 };
        if (previa) previa.a = esp.id;
        especies.push(esp);
        previa = esp;
      }
    });
    LEYENDAS[tipo].forEach((nombre, i) => especies.push({ id: especies.length + 1, tipo, tipo0: tipo, forma: i * 2 + 1, rasgos: al(100000), etapa: 2,
      etapas: 1, rareza: 3, puesto: i ? 'DEL' : 'MED', base: 91 + al(5), nombre, de: 0, a: 0 }));
  });
  /* Las criaturas de Tuxemon van detrás (ids 421 en adelante) y son las que salen casi siempre. */
  const TUX = typeof module !== 'undefined' ? require('./tux.js') : root.Tux;
  const TIPO = { wood: 'hoja', venom: 'hoja', fire: 'fuego', water: 'agua', frost: 'agua', lightning: 'rayo', metal: 'rayo',
    sky: 'viento', cosmic: 'viento', earth: 'roca', normal: 'roca', shadow: 'roca' };
  const TIPO18 = { wood: 'hoja', venom: 'veneno', fire: 'fuego', water: 'agua', frost: 'hielo', lightning: 'rayo', metal: 'metal',
    sky: 'viento', cosmic: 'mente', earth: 'tierra', normal: 'sonido', shadow: 'sombra' };
  const porSlug = {}, base = especies.length;
  TUX.forEach((x, i) => { porSlug[x.s] = base + i + 1; });
  const dentro = l => l.map(s => porSlug[s]).filter(Boolean);
  const anteriores = x => { const d = dentro(x.de); return d.length ? 1 + anteriores(TUX[d[0] - base - 1]) : 0; };
  const posteriores = x => { const a = dentro(x.a); return a.length ? 1 + posteriores(TUX[a[0] - base - 1]) : 0; };
  TUX.forEach((x, i) => {
    const h = [...x.s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 100003, 7);
    const etapa = Math.min(2, anteriores(x)), etapas = Math.min(3, etapa + 1 + posteriores(x)), rareza = h % 7 === 0 ? 2 : h % 3 === 0 ? 1 : 0;
    const media = (etapas === 1 ? 66 : etapas === 2 ? [54, 70][Math.min(1, etapa)] : [48, 62, 76][etapa]) + rareza * 3 + h % 5 - 2;
    especies.push({ id: base + i + 1, tux: x.s, autor: x.autor, tipo: TIPO18[x.t] || 'fuerza', tipo0: TIPO[x.t] || 'roca', tipo1: x.t === 'normal' ? 'fuerza' : '', forma: 0, rasgos: h, etapa, etapas, rareza,
      puesto: ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL', 'DEL'][h % 7], base: media, nombre: x.n, de: dentro(x.de)[0] || 0, a: dentro(x.a)[0] || 0 });
  });
  const fijas = especies.length, porId = new Map(especies.map(e => [e.id, e]));
  const imagenValida = t => /^(data:[^"'<>\s]*|https:\/\/[^"'<>\s\\]+)$/i.test(t || '') ? t : '';
  /* La forma mega de una criatura: nombre, tipos y, si la tiene, su propio dibujo. */
  const formaMega = (m, e) => m && m.nombre ? Object.assign({ nombre: String(m.nombre).replace(/[<>"]/g, ''), tipo: m.tipo || e.tipo, tipo2: m.tipo ? m.tipo2 || '' : e.tipo2 || '', img: imagenValida(m.img) }, m.valor > 0 ? { valor: Math.min(150, Math.round(m.valor)) } : {}, m.otras && m.otras.length ? { otras: m.otras.map(o => formaMega(o, e)).filter(Boolean) } : {}) : null;
  /* Criaturas que crea el usuario (ids 10001 en adelante). Las retiradas siguen existiendo para quien ya las tenga. */
  function propias(lista) {
    especies.splice(fijas).forEach(e => porId.delete(e.id));
    lista.forEach(x => {
      const previa = lista.find(y => y.a === x.id);
      const esp = { id: x.id, propia: true, oculta: !!x.oculta, img: imagenValida(x.img), tipo: x.tipo, tipo2: x.tipo2 || '', megaSerie: x.mega || null, nombre: x.nombre, puesto: x.puesto, base: x.base,
        forma: x.id % 6, rasgos: (x.id * 7919) % 100000, etapa: previa ? 1 : 0, etapas: previa || x.a ? 2 : 1, rareza: x.base >= 105 ? 3 : 1,
        de: previa ? previa.id : 0, a: x.a || 0 };
      especies.push(esp);
      porId.set(esp.id, esp);
    });
    enlazar();
  }
  /* Rango de media y precio que fija el usuario, por id de especie. */
  let fijados = {};
  const ajustes = x => { fijados = x || {}; enlazar(); };
  /* Aplica las preevoluciones elegidas por el usuario sobre las cadenas de serie. */
  function enlazar() {
    especies.forEach(e => { if (e.de0 === undefined) { e.de0 = e.de; e.a0 = e.a; } e.de = e.de0; e.a = e.a0; });
    // El tipo que haya elegido el usuario manda sobre el de serie.
    especies.forEach(e => { if (e.tipoSerie === undefined) { e.tipoSerie = e.tipo; e.tipo2Serie = e.tipo2 || ''; } const f = fijados[e.id]; e.tipo = f && f.tipo || e.tipoSerie; e.tipo2 = f && f.tipo ? f.tipo2 || '' : e.tipo2Serie; });
    especies.forEach(e => { const f = fijados[e.id]; e.mega = formaMega(f && f.mega || e.megaSerie, e); });
    // «Solo mis criaturas»: las que vienen con el juego dejan de salir.
    especies.forEach(e => { if (!e.propia) e.oculta = !!(fijados.solo && fijados.solo.on); });
    especies.forEach(e => { if (e.imgSerie === undefined) e.imgSerie = e.img || ''; const f = fijados[e.id]; e.img = f && imagenValida(f.img) || e.imgSerie; });
    const puesto = v => v !== undefined && v !== null;
    const cortarDe = x => { especies.forEach(e => { if (e.a === x.id) e.a = 0; }); x.de = 0; };
    const cortarA = x => { especies.forEach(e => { if (e.de === x.id) e.de = 0; }); x.a = 0; };
    const unir = (p, x) => { if (p && x && p !== x) { cortarA(p); cortarDe(x); p.a = x.id; x.de = p.id; } };
    const lista = Object.entries(fijados).map(([id, f]) => [porId.get(Number(id)), f]).filter(([x]) => x);
    // Primero se cortan los «Ninguna» y después se unen las parejas elegidas.
    lista.forEach(([x, f]) => { if (f.de === 0) cortarDe(x); if (f.a === 0) cortarA(x); });
    lista.forEach(([x, f]) => { if (puesto(f.de) && f.de) unir(porId.get(f.de), x); if (puesto(f.a) && f.a) unir(x, porId.get(f.a)); });
    // Varias evoluciones posibles: todas cuelgan de la misma criatura.
    especies.forEach(e => { delete e.ramas; });
    lista.forEach(([x, f]) => {
      if (!f.ramas || x.a !== f.ramas[0]) return;
      const vuelve = y => { for (let k = 0; y && k < 20; k++, y = porId.get(y.a)) if (y === x) return true; return false; };
      const otras = f.ramas.slice(1).map(id => porId.get(id)).filter(y => y && !vuelve(y));
      otras.forEach(y => { cortarDe(y); y.de = x.id; });
      if (otras.length) x.ramas = [x.a, ...otras.map(y => y.id)];
    });
    // Ninguna cadena puede dar la vuelta.
    especies.forEach(e => {
      const vistas = new Set([e.id]);
      for (let y = e; y.a; y = porId.get(y.a)) {
        if (!porId.get(y.a) || vistas.has(y.a)) { y.a = 0; break; }
        vistas.add(y.a);
      }
    });
    especies.forEach(e => { if (e.de && (!porId.get(e.de) || porId.get(e.de).a !== e.id && !(porId.get(e.de).ramas || []).includes(e.id))) e.de = 0; });
  }
  const ajuste = id => fijados[id];
  const api = { imagenValida, especies, RAREZAS, propias, ajustes, ajuste, especie: id => porId.get(id) };
  if (typeof module !== 'undefined') module.exports = api; else root.Dex = api;
})(this);
