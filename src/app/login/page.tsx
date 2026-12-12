import { login } from "@/app/actions";
import { Logo } from "@/components/Nav";
import { btn, field } from "@/components/ui";
import { Footer } from "@/components/Footer";

export const metadata = { title: "Accesso" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <>
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="h-12 w-12" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">cruscotto</h1>
            <p className="text-sm text-muted">Lo stato di tutti i tuoi progetti</p>
          </div>
        </div>
        <form action={login} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <label htmlFor="password" className="text-xs font-medium text-muted">Password</label>
          <input id="password" name="password" type="password" autoFocus required autoComplete="current-password" aria-invalid={e ? true : undefined} aria-describedby={e ? "err" : undefined} className={field} />
          {e && <p id="err" role="alert" className="text-sm text-bad">Password errata, riprova.</p>}
          <button className={`${btn.primary} mt-1 w-full`}>Entra</button>
        </form>
      </div>
    </main>
    <Footer />
    </>
  );
}
