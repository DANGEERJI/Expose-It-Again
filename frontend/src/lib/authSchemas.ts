import { z } from "zod";

export const loginSchema = z.object({
  userName: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  userName: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9_]{3,30}$/,
      "Username must be 3–30 letters, numbers or underscores"
    ),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(255, "Email cannot exceed 255 characters"),
  password: z
    .string()
    .min(8, "Password must be 8–72 characters")
    .max(72, "Password must be 8–72 characters"),
});

export type RegisterFormData = z.infer<typeof registerSchema>;

