const test = require("node:test");
const assert = require("node:assert/strict");
const { NIVELES, Tablero } = require("../js/tablero.js");
const { DESCUBRIR, BANDERA, Grabadora, Reproductor, leer } = require("../js/repeticion.js");

function partida(nivel) {
  const t = new Tablero(NIVELES[nivel]);
  const g = new Grabadora(nivel);
  let ms = 0;
  const hacer = (tipo, i) => {
    g.raton(i % t.columnas + 0.5, Math.floor(i / t.columnas) + 0.5, ms, true);
    g.accion(tipo, i, ms);
    if (tipo === DESCUBRIR) t.descubrir(i); else t.alternarBandera(i);
    ms += 100;
  };
  hacer(DESCUBRIR, 0);
  hacer(BANDERA, t.casillas.findIndex((c) => c.mina));
  t.casillas.forEach((c, i) => { if (!c.mina && !c.abierta) hacer(DESCUBRIR, i); });
  assert.equal(t.estado, "ganado");
  return { t, texto: g.terminar(t, "ganado", ms - 100, 1) };
}

test("una repetición llega al mismo tablero que la partida", () => {
  for (const nivel of Object.keys(NIVELES)) {
    const { t, texto } = partida(nivel);
    const r = leer(texto);
    const rep = new Reproductor(r);
    rep.irA(r.ms);
    assert.deepEqual(rep.tablero.casillas, t.casillas);
    assert.equal(rep.tablero.estado, "ganado");
    rep.irA(0);
    assert.equal(rep.tablero.estado, "jugando");
    assert.ok(rep.tablero.descubiertas < t.descubiertas);
    assert.deepEqual([rep.raton().x, rep.raton().y], [0.5, 0.5]);
  }
});

test("una repetición alterada se rechaza", () => {
  const { texto } = partida("principiante");
  const con = (cambio) => leer(JSON.stringify({ ...JSON.parse(texto), ...cambio }));
  assert.ok(con({}));
  assert.equal(leer("{"), null);
  assert.equal(leer(undefined), null);
  assert.equal(con({ nivel: "constructor" }), null);
  assert.equal(con({ resultado: "<b>" }), null);
  assert.equal(con({ minas: [1, 2] }), null);
  assert.equal(con({ minas: Array(10).fill(999) }), null);
  assert.equal(con({ acciones: [0, 9, 0] }), null);
  assert.equal(con({ acciones: [0, 0, -1] }), null);
  assert.equal(con({ raton: ["a", 0, 0] }), null);
  assert.equal(con({ ms: 1e12 }), null);
});
