/**
 * Example 03 — Curated SAP-backend fixtures (CPQ price, S/4 contract).
 * ===================================================================
 *
 * Run it:
 *   npx tsx examples/03-sap-fixtures.ts
 *
 * WHAT THIS TEACHES
 * -----------------
 * The reusable asset in sap-mock is the *curated fixtures*: ready-made stubs
 * that return plausible, stateful SAP-ish payloads so you can develop and test
 * against CPQ / S/4 offline. This example wires two shipped fixture factories
 * into a MockServer and calls them:
 *
 *   - cpqPriceStub()   -> POST /cpq/v1/price
 *       Echoes back a fabricated price quote whose netAmount/items reflect the
 *       request body (number of line items, currency).
 *   - s4ContractStub() -> GET  /s4/api/contracts/:contractId
 *       Uses the captured `:contractId` path param to echo a fabricated S/4
 *       sales-contract header.
 *
 * All payloads are ENTIRELY SYNTHETIC — no real endpoints, credentials or
 * customer data. That's the whole point: safe, realistic offline fixtures.
 */

import { MockServer, type MockResponse } from "../src/index.js";
import { cpqPriceStub, s4ContractStub } from "../src/fixtures.js";

function show(label: string, res: MockResponse): void {
  console.log(`\n> ${label}`);
  console.log(`  ${res.status}`);
  console.log(JSON.stringify(res.body, null, 2));
}

function main(): void {
  console.log("sap-mock :: example 03 :: curated SAP-backend fixtures");

  // Register both fixtures. Each factory returns a ready-to-use Stub; you can
  // pass a custom id, otherwise sensible defaults ("cpq-price", "s4-contract")
  // are used.
  const server = new MockServer().stub(cpqPriceStub()).stub(s4ContractStub());

  // --- CPQ price: 2 line items -> netAmount reflects them (2 * 1000). ---
  show(
    "CPQ price, 2 items, USD",
    server.handle({
      method: "POST",
      path: "/cpq/v1/price",
      body: { currency: "USD", items: [{ sku: "PROD-1" }, { sku: "PROD-2" }] },
    }),
  );

  // --- CPQ price: empty order -> netAmount 0, no line items. Also shows the
  //     default currency (EUR) when the body omits one. ---
  show(
    "CPQ price, 0 items (defaults to EUR)",
    server.handle({ method: "POST", path: "/cpq/v1/price", body: {} }),
  );

  // --- S/4 contract: the :contractId in the path is captured and echoed back
  //     inside the fabricated contract header. ---
  show(
    "S/4 contract 40000123",
    server.handle({ method: "GET", path: "/s4/api/contracts/40000123" }),
  );

  // These fixtures are ordinary stubs, so interactions are recorded and
  // verify() works exactly as in example 02.
  console.log("\nContract assertions:");
  console.log("  called CPQ price?   ", server.verify({ method: "POST", path: "/cpq/v1/price" }));
  console.log("  fetched a contract? ", server.verify({ method: "GET", path: "/s4/api/contracts/40000123" }));
  console.log(`\nTotal interactions: ${server.interactions().length}`);
}

main();
