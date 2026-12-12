import Link from "next/link";
import { Logo } from "@/components/Nav";
import { btn } from "@/components/ui";

export const metadata = { title: "Pagina non trovata" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <Logo className="h-10 w-10" />
      <h1 className="text-xl font-semibold tracking-tight">Pagina non trovata</h1>
      <p className="text-sm text-muted">L’indirizzo non corrisponde a nessuna pagina del cruscotto.</p>
      <Link href="/" className={`${btn.secondary} mt-2`}>Vai ai progetti</Link>
    </main>
  );
}
