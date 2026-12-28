const test = require("node:test");
const assert = require("node:assert/strict");
const { NIVELES, Tablero } = require("../js/tablero.js");
const { recordsLocales, nombreValido, claveDe } = require("../js/records.js");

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

test("los récords guardan solo el mejor tiempo de cada nombre", async () => {
  const datos = {};
  const r = recordsLocales({ getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = v; } });
  await r.guardar("experto", "Ana", 5000);
  assert.deepEqual(await r.guardar("experto", "ana", 6000), { mejora: false, mejor: 5000 });
  await r.guardar("experto", "Luis", 4000);
  await r.guardar("experto", "ANA", 3000);
  assert.deepEqual((await r.listar("experto")).map((x) => x.ms), [3000, 4000]);
  assert.ok(nombreValido("José Ñ_1"));
  assert.ok(!nombreValido("a/b") && !nombreValido(""));
  assert.equal(claveDe("  José  P "), "josé p");
});
