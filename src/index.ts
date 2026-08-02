/**
 * Serves curated, stateful SAP-backend fixtures and records interactions for contract verification.
 *
 * This is the core abstraction of sap-mock. The starter implementation is
 * intentionally minimal — a documented foundation that tests can exercise.
 */
export class MockServer {
  /** Human-readable description of what this component does. */
  describe(): string {
    return "sap-mock: SAP-backend contract-mock and contract-testing service — realistic, stateful fixtures for CPQ/CPS/S4/CRM so you can develop and test offline.";
  }

  /** Placeholder primary operation — total and trivial so the scaffold is green. */
  accepts(input: string | null | undefined): boolean {
    return typeof input === "string" && input.trim().length > 0;
  }
}
