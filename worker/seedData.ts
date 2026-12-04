import { SEED_BLOGS } from '../server/seedContent.cjs';
import { hashPassword } from './auth';

export interface SeedBlog {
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
}

export function stripHtml(html: string): string {
  return String(html || '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateReadTime(html: string): number {
  const text = stripHtml(html);
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function buildExcerpt(subtitle: string, html: string): string {
  if (subtitle && subtitle.trim()) return subtitle.trim().slice(0, 180);
  const text = stripHtml(html);
  if (text.length <= 165) return text;
  return text.slice(0, 162).trimEnd() + '...';
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, bio TEXT DEFAULT '', avatar_url TEXT DEFAULT '', points INTEGER NOT NULL DEFAULT 100, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, subtitle TEXT DEFAULT '', slug TEXT NOT NULL UNIQUE, content_html TEXT NOT NULL, excerpt TEXT DEFAULT '', cover_image TEXT DEFAULT '', tags TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'draft', visibility TEXT NOT NULL DEFAULT 'public', read_time_minutes INTEGER NOT NULL DEFAULT 1, views INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')), published_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS claps (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, count INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(post_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS bookmarks (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(post_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS follows (id INTEGER PRIMARY KEY AUTOINCREMENT, follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(follower_id, following_id))`,
  `CREATE TABLE IF NOT EXISTS threads (id INTEGER PRIMARY KEY AUTOINCREMENT, author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, tag TEXT DEFAULT 'General', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS thread_likes (id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, UNIQUE(thread_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, content_type TEXT NOT NULL, data_base64 TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
];

let initPromise: Promise<void> | null = null;

export async function ensureD1Ready(db: D1Database): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

      const countRow = await db.prepare('SELECT COUNT(*) as c FROM users').first<{ c: number }>();
      if (countRow && countRow.c > 0) return;

      const demoPass = await hashPassword('demo1234');
      const u1 = await db
        .prepare('INSERT INTO users (username, name, email, password_hash, bio, avatar_url, points) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(
          'kairo',
          'Kairo',
          'kairo@pendublogs.local',
          demoPass,
          '3D creator, video editor & writer sharing gaming breakdowns, editing workflows, and general creator notes.',
          '',
          1640
        )
        .run();

      const u2 = await db
        .prepare('INSERT INTO users (username, name, email, password_hash, bio, avatar_url, points) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(
          'mayachen',
          'Maya Chen',
          'maya@pendublogs.local',
          demoPass,
          'Motion designer & colorist exploring real-time 3D rendering and timeline storytelling.',
          '',
          2180
        )
        .run();

      const u3 = await db
        .prepare('INSERT INTO users (username, name, email, password_hash, bio, avatar_url, points) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(
          'juliank',
          'Julian Mercer',
          'julian@pendublogs.local',
          demoPass,
          'Competitive FPS analyst & hardware tinkerer covering frame pacing and studio gear.',
          '',
          960
        )
        .run();

      const userMap: Record<string, number> = {
        kairo: Number(u1.meta.last_row_id),
        mayachen: Number(u2.meta.last_row_id),
        juliank: Number(u3.meta.last_row_id),
      };

      const blogs = SEED_BLOGS as SeedBlog[];
      const postIds: number[] = [];
      for (const p of blogs) {
        const res = await db
          .prepare(
            `INSERT INTO posts (
              author_id, title, subtitle, slug, content_html, excerpt, cover_image,
              tags, status, visibility, read_time_minutes, views, published_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'public', ?, ?, ?, datetime('now', ?), datetime('now', ?))`
          )
          .bind(
            userMap[p.authorUsername] || userMap.kairo,
            p.title,
            p.subtitle,
            p.slug,
            p.html.trim(),
            buildExcerpt(p.subtitle, p.html),
            p.cover,
            JSON.stringify(p.tags),
            p.status,
            estimateReadTime(p.html),
            p.views,
            p.status === 'published' ? new Date().toISOString() : null,
            p.offset,
            p.offset
          )
          .run();
        postIds.push(Number(res.meta.last_row_id));
      }

      if (postIds.length >= 3) {
        await db.batch([
          db.prepare('INSERT INTO claps (post_id, user_id, count) VALUES (?, ?, ?)').bind(postIds[0], userMap.mayachen, 24),
          db.prepare('INSERT INTO claps (post_id, user_id, count) VALUES (?, ?, ?)').bind(postIds[0], userMap.juliank, 18),
          db.prepare('INSERT INTO claps (post_id, user_id, count) VALUES (?, ?, ?)').bind(postIds[1], userMap.mayachen, 36),
          db.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)').bind(
            postIds[0],
            userMap.juliank,
            'Capping frame rate just under 99% GPU usage genuinely cut my input lag in half.'
          ),
          db.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)').bind(
            postIds[1],
            userMap.mayachen,
            'Radio cut before touching keyframes is the best editing advice out there.'
          ),
          db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').bind(userMap.mayachen, userMap.kairo),
          db.prepare("INSERT INTO threads (author_id, body, tag, created_at) VALUES (?, ?, ?, datetime('now', ?))").bind(
            userMap.kairo,
            'Just dropped a new 60fps DaVinci Resolve color grading breakdown — proxy workflow saved 2 hours!',
            'Video Editing',
            '-4 hours'
          ),
          db.prepare("INSERT INTO threads (author_id, body, tag, created_at) VALUES (?, ?, ?, datetime('now', ?))").bind(
            userMap.juliank,
            'Reminder: turn off motion blur and turn up render clarity before ranking competitive matches.',
            'Gaming',
            '-2 hours'
          ),
        ]);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}
