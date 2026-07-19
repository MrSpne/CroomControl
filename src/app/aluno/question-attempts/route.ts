import { NextResponse } from "next/server";

import { readSession } from "@/lib/auth";
import { answerQuestion } from "@/lib/repository";

export async function POST(request: Request) {
  const session = await readSession();
  if (!session || session.role !== "student") {
    return NextResponse.redirect(new URL("/login?error=session-aluno", request.url));
  }

  const formData = await request.formData();
  await answerQuestion({
    studentId: session.subjectId,
    questionId: String(formData.get("questionId") ?? ""),
    optionId: String(formData.get("optionId") ?? ""),
  });

  return NextResponse.redirect(new URL("/aluno", request.url));
}
