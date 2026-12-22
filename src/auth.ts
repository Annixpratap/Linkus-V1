import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { localDemoIdentity } from "@/features/identity/authentication";
import { clerkKeysPresent } from "@/lib/clerk-config";
export const demoEnabled =
  process.env.NODE_ENV !== "production" &&
  process.env.DEMO_AUTH === "true" &&
  !clerkKeysPresent;
const demoEmails = [
  "candidate@demo.local",
  "other@demo.local",
  "professional@demo.local",
  "admin@demo.local",
  "employer@northstar.local",
  "employer@orbit.local",
];
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    ...(demoEnabled
      ? [
          Credentials({
            name: "Local demo",
            credentials: { email: { label: "Demo email", type: "email" } },
            async authorize(credentials) {
              if (
                typeof credentials.email !== "string" ||
                !demoEmails.includes(credentials.email)
              )
                return null;
              return localDemoIdentity(credentials.email);
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account }) {
      return demoEnabled && account?.provider === "credentials";
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "credentials" && demoEnabled && user?.id) {
        token.sub = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
  pages: { signIn: "/login" },
});
