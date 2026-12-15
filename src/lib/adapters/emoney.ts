import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getStorageAdapter } from "./storage";

export interface EMoneyExportPayload {
  householdId: string;
  householdName: string;
  tier: string;
  clients: { role: string; firstName: string; lastName: string; dob: string | null; email: string | null }[];
  // One entry per uploaded account statement: nickname + account-type tags (no numbers or balances).
  accounts: { nickname: string; tags: string[]; statementFileName: string | null; statementStorageRef: string | null }[];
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

    const csvRows = [
      ["RecordType", "HouseholdId", "Name", "Role", "AccountTags", "StatementFile"].join(",")
    ];
    for (const c of payload.clients) {
      csvRows.push(["CLIENT", payload.householdId, `"${c.firstName} ${c.lastName}"`, c.role, "", ""].join(","));
    }
    for (const a of payload.accounts) {
      csvRows.push(
        ["ACCOUNT", payload.householdId, `"${(a.nickname || "Account").replace(/"/g, "'")}"`, "", `"${a.tags.join("; ")}"`, `"${a.statementFileName || ""}"`].join(",")
      );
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
      `Clients: ${payload.clients.length} | Account statements: ${payload.accounts.length}`,
      ...payload.accounts.map((a) => `  - ${a.nickname || "Account"}: ${a.tags.join(", ")} (statement: ${a.statementFileName || "n/a"})`),
      "",
      "Next Step: Import CSV/JSON into eMoney and invite client to the eMoney client portal."
    ];
    for (const l of lines) {
      page.drawText(l, { x: 50, y, size: 10, font });
      y -= 16;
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
