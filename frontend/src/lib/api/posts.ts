import api from "@/lib/axios";
import type {
  PostResponse,
  PagedResponse,
  PostCreateRequest,
} from "@/lib/types";

export interface PostsQueryParams {
  q?: string;
  categories?: string[] | string;
  state?: string;
  lat?: number;
  lon?: number;
  radiusKm?: number;
  sort?: "latest" | "top" | "relevance";
  page?: number;
  size?: number;
}

export async function getPosts(
  params?: PostsQueryParams,
  signal?: AbortSignal
): Promise<PagedResponse<PostResponse>> {
  const queryParams: Record<string, string | number> = {};

  if (params?.q && params.q.trim()) queryParams.q = params.q.trim();
  if (params?.categories) {
    queryParams.categories = Array.isArray(params.categories)
      ? params.categories.join(",")
      : params.categories;
  }
  if (params?.state && params.state.trim()) queryParams.state = params.state.trim();
  if (params?.lat !== undefined) queryParams.lat = params.lat;
  if (params?.lon !== undefined) queryParams.lon = params.lon;
  if (params?.radiusKm !== undefined) queryParams.radiusKm = params.radiusKm;
  if (params?.sort) queryParams.sort = params.sort;
  if (params?.page !== undefined) queryParams.page = params.page;
  if (params?.size !== undefined) queryParams.size = params.size;

  const response = await api.get<PagedResponse<PostResponse>>("/posts", {
    params: queryParams,
    signal,
  });
  return response.data;
}

export async function getPostById(id: string): Promise<PostResponse> {
  const response = await api.get<PostResponse>(`/posts/${id}`);
  return response.data;
}

export async function createPost(
  payload: PostCreateRequest
): Promise<PostResponse> {
  const response = await api.post<PostResponse>("/posts", payload);
  return response.data;
}

export async function deletePost(id: string): Promise<void> {
  await api.delete(`/posts/${id}`);
}

export async function upvotePost(id: string): Promise<void> {
  await api.post(`/posts/${id}/likes`);
}

export async function removeUpvote(id: string): Promise<void> {
  await api.delete(`/posts/${id}/likes`);
}

