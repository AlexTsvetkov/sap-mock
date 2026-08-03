/**
 * Synthetic SAP-ish stub factories.
 *
 * These return plausible-looking but ENTIRELY MADE-UP JSON shapes for common
 * SAP backend calls (CPQ pricing, S/4 sales contracts). No real endpoints,
 * credentials, or customer data — purely illustrative fixtures for offline
 * development and contract testing.
 */
import type { MockRequest, Stub } from "./types.js";
import { PARAMS_KEY } from "./index.js";

/**
 * CPQ price lookup: `POST /cpq/v1/price`.
 *
 * Echoes back a deterministic, fabricated price quote so downstream code can
 * be exercised without a live CPQ tenant.
 */
export function cpqPriceStub(id = "cpq-price"): Stub {
  return {
    id,
    when: { method: "POST", path: "/cpq/v1/price" },
    respond: (req: MockRequest): { status: number; body: unknown } => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const items = Array.isArray(body.items) ? body.items : [];
      const currency = typeof body.currency === "string" ? body.currency : "EUR";
      const netAmount = items.length * 1000;
      return {
        status: 200,
        body: {
          quoteId: "Q-0000-MOCK",
          currency,
          netAmount,
          taxAmount: Math.round(netAmount * 0.19 * 100) / 100,
          items: items.map((_, i) => ({
            lineId: i + 1,
            listPrice: 1000,
            discountPercent: 0,
          })),
          pricedAt: "2026-01-01T00:00:00.000Z",
        },
      };
    },
  };
}

/**
 * S/4 sales contract fetch: `GET /s4/api/contracts/:contractId`.
 *
 * Uses captured path params (via the shared state map) to echo the requested
 * contract id back inside a fabricated contract header.
 */
export function s4ContractStub(id = "s4-contract"): Stub {
  return {
    id,
    when: { method: "GET", path: "/s4/api/contracts/:contractId" },
    respond: (_req: MockRequest, state: Map<string, unknown>): { status: number; body: unknown } => {
      const params = (state.get(PARAMS_KEY) ?? {}) as Record<string, string>;
      const contractId = params.contractId ?? "UNKNOWN";
      return {
        status: 200,
        body: {
          contractId,
          type: "ZQP1",
          salesOrg: "0001",
          soldTo: "0000123456",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
          status: "RELEASED",
          items: [
            { itemNo: "000010", material: "MOCK-MAT-001", quantity: 1 },
          ],
        },
      };
    },
  };
}
