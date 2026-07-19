import { NextResponse } from "next/server";

import { readSession } from "@/lib/auth";
import { submitStudentReport } from "@/lib/repository";

export async function POST(request: Request) {
  const session = await readSession();
  if (!session || session.role !== "student") {
    return NextResponse.redirect(new URL("/login?error=session-aluno", request.url));
  }

  const formData = await request.formData();
  await submitStudentReport({
    ruleId: String(formData.get("ruleId") ?? ""),
    reporterStudentId: session.subjectId,
    targetGroupId: String(formData.get("groupId") ?? ""),
    note: String(formData.get("note") ?? ""),
  });

  return NextResponse.redirect(new URL("/aluno", request.url));
}
