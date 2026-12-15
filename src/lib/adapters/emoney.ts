import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getStorageAdapter } from "./storage";
import { summaryLines, type HouseholdSummary } from "../summary";

// Masked, display-safe summary only (lib/summary.ts): no full SSN, routing or account numbers.
export interface EMoneyExportPayload {
  householdId: string;
  householdName: string;
  tier: string;
  summary: HouseholdSummary;
}

export interface EMoneyHandoffResult {
  adapter: "ManualExportAdapter" | "ApiAdapter";
  jsonStorageRef: string;
  csvStorageRef: string;
  pdfStorageRef: string;
  exportedAtUtc: string;
}

export interface EMoneyAdapter {
  handoff(payload: EMoneyExportPayload): Promise<EMoneyHandoffResult>;
}

export class ManualExportAdapter implements EMoneyAdapter {
  async handoff(payload: EMoneyExportPayload): Promise<EMoneyHandoffResult> {
    const storage = getStorageAdapter();
    const exportedAtUtc = new Date().toISOString();

    const jsonBuffer = Buffer.from(JSON.stringify({ exportedAtUtc, ...payload }, null, 2), "utf8");
    const jsonStored = await storage.uploadFile({
      householdId: payload.householdId,
      fileName: `emoney-export-${payload.householdId}.json`,
      buffer: jsonBuffer
    });

    const q = (v: string) => `"${String(v ?? "").replace(/"/g, "'")}"`;
    const csvRows = [["RecordType", "HouseholdId", "Section", "Name", "Role", "Detail", "File"].join(",")];
    const sm = payload.summary;
    for (const c of sm.clients) csvRows.push(["CLIENT", payload.householdId, "personal", q(c.name), c.role, q(`DOB ${c.dob}; SSN ${c.ssnMasked || ""}`), ""].join(","));
    for (const k of sm.children) csvRows.push(["CHILD", payload.householdId, "personal", q(k.name), "Child", q(`DOB ${k.dob}`), ""].join(","));
    for (const b of sm.beneficiaries)
      csvRows.push(["BENEFICIARY", payload.householdId, "personal", q(b.fullName), q(b.relationship), q(`${b.percent}% ${b.designation}; SSN ${b.ssnMasked || ""}`), ""].join(","));
    for (const f of sm.funding)
      csvRows.push(["FUNDING_ACCOUNT", payload.householdId, "bank", q(f.bankName), q(f.namesOnAccount), q(`${f.kind}; routing ${f.routingMasked || ""}; account ${f.accountMasked || ""}`), ""].join(","));
    for (const sec of sm.sections) {
      if (sec.notApplicable) csvRows.push(["SECTION_NA", payload.householdId, sec.key, "", "", "", ""].join(","));
      for (const st of sec.statements) csvRows.push(["ACCOUNT", payload.householdId, sec.key, q(st.nickname || "Account"), "", q(st.tags.join("; ")), q(st.fileName || "")].join(","));
      for (const d of sec.documents.filter((x) => x.fileName)) csvRows.push(["DOCUMENT", payload.householdId, sec.key, q(d.label), "", "", q(d.fileName || "")].join(","));
    }
    const csvBuffer = Buffer.from(csvRows.join("\n"), "utf8");
    const csvStored = await storage.uploadFile({
      householdId: payload.householdId,
      fileName: `emoney-export-${payload.householdId}.csv`,
      buffer: csvBuffer
    });

    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([612, 792]);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    let y = 740;
    page.drawText("Vertex Planning Partners - Staff eMoney Handoff Summary", {
      x: 50,
      y,
      size: 14,
      font: bold,
      color: rgb(0.06, 0.17, 0.3)
    });
    y -= 24;
    const lines = [
      `Household ID: ${payload.householdId}`,
      `Household: ${payload.householdName} (Tier: ${payload.tier})`,
      `Exported (UTC): ${exportedAtUtc}`,
      ...summaryLines(payload.summary),
      "",
      "Next Step: Import CSV/JSON into eMoney and invite client to the eMoney client portal."
    ];
    let pg = page;
    for (const l of lines) {
      if (y < 50) {
        pg = pdfDoc.addPage([612, 792]);
        y = 740;
      }
      pg.drawText(l.slice(0, 110), { x: 50, y, size: 9, font });
      y -= 13;
    }
    const pdfStored = await storage.uploadFile({
      householdId: payload.householdId,
      fileName: `emoney-staff-summary-${payload.householdId}.pdf`,
      buffer: Buffer.from(await pdfDoc.save())
    });

    return {
      adapter: "ManualExportAdapter",
      jsonStorageRef: jsonStored.storageRef,
      csvStorageRef: csvStored.storageRef,
      pdfStorageRef: pdfStored.storageRef,
      exportedAtUtc
    };
  }
}

export class ApiAdapter implements EMoneyAdapter {
  async handoff(): Promise<EMoneyHandoffResult> {
    if (process.env.EMONEY_API_ENABLED !== "true") {
      throw new Error("eMoney ApiAdapter is disabled unless EMONEY_API_ENABLED=true.");
    }
    throw new Error("eMoney ApiAdapter stub: connect Vertex partner API credentials before enabling.");
  }
}

export function getEMoneyAdapter(): EMoneyAdapter {
  if (process.env.EMONEY_API_ENABLED === "true") {
    return new ApiAdapter();
  }
  return new ManualExportAdapter();
}
