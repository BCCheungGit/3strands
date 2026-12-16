import "server-only";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  // An unset or empty ADMIN_EMAILS admits nobody.
  const allowed = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: { signIn: "/admin/sign-in", error: "/admin/sign-in" },
  callbacks: {
    signIn({ account, profile }) {
      return (
        account?.provider === "google" &&
        profile?.email_verified === true &&
        isAdminEmail(profile.email)
      );
    },
  },
});
