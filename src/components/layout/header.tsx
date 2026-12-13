import Link from "next/link";
import { Bell, UserRound } from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const iconLink = "grid size-10 place-items-center rounded-full border border-line bg-surface";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="text-lg font-extrabold tracking-tight">Drop App</span>
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">Testnet</span>
        </Link>
        <div className="flex gap-2">
          <ThemeToggle />
          <Link href="/notifications" aria-label="Notifications" className={iconLink}><Bell className="size-5" /></Link>
          <Link href="/profile" aria-label="Profile" className={iconLink}><UserRound className="size-5" /></Link>
        </div>
      </div>
    </header>
  );
}
