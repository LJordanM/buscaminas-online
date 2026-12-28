// Ventana que reproduce una partida grabada.
(function () {
  "use strict";

  const { Reproductor, RESULTADOS } = window.Repeticion;
  const { pintarCasillas } = window.Pintura;
  const $ = (id) => document.getElementById(id);
  const segundos = (ms) => (ms / 1000).toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  let rep = null;
  let casillas = [];
  let cuadro = 0;
  let anterior = 0;

  function pintar() {
    const { tablero, r } = rep;
    const mapa = $("v-mapa").checked;
    pintarCasillas(tablero, casillas, mapa);
    const reciente = mapa ? null : rep.accionReciente(250);
    if (reciente) casillas[reciente.i].classList.add("pulsada");
    const p = mapa ? null : rep.raton();
    $("v-raton").toggleAttribute("hidden", !p);
    if (p) {
      $("v-raton").style.left = `calc(var(--lado) * ${p.x})`;
      $("v-raton").style.top = `calc(var(--lado) * ${p.y})`;
    }
    $("v-pos").value = rep.t;
    $("v-pos").setAttribute("aria-valuetext", segundos(rep.t) + " segundos");
    $("v-tiempo").textContent = `${segundos(rep.t)} / ${segundos(r.ms)} s`;
  }

  function parar() {
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    $("v-reproducir").textContent = "Reproducir";
  }

  function avanzar(ahora) {
    const t = Math.min(rep.r.ms, rep.t + (ahora - anterior) * Number($("v-velocidad").value));
    anterior = ahora;
    rep.irA(t);
    pintar();
    if (t >= rep.r.ms) parar();
    else cuadro = requestAnimationFrame(avanzar);
  }

  function reproducir() {
    if (rep.t >= rep.r.ms) rep.irA(0);
    $("v-mapa").checked = false;
    $("v-reproducir").textContent = "Pausa";
    anterior = performance.now();
    cuadro = requestAnimationFrame(avanzar);
  }

  function abrirVisor(repeticion, titulo) {
    parar();
    rep = new Reproductor(repeticion);
    rep.irA(0);
    $("titulo-visor").textContent = titulo;
    $("v-resultado").textContent = RESULTADOS[repeticion.resultado];
    $("v-pos").max = repeticion.ms;
    $("v-mapa").checked = false;
    $("v-tablero").style.setProperty("--columnas", rep.tablero.columnas);
    casillas = rep.tablero.casillas.map(() => document.createElement("span"));
    $("v-tablero").replaceChildren(...casillas, $("v-raton"));
    pintar();
    $("visor").showModal();
    reproducir();
  }

  $("v-reproducir").addEventListener("click", () => (cuadro ? parar() : reproducir()));
  $("v-pos").addEventListener("input", () => {
    parar();
    rep.irA(Number($("v-pos").value));
    pintar();
  });
  $("v-mapa").addEventListener("change", () => { parar(); pintar(); });
  $("v-cerrar").addEventListener("click", () => $("visor").close());
  $("visor").addEventListener("close", parar);

  window.Visor = { abrirVisor };
})();
