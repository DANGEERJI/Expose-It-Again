/**
 * TypeScript types mirroring the ExposeIt API Contract.
 */

export type Category =
  | "EDUCATION"
  | "GARBAGE"
  | "INFRASTRUCTURE"
  | "WATER_SUPPLY"
  | "CORRUPTION"
  | "PUBLIC_TRANSPORT"
  | "OTHER";

export type PostCategory = Category;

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
  state?: string | null;
  stateName?: string | null;
  categories: Category[];
  media?: PostMediaResponse[];
  mediaFiles?: string[];
  likes: number;
  commentCount: number;
  likedByMe: boolean;
  authorName?: string;
  userName?: string;
  createdAt: string; // ISO-8601 string
}

export interface StateSummaryResponse {
  code: string;
  name: string;
  postCount: number;
}

export type StateSummary = StateSummaryResponse;

export interface CommentResponse {
  id: string;
  content: string;
  authorUsername?: string;
  userName?: string;
  parentCommentId?: string | null;
  depth?: number;
  replyCount: number;
  createdAt: string; // ISO-8601 string
  updatedAt?: string | null;
  isDeleted?: boolean;
  replies?: CommentResponse[];
}

export interface CommentCreateRequest {
  content: string;
  parentCommentId?: string | null;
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
  mediaFiles?: string[];
}



