import { NextResponse } from "next/server";

import { createOrRebalanceGroups } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const action = String(formData.get("action") ?? "");
  const classroomId = String(formData.get("classroomId") ?? "");
  if (action === "create") {
    await createOrRebalanceGroups(
      classroomId,
      Number(formData.get("count") ?? "3"),
    );
  } else {
    await createOrRebalanceGroups(classroomId, null);
  }

  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
