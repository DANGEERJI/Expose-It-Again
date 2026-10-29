/**
 * TypeScript types mirroring the ExposeIT API Contract.
 */

export type Category =
  | "ACCIDENT"
  | "ROAD_DAMAGE"
  | "GARBAGE"
  | "STREET_LIGHT"
  | "WATER_LEAKAGE"
  | "OTHER";

export type MediaType = "IMAGE" | "VIDEO";

export interface PostMediaResponse {
  id: string;
  mediaUrl: string;
  mediaType: MediaType;
}

export interface PostResponse {
  id: string;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  categories: Category[];
  media: PostMediaResponse[];
  likes: number;
  commentCount: number;
  likedByMe: boolean;
  userName: string;
  createdAt: string; // ISO-8601 string
}

export interface CommentResponse {
  id: string;
  content: string;
  userName: string;
  createdAt: string; // ISO-8601 string
  updatedAt: string | null;
  replyCount: number;
  isDeleted: boolean;
}

export interface PagedResponse<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ErrorResponse {
  timeStamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  errors?: Record<string, string>;
}

export interface LoginResponse {
  message: string;
  userName: string;
  role: "USER" | "ADMIN" | string;
}

export interface UserMeResponse {
  userName: string;
  role: "USER" | "ADMIN" | string;
}

export interface LikeStatusResponse {
  liked: boolean;
  likeCount: number;
}

export interface UserProfileResponse {
  userName: string;
  createdAt: string; // ISO-8601 string
  postCount: number;
}

export interface PostCreateRequest {
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  categories?: Category[];
  mediaUrls?: string[];
}

export interface CommentCreateRequest {
  content: string;
}

