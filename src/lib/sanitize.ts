// Recursively removes SSN-like data from free-form form payloads before they are stored as JSON.
// - drops any key that looks like an SSN / Social Security field, at any depth (objects and arrays)
// - drops any string value formatted like an SSN (###-##-####), at any depth
// The ONLY SSN inputs the app accepts are named fields that are pulled out and encrypted before this
// filter runs: primarySsn / spouseSsn (POST /ssn -> Client.ssnEncrypted) and each beneficiary row's
// "ssn" (PUT /personal -> encrypted ssnEnc + ssnLast4). Everything else goes through this filter.

const SSN_KEY = /ssn|social[\s_-]*sec/i;
const SSN_VALUE = /\b\d{3}-\d{2}-\d{4}\b/;

export function stripSsnLike(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((v) => !(typeof v === "string" && SSN_VALUE.test(v))).map(stripSsnLike);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SSN_KEY.test(k)) continue;
      if (typeof v === "string" && SSN_VALUE.test(v)) continue;
      out[k] = stripSsnLike(v);
    }
    return out;
  }
  return value;
}

export function stripSsnLikeObject(value: unknown): Record<string, unknown> {
  const cleaned = stripSsnLike(value ?? {});
  return cleaned && typeof cleaned === "object" && !Array.isArray(cleaned) ? (cleaned as Record<string, unknown>) : {};
}
