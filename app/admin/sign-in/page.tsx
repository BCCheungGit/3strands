import { redirect } from "next/navigation";
import { auth, isAdminEmail, signIn, signOut } from "@/auth";
import { outlineButton, pageHeading } from "../ui";

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "That Google account doesn't have organizer access.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const [session, { error }] = await Promise.all([auth(), searchParams]);
  const email = session?.user?.email;
  if (isAdminEmail(email)) redirect("/admin");

  const message = error
    ? (ERROR_MESSAGES[String(error)] ?? "Sign-in failed. Please try again.")
    : "";

  return (
    <main className="fustat flex justify-center pt-12 pb-24">
      <div className="w-full max-w-5xl">
        <h1 className={pageHeading}>Organizer Sign-In</h1>
        <p className="mt-4 text-xl">
          Sign in with the Google account on the organizer list.
        </p>
        {email ? (
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/admin/sign-in" });
            }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <span className="text-lg text-black/60">Signed in as {email}</span>
            <button type="submit" className={outlineButton}>
              Sign out
            </button>
          </form>
        ) : (
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/admin" });
            }}
            className="mt-8"
          >
            <button type="submit" className={outlineButton}>
              Sign in with Google
            </button>
          </form>
        )}
        <p aria-live="polite" className="mt-4 min-h-7 text-lg">
          {message}
        </p>
      </div>
    </main>
  );
}
