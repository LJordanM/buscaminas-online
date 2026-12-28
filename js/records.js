// Récords por nombre: cada jugador tiene su mejor tiempo en cada nivel.
// Con databaseUrl son compartidos; sin ella se quedan en el navegador.
(function (raiz) {
  "use strict";

  const MAXIMO = 10;
  const CLAVE_LOCAL = "buscaminas.records";

  function limpiarNombre(texto) {
    return String(texto).normalize("NFC").replace(/\s+/g, " ").trim();
  }

  function nombreValido(nombre) {
    return /^[\p{L}\p{N} _-]{1,16}$/u.test(nombre);
  }

  // "Jordan" y "jordan" son el mismo jugador.
  function claveDe(nombre) {
    return limpiarNombre(nombre).toLowerCase();
  }

  function ordenar(registros) {
    return Object.values(registros || {})
      .filter((r) => r && typeof r.nombre === "string" && typeof r.ms === "number")
      .sort((a, b) => a.ms - b.ms || a.fecha - b.fecha)
      .slice(0, MAXIMO);
  }

  function recordsLocales(almacen) {
    const leer = () => {
      try { return JSON.parse(almacen.getItem(CLAVE_LOCAL)) || {}; } catch { return {}; }
    };
    return {
      compartidos: false,
      async listar(nivel) {
        return ordenar(leer()[nivel]);
      },
      async guardar(nivel, nombre, ms) {
        const todo = leer();
        const tabla = (todo[nivel] ||= {});
        const clave = claveDe(nombre);
        const anterior = tabla[clave];
        if (anterior && anterior.ms <= ms) return { mejora: false, mejor: anterior.ms };
        tabla[clave] = { nombre, ms, fecha: Date.now() };
        almacen.setItem(CLAVE_LOCAL, JSON.stringify(todo));
        return { mejora: true, mejor: ms };
      },
    };
  }

  function recordsCompartidos(databaseUrl, pedir = (...a) => fetch(...a)) {
    async function consulta(ruta, parametros = {}, opciones = {}) {
      const url = new URL(databaseUrl);
      url.pathname = "/records/" + ruta.map(encodeURIComponent).join("/") + ".json";
      for (const [k, v] of Object.entries(parametros)) url.searchParams.set(k, v);
      const respuesta = await pedir(url.href, {
        cache: "no-store", signal: AbortSignal.timeout(10000), ...opciones,
      });
      if (!respuesta.ok) throw new Error("La base de datos respondió " + respuesta.status);
      return respuesta.json();
    }
    return {
      compartidos: true,
      async listar(nivel) {
        return ordenar(await consulta([nivel], { orderBy: '"ms"', limitToFirst: MAXIMO }));
      },
      async guardar(nivel, nombre, ms) {
        const ruta = [nivel, claveDe(nombre)];
        const anterior = await consulta(ruta);
        if (anterior && anterior.ms <= ms) return { mejora: false, mejor: anterior.ms };
        await consulta(ruta, {}, {
          method: "PUT",
          body: JSON.stringify({ nombre, ms, fecha: { ".sv": "timestamp" } }),
        });
        return { mejora: true, mejor: ms };
      },
    };
  }

  const api = { limpiarNombre, nombreValido, claveDe, recordsLocales, recordsCompartidos };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Records = api;
})(globalThis);
