import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "amies_session";

// Filtre léger : renvoie vers /connexion s'il n'y a aucun cookie de session.
// La vérification du JWT et des rôles est faite côté serveur dans chaque page (lib/auth.ts).
export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/adhesion/:path*", "/mes-sorties/:path*", "/profil/:path*", "/admin/:path*", "/evenements/proposer"],
};
