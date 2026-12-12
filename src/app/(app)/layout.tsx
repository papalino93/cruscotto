import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { getOverview } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const o = await getOverview().catch(() => null);
  const open = o?.actions ?? [];
  const tone = open.some((a) => a.level === "red") ? "bad" : open.some((a) => a.level === "yellow") ? "warn" : undefined;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-3 focus:py-2 focus:text-bg">Vai al contenuto</a>
      <Nav problems={open.length} problemsTone={tone} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>
      <Footer />
      {/* spazio per la barra di navigazione in basso su telefono e tablet stretti */}
      <div className="h-[calc(3.5rem+env(safe-area-inset-bottom))] md:hidden" aria-hidden />
    </>
  );
}
