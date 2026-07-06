// Tests de numeroALetras — correr con: node --test server/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { numeroALetras, pesosEnLetras } from "../src/lib/numeroALetras.js";

test("unidades y especiales", () => {
  assert.equal(numeroALetras(0), "cero");
  assert.equal(numeroALetras(1), "uno");
  assert.equal(numeroALetras(9), "nueve");
  assert.equal(numeroALetras(15), "quince");
  assert.equal(numeroALetras(21), "veintiuno");
  assert.equal(numeroALetras(29), "veintinueve");
});

test("decenas y centenas", () => {
  assert.equal(numeroALetras(30), "treinta");
  assert.equal(numeroALetras(31), "treinta y uno");
  assert.equal(numeroALetras(99), "noventa y nueve");
  assert.equal(numeroALetras(100), "cien");
  assert.equal(numeroALetras(101), "ciento uno");
  assert.equal(numeroALetras(555), "quinientos cincuenta y cinco");
  assert.equal(numeroALetras(999), "novecientos noventa y nueve");
});

test("miles", () => {
  assert.equal(numeroALetras(1000), "mil");
  assert.equal(numeroALetras(1001), "mil uno");
  assert.equal(numeroALetras(2024), "dos mil veinticuatro");
  assert.equal(numeroALetras(21000), "veintiún mil");
  assert.equal(numeroALetras(100000), "cien mil");
  assert.equal(numeroALetras(451000), "cuatrocientos cincuenta y un mil");
  assert.equal(numeroALetras(999999), "novecientos noventa y nueve mil novecientos noventa y nueve");
});

test("millones", () => {
  assert.equal(numeroALetras(1_000_000), "un millón");
  assert.equal(numeroALetras(2_000_000), "dos millones");
  assert.equal(numeroALetras(1_250_000), "un millón doscientos cincuenta mil");
  assert.equal(numeroALetras(3_500_500), "tres millones quinientos mil quinientos");
  assert.equal(numeroALetras(1_000_000_000), "mil millones");
  assert.equal(numeroALetras(2_500_000_000), "dos mil quinientos millones");
});

test("montos tipicos de cuenta de cobro", () => {
  assert.equal(pesosEnLetras(800000), "Ochocientos mil pesos colombianos M/CTE");
  assert.equal(pesosEnLetras(1_500_000), "Un millón quinientos mil pesos colombianos M/CTE");
  assert.equal(pesosEnLetras(350000), "Trescientos cincuenta mil pesos colombianos M/CTE");
});

test("entradas raras no explotan", () => {
  assert.equal(numeroALetras(-5), "cinco"); // valor absoluto
  assert.equal(numeroALetras(12.9), "doce"); // trunca decimales
  assert.equal(numeroALetras("no-numero"), "cero");
});
