import { isDemoMode } from "./constants";

// Sensitive identifiers (client / spouse / beneficiary SSNs, funding routing and account numbers, voided check)
// are OFF unless SENSITIVE_FIELDS_ENABLED=true AND demo mode is off. Default in code: off.
// While off, the fields render as disabled placeholders and every save path rejects them and writes nothing.
// Turn on only with app-level login, a separate database and CCO sign-off (Vera round 4, B4-1 / B4-2).
export function sensitiveFieldsEnabled(): boolean {
  return process.env.SENSITIVE_FIELDS_ENABLED === "true" && !isDemoMode();
}

export const SENSITIVE_PLACEHOLDER_LABEL = "Collected securely at launch — demo placeholder";
export const SENSITIVE_DISABLED_ERROR =
  "SSNs, bank routing/account numbers and voided checks are not collected in this demo. They will be collected securely at launch. Nothing was saved.";
export const PLACEHOLDER_SSN = "•••-••-0000";
export const PLACEHOLDER_ROUTING = "•••••0000";
export const PLACEHOLDER_ACCOUNT = "••••0000";
export const SENSITIVE_DOC_TYPES = new Set(["voided_check"]);
