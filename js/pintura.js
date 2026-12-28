// Aspecto de cada casilla. Lo comparten el juego y el visor de repeticiones.
(function (raiz) {
  "use strict";

  // Con "mapa" se enseña todo el tablero, también lo que quedó sin descubrir.
  function aspecto(tablero, i, mapa) {
    const c = tablero.casillas[i];
    const perdido = tablero.estado === "perdido";
    if (c.bandera && !mapa) {
      return perdido && !c.mina
        ? { clase: "casilla mina mala", texto: "", que: "bandera equivocada" }
        : { clase: "casilla bandera", texto: "", que: "bandera" };
    }
    if (c.mina && (c.abierta || perdido || mapa)) {
      const explotada = i === tablero.explotada ? " explotada" : "";
      return { clase: "casilla abierta mina" + explotada, texto: "", que: "mina" };
    }
    if (c.abierta || mapa) {
      return c.numero
        ? { clase: "casilla abierta n" + c.numero, texto: String(c.numero), que: String(c.numero) }
        : { clase: "casilla abierta", texto: "", que: "vacía" };
    }
    return { clase: "casilla", texto: "", que: "sin descubrir" };
  }

  // Solo toca los nodos que cambian. Devuelve la descripción de cada casilla.
  function pintarCasillas(tablero, nodos, mapa = false) {
    return nodos.map((nodo, i) => {
      const { clase, texto, que } = aspecto(tablero, i, mapa);
      if (nodo.className !== clase) nodo.className = clase;
      if (nodo.textContent !== texto) nodo.textContent = texto;
      return que;
    });
  }

  raiz.Pintura = { pintarCasillas };
})(globalThis);
