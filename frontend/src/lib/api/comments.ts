import api from "@/lib/axios";
import type {
  CommentResponse,
  PagedResponse,
  CommentCreateRequest,
} from "@/lib/types";

export async function getRootComments(
  postId: string,
  page: number = 0,
  size: number = 10
): Promise<PagedResponse<CommentResponse>> {
  const response = await api.get<PagedResponse<CommentResponse>>(
    `/posts/${postId}/comments`,
    {
      params: { page, size },
    }
  );
  return response.data;
}

export async function getReplies(
  postId: string,
  commentId: string
): Promise<CommentResponse[]> {
  const response = await api.get<CommentResponse[]>(
    `/posts/${postId}/comments/${commentId}/replies`
  );
  return response.data;
}

export async function createComment(
  postId: string,
  payload: CommentCreateRequest
): Promise<CommentResponse> {
  const response = await api.post<CommentResponse>(
    `/posts/${postId}/comments`,
    payload
  );
  return response.data;
}

export async function createRootComment(
  postId: string,
  payload: CommentCreateRequest
): Promise<CommentResponse> {
  return createComment(postId, payload);
}

export async function createReply(
  postId: string,
  commentId: string,
  payload: Omit<CommentCreateRequest, "parentCommentId">
): Promise<CommentResponse> {
  return createComment(postId, {
    ...payload,
    parentCommentId: commentId,
  });
}

export async function deleteComment(
  postId: string,
  commentId: string
): Promise<void> {
  await api.delete(`/posts/${postId}/comments/${commentId}`);
}
