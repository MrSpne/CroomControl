import { NextResponse } from "next/server";

import { establishSession, verifyStudentLogin } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const ra = String(formData.get("ra") ?? "");
  const digit = String(formData.get("digit") ?? "");
  const password = String(formData.get("password") ?? "");

  const student = await verifyStudentLogin(ra, digit, password);
  if (!student) {
    return NextResponse.redirect(new URL("/login?error=student-invalid", request.url));
  }

  await establishSession({
    role: "student",
    subjectId: student.id,
    displayName: student.displayName,
    classroomId: student.classroomId,
  });

  return NextResponse.redirect(new URL("/aluno", request.url));
}
