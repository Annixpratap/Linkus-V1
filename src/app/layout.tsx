import type { Metadata } from "next";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import "./globals.css";
export const metadata: Metadata = {
  title: "Linkus · Skills with evidence",
  description:
    "Study, assess, and share domain-specific skill evidence on your terms.",
};
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header>
          <nav aria-label="Main navigation">
            <Link className="brand" href="/">
              linkus<span>.</span>
            </Link>
            <Link href="/candidate">Learn & assess</Link>
            <Link href="/professional">Interviewers</Link>
            <Link href="/employer">Employer</Link>
            {session?.user ? (
              <>
                <span className="small muted">{session.user.name}</span>
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/login" });
                  }}
                >
                  <button className="nav-button">Sign out</button>
                </form>
              </>
            ) : (
              <Link className="button" href="/login">
                Sign in
              </Link>
            )}
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          Linkus · Phase 1 pilot · Synthetic assessment content. Evidence
          supports human judgment.
        </footer>
      </body>
    </html>
  );
}
