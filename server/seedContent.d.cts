export const SEED_BLOGS: Array<{
  authorUsername: string;
  title: string;
  subtitle: string;
  slug: string;
  cover: string;
  tags: string[];
  status: 'draft' | 'published';
  views: number;
  offset: string;
  html: string;
}>;
