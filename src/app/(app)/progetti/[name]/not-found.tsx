import Link from "next/link";
import { Empty, btn } from "@/components/ui";

export default function NotFound() {
  return (
    <Empty icon={null}>
      <p className="text-base text-fg">Progetto non trovato</p>
      <p>Forse è stato rinominato o rimosso da Vercel.</p>
      <Link href="/" className={`${btn.secondary} mt-2`}>Torna ai progetti</Link>
    </Empty>
  );
}
