import { NextResponse } from "next/server";

import { approveEvent } from "@/lib/repository";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  await approveEvent(id);
  const classroomId = new URL(request.url).searchParams.get("classroom");
  return NextResponse.redirect(
    new URL(
      classroomId ? `/professor?classroom=${classroomId}` : "/professor",
      request.url,
    ),
  );
}
