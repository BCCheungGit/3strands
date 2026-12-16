import { signOut } from "@/auth";
import { requireAdmin } from "@/lib/dal";
import { AdminMatcher } from "./AdminMatcher";
import { outlineButton, pageHeading } from "./ui";

export default async function AdminPage() {
  const { email } = await requireAdmin();

  return (
    <main className="fustat flex justify-center pt-12 pb-24">
      <div className="w-full max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <h1 className={pageHeading}>Table Matcher</h1>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
            className="flex flex-wrap items-center gap-4"
          >
            <span className="text-lg text-black/60">{email}</span>
            <button type="submit" className={outlineButton}>
              Sign out
            </button>
          </form>
        </div>
        <AdminMatcher />
      </div>
    </main>
  );
}
