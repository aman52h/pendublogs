import {
  clearSessionCookie,
  createSessionCookie,
  getSessionUserId,
  hashPassword,
  verifyPassword,
} from './auth';
import { buildExcerpt, ensureD1Ready, estimateReadTime } from './seedData';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  SESSION_SECRET?: string;
}

interface UserRow {
  id: number;
  username: string;
  name: string;
  email: string;
  password_hash: string;
  bio: string;
  avatar_url: string;
  points: number;
  created_at: string;
}

interface PostRow {
  id: number;
  author_id: number;
  title: string;
  subtitle: string;
  slug: string;
  content_html: string;
  excerpt: string;
  cover_image: string;
  tags: string;
  status: 'draft' | 'published';
  visibility: 'public' | 'unlisted';
  read_time_minutes: number;
  views: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  author_username: string;
  author_name: string;
  author_bio: string;
  author_avatar_url: string;
  author_points: number;
}

function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
  });
}

function sanitizeHtml(html: string): string {
  return String(html || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/<iframe\b([^>]*)>([\s\S]*?)<\/iframe>/gi, (_m, attrs: string) => {
      const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const src = srcMatch ? srcMatch[1] || srcMatch[2] || '' : '';
      if (/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[A-Za-z0-9_-]+/.test(src)) {
        return `<iframe src="${src}" title="Embedded video" allowfullscreen loading="lazy"></iframe>`;
      }
      return '';
    });
}

function serializeUser(row: UserRow | null) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    email: row.email,
    bio: row.bio || '',
    avatarUrl: row.avatar_url || '',
    points: row.points || 0,
    createdAt: row.created_at,
  };
}

function slugify(text: string): string {
  const base = String(text || 'story')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return base || 'story';
}

