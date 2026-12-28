// Cuentas y récords en Firebase, mediante sus API REST.
(function (raiz) {
  "use strict";

  const MAXIMO = 10;
  const SESION = "buscaminas.sesion";
  // Firebase identifica las cuentas por correo. Aquí se forma con el nombre y un
  // dominio reservado que no recibe mensajes. Las reglas usan este mismo dominio.
  const DOMINIO = "@jugadores.buscaminas.example.com";

  const nombreValido = (nombre) => /^[A-Za-z0-9][A-Za-z0-9_-]{2,15}$/.test(nombre);

  // Error con un mensaje que se puede enseñar al jugador.
  class ErrorJugador extends Error {}

  const MENSAJES = {
    EMAIL_EXISTS: "Ese nombre ya está cogido. Si es tuyo, pulsa Entrar.",
    INVALID_LOGIN_CREDENTIALS: "El nombre o la contraseña no son correctos.",
    EMAIL_NOT_FOUND: "El nombre o la contraseña no son correctos.",
    INVALID_PASSWORD: "El nombre o la contraseña no son correctos.",
    WEAK_PASSWORD: "La contraseña debe tener al menos 6 caracteres.",
    USER_DISABLED: "Esta cuenta está desactivada.",
    TOO_MANY_ATTEMPTS_TRY_LATER: "Demasiados intentos. Espera un poco y vuelve a probar.",
  };
  const SESION_CADUCADA = ["TOKEN_EXPIRED", "USER_NOT_FOUND", "USER_DISABLED", "INVALID_REFRESH_TOKEN"];

  // El nombre con el que se creó la cuenta viaja dentro del token (es ASCII).
  function nombreEnToken(idToken) {
    try {
      return JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).name || "";
    } catch {
      return "";
    }
  }

  function crearServidor({ apiKey, databaseURL }, almacen) {
    let sesion = null;
    try { sesion = JSON.parse(almacen.getItem(SESION)); } catch { /* sin sesión */ }
    if (!sesion?.refreshToken || !nombreValido(sesion.nombre)) sesion = null;

    function recordar(nueva) {
      sesion = nueva;
      if (nueva) almacen.setItem(SESION, JSON.stringify(nueva));
      else almacen.removeItem(SESION);
    }

    async function pedir(url, opciones) {
      const respuesta = await fetch(url, {
        cache: "no-store", signal: AbortSignal.timeout(10000), ...opciones,
      });
      const datos = await respuesta.json().catch(() => null);
      if (respuesta.ok) return datos;
      // Los mensajes llegan como "CODIGO" o "CODIGO : detalle".
      const error = new Error(datos?.error?.message || "Error " + respuesta.status);
      error.codigo = error.message.split(" ")[0];
      throw error;
    }

    async function autenticar(accion, nombre, clave, extra) {
      try {
        const r = await pedir(`https://identitytoolkit.googleapis.com/v1/accounts:${accion}?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: nombre.toLowerCase() + DOMINIO, password: clave, returnSecureToken: true, ...extra,
          }),
        });
        const guardado = nombreEnToken(r.idToken);
        recordar({
          // Se respetan las mayúsculas con las que se creó la cuenta.
          nombre: guardado.toLowerCase() === nombre.toLowerCase() ? guardado : nombre,
          idToken: r.idToken,
          refreshToken: r.refreshToken,
          caduca: Date.now() + r.expiresIn * 1000,
        });
      } catch (e) {
        if (MENSAJES[e.codigo]) throw new ErrorJugador(MENSAJES[e.codigo]);
        throw e;
      }
    }

    async function token() {
      if (!sesion) throw new ErrorJugador("Entra en tu cuenta para guardar el tiempo.");
      if (Date.now() < sesion.caduca - 60000) return sesion.idToken;
      const actual = sesion;
      try {
        const r = await pedir(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: actual.refreshToken }),
        });
        recordar({
          ...actual, idToken: r.id_token, refreshToken: r.refresh_token,
          caduca: Date.now() + r.expires_in * 1000,
        });
        return r.id_token;
      } catch (e) {
        if (!SESION_CADUCADA.includes(e.codigo)) throw e;
        recordar(null);
        throw new ErrorJugador("Tu sesión ha caducado. Entra otra vez para guardar el tiempo.");
      }
    }

    function consulta(ruta, parametros, opciones) {
      const url = new URL(databaseURL);
      url.pathname = "/" + ruta.map(encodeURIComponent).join("/") + ".json";
      for (const [k, v] of Object.entries(parametros)) url.searchParams.set(k, v);
      return pedir(url.href, opciones);
    }

    return {
      get jugador() { return sesion ? sesion.nombre : null; },
      registrar: (nombre, clave) => autenticar("signUp", nombre, clave, { displayName: nombre }),
      entrar: (nombre, clave) => autenticar("signInWithPassword", nombre, clave),
      salir: () => recordar(null),

      // Los mejores tiempos del nivel y el récord del jugador, aunque no esté entre ellos.
      async listar(nivel) {
        const clave = sesion?.nombre.toLowerCase();
        const [datos, repeticiones] = await Promise.all([
          consulta(["records", nivel], { orderBy: '"ms"', limitToFirst: MAXIMO }),
          // Solo los nombres. Si falla, la tabla se muestra igual, sin botones para ver.
          consulta(["repeticiones", nivel], { shallow: true }).catch(() => null),
        ]);
        const lista = Object.entries(datos || {})
          .map(([jugador, r]) => ({ ...r, jugador, repeticion: Boolean(repeticiones?.[jugador]) }))
          .sort((a, b) => a.ms - b.ms || a.fecha - b.fecha);
        let mio = clave && datos?.[clave];
        if (clave && !mio && lista.length === MAXIMO) mio = await consulta(["records", nivel, clave], {});
        return { lista, record: mio ? mio.ms : null };
      },

      // El récord y su repetición se escriben a la vez: o se guardan los dos o ninguno.
      async guardar(nivel, ms, datos) {
        const auth = await token();
        const { nombre } = sesion;
        const jugador = nombre.toLowerCase();
        const anterior = await consulta(["records", nivel, jugador], {});
        if (anterior && anterior.ms <= ms) return { mejora: false, mejor: anterior.ms };
        await consulta([""], { auth }, {
          method: "PATCH",
          body: JSON.stringify({
            [`records/${nivel}/${jugador}`]: { nombre, ms, fecha: { ".sv": "timestamp" } },
            [`repeticiones/${nivel}/${jugador}`]: { ms, datos },
          }),
        });
        return { mejora: true, mejor: ms };
      },

      async repeticion(nivel, jugador) {
        return (await consulta(["repeticiones", nivel, jugador], {}))?.datos;
      },
    };
  }

  const api = { nombreValido, ErrorJugador, crearServidor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Servidor = api;
})(globalThis);
