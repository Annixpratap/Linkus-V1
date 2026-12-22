import { describe, expect, it } from "vitest";
import { linkedGitHubId } from "../src/features/identity/clerk";
import { matchingClerkInvitation } from "../src/features/identity/authentication";

describe("Clerk GitHub account binding", () => {
  it("uses only one linked GitHub numeric provider ID", () => {
    expect(
      linkedGitHubId([
        { provider: "google", providerUserId: "123" },
        { provider: "oauth_github", providerUserId: "98765" },
      ]),
    ).toBe("98765");
  });

  it("rejects missing, ambiguous, and nonnumeric GitHub bindings", () => {
    expect(linkedGitHubId([])).toBeNull();
    expect(
      linkedGitHubId([{ provider: "google", providerUserId: "98765" }]),
    ).toBeNull();
    expect(
      linkedGitHubId([{ provider: "oauth_github", providerUserId: "octocat" }]),
    ).toBeNull();
    expect(
      linkedGitHubId([
        { provider: "github", providerUserId: "123" },
        { provider: "oauth_github", providerUserId: "98765" },
      ]),
    ).toBeNull();
  });
});

describe("Linkus invitation binding", () => {
  const emailInvite = {
    id: "candidate-1",
    email: "candidate@example.com",
    active: true,
    clerkUserId: "user_12345678",
    githubId: null,
  };
  const githubInvite = {
    id: "candidate-2",
    email: "github@example.com",
    active: true,
    clerkUserId: null,
    githubId: "98765",
  };

  it("accepts an explicit Clerk user ID or the invited GitHub numeric ID", () => {
    expect(
      matchingClerkInvitation([emailInvite], "user_12345678", null),
    ).toEqual({ id: "candidate-1" });
    expect(
      matchingClerkInvitation([githubInvite], "user_99999999", "98765"),
    ).toEqual({ id: "candidate-2" });
  });

  it("denies identity collisions, inactive users, and mismatched bindings", () => {
    expect(matchingClerkInvitation([], "user_12345678", null)).toBeNull();
    expect(
      matchingClerkInvitation(
        [emailInvite, githubInvite],
        "user_12345678",
        "98765",
      ),
    ).toBeNull();
    expect(
      matchingClerkInvitation([emailInvite], "user_other", null),
    ).toBeNull();
    expect(
      matchingClerkInvitation([githubInvite], "user_12345678", "12345"),
    ).toBeNull();
    expect(
      matchingClerkInvitation(
        [{ ...emailInvite, active: false }],
        "user_12345678",
        null,
      ),
    ).toBeNull();
  });
});
