import { demoEnabled, signIn } from "@/auth";
const accounts = [
  ["candidate@demo.local", "Maya · Candidate"],
  ["other@demo.local", "Noah · Another candidate"],
  ["professional@demo.local", "Alex · Professional"],
  ["admin@demo.local", "Sam · Administrator"],
  ["employer@northstar.local", "Northstar · Employer"],
  ["employer@orbit.local", "Orbit · Unrelated employer"],
];
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      <p className="eyebrow">Welcome to Linkus</p>
      <h1>Choose your workspace</h1>
      <p className="lead">
        One identity, with permissions checked for every workspace.
      </p>
      {params.error && (
        <p role="alert" className="error">
          Sign-in failed. Check that your account has been provisioned.
        </p>
      )}
      {demoEnabled ? (
        <>
          <div className="notice">
            Local development only. These accounts contain synthetic demo data.
          </div>
          <div className="grid">
            {accounts.map(([email, label]) => (
              <form
                className="card"
                key={email}
                action={async () => {
                  "use server";
                  await signIn("credentials", {
                    email,
                    redirectTo: email.startsWith("admin")
                      ? "/admin"
                      : email.startsWith("employer")
                        ? "/employer"
                        : email.startsWith("professional")
                          ? "/professional"
                          : "/candidate",
                  });
                }}
              >
                <h2>{label}</h2>
                <p className="small muted">{email}</p>
                <button>Continue as {label.split(" · ")[0]}</button>
              </form>
            ))}
          </div>
        </>
      ) : (
        <p>
          Demo identity is disabled. Use your provisioned organization account.
        </p>
      )}
      {process.env.AUTH_GITHUB_ID && (
        <form
          action={async () => {
            "use server";
            await signIn("github", { redirectTo: "/candidate" });
          }}
        >
          <button>Sign in with GitHub</button>
        </form>
      )}
    </>
  );
}
