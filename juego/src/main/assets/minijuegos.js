/* Minijuegos de entrenamiento por líneas. Cada uno llama a fin(acierto) con un valor de 0 a 1. */
(function (root) {
  'use strict';
  const RONDAS = 5;
  const LINEAS = {
    POR: { nombre: 'Porteros', juego: 'Paradas', ayuda: 'Toca el balón antes de que entre.', stat: 'def' },
    DEF: { nombre: 'Defensas', juego: 'Entradas', ayuda: 'Toca cuando la marca pase por el centro.', stat: 'def' },
    MED: { nombre: 'Medios', juego: 'Pases', ayuda: 'Memoriza el orden de los compañeros y repítelo.', stat: 'vel' },
    DEL: { nombre: 'Delanteros', juego: 'Disparos', ayuda: 'Dispara cuando la mira esté en el centro. Va deprisa.', stat: 'atq' }
  };
  const casillas = (n, clase) => `<div class="mini ${clase}">${Array.from({ length: n }, (_, i) => `<button data-c="${i}"></button>`).join('')}</div>`;

  function jugar(caja, linea, fin) {
    const x = LINEAS[linea];
    let ronda = 0, aciertos = 0, reloj = null, vivo = true;
    caja.innerHTML = `<h2>${x.juego}</h2><p>${x.ayuda}</p><div class="marcador" id="tanteo">0 / ${RONDAS}</div><div id="zona"></div>`;
    const zona = caja.querySelector('#zona'), tanteo = caja.querySelector('#tanteo');
    const otra = bien => {
      if (bien) aciertos++;
      tanteo.textContent = `${aciertos} / ${RONDAS}`;
      if (++ronda >= RONDAS) { vivo = false; fin(aciertos / RONDAS); } else reloj = setTimeout(turno, 350);
    };
    const abierto = () => vivo && caja.isConnected && caja.contains(zona);

    function turno() {
      if (!abierto()) return;
      if (linea === 'POR') {
        zona.innerHTML = casillas(6, 'porteria');
        const b = zona.querySelectorAll('button'), bueno = Math.floor(Math.random() * 6);
        let hecho = false;
        const acabar = ok => { if (hecho) return; hecho = true; clearTimeout(reloj); otra(ok); };
        b[bueno].textContent = '⚽';
        b.forEach((c, i) => { c.onclick = () => acabar(i === bueno); });
        reloj = setTimeout(() => acabar(false), 1100 - ronda * 90);
      } else if (linea === 'MED') {
        zona.innerHTML = casillas(6, 'pases');
        const b = zona.querySelectorAll('button');
        const orden = Array.from({ length: 6 }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, ronda < 2 ? 3 : 4);
        let paso = 0, listo = false;
        orden.forEach((i, k) => { setTimeout(() => { b[i].textContent = k + 1; b[i].classList.add('luz'); }, 450 * k); });
        reloj = setTimeout(() => { b.forEach(c => { c.textContent = ''; c.classList.remove('luz'); }); listo = true; }, 450 * orden.length + 500);
        b.forEach((c, i) => {
          c.onclick = () => {
            if (!listo) return;
            if (i !== orden[paso]) { listo = false; otra(false); return; }
            c.textContent = ++paso;
            if (paso === orden.length) { listo = false; otra(true); }
          };
        });
      } else {
        const periodo = (linea === 'DEL' ? 850 : 1200) - ronda * 70, inicio = performance.now();
        zona.innerHTML = '<div class="punteria"><b></b><s></s><u></u></div><button class="rosa ancho">¡Ahora!</button>';
        const marca = zona.querySelector('u');
        const pos = () => { const t = ((performance.now() - inicio) / periodo) % 2; return t < 1 ? t : 2 - t; };
        const mover = () => { if (!abierto() || !marca.isConnected) return; marca.style.left = pos() * 96 + '%'; requestAnimationFrame(mover); };
        mover();
        const boton = zona.querySelector('button');
        boton.onclick = () => { const ok = Math.abs(pos() - 0.5) < 0.14; boton.onclick = null; otra(ok); };
      }
    }
    turno();
  }

  root.Mini = { LINEAS, jugar };
})(this);
