import { demoEnabled, signIn } from "@/auth";
import { SignIn, SignOutButton } from "@clerk/nextjs";
import { auth as clerkAuth } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/clerk-config";
import { optionalActor } from "@/lib/session";
import { redirect } from "next/navigation";
import { Avatar } from "../marks";
import { Suspense } from "react";

const accounts = [
  {
    email: "candidate@demo.local",
    label: "Maya · Candidate",
    role: "Candidate",
    badgeClass: "badge-brand",
    summary:
      "Practice, book a professional interview and choose which companies can find your profile.",
    redirectTo: "/candidate",
  },
  {
    email: "other@demo.local",
    label: "Noah · Another candidate",
    role: "Candidate",
    badgeClass: "badge-brand",
    summary:
      "Secondary candidate account for testing ownership isolation and independent attempts.",
    redirectTo: "/candidate",
  },
  {
    email: "professional@demo.local",
    label: "Alex · Professional",
    role: "Interviewer Applicant",
    badgeClass: "badge-warning",
    summary:
      "Submit domain experience and references to apply for interviewer verification.",
    redirectTo: "/professional",
  },
  {
    email: "admin@demo.local",
    label: "Sam · Administrator",
    role: "Platform Admin",
    badgeClass: "badge-danger",
    summary:
      "Review interviewer applications, manage domains/syllabi, publish drafts, and provision employers.",
    redirectTo: "/admin",
  },
  {
    email: "employer@northstar.local",
    label: "Northstar · Employer",
    role: "Employer (Northstar Labs)",
    badgeClass: "badge-success",
    summary: "Browse domain leaderboards, inspect project interviews and shortlist candidates.",
    redirectTo: "/employer",
  },
  {
    email: "employer@orbit.local",
    label: "Orbit · Unrelated employer",
    role: "Employer (Orbit Systems)",
    badgeClass: "badge-neutral",
    summary:
      "Separate organization account to verify tenant isolation and revocation.",
    redirectTo: "/employer",
  },
];

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const clerkUserId = clerkConfigured ? (await clerkAuth()).userId : null;
  if (clerkUserId && (await optionalActor())) redirect("/workspace");
  return (
    <>
      <p className="eyebrow">Workspace sign-in</p>
      <h1>{clerkConfigured ? "Sign in to Linkus" : "Choose your workspace"}</h1>
      <p className="lead">Sign in to the workspace assigned to your account.</p>

      {params.error && (
        <p role="alert" className="error" style={{ marginBottom: 20 }}>
          {params.error === "workspace"
            ? "Your account has no assigned workspace. Contact an administrator."
            : params.error === "access"
              ? "This account is inactive or no longer has access. Contact an administrator."
              : "Sign-in failed. Check that your account is active and provisioned."}
        </p>
      )}

      {clerkConfigured ? (
        clerkUserId ? (
          <section className="profile-section">
            <div>
              <p className="eyebrow">Signed in with Clerk</p>
              <h2>Check your invitation.</h2>
            </div>
            <div>
              <p className="muted">
                Your session is active. An operator must bind this Clerk account
                or its numeric GitHub account ID to an active Linkus invitation
                before it can open a workspace.
              </p>
              <div className="row-start">
                <a className="button" href="/workspace">
                  Open workspace
                </a>
                <SignOutButton redirectUrl="/login">
                  <button className="secondary">Sign out</button>
                </SignOutButton>
              </div>
            </div>
          </section>
        ) : (
          <section aria-label="Account sign-in">
            <p className="muted">
              Use your invited account to sign in with email and password,
              Google, or GitHub.
            </p>
            <Suspense fallback={<p>Loading sign-in…</p>}>
              <SignIn
                routing="hash"
                forceRedirectUrl="/workspace"
                withSignUp={false}
                appearance={{
                  variables: {
                    colorPrimary: "#3548e0",
                    colorBackground: "#ffffff",
                    borderRadius: "12px",
                    fontFamily: "DM Sans, Arial, sans-serif",
                  },
                }}
              />
            </Suspense>
          </section>
        )
      ) : demoEnabled ? (
        <>
          <div className="notice">
            <strong>Local development mode:</strong> These identities use
            synthetic demo records and are automatically disabled in production.
          </div>
          <div className="grid">
            {accounts.map((account) => (
              <form
                className="card card-interactive"
                key={account.email}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
                action={async () => {
                  "use server";
                  await signIn("credentials", {
                    email: account.email,
                    redirectTo: account.redirectTo,
                  });
                }}
              >
                <div>
                  <div className="row-start" style={{ marginBottom: 16 }}>
                    <Avatar name={account.label.split(" · ")[0]} />
                    <span className={`badge ${account.badgeClass}`} style={{ margin: 0 }}>
                      {account.role}
                    </span>
                  </div>
                  <h2 style={{ fontSize: "1.25rem" }}>{account.label}</h2>
                  <p className="small muted" style={{ marginBottom: 10 }}>
                    {account.email}
                  </p>
                  <p className="small muted">{account.summary}</p>
                </div>
                <button style={{ width: "100%", marginTop: 8 }}>
                  Continue as {account.label.split(" · ")[0]}
                </button>
              </form>
            ))}
          </div>
        </>
      ) : (
        <section className="profile-section">
          <div>
            <h2>Sign-in is not configured.</h2>
          </div>
          <p className="muted">
            An operator must configure Clerk sign-in before real accounts can
            use this application.
          </p>
        </section>
      )}
    </>
  );
}
