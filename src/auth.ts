import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import { db } from "@/lib/db";
export const demoEnabled =
  process.env.NODE_ENV !== "production" && process.env.DEMO_AUTH === "true";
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
              return db.user.findFirst({
                where: { email: credentials.email, active: true },
              });
            },
          }),
        ]
      : []),
    ...(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET
      ? [GitHub]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "credentials") return demoEnabled;
      if (!user.email || user.email.endsWith(".local")) return false;
      return !!(await db.user.findFirst({
        where: { email: user.email, active: true },
      }));
    },
    async jwt({ token, user }) {
      if (user?.email)
        token.sub = (await db.user.findUnique({ where: { email: user.email } }))
          ?.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
  pages: { signIn: "/login" },
});
