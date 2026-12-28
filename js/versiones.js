// Historial de versiones, de la más nueva a la más antigua.
// En cada actualización: añade aquí una entrada y cambia los "?v=" de index.html,
// que hacen que los navegadores no usen los archivos antiguos.
(function (raiz) {
  "use strict";

  const VERSIONES = [
    { version: "1.5", novedades: [
      "Repeticiones: vuelve a ver tus últimas partidas de cada nivel, con el movimiento del ratón y cada clic.",
      "Cada récord nuevo guarda su mapa y su repetición. Pulsa Ver en la tabla para verlos, también los de otros jugadores.",
      "En una repetición puedes cambiar la velocidad, ir a cualquier momento y ver el mapa completo.",
    ] },
    { version: "1.4", novedades: [
      "Número de versión y esta ventana con las novedades de cada actualización.",
    ] },
    { version: "1.3", novedades: [
      "Opción «Perder al superar mi récord»: la partida termina si tu tiempo pasa de tu mejor marca.",
      "Contadores de intentos desde tu último récord y en la sesión actual.",
    ] },
    { version: "1.2", novedades: [
      "Solo el clic izquierdo en un número libera las casillas vecinas. El derecho queda para las banderas.",
    ] },
    { version: "1.1", novedades: [
      "Un solo clic en un número con sus banderas puestas libera las casillas vecinas.",
      "El clic ya no se pierde si mueves un poco el ratón al pulsar.",
    ] },
    { version: "1.0", novedades: [
      "Cuentas con nombre y contraseña.",
      "Tabla de puntuaciones compartida entre todos los jugadores.",
      "Tecla R para empezar una partida nueva.",
    ] },
    { version: "0.1", novedades: [
      "Buscaminas clásico con los niveles principiante, intermedio y experto.",
    ] },
  ];

  // Versiones publicadas después de la última que vio el jugador.
  function versionesNuevas(vista) {
    const i = VERSIONES.findIndex((v) => v.version === vista);
    return VERSIONES.slice(0, i < 0 ? 1 : i);
  }

  const api = { VERSIONES, versionesNuevas };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Versiones = api;
})(globalThis);
