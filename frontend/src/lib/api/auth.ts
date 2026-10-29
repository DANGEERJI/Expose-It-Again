import api from "@/lib/axios";
import type { LoginResponse, UserMeResponse } from "@/lib/types";

export interface LoginPayload {
  userName: string;
  password: string;
}

export interface RegisterPayload {
  userName: string;
  email: string;
  password: string;
}

export async function login(payload: LoginPayload): Promise<LoginResponse> {
  const response = await api.post<LoginResponse>("/auth/login", payload);
  return response.data;
}

export async function register(payload: RegisterPayload): Promise<void> {
  await api.post("/auth/register", payload);
}

export async function getCurrentUser(): Promise<UserMeResponse> {
  const response = await api.get<UserMeResponse>("/auth/me");
  return response.data;
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout");
}

export async function refreshToken(): Promise<void> {
  await api.post("/auth/refresh");
}

