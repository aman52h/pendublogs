const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth.cjs');
const { SEED_BLOGS } = require('./seedContent.cjs');

function createDatabase(dbPath) {
  const resolvedPath = dbPath || path.join(__dirname, '..', 'data', 'blog.db');
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      bio TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      points INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      slug TEXT NOT NULL UNIQUE,
      content_html TEXT NOT NULL,
      excerpt TEXT DEFAULT '',
      cover_image TEXT DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'unlisted')),
      read_time_minutes INTEGER NOT NULL DEFAULT 1,
      views INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      published_at TEXT
    );

    CREATE TABLE IF NOT EXISTS claps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      count INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS follows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      tag TEXT DEFAULT 'General',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS thread_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(thread_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_posts_status_pub ON posts(status, visibility, published_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at DESC);
  `);

  seedInitialData(db);
  syncSeededBlogs(db);
  return db;
}

function stripHtml(html) {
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

function estimateReadTime(html) {
  const text = stripHtml(html);
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

function buildExcerpt(subtitle, html) {
  if (subtitle && subtitle.trim()) return subtitle.trim().slice(0, 180);
  const text = stripHtml(html);
  if (text.length <= 165) return text;
  return text.slice(0, 162).trimEnd() + '...';
}

function slugify(text) {
  const base = String(text || 'story')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return base || 'story';
}

function makeUniqueSlug(db, title, excludeId = null) {
  const base = slugify(title);
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = excludeId
      ? db.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM posts WHERE slug = ?').get(candidate);
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

function seedInitialData(db) {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (username, name, email, password_hash, bio, avatar_url, points)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const demoPass = hashPassword('demo1234');
  const u1 = insertUser.run(
    'kairo',
    'Kairo',
    'kairo@framequill.local',
    demoPass,
    '3D creator, video editor & writer sharing gaming breakdowns, editing workflows, and general creator notes.',
    '',
    1640
  ).lastInsertRowid;

  const u2 = insertUser.run(
    'mayachen',
    'Maya Chen',
    'maya@framequill.local',
    demoPass,
    'Motion designer & colorist exploring real-time 3D rendering and timeline storytelling.',
    '',
    2180
  ).lastInsertRowid;

  const u3 = insertUser.run(
    'juliank',
    'Julian Mercer',
    'julian@framequill.local',
    demoPass,
    'Competitive FPS analyst & hardware tinkerer covering frame pacing and studio gear.',
    '',
    960
  ).lastInsertRowid;

  const insertPost = db.prepare(`
    INSERT INTO posts (
      author_id, title, subtitle, slug, content_html, excerpt, cover_image,
      tags, status, visibility, read_time_minutes, views, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'public', ?, ?, ?, datetime('now', ?), datetime('now', ?))
  `);

  const userMap = { kairo: u1, mayachen: u2, juliank: u3 };
  const postIds = [];
  for (const p of SEED_BLOGS) {
    const readTime = estimateReadTime(p.html);
    const excerpt = buildExcerpt(p.subtitle, p.html);
    const pubAt = p.status === 'published' ? new Date().toISOString() : null;
    const res = insertPost.run(
      userMap[p.authorUsername] || u1,
      p.title,
      p.subtitle,
      p.slug,
      p.html.trim(),
      excerpt,
      p.cover,
      JSON.stringify(p.tags),
      p.status,
      readTime,
      p.views,
      pubAt,
      p.offset,
      p.offset
    );
    postIds.push(res.lastInsertRowid);
  }

  // Kudos & Comments
  const insertClap = db.prepare('INSERT INTO claps (post_id, user_id, count) VALUES (?, ?, ?)');
  insertClap.run(postIds[0], u2, 24);
  insertClap.run(postIds[0], u3, 18);
  insertClap.run(postIds[1], u2, 36);
  insertClap.run(postIds[2], u3, 14);

  const insertComment = db.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)');
  insertComment.run(postIds[0], u3, 'Capping frame rate just under 99% GPU usage genuinely cut my input lag in half.');
  insertComment.run(postIds[1], u2, 'Radio cut before touching keyframes is the best editing advice out there.');

  const insertFollow = db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)');
  insertFollow.run(u2, u1);
  insertFollow.run(u3, u1);

  const insertThread = db.prepare("INSERT INTO threads (author_id, body, tag, created_at) VALUES (?, ?, ?, datetime('now', ?))");
  const t1 = insertThread.run(u1, 'Just dropped a new 60fps DaVinci Resolve color grading breakdown — proxy workflow saved 2 hours!', 'Video Editing', '-4 hours').lastInsertRowid;
  const t2 = insertThread.run(u3, 'Reminder: turn off motion blur and turn up render clarity before ranking competitive matches.', 'Gaming', '-2 hours').lastInsertRowid;
  const t3 = insertThread.run(u2, 'Writing down 3 quick notes after every editing session makes weekly blogs effortless.', 'General', '-1 hours').lastInsertRowid;

  const insertTLike = db.prepare('INSERT INTO thread_likes (thread_id, user_id) VALUES (?, ?)');
  insertTLike.run(t1, u2);
  insertTLike.run(t2, u1);
  insertTLike.run(t3, u1);
}

function syncSeededBlogs(db) {
  const updateStmt = db.prepare(`
    UPDATE posts
    SET title = ?, subtitle = ?, content_html = ?, excerpt = ?, cover_image = ?,
        read_time_minutes = ?
    WHERE slug = ?
  `);

  for (const p of SEED_BLOGS) {
    const readTime = estimateReadTime(p.html);
    const excerpt = buildExcerpt(p.subtitle, p.html);
    updateStmt.run(
      p.title,
      p.subtitle,
      p.html.trim(),
      excerpt,
      p.cover,
      readTime,
      p.slug
    );
  }
}

module.exports = {
  createDatabase,
  estimateReadTime,
  buildExcerpt,
  makeUniqueSlug,
  stripHtml,
};
