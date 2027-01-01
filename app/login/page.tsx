import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { PageHeading } from "@/components/ui/page-heading";
import { safeNextPath } from "@/lib/domain/redirects";
import { getCurrentUser } from "@/lib/services/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  if (await getCurrentUser()) redirect(next);
  return (
    <div className="mx-auto w-full max-w-md px-4">
      <PageHeading title="Welcome back">{next === "/checkout" ? "One step left. Your booking continues right after this." : null}</PageHeading>
      <AuthForm mode="login" next={next} notice={params.notice === "confirmed" ? "Your email is confirmed. Log in to continue." : undefined} />
    </div>
  );
}
