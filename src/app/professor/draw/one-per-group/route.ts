import { NextResponse } from "next/server";

import { drawOneStudentPerGroup } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const classroomId = String(formData.get("classroomId") ?? "");
  await drawOneStudentPerGroup(classroomId);
  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
