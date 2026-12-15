import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { sha256Buffer } from "../crypto";
import { getStorageAdapter } from "./storage";

export interface ESignRequest {
  householdId: string;
  householdName: string;
  typedName: string;
  attested: boolean;
  ipAddress: string;
  summaryLines: string[];
}

export interface ESignResult {
  provider: string;
  signedAtUtc: string;
  storageRef: string;
  pdfSha256: string;
}

export interface ESignProvider {
  signAndStore(req: ESignRequest): Promise<ESignResult>;
}

export class DemoSigner implements ESignProvider {
  async signAndStore(req: ESignRequest): Promise<ESignResult> {
    const signedAtUtc = new Date().toISOString();
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([612, 792]);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let y = 740;
    page.drawText("DEMO - NOT A SIGNED DOCUMENT", {
      x: 50,
      y,
      size: 16,
      font: bold,
      color: rgb(0.75, 0.1, 0.1)
    });
    y -= 28;
    page.drawText("Vertex Planning Partners - Client Onboarding Summary", {
      x: 50,
      y,
      size: 13,
      font: bold,
      color: rgb(0.06, 0.17, 0.3)
    });
    y -= 22;

    const lines = [
      `Household ID: ${req.householdId}`,
      `Household: ${req.householdName}`,
      `Typed Signature: ${req.typedName}`,
      `Attestation Accepted: ${req.attested ? "Yes" : "No"}`,
      `Timestamp (UTC): ${signedAtUtc}`,
      `IP Address: ${req.ipAddress}`,
      "",
      "--- Summary (Sensitive Fields Masked) ---",
      ...req.summaryLines
    ];

    let pg = page;
    for (const line of lines) {
      if (y < 60) {
        pg = pdfDoc.addPage([612, 792]);
        pg.drawText("DEMO - NOT A SIGNED DOCUMENT", { x: 50, y: 750, size: 10, font: bold, color: rgb(0.75, 0.1, 0.1) });
        y = 720;
      }
      pg.drawText(line.slice(0, 105), { x: 50, y, size: 9, font, color: rgb(0.15, 0.15, 0.15) });
      y -= 13;
    }

    const pdfBytes = await pdfDoc.save();
    const buffer = Buffer.from(pdfBytes);
    const pdfSha256 = sha256Buffer(buffer);
    const storage = getStorageAdapter();
    const stored = await storage.uploadFile({
      householdId: req.householdId,
      fileName: `onboarding-demo-summary-${req.householdId}.pdf`,
      buffer
    });

    return {
      provider: "DemoSigner",
      signedAtUtc,
      storageRef: stored.storageRef,
      pdfSha256
    };
  }
}

export class DocuSignAdapter implements ESignProvider {
  async signAndStore(): Promise<ESignResult> {
    throw new Error("DocuSignAdapter is stubbed. Configure DocuSign credentials and CCO-approved templates.");
  }
}

export class AdobeSignAdapter implements ESignProvider {
  async signAndStore(): Promise<ESignResult> {
    throw new Error("AdobeSignAdapter is stubbed. Configure Adobe Sign credentials and CCO-approved templates.");
  }
}

export function getESignProvider(): ESignProvider {
  return new DemoSigner();
}
