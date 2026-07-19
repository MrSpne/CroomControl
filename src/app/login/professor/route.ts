import { NextResponse } from "next/server";

import { establishSession, verifyTeacherLogin } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");

  const teacher = await verifyTeacherLogin(username, password);
  if (!teacher) {
    return NextResponse.redirect(new URL("/login?error=teacher-invalid", request.url));
  }

  await establishSession({
    role: "teacher",
    subjectId: teacher.id,
    displayName: teacher.displayName,
    classroomId: null,
  });

  return NextResponse.redirect(new URL("/professor", request.url));
}
