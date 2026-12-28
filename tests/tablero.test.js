const test = require("node:test");
const assert = require("node:assert/strict");
const { NIVELES, Tablero } = require("../js/tablero.js");
const fs = require("node:fs");
const path = require("node:path");
const { VERSIONES, versionesNuevas } = require("../js/versiones.js");
const { nombreValido } = require("../js/servidor.js");

test("cada nivel tiene sus minas y el primer clic abre un hueco", () => {
  for (const n of Object.values(NIVELES)) {
    for (let k = 0; k < 200; k++) {
      const t = new Tablero(n);
      const i = Math.floor(Math.random() * t.casillas.length);
      t.descubrir(i);
      assert.equal(t.casillas.filter((c) => c.mina).length, n.minas);
      assert.equal(t.casillas[i].numero, 0);
      assert.notEqual(t.estado, "perdido");
    }
  }
});

test("abrir todo lo que no es mina gana", () => {
  const t = new Tablero(NIVELES.experto);
  t.descubrir(0);
  t.casillas.forEach((c, i) => { if (!c.mina) t.descubrir(i); });
  assert.equal(t.estado, "ganado");
  assert.equal(t.banderas, 99);
});

test("pisar una mina pierde y una bandera protege", () => {
  const t = new Tablero(NIVELES.intermedio);
  t.descubrir(0);
  const m = t.casillas.findIndex((c) => c.mina);
  t.alternarBandera(m);
  t.descubrir(m);
  assert.equal(t.estado, "jugando");
  t.alternarBandera(m);
  t.descubrir(m);
  assert.equal(t.estado, "perdido");
  assert.equal(t.explotada, m);
});

test("descubrir alrededor exige las banderas justas", () => {
  const t = new Tablero(NIVELES.intermedio);
  t.descubrir(0);
  const i = t.casillas.findIndex((c, k) => c.abierta && c.numero &&
    t.vecinas(k).some((v) => !t.casillas[v].abierta && !t.casillas[v].mina));
  const antes = t.descubiertas;
  t.descubrirAlrededor(i);
  assert.equal(t.descubiertas, antes);
  t.vecinas(i).forEach((v) => { if (t.casillas[v].mina) t.alternarBandera(v); });
  t.descubrirAlrededor(i);
  assert.ok(t.descubiertas > antes);
  assert.notEqual(t.estado, "perdido");
});

test("rendirse solo termina una partida en marcha", () => {
  const t = new Tablero(NIVELES.principiante);
  t.rendirse();
  assert.equal(t.estado, "listo");
  t.descubrir(0);
  if (t.estado === "jugando") {
    t.rendirse();
    assert.equal(t.estado, "perdido");
    assert.equal(t.explotada, -1);
  }
});

test("los nombres de jugador coinciden con lo que aceptan las reglas", () => {
  for (const n of ["Ana", "jordan_01", "a-b"]) assert.ok(nombreValido(n), n);
  for (const n of ["", "ab", "-ana", "José", "a b c", "a@b.c", "x".repeat(17)]) assert.ok(!nombreValido(n), n);
});

test("index.html carga los archivos de la versión actual", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const marcas = [...html.matchAll(/(?:src|href)="[^"]+\.(?:js|css)([^"]*)"/g)].map((m) => m[1]);
  assert.ok(marcas.length > 5);
  for (const marca of marcas) assert.equal(marca, "?v=" + VERSIONES[0].version);
});

test("las novedades son las versiones posteriores a la última vista", () => {
  assert.deepEqual(versionesNuevas(VERSIONES[2].version), VERSIONES.slice(0, 2));
  assert.deepEqual(versionesNuevas(VERSIONES[0].version), []);
  assert.deepEqual(versionesNuevas("desconocida"), VERSIONES.slice(0, 1));
});
