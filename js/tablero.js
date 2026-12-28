// Reglas del buscaminas, sin nada de pantalla.
(function (raiz) {
  "use strict";

  const NIVELES = {
    principiante: { titulo: "Principiante", columnas: 9, filas: 9, minas: 10 },
    intermedio: { titulo: "Intermedio", columnas: 16, filas: 16, minas: 40 },
    experto: { titulo: "Experto", columnas: 30, filas: 16, minas: 99 },
  };

  class Tablero {
    constructor({ columnas, filas, minas }, azar = Math.random) {
      this.columnas = columnas;
      this.filas = filas;
      this.minas = minas;
      this.azar = azar;
      this.estado = "listo"; // listo, jugando, ganado, perdido
      this.banderas = 0;
      this.descubiertas = 0;
      this.explotada = -1;
      this.minado = false;
      this.casillas = Array.from({ length: columnas * filas }, () => ({
        mina: false, abierta: false, bandera: false, numero: 0,
      }));
    }

    get terminado() {
      return this.estado === "ganado" || this.estado === "perdido";
    }

    vecinas(i) {
      const x = i % this.columnas;
      const y = Math.floor(i / this.columnas);
      const lista = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if ((dx || dy) && nx >= 0 && ny >= 0 && nx < this.columnas && ny < this.filas) {
            lista.push(ny * this.columnas + nx);
          }
        }
      }
      return lista;
    }

    // Las minas se colocan tras el primer clic: ni esa casilla ni sus vecinas tienen mina.
    colocarMinas(primera) {
      const libres = new Set([primera, ...this.vecinas(primera)]);
      const sitios = this.casillas.map((_, i) => i).filter((i) => !libres.has(i));
      for (let n = 0; n < this.minas; n++) {
        const j = n + Math.floor(this.azar() * (sitios.length - n));
        [sitios[n], sitios[j]] = [sitios[j], sitios[n]];
      }
      this.ponerMinas(sitios.slice(0, this.minas));
    }

    // Con las minas ya puestas, el primer clic no coloca otras: así se repite una partida.
    ponerMinas(sitios) {
      for (const i of sitios) this.casillas[i].mina = true;
      this.casillas.forEach((c, i) => {
        c.numero = this.vecinas(i).filter((v) => this.casillas[v].mina).length;
      });
      this.minado = true;
    }

    descubrir(i) {
      const casilla = this.casillas[i];
      if (this.terminado || casilla.abierta || casilla.bandera) return;
      if (this.estado === "listo") {
        if (!this.minado) this.colocarMinas(i);
        this.estado = "jugando";
      }
      this.abrir([i]);
    }

    // Clic en un número: abre el resto si ya tiene sus banderas.
    descubrirAlrededor(i) {
      const casilla = this.casillas[i];
      if (this.estado !== "jugando" || !casilla.abierta || !casilla.numero) return;
      const vecinas = this.vecinas(i);
      const puestas = vecinas.filter((v) => this.casillas[v].bandera).length;
      if (puestas === casilla.numero) this.abrir(vecinas);
    }

    abrir(pendientes) {
      const cola = [...pendientes];
      while (cola.length) {
        const i = cola.pop();
        const c = this.casillas[i];
        if (c.abierta || c.bandera) continue;
        c.abierta = true;
        if (c.mina) {
          if (this.explotada < 0) this.explotada = i;
          this.estado = "perdido";
          continue;
        }
        this.descubiertas++;
        if (c.numero === 0) cola.push(...this.vecinas(i));
      }
      if (this.estado === "jugando" && this.descubiertas === this.casillas.length - this.minas) {
        this.estado = "ganado";
        this.casillas.forEach((c) => { if (c.mina) c.bandera = true; });
        this.banderas = this.minas;
      }
    }

    // Fin de la partida sin pisar una mina, por ejemplo al agotarse el tiempo.
    rendirse() {
      if (this.estado === "jugando") this.estado = "perdido";
    }

    alternarBandera(i) {
      const c = this.casillas[i];
      if (this.terminado || c.abierta) return;
      c.bandera = !c.bandera;
      this.banderas += c.bandera ? 1 : -1;
    }
  }

  const api = { NIVELES, Tablero };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Buscaminas = api;
})(globalThis);
