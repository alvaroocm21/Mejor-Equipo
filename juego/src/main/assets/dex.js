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
  Object.keys(PREFIJOS).forEach(tipo => {
    // Por tipo: 14 familias de tres etapas, 10 de dos y 6 solitarias, más dos leyendas.
    const planes = [...Array(14).fill(3), ...Array(10).fill(2), ...Array(6).fill(1)];
    planes.forEach((largo, f) => {
      const forma = al(6), rasgos = al(100000), rareza = f % 7 === 0 ? 2 : f % 3 === 0 ? 1 : 0;
      const puesto = ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL', 'DEL'][al(7)];
      let previa = null;
      for (let e = 0; e < largo; e++) {
        const base = (largo === 1 ? 66 : largo === 2 ? [54, 70][e] : [48, 62, 76][e]) + rareza * 3 + al(5) - 2;
        const esp = { id: especies.length + 1, tipo, forma, rasgos, etapa: e, etapas: largo, rareza, puesto, base,
          nombre: nombrar(tipo, largo === 1 ? 1 : e), de: previa ? previa.id : 0, a: 0 };
        if (previa) previa.a = esp.id;
        especies.push(esp);
        previa = esp;
      }
    });
    LEYENDAS[tipo].forEach((nombre, i) => especies.push({ id: especies.length + 1, tipo, forma: i * 2 + 1, rasgos: al(100000), etapa: 2,
      etapas: 1, rareza: 3, puesto: i ? 'DEL' : 'MED', base: 91 + al(5), nombre, de: 0, a: 0 }));
  });
  const api = { especies, RAREZAS, especie: id => especies[id - 1] };
  if (typeof module !== 'undefined') module.exports = api; else root.Dex = api;
})(this);
