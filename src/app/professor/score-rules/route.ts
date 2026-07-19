import { NextResponse } from "next/server";

import { addRule } from "@/lib/repository";

export async function POST(request: Request) {
  const formData = await request.formData();
  const classroomId = String(formData.get("classroomId") ?? "");
  await addRule(classroomId, {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    categoryKey: String(formData.get("categoryKey") ?? "challenge_individual") as
      | "behavior"
      | "notebook"
      | "tests"
      | "challenge_individual"
      | "challenge_group",
    direction: String(formData.get("direction") ?? "gain") as "gain" | "loss",
    targetType: String(formData.get("targetType") ?? "student") as
      | "student"
      | "group"
      | "both",
    strategy: String(formData.get("strategy") ?? "fixed") as
      | "fixed"
      | "group_size_scaled"
      | "group_size_scaled_streak",
    points: Number(formData.get("points") ?? "1"),
    groupSizePoints4: Number(formData.get("groupSizePoints4") ?? "0") || null,
    groupSizePoints5: Number(formData.get("groupSizePoints5") ?? "0") || null,
    recoveryWindowLessons:
      Number(formData.get("recoveryWindowLessons") ?? "0") || null,
    maxStreakStep: Number(formData.get("maxStreakStep") ?? "0") || null,
  });
  return NextResponse.redirect(
    new URL(`/professor?classroom=${classroomId}`, request.url),
  );
}
