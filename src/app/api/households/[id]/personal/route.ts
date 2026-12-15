import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAuditEvent } from "@/lib/audit";
import { encryptField } from "@/lib/crypto";
import { stripSsnLike } from "@/lib/sanitize";
import { parseSsn } from "@/lib/ssn";
import { sensitiveFieldsEnabled, SENSITIVE_DISABLED_ERROR } from "@/lib/sensitive";
import { loadHousehold } from "@/lib/household";
import {
  readJson,
  readPersonal,
  formatAddress,
  beneficiaryPercentErrors,
  MARITAL_STATUSES,
  MAX_BENEFICIARIES,
  MAX_CHILDREN,
  type Address,
  type BeneficiaryRow,
  type ChildRow,
  type PersonExtra,
  type PersonalExtras
} from "@/lib/personal";
import { personalMissing } from "@/lib/progress";

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const yn = (v: unknown): "Y" | "N" | "" => (v === "Y" || v === "N" ? v : "");

function cleanAddress(raw: unknown): Address {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { street: str(a.street, 120), city: str(a.city, 60), state: str(a.state, 30), zip: str(a.zip, 10) };
}

function cleanPerson(raw: unknown): { cols: Record<string, string | null>; extra: PersonExtra } | { error: string } {
  const p = (stripSsnLike(raw ?? {}) || {}) as Record<string, unknown>;
  const dob = str(p.dob, 10);
  if (dob && !DATE.test(dob)) return { error: "Date of birth must be YYYY-MM-DD." };
  const email = str(p.email, 120);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address." };
  const maritalStatus = MARITAL_STATUSES.includes(str(p.maritalStatus)) ? str(p.maritalStatus) : "";
  const homeAddress = cleanAddress(p.homeAddress);
  const mailingSameAsHome = p.mailingSameAsHome !== false;
  return {
    cols: {
      firstName: str(p.firstName, 60),
      lastName: str(p.lastName, 60),
      dob: dob || null,
      phone: str(p.cellPhone, 30) || null,
      email: email || null,
      address: formatAddress(homeAddress) || null,
      employer: str(p.employer, 100) || null
    },
    extra: {
      middleName: str(p.middleName, 60),
      preferredName: str(p.preferredName, 60),
      citizen: yn(p.citizen),
      maritalStatus,
      homeAddress,
      mailingSameAsHome,
      mailingAddress: mailingSameAsHome ? undefined : cleanAddress(p.mailingAddress),
      homePhone: str(p.homePhone, 30),
      workPhone: str(p.workPhone, 30),
      jobTitle: str(p.jobTitle, 80),
      workAddress: cleanAddress(p.workAddress)
    }
  };
}

