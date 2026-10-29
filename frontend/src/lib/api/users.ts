import api from "@/lib/axios";
import type {
  UserProfileResponse,
  PostResponse,
  PagedResponse,
} from "@/lib/types";

export async function getUserProfile(
  userName: string
): Promise<UserProfileResponse> {
  const response = await api.get<UserProfileResponse>(`/users/${userName}`);
  return response.data;
}

export async function getUserPosts(
  userName: string,
  page: number = 0,
  size: number = 20
): Promise<PagedResponse<PostResponse>> {
  const response = await api.get<PagedResponse<PostResponse>>(
    `/users/${userName}/posts`,
    {
      params: { page, size },
    }
  );
  return response.data;
}

