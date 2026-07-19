import { NextResponse } from "next/server";

import { drawGroups } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const classroomId = String(formData.get("classroomId") ?? "");
  await drawGroups(classroomId);
  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