// Save Demographic Information: client and spouse (every questionnaire field except ID), up to 4 children
// and up to 5 beneficiaries. Client SSNs are saved via /ssn. A beneficiary's SSN arrives as that row's
// named "ssn" field, is encrypted here, and only its last 4 are kept in clear; it is never logged or returned.
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.id },
    include: { clients: { orderBy: { createdAt: "asc" } } }
  });
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });
  const body = await req.json().catch(() => ({}));

  // 0. Demo: no SSN anywhere in the payload is accepted. Reject the whole request; nothing is written.
  const sensitiveOn = sensitiveFieldsEnabled();
  if (!sensitiveOn) {
    const bens: unknown[] = Array.isArray(body?.beneficiaries) ? body.beneficiaries : [];
    const sentSsn =
      bens.some((b) => b && typeof b === "object" && String((b as Record<string, unknown>).ssn ?? "").trim() !== "") ||
      ["primarySsn", "spouseSsn", "ssn"].some((k) => String(body?.[k] ?? "").trim() !== "");
    if (sentSsn) return NextResponse.json({ error: SENSITIVE_DISABLED_ERROR }, { status: 403 });
  }

  // 1. Beneficiaries first: pull out the named SSN fields before anything is sanitized.
  const prior = readPersonal(household.factFinderJson).beneficiaries || [];
  const benIn: unknown[] = Array.isArray(body?.beneficiaries) ? body.beneficiaries.slice(0, MAX_BENEFICIARIES) : [];
  const beneficiaries: BeneficiaryRow[] = [];
  for (let i = 0; i < benIn.length; i++) {
    const raw = benIn[i];
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const ssnRaw = str(r.ssn, 20);
    const rest = stripSsnLike({ ...r, ssn: undefined }) as Record<string, unknown>;
    const fullName = str(rest.fullName, 100);
    if (!fullName) continue;
    const id = str(rest.id, 40) || `b${Date.now().toString(36)}${i}`;
    const old = prior.find((b) => b.id === id);
    const row: BeneficiaryRow = {
      id,
      fullName,
      relationship: str(rest.relationship, 60),
      percent: Math.max(0, Math.min(100, Number(rest.percent) || 0)),
      designation: rest.designation === "contingent" ? "contingent" : "primary",
      perStirpes: yn(rest.perStirpes),
      ssnEnc: sensitiveOn ? old?.ssnEnc : undefined,
      ssnLast4: sensitiveOn ? old?.ssnLast4 : undefined
    };
    if (ssnRaw && sensitiveOn) {
      const parsed = parseSsn(ssnRaw);
      if ("error" in parsed) return NextResponse.json({ error: `Beneficiary ${i + 1}: ${parsed.error}` }, { status: 400 });
      row.ssnEnc = encryptField(parsed.digits);
      row.ssnLast4 = parsed.digits.slice(-4);
    }
    beneficiaries.push(row);
  }
  const pctErrors = beneficiaryPercentErrors(beneficiaries);
  if (pctErrors.length) return NextResponse.json({ error: pctErrors.join(" ") }, { status: 400 });

  // 2. Client and spouse.
  const primaryIn = cleanPerson(body?.clients?.PRIMARY);
  if ("error" in primaryIn) return NextResponse.json(primaryIn, { status: 400 });
  if (!primaryIn.cols.firstName || !primaryIn.cols.lastName) {
    return NextResponse.json({ error: "Client's first and last name are required." }, { status: 400 });
  }
  const primary = household.clients.find((c) => c.role === "PRIMARY");
  if (!primary) return NextResponse.json({ error: "Primary client not found." }, { status: 404 });

  let spouse = household.clients.find((c) => c.role !== "PRIMARY");
  let spouseIn: ReturnType<typeof cleanPerson> | undefined;
  if (body?.hasSpouse) {
    spouseIn = cleanPerson(body?.clients?.SPOUSE);
    if ("error" in spouseIn) return NextResponse.json(spouseIn, { status: 400 });
    if (!spouseIn.cols.firstName || !spouseIn.cols.lastName) {
      return NextResponse.json({ error: "Spouse's first and last name are required." }, { status: 400 });
    }
  }

  // 3. Children (replaces the old free-form "dependents" list).
  const kidsIn: unknown[] = Array.isArray(body?.children) ? body.children.slice(0, MAX_CHILDREN) : [];
  const children: ChildRow[] = (stripSsnLike(kidsIn) as Record<string, unknown>[])
    .map((k) => ({
      name: str(k?.name, 80),
      dob: DATE.test(str(k?.dob, 10)) ? str(k?.dob, 10) : "",
      maritalStatus: (k?.maritalStatus === "S" || k?.maritalStatus === "M" ? k.maritalStatus : "") as ChildRow["maritalStatus"],
      citizen: yn(k?.citizen)
    }))
    .filter((k) => k.name);

  await prisma.client.update({ where: { id: primary.id }, data: primaryIn.cols as never });
  if (spouseIn && !("error" in spouseIn)) {
    if (spouse) await prisma.client.update({ where: { id: spouse.id }, data: spouseIn.cols as never });
    else
      spouse = await prisma.client.create({
        data: { householdId: params.id, role: "SPOUSE", ...(spouseIn.cols as { firstName: string; lastName: string }) }
      });
  }

  const json = readJson(household.factFinderJson);
  const personal: PersonalExtras = {
    clients: { PRIMARY: primaryIn.extra, ...(spouseIn && !("error" in spouseIn) ? { SPOUSE: spouseIn.extra } : {}) },
    children,
    beneficiaries
  };
  delete json.contactPreference;
  delete json.employer;
  await prisma.household.update({ where: { id: params.id }, data: { factFinderJson: JSON.stringify({ ...json, personal }) } });

  await writeAuditEvent({
    actor: "client",
    householdId: params.id,
    action: "PERSONAL_INFO_SAVED",
    step: "personal",
    details: { hasSpouse: Boolean(spouse), children: children.length, beneficiaries: beneficiaries.length }
  });

  const fresh = await loadHousehold(params.id);
  const missing = fresh ? personalMissing(fresh) : [];
  return NextResponse.json({
    ok: true,
    complete: missing.length === 0,
    missing,
    spouseExists: Boolean(spouse),
    beneficiaries: beneficiaries.map((b) => ({ id: b.id, ssnMasked: b.ssnLast4 ? `•••-••-${b.ssnLast4}` : null }))
  });
}
