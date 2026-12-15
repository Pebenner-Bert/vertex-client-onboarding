import { NextResponse } from "next/server";
import { verifyStaffPassword, createStaffSessionValue, STAFF_COOKIE_NAME } from "@/lib/staff-auth";
import { writeAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  const { password } = await req.json();
  if (!password || !verifyStaffPassword(String(password))) {
    return NextResponse.json({ error: "Invalid staff password." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(STAFF_COOKIE_NAME, createStaffSessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8
  });

  await writeAuditEvent({
    actor: "staff",
    action: "STAFF_LOGIN_SUCCESS",
    details: {}
  });

  return res;
}
