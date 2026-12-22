// Real sign-in is enabled only when both keys are configured. The local
// synthetic demo remains available without a Clerk application.
const publishableKey = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const secretKey = Boolean(process.env.CLERK_SECRET_KEY);

export const clerkConfigured = publishableKey && secretKey;
export const clerkKeysPresent = publishableKey || secretKey;
