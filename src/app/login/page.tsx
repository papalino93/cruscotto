import { login } from "@/app/actions";

export const metadata = { title: "cruscotto — accesso" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold tracking-tight">cruscotto</h1>
      <form action={login} className="flex flex-col gap-3">
        <input name="password" type="password" autoFocus required placeholder="Password" className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 outline-none focus:border-white/40" />
        {e && <p className="text-sm text-red-300">Password errata.</p>}
        <button className="rounded-lg bg-white px-3 py-2 font-medium text-black hover:bg-neutral-200">Entra</button>
      </form>
    </main>
  );
}
