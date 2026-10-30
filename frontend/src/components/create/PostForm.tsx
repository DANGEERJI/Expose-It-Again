"use client";

import React, { useState, useEffect } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AxiosError } from "axios";
import api from "@/lib/axios";
import type { PostResponse, PostCategory } from "@/lib/types";
import { CategoryPicker } from "./CategoryPicker";
import { LocationField } from "./LocationField";
import { Button } from "@/components/ui/Button";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

const postSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be at most 200 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(5000, "Description must be at most 5000 characters"),
  categories: z
    .array(z.string())
    .min(1, "Select at least 1 category")
    .max(3, "Select at most 3 categories"),
  latitude: z.number({ required_error: "Location is required" }),
  longitude: z.number({ required_error: "Location is required" }),
});

type PostFormData = z.infer<typeof postSchema>;

export function PostForm() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [isOutsideIndia, setIsOutsideIndia] = useState(false);
  const [rateLimitError, setRateLimitError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PostFormData>({
    resolver: zodResolver(postSchema),
    mode: "onChange",
    defaultValues: {
      title: "",
      description: "",
      categories: [],
      latitude: undefined,
      longitude: undefined,
    },
  });

  const titleValue = useWatch({ control, name: "title" }) || "";
  const descValue = useWatch({ control, name: "description" }) || "";
  const latValue = useWatch({ control, name: "latitude" });
  const lonValue = useWatch({ control, name: "longitude" });

  const hasLocation = latValue !== undefined && lonValue !== undefined;

  // beforeunload warning only when dirty and not submitting
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !isSubmitting) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, isSubmitting]);

  const onSubmit = async (data: PostFormData) => {
    if (isOutsideIndia) return;

    setRateLimitError(null);
    setServerError(null);

    try {
      const res = await api.post<PostResponse>("/posts", {
        title: data.title,
        description: data.description,
        categories: data.categories,
        latitude: data.latitude,
        longitude: data.longitude,
      });

      const newPost = res.data;

      // Invalidate relevant queries
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
      await queryClient.invalidateQueries({ queryKey: ["states-summary"] });

      toast.success("Issue reported");
      router.push(`/post/${newPost.id}`);
    } catch (err: unknown) {
      if (err instanceof AxiosError && err.response) {
        const { status, data: errData } = err.response;

        if (status === 429) {
          setRateLimitError(
            "You are posting too quickly. The limit is 5 issues per minute. Please wait a moment before trying again."
          );
          return;
        }

        // Map backend errors object to form fields
        if (errData?.errors && typeof errData.errors === "object") {
          let hasMapped = false;
          Object.entries(errData.errors).forEach(([field, msg]) => {
            const message = String(msg);
            if (field === "title") {
              setError("title", { type: "server", message });
              hasMapped = true;
            } else if (field === "description") {
              setError("description", { type: "server", message });
              hasMapped = true;
            } else if (field === "categories") {
              setError("categories", { type: "server", message });
              hasMapped = true;
            } else if (field === "latitude" || field === "longitude" || field === "location") {
              setServerError(message);
              hasMapped = true;
            }
          });
          if (!hasMapped && errData.message) {
            setServerError(errData.message);
          }
        } else if (errData?.message) {
          setServerError(errData.message);
        } else {
          setServerError("Failed to report issue. Please try again.");
        }
      } else {
        setServerError("Network error. Please check your connection and try again.");
      }
    }
  };

  const isSubmitDisabled =
    !hasLocation || isOutsideIndia || isSubmitting;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
      {/* 429 Banner */}
      {rateLimitError && (
        <div
          className="flex items-start gap-3 p-3.5 rounded-[--radius-card] bg-danger/10 border border-danger/30 text-danger text-sm"
          role="alert"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{rateLimitError}</div>
        </div>
      )}

      {/* General Server Error Banner */}
      {serverError && (
        <div
          className="flex items-start gap-3 p-3.5 rounded-[--radius-card] bg-danger/10 border border-danger/30 text-danger text-sm"
          role="alert"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{serverError}</div>
        </div>
      )}

      {/* Title */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="create-post-title" className="text-sm font-medium text-fg">
            Title <span className="text-accent">*</span>
          </label>
          <span
            className={cn(
              "text-xs transition-colors",
              titleValue.length > 200 ? "text-danger font-semibold" : "text-fg-muted"
            )}
          >
            {titleValue.length}/200
          </span>
        </div>
        <input
          id="create-post-title"
          type="text"
          disabled={isSubmitting}
          maxLength={200}
          placeholder="Brief, specific summary of the civic issue"
          className={cn(
            "w-full px-3.5 py-2.5 rounded-[--radius-btn] bg-surface border border-line text-sm text-fg placeholder:text-fg-subtle transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent",
            errors.title && "border-danger focus:ring-danger focus:border-danger",
            isSubmitting && "opacity-60 cursor-not-allowed"
          )}
          {...register("title")}
        />
        {errors.title && (
          <p className="text-xs text-danger font-medium mt-0.5" role="alert">
            {errors.title.message}
          </p>
        )}
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="create-post-description" className="text-sm font-medium text-fg">
            Description <span className="text-accent">*</span>
          </label>
          <span
            className={cn(
              "text-xs transition-colors",
              descValue.length > 5000 ? "text-danger font-semibold" : "text-fg-muted"
            )}
          >
            {descValue.length}/5000
          </span>
        </div>
        <textarea
          id="create-post-description"
          rows={5}
          disabled={isSubmitting}
          maxLength={5000}
          placeholder="Detailed description of the issue, location landmarks, and hazard impact"
          className={cn(
            "w-full px-3.5 py-2.5 rounded-[--radius-btn] bg-surface border border-line text-sm text-fg placeholder:text-fg-subtle transition-colors resize-y min-h-[7.5rem]",
            "focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent",
            errors.description && "border-danger focus:ring-danger focus:border-danger",
            isSubmitting && "opacity-60 cursor-not-allowed"
          )}
          {...register("description")}
        />
        {errors.description && (
          <p className="text-xs text-danger font-medium mt-0.5" role="alert">
            {errors.description.message}
          </p>
        )}
      </div>

      {/* CategoryPicker */}
      <Controller
        name="categories"
        control={control}
        render={({ field }) => (
          <CategoryPicker
            selected={(field.value || []) as PostCategory[]}
            onChange={(cats) => field.onChange(cats)}
            error={errors.categories?.message}
            disabled={isSubmitting}
          />
        )}
      />

      {/* LocationField */}
      <LocationField
        value={hasLocation ? { lat: latValue, lon: lonValue } : null}
        disabled={isSubmitting}
        error={errors.latitude?.message || errors.longitude?.message}
        onChange={(coords) => {
          if (coords) {
            setValue("latitude", coords.lat, { shouldValidate: true, shouldDirty: true });
            setValue("longitude", coords.lon, { shouldValidate: true, shouldDirty: true });
          } else {
            setValue("latitude", undefined as unknown as number, { shouldValidate: true, shouldDirty: true });
            setValue("longitude", undefined as unknown as number, { shouldValidate: true, shouldDirty: true });
          }
        }}
        onStateResolved={(_, outside) => {
          setIsOutsideIndia(outside);
        }}
      />

      {/* Muted photo note */}
      <div className="text-xs text-fg-subtle italic">
        Photo uploads aren&apos;t available yet.
      </div>

      {/* Submit Button */}
      <div className="pt-2">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={isSubmitDisabled}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Submitting issue...
            </>
          ) : (
            "Report Issue"
          )}
        </Button>
      </div>
    </form>
  );
}
