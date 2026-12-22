type ExternalAccount = {
  provider: string;
  providerUserId: string;
};

// Numeric GitHub IDs are an explicit Linkus binding for GitHub invitees.
// Email/password and Google invitees use an explicit Clerk user ID instead.
export function linkedGitHubId(accounts: ExternalAccount[]): string | null {
  const github = accounts.filter(
    (account) =>
      account.provider === "github" || account.provider === "oauth_github",
  );
  if (github.length !== 1) return null;
  const id = github[0].providerUserId;
  return /^[1-9]\d*$/.test(id) ? id : null;
}
