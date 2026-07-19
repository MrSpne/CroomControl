import { NextResponse } from "next/server";

export function redirectWithMessage(path: string, message?: string) {
  const url = new URL(path, "http://localhost");
  if (message) {
    url.searchParams.set("message", message);
  }
  return NextResponse.redirect(url);
}

export function redirectBack(path: string, key: string, value: string) {
  const url = new URL(path, "http://localhost");
  url.searchParams.set(key, value);
  return NextResponse.redirect(url);
}
