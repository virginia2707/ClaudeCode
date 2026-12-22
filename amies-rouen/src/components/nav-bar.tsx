import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/actions/auth-actions";
import { APP_NAME } from "@/lib/constants";

export async function NavBar() {
  const user = await getCurrentUser();
  const link = "rounded-full px-3 py-2 text-sm font-medium hover:bg-brand-soft";
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="font-display text-lg font-bold text-brand">
          {APP_NAME}
        </Link>
        <div className="flex flex-wrap items-center gap-1">
          <Link href="/evenements" className={link}>Sorties</Link>
          {user ? (
            <>
              <Link href="/mes-sorties" className={link}>Mes sorties</Link>
              <Link href="/profil" className={link}>Profil</Link>
              {user.role === "ADMIN" && <Link href="/admin" className={`${link} text-brand`}>Admin</Link>}
              <form action={logout}>
                <button className={`${link} cursor-pointer`}>Déconnexion</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/connexion" className={link}>Connexion</Link>
              <Link href="/inscription" className="btn btn-primary btn-sm">Rejoindre</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
