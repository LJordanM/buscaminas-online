// Grabación y reproducción de partidas, sin nada de pantalla.
// Las posiciones del ratón se miden en casillas, así sirven para cualquier tamaño de tablero.
(function (raiz) {
  "use strict";

  const { NIVELES, Tablero } = typeof module !== "undefined" && module.exports
    ? require("./tablero.js") : raiz.Buscaminas;

  const DESCUBRIR = 0;
  const ALREDEDOR = 1;
  const BANDERA = 2;
  const METODOS = ["descubrir", "descubrirAlrededor", "alternarBandera"];
  const RESULTADOS = {
    ganado: "Ganada", mina: "Pisó una mina", tiempo: "Superó el récord", abandono: "Abandonada",
  };
  const CADA = 40; // ms entre muestras del ratón
  const MAX_RATON = 12000;
  const MAX_ACCIONES = 5000;
  const ESCALA = 20; // partes en que se divide una casilla

  class Grabadora {
    constructor(nivel) {
      this.nivel = nivel;
      this.acciones = [];
      this.puntos = [];
      this.ultimo = -Infinity;
    }

    accion(tipo, i, t) {
      if (this.acciones.length < MAX_ACCIONES) this.acciones.push([t, tipo, i]);
    }

    raton(x, y, t, forzar = false) {
      if ((!forzar && t - this.ultimo < CADA) || this.puntos.length >= MAX_RATON) return;
      this.ultimo = t;
      this.puntos.push([t, Math.round(x * ESCALA), Math.round(y * ESCALA)]);
    }

    // Se guardan las diferencias entre valores seguidos, que ocupan mucho menos.
    terminar(tablero, resultado, ms, fecha) {
      const raton = [];
      let previo = [0, 0, 0];
      for (const p of this.puntos) {
        raton.push(p[0] - previo[0], p[1] - previo[1], p[2] - previo[2]);
        previo = p;
      }
      const acciones = [];
      let t = 0;
      for (const a of this.acciones) {
        acciones.push(a[0] - t, a[1], a[2]);
        t = a[0];
      }
      const minas = tablero.casillas.flatMap((c, i) => (c.mina ? [i] : []));
      return JSON.stringify({ v: 1, nivel: this.nivel, ms, resultado, fecha, minas, acciones, raton });
    }
  }

  // Las repeticiones pueden venir de otros jugadores: se comprueba todo antes de usarlas.
  function leer(texto) {
    let r;
    try { r = JSON.parse(texto); } catch { return null; }
    if (!r || r.v !== 1 || !Object.hasOwn(NIVELES, r.nivel) || !Object.hasOwn(RESULTADOS, r.resultado)) return null;
    const { columnas, filas, minas } = NIVELES[r.nivel];
    const total = columnas * filas;
    const enteros = (l, max) => Array.isArray(l) && l.length % 3 === 0 && l.length <= max * 3 && l.every(Number.isSafeInteger);
    const casilla = (i) => Number.isInteger(i) && i >= 0 && i < total;
    if (!Number.isInteger(r.ms) || r.ms < 1 || r.ms >= 86400000 || !Number.isFinite(r.fecha)) return null;
    if (!Array.isArray(r.minas) || !r.minas.every(casilla) || new Set(r.minas).size !== minas || r.minas.length !== minas) return null;
    if (!enteros(r.acciones, MAX_ACCIONES) || !enteros(r.raton, MAX_RATON)) return null;

    const acciones = [];
    let t = 0;
    for (let k = 0; k < r.acciones.length; k += 3) {
      const [dt, tipo, i] = r.acciones.slice(k, k + 3);
      if (dt < 0 || !METODOS[tipo] || !casilla(i)) return null;
      t += dt;
      acciones.push({ t, tipo, i });
    }
    const raton = [];
    let p = { t: 0, x: 0, y: 0 };
    for (let k = 0; k < r.raton.length; k += 3) {
      if (r.raton[k] < 0) return null;
      p = { t: p.t + r.raton[k], x: p.x + r.raton[k + 1] / ESCALA, y: p.y + r.raton[k + 2] / ESCALA };
      raton.push(p);
    }
    return { nivel: r.nivel, ms: r.ms, resultado: r.resultado, fecha: r.fecha, minas: r.minas, acciones, raton };
  }

  class Reproductor {
    constructor(repeticion) {
      this.r = repeticion;
      this.reiniciar();
    }

    reiniciar() {
      this.tablero = new Tablero(NIVELES[this.r.nivel]);
      this.tablero.ponerMinas(this.r.minas);
      this.hechas = 0;
      this.t = 0;
    }

    irA(t) {
      if (t < this.t) this.reiniciar();
      this.t = t;
      const { acciones, ms, resultado } = this.r;
      while (this.hechas < acciones.length && acciones[this.hechas].t <= t) {
        const { tipo, i } = acciones[this.hechas++];
        this.tablero[METODOS[tipo]](i);
      }
      if (t >= ms && resultado === "tiempo") this.tablero.rendirse();
    }

    // La última acción, si acaba de ocurrir.
    accionReciente(margen) {
      const a = this.r.acciones[this.hechas - 1];
      return a && this.t - a.t < margen ? a : null;
    }

    raton() {
      const { raton } = this.r;
      let a = 0;
      let b = raton.length;
      while (a < b) {
        const m = (a + b) >> 1;
        if (raton[m].t <= this.t) a = m + 1; else b = m;
      }
      const antes = raton[a - 1];
      const despues = raton[a];
      if (!antes) return null;
      // Una pausa larga significa que el ratón estaba quieto hasta la muestra siguiente.
      if (!despues || despues.t - antes.t > CADA * 4) return antes;
      const f = (this.t - antes.t) / (despues.t - antes.t || 1);
      return { x: antes.x + (despues.x - antes.x) * f, y: antes.y + (despues.y - antes.y) * f };
    }
  }

  const api = { DESCUBRIR, ALREDEDOR, BANDERA, RESULTADOS, Grabadora, Reproductor, leer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Repeticion = api;
})(globalThis);
