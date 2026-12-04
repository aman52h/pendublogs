import type { CommentItem, PostFull, PostSummary, TagCount, ThreadItem, User } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  me: () => request<{ user: User | null }>('/api/auth/me'),
  login: (identifier: string, password: string) =>
    request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  register: (payload: { name: string; username: string; email: string; password: string; bio?: string }) =>
    request<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  demoLogin: () => request<{ user: User }>('/api/auth/demo', { method: 'POST' }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: { name?: string; bio?: string; avatarUrl?: string }) =>
    request<{ user: User }>('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  uploadImage: (dataUrl: string, filename: string) =>
    request<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, filename }),
    }),

  getPosts: (params: { tab?: string; tag?: string; q?: string; author?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.tab) qs.set('tab', params.tab);
    if (params.tag) qs.set('tag', params.tag);
    if (params.q) qs.set('q', params.q);
    if (params.author) qs.set('author', params.author);
    return request<{ posts: PostSummary[] }>(`/api/posts?${qs.toString()}`);
  },
  getMyStories: () => request<{ posts: PostFull[] }>('/api/posts/mine'),
  getBookmarks: () => request<{ posts: PostSummary[] }>('/api/posts/bookmarks'),
  getPostById: (id: number) => request<{ post: PostFull }>(`/api/posts/by-id/${id}`),
  getPostBySlug: (slug: string) => request<{ post: PostFull; comments: CommentItem[] }>(`/api/posts/${slug}`),
  createPost: (payload: {
    title: string;
    subtitle: string;
    contentHtml: string;
    coverImage: string;
    tags: string[];
    status: 'draft' | 'published';
    visibility?: 'public' | 'unlisted';
  }) =>
    request<{ post: PostFull }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePost: (
    id: number,
    payload: Partial<{
      title: string;
      subtitle: string;
      contentHtml: string;
      coverImage: string;
      tags: string[];
      status: 'draft' | 'published';
      visibility: 'public' | 'unlisted';
    }>
  ) =>
    request<{ post: PostFull }>(`/api/posts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePost: (id: number) => request<{ ok: boolean }>(`/api/posts/${id}`, { method: 'DELETE' }),

  clapPost: (id: number, amount = 1) =>
    request<{ clapsCount: number; userClaps: number }>(`/api/posts/${id}/clap`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),
  addComment: (id: number, body: string) =>
    request<{ comment: CommentItem }>(`/api/posts/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  deleteComment: (id: number) => request<{ ok: boolean }>(`/api/comments/${id}`, { method: 'DELETE' }),
  toggleBookmark: (id: number) =>
    request<{ isBookmarked: boolean }>(`/api/posts/${id}/bookmark`, { method: 'POST' }),

  getTags: () => request<{ tags: TagCount[] }>('/api/tags'),
  getTopWriters: () => request<{ users: User[] }>('/api/users/top'),
  getUserProfile: (username: string) => request<{ profile: User; posts: PostSummary[] }>(`/api/users/${username}`),
  toggleFollow: (userId: number) =>
    request<{ isFollowing: boolean; followersCount: number }>(`/api/users/${userId}/follow`, { method: 'POST' }),

  getThreads: () => request<{ threads: ThreadItem[] }>('/api/threads'),
  createThread: (body: string, tag: string) =>
    request<{ thread: ThreadItem }>('/api/threads', {
      method: 'POST',
      body: JSON.stringify({ body, tag }),
    }),
  toggleThreadLike: (id: number) =>
    request<{ isLiked: boolean; likesCount: number }>(`/api/threads/${id}/like`, { method: 'POST' }),
  deleteThread: (id: number) => request<{ ok: boolean }>(`/api/threads/${id}`, { method: 'DELETE' }),
};