async function makeUniqueSlug(db: D1Database, title: string, excludeId?: number): Promise<string> {
  const base = slugify(title);
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = excludeId
      ? await db.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').bind(candidate, excludeId).first()
      : await db.prepare('SELECT id FROM posts WHERE slug = ?').bind(candidate).first();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

async function enrichPostRow(db: D1Database, row: PostRow, currentUserId?: number | null) {
  const clapsRow = await db
    .prepare('SELECT COALESCE(SUM(count), 0) as total FROM claps WHERE post_id = ?')
    .bind(row.id)
    .first<{ total: number }>();
  const commentsRow = await db
    .prepare('SELECT COUNT(*) as total FROM comments WHERE post_id = ?')
    .bind(row.id)
    .first<{ total: number }>();
  const userClap = currentUserId
    ? await db
        .prepare('SELECT count FROM claps WHERE post_id = ? AND user_id = ?')
        .bind(row.id, currentUserId)
        .first<{ count: number }>()
    : null;
  const userBookmark = currentUserId
    ? await db
        .prepare('SELECT id FROM bookmarks WHERE post_id = ? AND user_id = ?')
        .bind(row.id, currentUserId)
        .first()
    : null;
  const isFollowing =
    currentUserId && currentUserId !== row.author_id
      ? !!(await db
          .prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?')
          .bind(currentUserId, row.author_id)
          .first())
      : false;

  let tags: string[] = [];
  try {
    tags = JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }

  return {
    id: row.id,
    authorId: row.author_id,
    title: row.title,
    subtitle: row.subtitle || '',
    slug: row.slug,
    contentHtml: row.content_html,
    excerpt: row.excerpt || '',
    coverImage: row.cover_image || '',
    tags,
    status: row.status,
    visibility: row.visibility,
    readTimeMinutes: row.read_time_minutes,
    views: row.views,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    clapsCount: clapsRow?.total ?? 0,
    commentsCount: commentsRow?.total ?? 0,
    userClaps: userClap ? userClap.count : 0,
    isBookmarked: !!userBookmark,
    author: {
      id: row.author_id,
      username: row.author_username,
      name: row.author_name,
      bio: row.author_bio || '',
      avatarUrl: row.author_avatar_url || '',
      points: row.author_points || 0,
      isFollowing,
    },
  };
}

async function readBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();
    const isHttps = url.protocol === 'https:';

    // Serve uploaded images stored in D1 media table
    if (pathname.startsWith('/uploads/') && method === 'GET') {
      await ensureD1Ready(env.DB);
      const key = pathname.slice('/uploads/'.length);
      const media = await env.DB.prepare('SELECT content_type, data_base64 FROM media WHERE key = ?')
        .bind(key)
        .first<{ content_type: string; data_base64: string }>();
      if (!media) return new Response('Not Found', { status: 404 });
      const bin = atob(media.data_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, {
        headers: {
          'Content-Type': media.content_type,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    try {
      await ensureD1Ready(env.DB);
    } catch (err) {
      return json(
        { error: err instanceof Error ? err.message : 'Database initialization failed' },
        500
      );
    }

    const sessionUserId = await getSessionUserId(request, env.SESSION_SECRET);
    const currentUser = sessionUserId
      ? await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(sessionUserId).first<UserRow>()
      : null;

    const requireUser = (): UserRow | Response => {
      if (!currentUser) return json({ error: 'Please sign in to continue.' }, 401);
      return currentUser;
    };

    // Health
    if (pathname === '/api/health' && method === 'GET') {
      return json({ ok: true, service: 'pendublogs-cloudflare' });
    }

    // Auth routes
    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await readBody<{
        name?: string;
        username?: string;
        email?: string;
        password?: string;
        bio?: string;
      }>(request);
      if (!body.name || !body.username || !body.email || !body.password) {
        return json({ error: 'Name, username, email, and password are required.' }, 400);
      }
      const cleanUsername = String(body.username).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
      if (cleanUsername.length < 3) {
        return json({ error: 'Username must be at least 3 alphanumeric characters.' }, 400);
      }
      if (String(body.password).length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }
      const cleanEmail = String(body.email).trim().toLowerCase();
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? OR username = ?')
        .bind(cleanEmail, cleanUsername)
        .first();
      if (existing) {
        return json({ error: 'An account with that email or username already exists.' }, 409);
      }
      const hash = await hashPassword(body.password);
      const res = await env.DB.prepare(
        'INSERT INTO users (username, name, email, password_hash, bio, points) VALUES (?, ?, ?, ?, ?, 100)'
      )
        .bind(cleanUsername, String(body.name).trim(), cleanEmail, hash, String(body.bio || '').trim())
        .run();

      const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(res.meta.last_row_id)
        .first<UserRow>();
      if (!user) return json({ error: 'Failed to load user.' }, 500);
      const cookie = await createSessionCookie(user, env.SESSION_SECRET, isHttps);
      return json({ user: serializeUser(user) }, 201, { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readBody<{ identifier?: string; password?: string }>(request);
      if (!body.identifier || !body.password) {
        return json({ error: 'Email/username and password are required.' }, 400);
      }
      const clean = String(body.identifier).trim().toLowerCase();
      const user = await env.DB.prepare('SELECT * FROM users WHERE email = ? OR username = ?')
        .bind(clean, clean)
        .first<UserRow>();
      if (!user || !(await verifyPassword(body.password, user.password_hash))) {
        return json({ error: 'Invalid credentials.' }, 401);
      }
      const cookie = await createSessionCookie(user, env.SESSION_SECRET, isHttps);
      return json({ user: serializeUser(user) }, 200, { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/auth/demo' && method === 'POST') {
      const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
        .bind('kairo')
        .first<UserRow>();
      if (!user) return json({ error: 'Demo user not available.' }, 404);
      const cookie = await createSessionCookie(user, env.SESSION_SECRET, isHttps);
      return json({ user: serializeUser(user) }, 200, { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(isHttps) });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      return json({ user: serializeUser(currentUser) });
    }

    if (pathname === '/api/auth/me' && method === 'PUT') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const body = await readBody<{ name?: string; bio?: string; avatarUrl?: string }>(request);
      const nextName = body.name ? String(body.name).trim().slice(0, 80) : u.name;
      const nextBio = body.bio !== undefined ? String(body.bio).trim().slice(0, 280) : u.bio;
      const nextAvatar =
        body.avatarUrl !== undefined ? String(body.avatarUrl).trim().slice(0, 500) : u.avatar_url;
      await env.DB.prepare('UPDATE users SET name = ?, bio = ?, avatar_url = ? WHERE id = ?')
        .bind(nextName, nextBio, nextAvatar, u.id)
        .run();
      const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first<UserRow>();
      return json({ user: serializeUser(updated) });
    }

    // Image upload -> stored in D1 media table
    if (pathname === '/api/upload' && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const body = await readBody<{ dataUrl?: string; filename?: string }>(request);
      if (!body.dataUrl || typeof body.dataUrl !== 'string') {
        return json({ error: 'Missing image data.' }, 400);
      }
      const match = body.dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return json({ error: 'Unsupported image format. Use PNG, JPEG, WEBP, or GIF.' }, 400);
      }
      const contentType = match[1];
      const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
      const base64 = match[3];
      if (base64.length > 2.8 * 1024 * 1024) {
        return json({ error: 'Image must be smaller than 2MB for cloud storage.' }, 400);
      }
      const safeBase =
        String(body.filename || 'image')
          .replace(/[^a-z0-9_-]/gi, '')
          .slice(0, 24) || 'image';
      const key = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeBase}.${ext}`;
      await env.DB.prepare('INSERT INTO media (key, content_type, data_base64) VALUES (?, ?, ?)')
        .bind(key, contentType, base64)
        .run();
      return json({ url: `/uploads/${key}` }, 201);
    }

    // Tags
    if (pathname === '/api/tags' && method === 'GET') {
      const rows = await env.DB.prepare(
        "SELECT tags FROM posts WHERE status = 'published' AND visibility = 'public'"
      ).all<{ tags: string }>();
      const counts = new Map<string, number>();
      for (const r of rows.results) {
        try {
          const list = JSON.parse(r.tags || '[]') as string[];
          for (const t of list) {
            const clean = String(t).trim();
            if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
          }
        } catch {
          // ignore
        }
      }
      const pinned = ['Gaming', 'Video Editing', 'General'];
      for (const p of pinned) {
        if (!counts.has(p)) counts.set(p, 0);
      }
      const tags = Array.from(counts.entries())
        .sort((a, b) => {
          const idxA = pinned.indexOf(a[0]);
          const idxB = pinned.indexOf(b[0]);
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          if (idxA !== -1) return -1;
          if (idxB !== -1) return 1;
          return b[1] - a[1];
        })
        .slice(0, 16)
        .map(([name, count]) => ({ name, count }));
      return json({ tags });
    }

    // Posts feed
    if (pathname === '/api/posts' && method === 'GET') {
      const tab = url.searchParams.get('tab') || 'latest';
      const tag = url.searchParams.get('tag') || '';
      const q = url.searchParams.get('q') || '';
      const author = url.searchParams.get('author') || '';

      let sql = `
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.status = 'published' AND p.visibility = 'public'
      `;
      const params: unknown[] = [];

      if (author) {
        sql += ' AND u.username = ?';
        params.push(author.toLowerCase());
      }
      if (tab === 'following' && currentUser) {
        sql += ' AND p.author_id IN (SELECT following_id FROM follows WHERE follower_id = ?)';
        params.push(currentUser.id);
      }
      if (q) {
        const like = `%${q.trim()}%`;
        sql += ' AND (p.title LIKE ? OR p.subtitle LIKE ? OR p.excerpt LIKE ? OR p.tags LIKE ? OR u.name LIKE ?)';
        params.push(like, like, like, like, like);
      }

      sql += ' ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT 60';
      const res = await env.DB.prepare(sql).bind(...params).all<PostRow>();
      let rows = res.results;

      if (tag) {
        const target = tag.trim().toLowerCase();
        rows = rows.filter((r) => {
          try {
            return (JSON.parse(r.tags || '[]') as string[]).some((t) => String(t).toLowerCase() === target);
          } catch {
            return false;
          }
        });
      }

      const posts = await Promise.all(
        rows.map(async (r) => {
          const enriched = await enrichPostRow(env.DB, r, currentUser?.id);
          const { contentHtml: _omit, ...summary } = enriched;
          return summary;
        })
      );

      if (tab === 'trending') {
        posts.sort((a, b) => {
          const scoreA = a.clapsCount * 3 + a.commentsCount * 5 + a.views * 0.1;
          const scoreB = b.clapsCount * 3 + b.commentsCount * 5 + b.views * 0.1;
          return scoreB - scoreA;
        });
      }

      return json({ posts });
    }

    if (pathname === '/api/posts/mine' && method === 'GET') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const res = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.author_id = ?
        ORDER BY p.updated_at DESC
      `)
        .bind(u.id)
        .all<PostRow>();
      const posts = await Promise.all(res.results.map((r) => enrichPostRow(env.DB, r, u.id)));
      return json({ posts });
    }

    if (pathname === '/api/posts/bookmarks' && method === 'GET') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const res = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM bookmarks b
        JOIN posts p ON p.id = b.post_id
        JOIN users u ON u.id = p.author_id
        WHERE b.user_id = ? AND p.status = 'published'
        ORDER BY b.created_at DESC
      `)
        .bind(u.id)
        .all<PostRow>();
      const posts = await Promise.all(
        res.results.map(async (r) => {
          const enriched = await enrichPostRow(env.DB, r, u.id);
          const { contentHtml: _omit, ...summary } = enriched;
          return summary;
        })
      );
      return json({ posts });
    }

    const byIdMatch = pathname.match(/^\/api\/posts\/by-id\/(\d+)$/);
    if (byIdMatch && method === 'GET') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const row = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.id = ?
      `)
        .bind(Number(byIdMatch[1]))
        .first<PostRow>();
      if (!row) return json({ error: 'Story not found.' }, 404);
      if (row.author_id !== u.id) return json({ error: 'Not authorized.' }, 403);
      return json({ post: await enrichPostRow(env.DB, row, u.id) });
    }

    if (pathname === '/api/posts' && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const body = await readBody<{
        title?: string;
        subtitle?: string;
        contentHtml?: string;
        coverImage?: string;
        tags?: string[];
        status?: string;
        visibility?: string;
      }>(request);

      const cleanTitle = String(body.title || '').trim() || 'Untitled story';
      const cleanHtml = sanitizeHtml(body.contentHtml || '<p></p>');
      const cleanTags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
        : [];
      const safeStatus = body.status === 'published' ? 'published' : 'draft';
      const safeVis = body.visibility === 'unlisted' ? 'unlisted' : 'public';

      const slug = await makeUniqueSlug(env.DB, cleanTitle);
      const readTime = estimateReadTime(cleanHtml);
      const excerpt = buildExcerpt(body.subtitle || '', cleanHtml);
      const publishedAt = safeStatus === 'published' ? new Date().toISOString() : null;

      const insertRes = await env.DB.prepare(`
        INSERT INTO posts (
          author_id, title, subtitle, slug, content_html, excerpt, cover_image,
          tags, status, visibility, read_time_minutes, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
        .bind(
          u.id,
          cleanTitle,
          String(body.subtitle || '').trim(),
          slug,
          cleanHtml,
          excerpt,
          String(body.coverImage || '').trim(),
          JSON.stringify(cleanTags),
          safeStatus,
          safeVis,
          readTime,
          publishedAt
        )
        .run();

      if (safeStatus === 'published') {
        await env.DB.prepare('UPDATE users SET points = points + 25 WHERE id = ?').bind(u.id).run();
      }

      const row = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.id = ?
      `)
        .bind(insertRes.meta.last_row_id)
        .first<PostRow>();
      return json({ post: await enrichPostRow(env.DB, row!, u.id) }, 201);
    }

    const postIdMatch = pathname.match(/^\/api\/posts\/(\d+)$/);
    if (postIdMatch && method === 'PUT') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const id = Number(postIdMatch[1]);
      const existing = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>();
      if (!existing) return json({ error: 'Story not found.' }, 404);
      if (existing.author_id !== u.id) return json({ error: 'Not authorized.' }, 403);

      const body = await readBody<{
        title?: string;
        subtitle?: string;
        contentHtml?: string;
        coverImage?: string;
        tags?: string[];
        status?: string;
        visibility?: string;
      }>(request);

      const cleanTitle = String(body.title ?? existing.title).trim() || 'Untitled story';
      const cleanHtml = sanitizeHtml(body.contentHtml ?? existing.content_html);
      const cleanTags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
        : (JSON.parse(existing.tags || '[]') as string[]);
      const safeStatus = (body.status ?? existing.status) === 'published' ? 'published' : 'draft';
      const safeVis = (body.visibility ?? existing.visibility) === 'unlisted' ? 'unlisted' : 'public';

      const nextSlug =
        existing.status === 'draft' && cleanTitle !== existing.title
          ? await makeUniqueSlug(env.DB, cleanTitle, id)
          : existing.slug;
      const readTime = estimateReadTime(cleanHtml);
      const excerpt = buildExcerpt(body.subtitle ?? existing.subtitle, cleanHtml);
      const newlyPublished = existing.status !== 'published' && safeStatus === 'published';
      const publishedAt = newlyPublished
        ? new Date().toISOString()
        : safeStatus === 'published'
          ? existing.published_at || new Date().toISOString()
          : null;

      await env.DB.prepare(`
        UPDATE posts
        SET title = ?, subtitle = ?, slug = ?, content_html = ?, excerpt = ?, cover_image = ?,
            tags = ?, status = ?, visibility = ?, read_time_minutes = ?,
            published_at = ?, updated_at = datetime('now')
        WHERE id = ?
      `)
        .bind(
          cleanTitle,
          String(body.subtitle ?? existing.subtitle ?? '').trim(),
          nextSlug,
          cleanHtml,
          excerpt,
          String(body.coverImage ?? existing.cover_image ?? '').trim(),
          JSON.stringify(cleanTags),
          safeStatus,
          safeVis,
          readTime,
          publishedAt,
          id
        )
        .run();

      if (newlyPublished) {
        await env.DB.prepare('UPDATE users SET points = points + 25 WHERE id = ?').bind(u.id).run();
      }

      const row = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.id = ?
      `)
        .bind(id)
        .first<PostRow>();
      return json({ post: await enrichPostRow(env.DB, row!, u.id) });
    }

    if (postIdMatch && method === 'DELETE') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const id = Number(postIdMatch[1]);
      const existing = await env.DB.prepare('SELECT id, author_id FROM posts WHERE id = ?')
        .bind(id)
        .first<{ id: number; author_id: number }>();
      if (!existing) return json({ error: 'Story not found.' }, 404);
      if (existing.author_id !== u.id) return json({ error: 'Not authorized.' }, 403);
      await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }

    const clapMatch = pathname.match(/^\/api\/posts\/(\d+)\/clap$/);
    if (clapMatch && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const postId = Number(clapMatch[1]);
      const post = await env.DB.prepare(
        "SELECT id, author_id FROM posts WHERE id = ? AND status = 'published'"
      )
        .bind(postId)
        .first<{ id: number; author_id: number }>();
      if (!post) return json({ error: 'Story not found.' }, 404);

      const body = await readBody<{ amount?: number }>(request);
      const delta = Math.min(10, Math.max(1, Number(body.amount || 1)));
      const existing = await env.DB.prepare('SELECT id, count FROM claps WHERE post_id = ? AND user_id = ?')
        .bind(postId, u.id)
        .first<{ id: number; count: number }>();

      let nextUserClaps = Math.min(50, delta);
      if (existing) {
        nextUserClaps = Math.min(50, existing.count + delta);
        await env.DB.prepare("UPDATE claps SET count = ?, updated_at = datetime('now') WHERE id = ?")
          .bind(nextUserClaps, existing.id)
          .run();
      } else {
        await env.DB.prepare('INSERT INTO claps (post_id, user_id, count) VALUES (?, ?, ?)')
          .bind(postId, u.id, nextUserClaps)
          .run();
      }

      if (post.author_id !== u.id) {
        await env.DB.prepare('UPDATE users SET points = points + 2 WHERE id = ?').bind(post.author_id).run();
        await env.DB.prepare('UPDATE users SET points = points + 1 WHERE id = ?').bind(u.id).run();
      }

      const total = await env.DB.prepare('SELECT COALESCE(SUM(count), 0) as total FROM claps WHERE post_id = ?')
        .bind(postId)
        .first<{ total: number }>();
      return json({ clapsCount: total?.total ?? 0, userClaps: nextUserClaps });
    }

    const commentsPostMatch = pathname.match(/^\/api\/posts\/(\d+)\/comments$/);
    if (commentsPostMatch && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const postId = Number(commentsPostMatch[1]);
      const body = await readBody<{ body?: string }>(request);
      const clean = String(body.body || '').trim();
      if (!clean) return json({ error: 'Comment cannot be empty.' }, 400);

      const post = await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND status = 'published'")
        .bind(postId)
        .first();
      if (!post) return json({ error: 'Story not found.' }, 404);

      const ins = await env.DB.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)')
        .bind(postId, u.id, clean.slice(0, 1500))
        .run();
      await env.DB.prepare('UPDATE users SET points = points + 3 WHERE id = ?').bind(u.id).run();

      const row = await env.DB.prepare(`
        SELECT c.id, c.body, c.created_at, u.id as user_id, u.username, u.name, u.avatar_url
        FROM comments c JOIN users u ON u.id = c.user_id
        WHERE c.id = ?
      `)
        .bind(ins.meta.last_row_id)
        .first<{
          id: number;
          body: string;
          created_at: string;
          user_id: number;
          username: string;
          name: string;
          avatar_url: string;
        }>();

      return json(
        {
          comment: {
            id: row!.id,
            body: row!.body,
            createdAt: row!.created_at,
            user: {
              id: row!.user_id,
              username: row!.username,
              name: row!.name,
              avatarUrl: row!.avatar_url || '',
            },
          },
        },
        201
      );
    }

    const commentDelMatch = pathname.match(/^\/api\/comments\/(\d+)$/);
    if (commentDelMatch && method === 'DELETE') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const id = Number(commentDelMatch[1]);
      const comment = await env.DB.prepare(`
        SELECT c.id, c.user_id, p.author_id as post_author_id
        FROM comments c JOIN posts p ON p.id = c.post_id
        WHERE c.id = ?
      `)
        .bind(id)
        .first<{ id: number; user_id: number; post_author_id: number }>();
      if (!comment) return json({ error: 'Comment not found.' }, 404);
      if (comment.user_id !== u.id && comment.post_author_id !== u.id) {
        return json({ error: 'Not authorized.' }, 403);
      }
      await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }

    const bookmarkMatch = pathname.match(/^\/api\/posts\/(\d+)\/bookmark$/);
    if (bookmarkMatch && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const postId = Number(bookmarkMatch[1]);
      const existing = await env.DB.prepare('SELECT id FROM bookmarks WHERE post_id = ? AND user_id = ?')
        .bind(postId, u.id)
        .first<{ id: number }>();
      if (existing) {
        await env.DB.prepare('DELETE FROM bookmarks WHERE id = ?').bind(existing.id).run();
        return json({ isBookmarked: false });
      }
      await env.DB.prepare('INSERT INTO bookmarks (post_id, user_id) VALUES (?, ?)').bind(postId, u.id).run();
      return json({ isBookmarked: true });
    }

    const slugMatch = pathname.match(/^\/api\/posts\/([^/]+)$/);
    if (slugMatch && method === 'GET') {
      const slug = decodeURIComponent(slugMatch[1]);
      const row = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.slug = ?
      `)
        .bind(slug)
        .first<PostRow>();
      if (!row) return json({ error: 'Story not found.' }, 404);
      if (row.status !== 'published' && row.author_id !== currentUser?.id) {
        return json({ error: 'Story not found.' }, 404);
      }
      if (row.status === 'published') {
        await env.DB.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').bind(row.id).run();
        row.views += 1;
      }

      const post = await enrichPostRow(env.DB, row, currentUser?.id);
      const followerCount = await env.DB.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?')
        .bind(row.author_id)
        .first<{ c: number }>();

      const commentsRes = await env.DB.prepare(`
        SELECT c.id, c.body, c.created_at, u.id as user_id, u.username, u.name, u.avatar_url
        FROM comments c JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.created_at DESC
      `)
        .bind(row.id)
        .all<{
          id: number;
          body: string;
          created_at: string;
          user_id: number;
          username: string;
          name: string;
          avatar_url: string;
        }>();

      return json({
        post: {
          ...post,
          author: {
            ...post.author,
            followersCount: followerCount?.c ?? 0,
          },
        },
        comments: commentsRes.results.map((c) => ({
          id: c.id,
          body: c.body,
          createdAt: c.created_at,
          user: {
            id: c.user_id,
            username: c.username,
            name: c.name,
            avatarUrl: c.avatar_url || '',
          },
        })),
      });
    }

    if (pathname === '/api/users/top' && method === 'GET') {
      const res = await env.DB.prepare(`
        SELECT u.id, u.username, u.name, u.bio, u.avatar_url, u.points,
               (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id AND p.status = 'published') as posts_count,
               (SELECT COUNT(*) FROM follows f WHERE f.following_id = u.id) as followers_count
        FROM users u
        ORDER BY u.points DESC
        LIMIT 6
      `).all<UserRow & { posts_count: number; followers_count: number }>();

      const users = await Promise.all(
        res.results.map(async (u) => ({
          id: u.id,
          username: u.username,
          name: u.name,
          bio: u.bio || '',
          avatarUrl: u.avatar_url || '',
          points: u.points,
          postsCount: u.posts_count,
          followersCount: u.followers_count,
          isFollowing: currentUser
            ? !!(await env.DB.prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?')
                .bind(currentUser.id, u.id)
                .first())
            : false,
        }))
      );
      return json({ users });
    }

    const followMatch = pathname.match(/^\/api\/users\/(\d+)\/follow$/);
    if (followMatch && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const targetId = Number(followMatch[1]);
      if (targetId === u.id) return json({ error: 'You cannot follow yourself.' }, 400);
      const target = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first();
      if (!target) return json({ error: 'User not found.' }, 404);

      const existing = await env.DB.prepare(
        'SELECT id FROM follows WHERE follower_id = ? AND following_id = ?'
      )
        .bind(u.id, targetId)
        .first<{ id: number }>();

      if (existing) {
        await env.DB.prepare('DELETE FROM follows WHERE id = ?').bind(existing.id).run();
      } else {
        await env.DB.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)')
          .bind(u.id, targetId)
          .run();
      }
      const followersCount = await env.DB.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?')
        .bind(targetId)
        .first<{ c: number }>();
      return json({ isFollowing: !existing, followersCount: followersCount?.c ?? 0 });
    }

    const userProfileMatch = pathname.match(/^\/api\/users\/([^/]+)$/);
    if (userProfileMatch && method === 'GET') {
      const username = decodeURIComponent(userProfileMatch[1]).toLowerCase();
      const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
        .bind(username)
        .first<UserRow>();
      if (!user) return json({ error: 'Author not found.' }, 404);

      const followersCount = await env.DB.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?')
        .bind(user.id)
        .first<{ c: number }>();
      const followingCount = await env.DB.prepare('SELECT COUNT(*) as c FROM follows WHERE follower_id = ?')
        .bind(user.id)
        .first<{ c: number }>();
      const isFollowing = currentUser
        ? !!(await env.DB.prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?')
            .bind(currentUser.id, user.id)
            .first())
        : false;

      const postRes = await env.DB.prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.author_id = ? AND p.status = 'published' AND p.visibility = 'public'
        ORDER BY COALESCE(p.published_at, p.created_at) DESC
      `)
        .bind(user.id)
        .all<PostRow>();

      const posts = await Promise.all(
        postRes.results.map(async (r) => {
          const enriched = await enrichPostRow(env.DB, r, currentUser?.id);
          const { contentHtml: _omit, ...summary } = enriched;
          return summary;
        })
      );

      return json({
        profile: {
          ...serializeUser(user),
          followersCount: followersCount?.c ?? 0,
          followingCount: followingCount?.c ?? 0,
          isFollowing,
        },
        posts,
      });
    }

    // Pulse Notes / Threads
    if (pathname === '/api/threads' && method === 'GET') {
      const res = await env.DB.prepare(`
        SELECT t.*, u.username, u.name, u.avatar_url, u.points,
               (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) as likes_count
        FROM threads t JOIN users u ON u.id = t.author_id
        ORDER BY t.created_at DESC
        LIMIT 50
      `).all<{
        id: number;
        author_id: number;
        body: string;
        tag: string;
        created_at: string;
        username: string;
        name: string;
        avatar_url: string;
        points: number;
        likes_count: number;
      }>();

      const threads = await Promise.all(
        res.results.map(async (t) => ({
          id: t.id,
          body: t.body,
          tag: t.tag || 'General',
          createdAt: t.created_at,
          likesCount: t.likes_count,
          isLiked: currentUser
            ? !!(await env.DB.prepare('SELECT id FROM thread_likes WHERE thread_id = ? AND user_id = ?')
                .bind(t.id, currentUser.id)
                .first())
            : false,
          author: {
            id: t.author_id,
            username: t.username,
            name: t.name,
            avatarUrl: t.avatar_url || '',
            points: t.points,
          },
        }))
      );
      return json({ threads });
    }

    if (pathname === '/api/threads' && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const body = await readBody<{ body?: string; tag?: string }>(request);
      const cleanBody = String(body.body || '').trim();
      const tag = String(body.tag || 'General').trim().slice(0, 30) || 'General';
      if (!cleanBody) return json({ error: 'Thread text cannot be empty.' }, 400);

      const ins = await env.DB.prepare('INSERT INTO threads (author_id, body, tag) VALUES (?, ?, ?)')
        .bind(u.id, cleanBody.slice(0, 500), tag)
        .run();
      await env.DB.prepare('UPDATE users SET points = points + 5 WHERE id = ?').bind(u.id).run();

      return json(
        {
          thread: {
            id: Number(ins.meta.last_row_id),
            body: cleanBody.slice(0, 500),
            tag,
            createdAt: new Date().toISOString(),
            likesCount: 0,
            isLiked: false,
            author: serializeUser(u),
          },
        },
        201
      );
    }

    const threadLikeMatch = pathname.match(/^\/api\/threads\/(\d+)\/like$/);
    if (threadLikeMatch && method === 'POST') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const threadId = Number(threadLikeMatch[1]);
      const existing = await env.DB.prepare(
        'SELECT id FROM thread_likes WHERE thread_id = ? AND user_id = ?'
      )
        .bind(threadId, u.id)
        .first<{ id: number }>();

      if (existing) {
        await env.DB.prepare('DELETE FROM thread_likes WHERE id = ?').bind(existing.id).run();
      } else {
        await env.DB.prepare('INSERT INTO thread_likes (thread_id, user_id) VALUES (?, ?)')
          .bind(threadId, u.id)
          .run();
      }
      const likesCount = await env.DB.prepare('SELECT COUNT(*) as c FROM thread_likes WHERE thread_id = ?')
        .bind(threadId)
        .first<{ c: number }>();
      return json({ isLiked: !existing, likesCount: likesCount?.c ?? 0 });
    }

    const threadDelMatch = pathname.match(/^\/api\/threads\/(\d+)$/);
    if (threadDelMatch && method === 'DELETE') {
      const u = requireUser();
      if (u instanceof Response) return u;
      const id = Number(threadDelMatch[1]);
      const existing = await env.DB.prepare('SELECT id, author_id FROM threads WHERE id = ?')
        .bind(id)
        .first<{ id: number; author_id: number }>();
      if (!existing) return json({ error: 'Thread not found.' }, 404);
      if (existing.author_id !== u.id) return json({ error: 'Not authorized.' }, 403);
      await env.DB.prepare('DELETE FROM threads WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }

    return json({ error: 'API route not found' }, 404);
  },
};
