export interface IdentityVerificationInput {
  householdId: string;
  clientId: string;
  legalName: string;
  dob: string;
  idType: string;
  idIssuingState: string;
  idExpiry: string;
}

export interface IdentityVerificationResult {
  provider: string;
  status: "verified" | "pending_manual_review" | "failed";
  referenceId: string;
  message: string;
}

export interface IdentityVerifier {
  verify(input: IdentityVerificationInput): Promise<IdentityVerificationResult>;
}

export class MockVerifier implements IdentityVerifier {
  async verify(input: IdentityVerificationInput): Promise<IdentityVerificationResult> {
    return {
      provider: "MockVerifier",
      status: "pending_manual_review",
      referenceId: `MOCK-KYC-${input.clientId.slice(-6).toUpperCase()}`,
      message: "Demo mode: identity details recorded and queued for manual review."
    };
  }
}

export function getIdentityVerifier(): IdentityVerifier {
  return new MockVerifier();
}
