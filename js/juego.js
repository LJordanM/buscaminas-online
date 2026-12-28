// Pantalla: dibuja el tablero, lleva el reloj y muestra los récords.
(function () {
  "use strict";

  const { NIVELES, Tablero } = window.Buscaminas;
  const { nombreValido, ErrorJugador, crearServidor } = window.Servidor;
  const { VERSIONES, versionesNuevas } = window.Versiones;
  const { DESCUBRIR, ALREDEDOR, BANDERA, RESULTADOS, Grabadora, leer } = window.Repeticion;
  const { pintarCasillas } = window.Pintura;
  const { abrirVisor } = window.Visor;
  const $ = (id) => document.getElementById(id);

  // localStorage puede estar bloqueado (modo privado estricto).
  const almacen = {
    getItem(k) { try { return localStorage.getItem(k); } catch { return null; } },
    setItem(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    removeItem(k) { try { localStorage.removeItem(k); } catch { /* sin guardar */ } },
  };
  const config = window.BUSCAMINAS_CONFIG || {};
  const servidor = config.apiKey && config.databaseURL ? crearServidor(config, almacen) : null;

  // El nivel se guarda desde la primera visita, así que dice si el jugador ya había entrado.
  const primeraVisita = almacen.getItem("buscaminas.nivel") === null;
  let nivel = almacen.getItem("buscaminas.nivel");
  if (!Object.hasOwn(NIVELES, nivel)) nivel = "principiante";
  let tablero;
  let botones = [];
  let foco = 0;
  let inicio = 0;
  let final = 0;
  let reloj = 0;
  let modoBandera = false;

  /* ---------- Marcadores y cara ---------- */

  const SEGMENTOS = [
    "3,1 11,1 9,3 5,3", "12,2 12,11 10,9.5 10,4", "12,13 12,22 10,20 10,14.5",
    "3,23 11,23 9,21 5,21", "2,13 2,22 4,20 4,14.5", "2,2 2,11 4,9.5 4,4",
    "3,12 4.5,11 9.5,11 11,12 9.5,13 4.5,13",
  ];
  const DIGITOS = {
    0: "012345", 1: "12", 2: "01346", 3: "01236", 4: "1256", 5: "02356",
    6: "023456", 7: "012", 8: "0123456", 9: "012356", "-": "6",
  };

  function pintarLed(nodo, valor, etiqueta) {
    const v = Math.max(-99, Math.min(999, valor));
    const texto = v < 0 ? "-" + String(-v).padStart(2, "0") : String(v).padStart(3, "0");
    if (nodo.dataset.texto === texto) return;
    nodo.dataset.texto = texto;
    nodo.setAttribute("aria-label", etiqueta + ": " + v);
    nodo.innerHTML = [...texto].map((d) =>
      '<svg viewBox="0 0 14 24" aria-hidden="true">' + SEGMENTOS.map((p, i) =>
        `<polygon points="${p}" class="${DIGITOS[d].includes(i) ? "on" : ""}"/>`).join("") + "</svg>"
    ).join("");
  }

  const GESTOS = {
    normal: '<circle cx="9" cy="10" r="1.4"/><circle cx="15" cy="10" r="1.4"/><path d="M7.5 14.5q4.5 4 9 0"/>',
    susto: '<circle cx="9" cy="9.5" r="1.4"/><circle cx="15" cy="9.5" r="1.4"/><circle cx="12" cy="16" r="2" class="hueco"/>',
    perdido: '<path d="M7.5 8.5l3 3m0-3l-3 3M13.5 8.5l3 3m0-3l-3 3M7.5 17q4.5-4 9 0"/>',
    ganado: '<path d="M5 8.5h14M7 9h4v2.5H7.6zM13 9h4l-.6 2.5H13z" class="gafas"/><path d="M7.5 15q4.5 3.5 9 0"/>',
  };
  function ponerCara(gesto) {
    $("cara").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" class="piel"/>${GESTOS[gesto]}</svg>`;
  }

  /* ---------- Reloj ---------- */

  const transcurrido = () => (inicio ? (final || performance.now()) - inicio : 0);
  const formatear = (ms) => (ms / 1000).toLocaleString("es", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }) + " s";
  const pintarReloj = () => pintarLed($("tiempo"), Math.floor(transcurrido() / 1000), "Segundos");

  /* ---------- Récord propio e intentos ---------- */

  // undefined: aún no se sabe; null: no hay récord en este nivel.
  let record;
  let limite = Infinity;

  // Si el tiempo ya se había pasado al activar la opción, cuenta desde la partida siguiente.
  function calcularLimite() {
    limite = $("limitar").checked && record && transcurrido() < record ? record : Infinity;
  }

  function ponerRecord(ms) {
    record = ms;
    calcularLimite();
    pintarIntentos();
  }

  // Los intentos van por jugador y nivel. Los de la sesión duran hasta cerrar la pestaña.
  const sesion = {
    getItem(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    setItem(k, v) { try { sessionStorage.setItem(k, v); } catch { /* sin guardar */ } },
  };
  const claveIntentos = (n) => `buscaminas.intentos.${(servidor?.jugador || "").toLowerCase()}.${n}`;
  const leerIntentos = (sitio) => Number(sitio.getItem(claveIntentos(nivel))) || 0;

  function contarIntento() {
    for (const sitio of [almacen, sesion]) sitio.setItem(claveIntentos(nivel), leerIntentos(sitio) + 1);
    pintarIntentos();
  }

  function pintarIntentos() {
    $("mi-record").textContent = record ? formatear(record) : "—";
    $("desde-record").textContent = leerIntentos(almacen);
    $("en-sesion").textContent = leerIntentos(sesion);
    $("nota-limite").textContent = $("limitar").checked && record === null
      ? "Todavía no tienes un récord en este nivel." : "";
  }

  // Devuelve true si la partida acaba de terminar por tiempo.
  function comprobarLimite() {
    if (tablero.estado !== "jugando" || transcurrido() <= limite) return false;
    tablero.rendirse();
    final = performance.now();
    clearInterval(reloj);
    guardarIntento("tiempo");
    pintar();
    $("estado").textContent = `Has superado tu récord de ${formatear(limite)}.`;
    return true;
  }

  $("limitar").checked = almacen.getItem("buscaminas.limitar") === "1";
  $("limitar").addEventListener("change", () => {
    almacen.setItem("buscaminas.limitar", $("limitar").checked ? "1" : "0");
    calcularLimite();
    pintarIntentos();
  });

  /* ---------- Repeticiones ---------- */

  const MAX_INTENTOS = 15;
  let grabadora = null;

  const claveRepeticiones = (n) => `buscaminas.repeticiones.${(servidor?.jugador || "").toLowerCase()}.${n}`;
  function leerRepeticiones(n) {
    try {
      const lista = JSON.parse(almacen.getItem(claveRepeticiones(n)));
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [];
    }
  }

  // Guarda la partida que acaba de terminar entre las últimas de su nivel y la devuelve.
  function guardarIntento(resultado) {
    const ms = Math.max(1, Math.round(transcurrido()));
    const datos = grabadora.terminar(tablero, resultado, ms, Date.now());
    const lista = [datos, ...leerRepeticiones(grabadora.nivel)].slice(0, MAX_INTENTOS);
    // Si el navegador se queda sin sitio, se descartan las más antiguas.
    while (lista.length && !almacen.setItem(claveRepeticiones(grabadora.nivel), JSON.stringify(lista))) lista.pop();
    return datos;
  }

  function anotarRaton(e, forzar) {
    if (tablero.terminado || (!inicio && !forzar)) return;
    const caja = botones[0].getBoundingClientRect();
    grabadora.raton((e.clientX - caja.left) / caja.width, (e.clientY - caja.top) / caja.height,
      Math.round(transcurrido()), forzar);
  }

  function botonVer(etiqueta, accion) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ver";
    b.textContent = "Ver";
    b.setAttribute("aria-label", etiqueta);
    b.addEventListener("click", accion);
    return b;
  }

  $("ver-intentos").addEventListener("click", () => {
    const lista = leerRepeticiones(nivel).map(leer).filter(Boolean);
    $("titulo-intentos").textContent = "Repeticiones: " + NIVELES[nivel].titulo.toLowerCase();
    $("nota-intentos").textContent = lista.length
      ? `Tus últimas partidas, hasta ${MAX_INTENTOS}. Se guardan en este navegador.`
      : "Todavía no hay partidas grabadas en este nivel.";
    $("hoja-intentos").hidden = !lista.length;
    $("lista-intentos").replaceChildren(...lista.map((r) => {
      const fila = document.createElement("tr");
      const fecha = new Date(r.fecha).toLocaleString("es", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      for (const texto of [RESULTADOS[r.resultado], formatear(r.ms), fecha]) fila.insertCell().textContent = texto;
      fila.insertCell().append(botonVer(`Ver la partida del ${fecha}`, () => abrirVisor(r, "Repetición del " + fecha)));
      return fila;
    }));
    $("intentos").showModal();
  });
  $("cerrar-intentos").addEventListener("click", () => $("intentos").close());

  async function verRecord(n, fila) {
    $("aviso").textContent = "Cargando la repetición…";
    try {
      const r = leer(await servidor.repeticion(n, fila.jugador));
      // Un récord hecho con una versión antigua del juego puede no traer la suya.
      if (!r || r.nivel !== n || r.ms !== fila.ms) {
        $("aviso").textContent = "Este récord no tiene repetición.";
        return;
      }
      $("aviso").textContent = "";
      if (!document.querySelector("dialog[open]")) abrirVisor(r, "Récord de " + fila.nombre);
    } catch {
      $("aviso").textContent = "No se pudo cargar la repetición. Vuelve a intentarlo.";
    }
  }

  /* ---------- Tablero ---------- */

  function partidaNueva() {
    // Los reinicios casi inmediatos no se graban, para no desplazar a las partidas de verdad.
    if (tablero?.estado === "jugando" && transcurrido() >= 3000) guardarIntento("abandono");
    clearInterval(reloj);
    inicio = final = 0;
    foco = 0;
    calcularLimite();
    tablero = new Tablero(NIVELES[nivel]);
    grabadora = new Grabadora(nivel);
    const nodo = $("tablero");
    nodo.style.setProperty("--columnas", tablero.columnas);
    nodo.replaceChildren(...tablero.casillas.map((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.i = i;
      b.tabIndex = i === 0 ? 0 : -1;
      return b;
    }));
    botones = [...nodo.children];
    $("estado").textContent = "";
    pintar();
  }

  function pintar() {
    pintarCasillas(tablero, botones).forEach((que, i) => {
      const donde = `Fila ${Math.floor(i / tablero.columnas) + 1}, columna ${i % tablero.columnas + 1}: `;
      botones[i].setAttribute("aria-label", donde + que);
    });
    pintarLed($("minas"), tablero.minas - tablero.banderas, "Minas por marcar");
    pintarReloj();
    ponerCara(tablero.terminado ? tablero.estado : "normal");
  }

  const ACCIONES = {
    [DESCUBRIR]: (i) => tablero.descubrir(i),
    [ALREDEDOR]: (i) => tablero.descubrirAlrededor(i),
    [BANDERA]: (i) => tablero.alternarBandera(i),
  };

  function jugar(tipo, i) {
    if (tablero.terminado || comprobarLimite()) return;
    const huella = () => [tablero.estado, tablero.descubiertas, tablero.banderas].join();
    const antes = huella();
    const empezaba = tablero.estado === "listo";
    const ahora = performance.now();
    ACCIONES[tipo](i);
    if (huella() === antes) return pintar();
    if (empezaba && tablero.estado !== "listo") {
      inicio = ahora;
      reloj = setInterval(() => { if (!comprobarLimite()) pintarReloj(); }, 50);
      contarIntento();
    }
    grabadora.accion(tipo, i, inicio ? Math.round(ahora - inicio) : 0);
    let datos;
    if (tablero.terminado) {
      final = ahora;
      clearInterval(reloj);
      datos = guardarIntento(tablero.estado === "ganado" ? "ganado" : "mina");
    }
    pintar();
    if (tablero.estado === "perdido") $("estado").textContent = "Has pisado una mina.";
    if (tablero.estado === "ganado") abrirDialogo(Math.max(1, Math.round(final - inicio)), datos);
  }

  const descubrir = (i) => jugar(DESCUBRIR, i);
  const alrededor = (i) => jugar(ALREDEDOR, i);
  const bandera = (i) => jugar(BANDERA, i);

  /* ---------- Ratón, dedo y teclado ---------- */

  const indice = (e) => {
    // Si el ratón se mueve a otra casilla durante el clic, el evento llega al tablero:
    // cuenta la casilla donde se suelta, como en el buscaminas clásico.
    const nodo = e.target === $("tablero") ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
    const b = nodo?.closest?.("#tablero .casilla");
    return b ? Number(b.dataset.i) : -1;
  };
  let pulsacion = 0;
  let ignorarClic = false;
  let tactil = false;

  function enfocar(i) {
    botones[foco].tabIndex = -1;
    foco = i;
    botones[i].tabIndex = 0;
  }

  // Fuera del tablero también se graba: el ratón sale y vuelve a entrar.
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") anotarRaton(e, false); });
  for (const tipo of ["pointerdown", "mousedown", "pointerup"]) {
    $("tablero").addEventListener(tipo, (e) => anotarRaton(e, true), true);
  }

  $("tablero").addEventListener("pointerdown", (e) => {
    const i = indice(e);
    if (i < 0) return;
    enfocar(i);
    ignorarClic = false;
    tactil = e.pointerType === "touch";
    if (!tactil) return;
    clearTimeout(pulsacion);
    pulsacion = setTimeout(() => {
      ignorarClic = true;
      bandera(i);
      navigator.vibrate?.(30);
    }, 350);
    if (!tablero.terminado) ponerCara("susto");
  });
  // Ratón: el izquierdo descubre y el derecho solo pone o quita banderas. Se usa mousedown
  // porque pointerdown no avisa del segundo botón si el primero sigue pulsado.
  $("tablero").addEventListener("mousedown", (e) => {
    const i = indice(e);
    if (i < 0 || tactil) return;
    if (e.button === 2) return bandera(i);
    if (e.button !== 0) return;
    ignorarClic = false;
    if (tablero.casillas[i].abierta) {
      // Sobre un número actúa al pulsar, sin esperar a soltar.
      ignorarClic = true;
      alrededor(i);
    } else if (!tablero.terminado) ponerCara("susto");
  });
  const soltar = () => {
    clearTimeout(pulsacion);
    if (tablero && !tablero.terminado) ponerCara("normal");
  };
  addEventListener("pointerup", soltar);
  addEventListener("pointercancel", soltar);
  $("tablero").addEventListener("contextmenu", (e) => e.preventDefault());

  $("tablero").addEventListener("click", (e) => {
    const i = indice(e);
    if (i < 0) return;
    // detail es 0 cuando el clic no viene del ratón ni del dedo (lectores de pantalla).
    if (ignorarClic && e.detail) { ignorarClic = false; return; }
    if (tablero.casillas[i].abierta) alrededor(i);
    else if (modoBandera) bandera(i);
    else descubrir(i);
  });

  $("tablero").addEventListener("keydown", (e) => {
    const col = foco % tablero.columnas;
    let destino = -1;
    if (e.key === "ArrowLeft" && col > 0) destino = foco - 1;
    else if (e.key === "ArrowRight" && col < tablero.columnas - 1) destino = foco + 1;
    else if (e.key === "ArrowUp") destino = foco - tablero.columnas;
    else if (e.key === "ArrowDown") destino = foco + tablero.columnas;
    else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) return bandera(foco);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (e.repeat) return;
      return tablero.casillas[foco].abierta ? alrededor(foco) : descubrir(foco);
    }
    if (e.key.startsWith("Arrow")) e.preventDefault();
    if (destino >= 0 && destino < botones.length) {
      enfocar(destino);
      botones[destino].focus();
    }
  });
  addEventListener("keydown", (e) => {
    // Ctrl+R sigue recargando la página, y en el cuadro de la cuenta la R solo escribe.
    const tecla = e.key === "F2" || e.key.toLowerCase() === "r";
    if (!tecla || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    const casilla = $("tablero").contains(document.activeElement) ? foco : -1;
    partidaNueva();
    // Al rehacer el tablero se pierde el foco; quien juega con teclado sigue donde estaba.
    if (casilla >= 0) { enfocar(casilla); botones[casilla].focus({ preventScroll: true }); }
  });

  $("cara").addEventListener("click", partidaNueva);
  $("modo").addEventListener("click", () => {
    modoBandera = !modoBandera;
    $("modo").setAttribute("aria-pressed", modoBandera);
  });

  /* ---------- Niveles ---------- */

  function elegirNivel(nuevo) {
    nivel = nuevo;
    almacen.setItem("buscaminas.nivel", nivel);
    for (const b of $("niveles").children) b.setAttribute("aria-pressed", b.dataset.nivel === nivel);
    $("nivel-actual").textContent = NIVELES[nivel].titulo;
    $("lista").replaceChildren();
    tablaPintada = "";
    $("aviso").textContent = "";
    partidaNueva();
    ponerRecord(undefined);
    actualizarRecords();
  }
  $("niveles").addEventListener("click", (e) => {
    if (e.target.dataset.nivel) elegirNivel(e.target.dataset.nivel);
  });

  /* ---------- Puntuaciones ---------- */

  let peticion = 0;
  let tablaPintada = "";
  async function actualizarRecords() {
    if (!servidor) {
      $("aviso").textContent = "La tabla todavía no está conectada. Los tiempos no se guardan.";
      return;
    }
    const esta = ++peticion;
    try {
      const { lista, record: mio } = await servidor.listar(nivel);
      if (esta !== peticion) return;
      ponerRecord(mio);
      const yo = servidor.jugador?.toLowerCase();
      $("aviso").textContent = lista.length ? "" : "Todavía no hay tiempos en este nivel.";
      // Si no ha cambiado nada no se rehace, para no quitar el foco a los botones.
      const huella = JSON.stringify([yo, lista]);
      if (huella === tablaPintada) return;
      tablaPintada = huella;
      const n = nivel;
      $("lista").replaceChildren(...lista.map((r, i) => {
        const fila = document.createElement("tr");
        if (r.nombre.toLowerCase() === yo) fila.className = "yo";
        const fecha = new Date(r.fecha).toLocaleDateString("es", { day: "2-digit", month: "2-digit", year: "2-digit" });
        for (const texto of [i + 1, r.nombre, formatear(r.ms), fecha]) {
          fila.insertCell().textContent = texto;
        }
        const celda = fila.insertCell();
        if (r.repeticion) celda.append(botonVer(`Ver el récord de ${r.nombre}`, () => verRecord(n, r)));
        return fila;
      }));
    } catch {
      if (esta === peticion) $("aviso").textContent = "No se pudo cargar la tabla. Se volverá a intentar en unos segundos.";
    }
  }
  if (servidor) {
    setInterval(() => { if (!document.hidden) actualizarRecords(); }, 20000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) actualizarRecords(); });
  }

  /* ---------- Cuenta y final de partida ---------- */

  let pendiente = null; // tiempo ganado que aún no se ha guardado
  let ocupado = false;

  function pintarCuenta() {
    const jugador = servidor?.jugador;
    $("cuenta").hidden = !servidor;
    $("quien").textContent = jugador ? "Juegas como " + jugador : "Entra para guardar tus tiempos.";
    $("abrir-cuenta").hidden = Boolean(jugador);
    $("salir").hidden = !jugador;
  }

  function ocupar(si) {
    ocupado = si;
    for (const b of $("dialogo").querySelectorAll("button")) b.disabled = si;
  }

  function mostrarFormulario(si) {
    $("formulario").hidden = !si;
    $("d-error").textContent = "";
    $("clave").value = "";
  }

  function abrirDialogo(ms, datos) {
    pendiente = ms ? { nivel, ms, datos } : null;
    $("titulo-dialogo").textContent = ms ? "¡Has ganado!" : "Tu cuenta";
    $("victoria").hidden = !ms;
    if (ms) {
      $("d-nivel").textContent = NIVELES[nivel].titulo.toLowerCase();
      $("d-tiempo").textContent = formatear(ms);
    }
    $("reintentar").hidden = true;
    const pedirCuenta = Boolean(servidor && !servidor.jugador);
    $("d-mensaje").textContent = ms && pedirCuenta ? "Entra o crea una cuenta para guardarlo." : "";
    mostrarFormulario(pedirCuenta);
    $("dialogo").showModal();
    if (servidor?.jugador && ms) guardarPendiente();
  }

  async function guardarPendiente() {
    ocupar(true);
    $("reintentar").hidden = true;
    $("d-mensaje").textContent = "Guardando…";
    try {
      const { mejora, mejor } = await servidor.guardar(pendiente.nivel, pendiente.ms, pendiente.datos);
      if (mejora) almacen.setItem(claveIntentos(pendiente.nivel), 0);
      ponerRecord(mejor);
      pendiente = null;
      $("d-mensaje").textContent = mejora
        ? `Guardado como tu mejor tiempo, ${servidor.jugador}.`
        : `Tu mejor tiempo sigue siendo ${formatear(mejor)}.`;
      actualizarRecords();
    } catch (e) {
      const caducada = e instanceof ErrorJugador;
      $("d-mensaje").textContent = caducada ? e.message : "No se pudo guardar. Comprueba tu conexión.";
      $("reintentar").hidden = caducada;
      if (caducada) mostrarFormulario(true);
      pintarCuenta();
    } finally {
      ocupar(false);
    }
  }

  async function identificarse(accion) {
    if (ocupado) return;
    const nombre = $("nombre").value.trim();
    const clave = $("clave").value;
    if (!nombreValido(nombre)) {
      $("d-error").textContent = "El nombre debe tener de 3 a 16 letras sin tilde, números o guiones, sin espacios.";
      return;
    }
    if (clave.length < 6) {
      $("d-error").textContent = "La contraseña debe tener al menos 6 caracteres.";
      return;
    }
    $("d-error").textContent = "";
    ocupar(true);
    try {
      await servidor[accion](nombre, clave);
    } catch (e) {
      $("d-error").textContent = e instanceof ErrorJugador ? e.message : "No se pudo conectar. Vuelve a intentarlo.";
      ocupar(false);
      return;
    }
    ocupar(false);
    mostrarFormulario(false);
    pintarCuenta();
    ponerRecord(undefined);
    if (pendiente) return guardarPendiente();
    $("dialogo").close();
    actualizarRecords();
  }

  $("formulario").addEventListener("submit", (e) => { e.preventDefault(); identificarse("entrar"); });
  $("registrar").addEventListener("click", () => identificarse("registrar"));
  $("reintentar").addEventListener("click", guardarPendiente);
  $("cerrar").addEventListener("click", () => $("dialogo").close());
  $("abrir-cuenta").addEventListener("click", () => abrirDialogo(0));
  $("salir").addEventListener("click", () => {
    servidor.salir();
    pintarCuenta();
    ponerRecord(undefined);
    actualizarRecords();
  });
  // Mientras se guarda, Escape no debe cerrar el cuadro.
  $("dialogo").addEventListener("cancel", (e) => { if (ocupado) e.preventDefault(); });

  /* ---------- Versiones ---------- */

  function mostrarVersiones(lista, titulo) {
    $("titulo-novedades").textContent = titulo;
    $("lista-versiones").replaceChildren(...lista.flatMap(({ version, novedades }) => {
      const encabezado = document.createElement("h3");
      encabezado.textContent = "Versión " + version;
      const ul = document.createElement("ul");
      ul.append(...novedades.map((texto) => {
        const li = document.createElement("li");
        li.textContent = texto;
        return li;
      }));
      return [encabezado, ul];
    }));
    $("novedades").showModal();
    $("lista-versiones").scrollTop = 0;
  }

  const actual = VERSIONES[0].version;
  $("version").textContent = "Versión " + actual;
  $("version").addEventListener("click", () => mostrarVersiones(VERSIONES, "Historial de versiones"));
  $("cerrar-novedades").addEventListener("click", () => $("novedades").close());

  pintarCuenta();
  elegirNivel(nivel);

  // Quien ya jugaba antes de que hubiera números de versión se quedó en la 1.2.
  const vista = almacen.getItem("buscaminas.version") || "1.2";
  if (!primeraVisita && vista !== actual) mostrarVersiones(versionesNuevas(vista), "Novedades");
  almacen.setItem("buscaminas.version", actual);
})();
