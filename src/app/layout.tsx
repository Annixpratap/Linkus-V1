import { demoEnabled } from "@/auth";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "./marks";
import WorkspaceLinks from "./workspace-links";
import { ClerkProvider, SignOutButton } from "@clerk/nextjs";
import { signOut } from "@/auth";
import { optionalSessionActor } from "@/lib/session";
import { clerkConfigured } from "@/lib/clerk-config";
import { privacyIntakeAvailable } from "@/features/privacy/service";
import { hasInterviewerApplication } from "@/features/professionals/service";
import "./globals.css";

export const metadata: Metadata = {
  title: "Linkus · Get hired for the work you can do",
  description:
    "Show hiring teams how you solve problems. Build a project profile, interview with a professional and get discovered on a domain leaderboard.",
};

export const dynamic = "force-dynamic";

function IdentityProvider({ children }: { children: React.ReactNode }) {
  return clerkConfigured ? (
    <ClerkProvider signInUrl="/login" signInForceRedirectUrl="/workspace">
      {children}
    </ClerkProvider>
  ) : (
    children
  );
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const identity = await optionalSessionActor();
  const actor = identity?.user;
  const roles = new Set(actor?.roles.map((role) => role.role) ?? []);
  const primaryRole = actor?.roles[0]?.role;
  const isCandidate = roles.has("CANDIDATE");
  const interviews = actor && isCandidate ? await hasInterviewerApplication(actor.id) : false;
  const links = [
    ...(isCandidate
      ? [
          { href: "/candidate", label: "Home" },
          { href: "/candidate/profile", label: "Profile" },
          { href: "/candidate/practice", label: "Practice", also: ["/candidate/quizzes"] },
          { href: "/candidate/interviews", label: "Interviews" },
          { href: "/candidate/visibility", label: "Get discovered" },
        ]
      : []),
    ...(interviews ? [{ href: "/professional", label: "Interviewing" }] : []),
    ...(roles.has("EMPLOYER")
      ? [{ href: "/employer", label: "Find candidates" }]
      : []),
    ...(roles.has("ADMIN")
      ? [{ href: "/admin", label: "Administration" }]
      : []),
  ];
  // Less frequent destinations live in the account menu, not the main bar.
  const accountLinks = [
    ...(isCandidate && !interviews
      ? [{ href: "/professional", label: "Become an interviewer" }]
      : []),
    ...(privacyIntakeAvailable
      ? [{ href: "/account/privacy", label: "Privacy requests" }]
      : []),
  ];

  return (
    <IdentityProvider>
      <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
        <body>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <header className="site-header">
            <nav
              className={actor ? "site-nav is-authenticated" : "site-nav"}
              aria-label="Main navigation"
            >
              <div className="row-start">
                <Link className="brand-link" href="/">
                  <span className="brand-mark" aria-hidden="true">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 12l2 2 4-4" />
                      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                    </svg>
                  </span>
                  <span>
                    linkus<span style={{ color: "var(--brand)" }}>.</span>
                  </span>
                </Link>
                {actor ? (
                  <WorkspaceLinks name={actor.name} items={links} />
                ) : (
                  <div className="nav-links">
                    <Link className="nav-item" href="/#how-it-works">
                      How it works
                    </Link>
                    <Link className="nav-item" href="/#evidence">
                      How ratings work
                    </Link>
                  </div>
                )}
              </div>
              <div className="nav-user">
                {actor ? (
                  <>
                    <details className="account-menu">
                      <summary className="user-pill" aria-label={`Account menu for ${actor.name}`}>
                        <Avatar name={actor.name} small />
                        <span className="account-name">{actor.name}</span>
                      </summary>
                      <div className="account-panel">
                        {primaryRole && (
                          <p className="small muted">Signed in as {primaryRole.toLowerCase()}</p>
                        )}
                        {accountLinks.map((item) => (
                          <Link key={item.href} href={item.href}>{item.label}</Link>
                        ))}
                      </div>
                    </details>
                    {identity?.source === "clerk" ? (
                      <SignOutButton redirectUrl="/login">
                        <button className="nav-button">Sign out</button>
                      </SignOutButton>
                    ) : (
                      <form
                        action={async () => {
                          "use server";
                          await signOut({ redirectTo: "/login" });
                        }}
                      >
                        <button className="nav-button">Sign out</button>
                      </form>
                    )}
                  </>
                ) : (
                  <Link className="button" href="/login">
                    Sign in
                  </Link>
                )}
              </div>
            </nav>
          </header>
          <main id="main" tabIndex={-1}>{children}</main>
          <footer className="site-footer">
            <div className="site-footer-inner">
              <span>
                Linkus · By invitation only
                {demoEnabled && " · Demonstration content"}
              </span>
              <span>
                Practice and interview results support human judgment.
              </span>
            </div>
          </footer>
        </body>
      </html>
    </IdentityProvider>
  );
}
