"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, makeSession, safeEqual, verifySession } from "@/lib/auth";

export async function login(formData: FormData) {
  const pw = String(formData.get("password") ?? "");
  const expected = process.env.CRUSCOTTO_PASSWORD ?? "";
  if (!expected || !safeEqual(pw, expected)) {
    await new Promise((r) => setTimeout(r, 1000));
    redirect("/login?e=1");
  }
  const s = await makeSession();
  (await cookies()).set(COOKIE, s.value, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: s.maxAge });
  redirect("/");
}

export async function requireSession() {
  if (!(await verifySession((await cookies()).get(COOKIE)?.value))) redirect("/login");
}
