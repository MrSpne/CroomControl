import { NextResponse } from "next/server";

import { launchTeacherEvent } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const classroomId = String(formData.get("classroomId") ?? "");
  await launchTeacherEvent({
    classroomId,
    ruleId: String(formData.get("ruleId") ?? ""),
    studentId: String(formData.get("studentId") ?? "") || null,
    groupId: String(formData.get("groupId") ?? "") || null,
    note: String(formData.get("note") ?? ""),
  });
  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
