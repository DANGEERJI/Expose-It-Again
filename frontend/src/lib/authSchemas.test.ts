import { describe, it, expect } from "vitest";
import { loginSchema, registerSchema } from "./authSchemas";

describe("authSchemas", () => {
  describe("loginSchema", () => {
    it("accepts valid username and password", () => {
      const result = loginSchema.safeParse({
        userName: "rajesh_kumar",
        password: "securePassword123",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.userName).toBe("rajesh_kumar");
      }
    });

    it("trims username whitespace", () => {
      const result = loginSchema.safeParse({
        userName: "  rajesh_kumar  ",
        password: "password123",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.userName).toBe("rajesh_kumar");
      }
    });

    it("rejects empty or whitespace-only username", () => {
      const result = loginSchema.safeParse({
        userName: "   ",
        password: "password123",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Username is required");
      }
    });

    it("rejects empty password", () => {
      const result = loginSchema.safeParse({
        userName: "rajesh",
        password: "",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe("Password is required");
      }
    });
  });

  describe("registerSchema", () => {
    const validData = {
      userName: "citizen_01",
      email: "citizen@example.com",
      password: "Password@123",
    };

    it("accepts valid registration data", () => {
      const result = registerSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    describe("username validation (3-30 letters, numbers, underscores)", () => {
      it("rejects username shorter than 3 characters", () => {
        const result = registerSchema.safeParse({
          ...validData,
          userName: "ab",
        });
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues[0].message).toBe(
            "Username must be 3–30 letters, numbers or underscores"
          );
        }
      });

      it("accepts 3-character username", () => {
        const result = registerSchema.safeParse({
          ...validData,
          userName: "abc",
        });
        expect(result.success).toBe(true);
      });

      it("accepts 30-character username", () => {
        const result = registerSchema.safeParse({
          ...validData,
          userName: "a".repeat(30),
        });
        expect(result.success).toBe(true);
      });

      it("rejects username longer than 30 characters", () => {
        const result = registerSchema.safeParse({
          ...validData,
          userName: "a".repeat(31),
        });
        expect(result.success).toBe(false);
      });

      it("rejects special characters other than underscores", () => {
        const result = registerSchema.safeParse({
          ...validData,
          userName: "user@name!",
        });
        expect(result.success).toBe(false);
      });

      it("rejects spaces within username", () => {
        const result = registerSchema.safeParse({
          ...validData,
          userName: "user name",
        });
        expect(result.success).toBe(false);
      });
    });

    describe("email validation", () => {
      it("rejects invalid email formats", () => {
        const invalidEmails = ["notanemail", "missing@domain", "@nodomain.com", "user@.com"];
        for (const email of invalidEmails) {
          const result = registerSchema.safeParse({ ...validData, email });
          expect(result.success).toBe(false);
        }
      });

      it("rejects emails exceeding 255 characters", () => {
        const longEmail = "a".repeat(250) + "@example.com";
        const result = registerSchema.safeParse({ ...validData, email: longEmail });
        expect(result.success).toBe(false);
      });
    });

    describe("password validation (8-72 characters)", () => {
      it("rejects password shorter than 8 characters", () => {
        const result = registerSchema.safeParse({
          ...validData,
          password: "short",
        });
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues[0].message).toBe(
            "Password must be 8–72 characters"
          );
        }
      });

      it("accepts 8-character password", () => {
        const result = registerSchema.safeParse({
          ...validData,
          password: "12345678",
        });
        expect(result.success).toBe(true);
      });

      it("accepts 72-character password", () => {
        const result = registerSchema.safeParse({
          ...validData,
          password: "a".repeat(72),
        });
        expect(result.success).toBe(true);
      });

      it("rejects password longer than 72 characters", () => {
        const result = registerSchema.safeParse({
          ...validData,
          password: "a".repeat(73),
        });
        expect(result.success).toBe(false);
      });
    });
  });
});

