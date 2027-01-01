import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { TicketIcon } from "@/components/ui/icons";
import type { CurrentUser } from "@/lib/services/session";

export function SiteHeader({ user }: { user: CurrentUser | null }) {
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="board text-[1.9rem] text-paper" aria-label="VOYRA home">
          voyra<span aria-hidden="true" className="ml-0.5 inline-block size-2 rounded-full bg-amber" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-[0.98rem] font-semibold sm:gap-2">
          <Link href="/bookings" className="flex min-h-11 items-center gap-2 rounded-control px-2.5 hover:bg-ink-raised"><TicketIcon />My bookings</Link>
          {user ? (
            <form action={signOutAction}>
              <button type="submit" className="min-h-11 rounded-control px-2.5 hover:bg-ink-raised" title={`Signed in as ${user.name}`}>Log out</button>
            </form>
          ) : (
            <Link href="/login" className="flex min-h-11 items-center rounded-control px-2.5 hover:bg-ink-raised">Log in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
