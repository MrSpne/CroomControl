import { NextResponse } from "next/server";

import { importStudentsFromCsv } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const csv = String(formData.get("csv") ?? "");
  const classroomId = String(formData.get("classroomId") ?? "");
  await importStudentsFromCsv(csv, classroomId);
  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
