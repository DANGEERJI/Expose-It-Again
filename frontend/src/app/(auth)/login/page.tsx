"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginFormData } from "@/lib/authSchemas";
import { parseAuthError } from "@/lib/authErrors";
import { login } from "@/lib/api/auth";
import { getUserPrefs } from "@/lib/prefs";
import { getPostLoginRedirect } from "@/lib/routes";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { AuthCard } from "@/components/auth/AuthCard";
import { FormError } from "@/components/auth/FormError";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const registered = searchParams.get("registered") === "1";

  const [formError, setFormError] = useState<string | null>(null);
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
    defaultValues: {
      userName: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setFormError(null);
    setRetryAfter(null);
    setIsSubmitting(true);

    try {
      const response = await login(data);
      const username = response.userName || data.userName;
      const prefs = getUserPrefs(username);

      // Phase 2: compute post-login redirect (safeNext or /dashboard)
      const destination = getPostLoginRedirect(prefs, nextParam);
      router.push(destination);
      router.refresh();
    } catch (err: unknown) {
      const parsed = parseAuthError(err, "login");
      setFormError(parsed.formError);
      if (parsed.retryAfterSeconds) {
        setRetryAfter(parsed.retryAfterSeconds);
      }
      if (parsed.fieldErrors) {
        Object.entries(parsed.fieldErrors).forEach(([field, msg]) => {
          if (field === "userName" || field === "password") {
            setError(field, { message: msg });
          }
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const registerHref = nextParam
    ? `/register?next=${encodeURIComponent(nextParam)}`
    : "/register";

  const isRateLimited = retryAfter !== null && retryAfter > 0;

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to track and report issues in your neighborhood."
      footerText="Don't have an account?"
      footerLinkText="Register"
      footerLinkHref={registerHref}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {/* Success banner if redirected from registration */}
        {registered && !formError && (
          <FormError
            variant="success"
            message="Account created. Log in to continue."
          />
        )}

        {/* Error banner */}
        {formError && (
          <FormError
            message={formError}
            retryAfterSeconds={retryAfter}
            onCountdownComplete={() => {
              setRetryAfter(null);
              setFormError(null);
            }}
          />
        )}

        <Input
          label="Username"
          id="login-username"
          autoComplete="username"
          disabled={isSubmitting || isRateLimited}
          error={errors.userName?.message}
          {...register("userName")}
        />

        <PasswordInput
          label="Password"
          id="login-password"
          autoComplete="current-password"
          disabled={isSubmitting || isRateLimited}
          error={errors.password?.message}
          {...register("password")}
        />

        <Button
          type="submit"
          variant="primary"
          fullWidth
          loading={isSubmitting}
          disabled={isSubmitting || isRateLimited}
          className="mt-2"
        >
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <AuthSplitLayout>
      <Suspense fallback={<div className="w-full max-w-[26rem] h-[22.5rem] animate-pulse bg-surface rounded-[--radius-card]" />}>
        <LoginForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
