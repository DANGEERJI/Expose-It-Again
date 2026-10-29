"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterFormData } from "@/lib/authSchemas";
import { parseAuthError } from "@/lib/authErrors";
import { register as registerApi } from "@/lib/api/auth";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { AuthCard } from "@/components/auth/AuthCard";
import { FormError } from "@/components/auth/FormError";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const [formError, setFormError] = useState<string | null>(null);
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
    defaultValues: {
      userName: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: RegisterFormData) => {
    setFormError(null);
    setRetryAfter(null);
    setIsSubmitting(true);

    try {
      await registerApi(data);

      // Section 8.2: After register, go to /login with ?registered=1
      const destination = nextParam
        ? `/login?registered=1&next=${encodeURIComponent(nextParam)}`
        : "/login?registered=1";

      router.push(destination);
    } catch (err: unknown) {
      const parsed = parseAuthError(err, "register");
      setFormError(parsed.formError);
      if (parsed.retryAfterSeconds) {
        setRetryAfter(parsed.retryAfterSeconds);
      }
      if (parsed.fieldErrors) {
        Object.entries(parsed.fieldErrors).forEach(([field, msg]) => {
          if (field === "userName" || field === "email" || field === "password") {
            setError(field as keyof RegisterFormData, { message: msg });
          }
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const loginHref = nextParam
    ? `/login?next=${encodeURIComponent(nextParam)}`
    : "/login";

  const isRateLimited = retryAfter !== null && retryAfter > 0;

  return (
    <AuthCard
      title="Create an account"
      subtitle="Join your community and highlight civic issues that need attention."
      footerText="Already have an account?"
      footerLinkText="Log in"
      footerLinkHref={loginHref}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
          id="register-username"
          autoComplete="username"
          helperText="3–30 letters, numbers or underscores"
          disabled={isSubmitting || isRateLimited}
          error={errors.userName?.message}
          {...register("userName")}
        />

        <Input
          label="Email"
          id="register-email"
          type="email"
          autoComplete="email"
          helperText="We will never share your email address"
          disabled={isSubmitting || isRateLimited}
          error={errors.email?.message}
          {...register("email")}
        />

        <PasswordInput
          label="Password"
          id="register-password"
          autoComplete="new-password"
          helperText="8–72 characters"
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
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}

export default function RegisterPage() {
  return (
    <AuthSplitLayout>
      <Suspense fallback={<div className="w-full max-w-[26rem] h-[25rem] animate-pulse bg-surface rounded-[--radius-card]" />}>
        <RegisterForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
