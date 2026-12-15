# Vertex Client Onboarding (Demo)

Next.js (App Router) + TypeScript + Tailwind + Prisma client onboarding portal for **Vertex Planning Partners**, an SEC-registered investment adviser.

## Quick Start (Local Demo)

1. Copy `.env.example` to `.env` and set a 64-character hex `FIELD_ENCRYPTION_KEY`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies, push the SQLite schema, and seed the two fictional example households (`demo-planning-01` and `demo-simple-01`):
   ```bash
   npm install
   npm run db:setup
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` for the client flow and `http://localhost:3000/staff` for the staff overview and audit log.

## Environment Variables

See `.env.example` for all variables (`DEMO_MODE`, `DATABASE_URL`, `FIELD_ENCRYPTION_KEY`, `STAFF_PASSWORD`, `STAFF_SESSION_SECRET`, `RETENTION_YEARS`, `BOX_*`, `EMONEY_API_ENABLED`).

## Before Real Client Use Checklist

- [ ] **CCO Disclosure Text**: Replace the footer placeholder (`Disclosure – CCO-approved text required`) with CCO-approved text.
- [ ] **Branding Assets**: Replace `/public/logo-placeholder.svg` and CSS tokens (`--brand-primary`, `--brand-accent`, `--brand-font`).
- [ ] **Beneficiary SSN Decision**: Obtain CCO written decision on whether beneficiary SSNs should remain excluded or be collected.
- [ ] **Reg S-P Safeguards (17 CFR 248.30)**: Complete written security review, production Postgres encryption at rest, KMS-managed `FIELD_ENCRYPTION_KEY`, MFA for staff, and incident response procedures.
- [ ] **Identity & E-Sign Providers**: Wire production KYC/CIP provider into `src/lib/adapters/identity.ts` and DocuSign/Adobe Sign with CCO-approved documents into `src/lib/adapters/esign.ts`.
- [ ] **Rule 204-2 Retention Confirmation**: Confirm 5-year retention period and WORM/immutable storage location with CCO.
- [ ] **Box Production Folder Approval**: Switch from sandbox to CCO-approved production `BOX_PARENT_FOLDER_ID` and set `DEMO_MODE=false`.
- [ ] **eMoney Handoff**: Confirm whether Vertex has eMoney partner API access or will keep `ManualExportAdapter`.
