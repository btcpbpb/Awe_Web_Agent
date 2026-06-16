import type { CheckStatus, RunConfig } from "../types.js";

export interface ReadinessContext {
  config: RunConfig;
}

export interface CheckOutcome {
  status: CheckStatus;
  message?: string;
}

/**
 * An extensible readiness check. `required: true` checks are hard gates — a
 * failure aborts the whole run. Optional checks are recorded but never block.
 */
export interface Check {
  readonly name: string;
  readonly required: boolean;
  run(ctx: ReadinessContext): Promise<CheckOutcome>;
}
