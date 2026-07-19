import { NextResponse } from "next/server";

import { drawStudentInGroup } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const classroomId = String(formData.get("classroomId") ?? "");
  await drawStudentInGroup(classroomId, String(formData.get("groupId") ?? ""));
  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
