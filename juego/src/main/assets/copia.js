/* Copia de seguridad: toda la partida en un archivo para llevarla a otro dispositivo. */
(function (root) {
  'use strict';
  const CLAVES = { mundo: 'faunagol.v1', propias: 'faunagol.propias', ajustes: 'faunagol.ajustes', iconos: 'faunagol.iconos', objetos: 'faunagol.objetos' };

  function crear(almacen) {
    const c = { juego: 'faunagol', fecha: new Date().toISOString() };
    Object.entries(CLAVES).forEach(([k, clave]) => { c[k] = JSON.parse(almacen.getItem(clave)); });
    return JSON.stringify(c);
  }

  /* Comprueba el texto de un archivo. Devuelve { copia, cuentas } o { error }. */
  function leer(texto) {
    let c;
    try { c = JSON.parse(texto); } catch (e) { return { error: 'Ese archivo no es una copia de FaunaGol.' }; }
    const m = c && c.juego === 'faunagol' && c.mundo;
    if (!m || !Array.isArray(m.equipos) || !m.equipos.every(e => e && Array.isArray(e.plantilla))) return { error: 'Ese archivo no es una copia de FaunaGol.' };
    if (!(m.version <= 7)) return { error: 'La copia es de una versión más nueva: actualiza el juego.' };
    return { copia: c, cuentas: m.equipos.filter(e => e.humano).map(e => e.nombre) };
  }

  function restaurar(almacen, c) {
    Object.entries(CLAVES).forEach(([k, clave]) => {
      if ((k === 'iconos' || k === 'objetos') && !c[k]) return;       // copias antiguas: se conservan las del móvil
      if (c[k] === null || c[k] === undefined) almacen.removeItem(clave);
      else almacen.setItem(clave, JSON.stringify(c[k]));
    });
  }

  /* En la app, Android deja elegir dónde guardar (Drive incluido); en un navegador se descarga. */
  function guardar(nombre, contenido) {
    if (root.Android && root.Android.guardar) { root.Android.guardar(nombre, contenido); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const api = { crear, leer, restaurar, guardar };
  if (typeof module !== 'undefined') module.exports = api; else root.Copia = api;
})(this);
