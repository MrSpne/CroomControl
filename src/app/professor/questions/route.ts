import { NextResponse } from "next/server";

import { addQuestion, addTheme } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const kind = String(formData.get("kind") ?? "theme");
  const classroomId = String(formData.get("classroomId") ?? "");

  if (kind === "theme") {
    await addTheme(classroomId, String(formData.get("themeName") ?? ""));
  } else {
    await addQuestion({
      classroomId,
      themeId: String(formData.get("themeId") ?? ""),
      prompt: String(formData.get("prompt") ?? ""),
      options: [1, 2, 3, 4].map((index) => String(formData.get(`option${index}`) ?? "")),
      correctIndex: Number(formData.get("correctIndex") ?? "0"),
      explanation: String(formData.get("explanation") ?? ""),
      points: Number(formData.get("points") ?? "2"),
      awardGroupPoints: String(formData.get("awardGroupPoints") ?? "false") === "true",
    });
  }

  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
