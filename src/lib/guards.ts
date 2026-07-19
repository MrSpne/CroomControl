import { redirect } from "next/navigation";

import { readSession } from "@/lib/auth";

export async function requireTeacherSession() {
  const session = await readSession();
  if (!session || session.role !== "teacher") {
    redirect("/login?error=session-professor");
  }
  return session;
}

export async function requireStudentSession() {
  const session = await readSession();
  if (!session || session.role !== "student") {
    redirect("/login?error=session-aluno");
  }
  return session;
}
