import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth, isAdminEmail } from "@/auth";

// Call at the top of every admin page and admin server action. The allowlist is
// re-checked on each call, so removing an email revokes access before the session expires.
export const requireAdmin = cache(async () => {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) redirect("/admin/sign-in");
  if (!isAdminEmail(email)) redirect("/admin/sign-in?error=AccessDenied");
  return { email };
});
