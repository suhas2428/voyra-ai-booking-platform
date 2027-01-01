"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { userDb } from "@/lib/db/clients";
import { safeNextPath } from "@/lib/domain/redirects";
import { serverEnv } from "@/lib/env";
import { AppError, toResult } from "@/lib/services/errors";
import { signInSchema, signUpSchema, validate } from "@/lib/validation/schemas";

export interface AuthFormState {
  status: "idle" | "error" | "check-email";
  message: string;
  email: string;
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password do not match. Check both and try again.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you.",
  user_already_exists: "You already have an account with this email. Log in instead.",
  email_address_invalid: "This email address cannot be used. Check the spelling, or try another one.",
  weak_password: "Choose a stronger password with at least 8 characters.",
  over_email_send_rate_limit: "Too many emails were sent. Wait a few minutes and try again.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
};

function authError(error: { code?: string | undefined; message: string }): AppError {
  const message = error.code ? AUTH_MESSAGES[error.code] : undefined;
  if (!message) console.error("[auth]", error.code ?? "", error.message);
  return message ? new AppError("INVALID_INPUT", message) : new AppError("UNAVAILABLE");
}

const formText = (form: FormData, key: string): string => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};

export async function signInAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const result = await toResult(async () => {
    const { email, password } = validate(signInSchema, { email: formText(form, "email"), password: formText(form, "password") });
    const { error } = await (await userDb()).auth.signInWithPassword({ email, password });
    if (error) throw authError(error);
  });
  if (!result.ok) return { status: "error", message: result.error.message, email: formText(form, "email") };
  revalidatePath("/", "layout");
  redirect(safeNextPath(formText(form, "next")));
}

export async function signUpAction(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const next = safeNextPath(formText(form, "next"));
  const result = await toResult(async () => {
    const { name, email, password } = validate(signUpSchema, {
      name: formText(form, "name"), email: formText(form, "email"), password: formText(form, "password"),
    });
    const { data, error } = await (await userDb()).auth.signUp({
      email, password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${serverEnv().SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) throw authError(error);
    return { isSignedIn: data.session !== null, email };
  });
  if (!result.ok) return { status: "error", message: result.error.message, email: formText(form, "email") };
  if (!result.data.isSignedIn) return { status: "check-email", message: "", email: result.data.email };
  revalidatePath("/", "layout");
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  await (await userDb()).auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
