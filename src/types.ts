export interface User {
  id: number;
  username: string;
  name: string;
  email?: string;
  bio: string;
  avatarUrl: string;
  points: number;
  createdAt?: string;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  isFollowing?: boolean;
}

export interface PostSummary {
  id: number;
  authorId: number;
  title: string;
  subtitle: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  tags: string[];
  status: 'draft' | 'published';
  visibility: 'public' | 'unlisted';
  readTimeMinutes: number;
  views: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  clapsCount: number;
  commentsCount: number;
  userClaps: number;
  isBookmarked: boolean;
  author: User;
}

export interface PostFull extends PostSummary {
  contentHtml: string;
}

export interface CommentItem {
  id: number;
  body: string;
  createdAt: string;
  user: {
    id: number;
    username: string;
    name: string;
    avatarUrl: string;
  };
}

export interface ThreadItem {
  id: number;
  body: string;
  tag: string;
  createdAt: string;
  likesCount: number;
  isLiked: boolean;
  author: User;
}

export interface TagCount {
  name: string;
  count: number;
}
