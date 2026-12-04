const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const {
  createDatabase,
  estimateReadTime,
  buildExcerpt,
  makeUniqueSlug,
} = require('./db.cjs');
const {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  getSessionUserId,
} = require('./auth.cjs');

function sanitizeHtml(html) {
  return String(html || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/<iframe\b([^>]*)>([\s\S]*?)<\/iframe>/gi, (_match, attrs) => {
      const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const src = srcMatch ? (srcMatch[1] || srcMatch[2] || '') : '';
      if (/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[A-Za-z0-9_-]+/.test(src)) {
        return `<iframe src="${src}" title="Embedded video" allowfullscreen loading="lazy"></iframe>`;
      }
      return '';
    });
}

function serializeUser(row) {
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

function createApp(options = {}) {
  const db = createDatabase(options.dbPath);
  const uploadDir = options.uploadDir || path.join(__dirname, '..', 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });

  const app = express();
  app.use(express.json({ limit: '8mb' }));
  app.use(cookieParser());
  app.use('/uploads', express.static(uploadDir));

  function getCurrentUser(req) {
    const userId = getSessionUserId(req);
    if (!userId) return null;
    return db.prepare('SELECT * FROM users WHERE id = ?').get(userId) || null;
  }

  function requireAuth(req, res, next) {
    const user = getCurrentUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Please sign in to continue.' });
    }
    req.user = user;
    next();
  }

  function enrichPostRow(row, currentUserId) {
    const clapsRow = db
      .prepare('SELECT COALESCE(SUM(count), 0) as total FROM claps WHERE post_id = ?')
      .get(row.id);
    const commentsRow = db
      .prepare('SELECT COUNT(*) as total FROM comments WHERE post_id = ?')
      .get(row.id);
    const userClap = currentUserId
      ? db.prepare('SELECT count FROM claps WHERE post_id = ? AND user_id = ?').get(row.id, currentUserId)
      : null;
    const userBookmark = currentUserId
      ? db.prepare('SELECT id FROM bookmarks WHERE post_id = ? AND user_id = ?').get(row.id, currentUserId)
      : null;
    const isFollowing =
      currentUserId && currentUserId !== row.author_id
        ? !!db
            .prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?')
            .get(currentUserId, row.author_id)
        : false;

    let tags = [];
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
      clapsCount: clapsRow.total,
      commentsCount: commentsRow.total,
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

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kairo-creator-blog' });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, username, email, password, bio } = req.body || {};
    if (!name || !username || !email || !password) {
      return res.status(400).json({ error: 'Name, username, email, and password are required.' });
    }
    const cleanUsername = String(username).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 alphanumeric characters.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
      .get(cleanEmail, cleanUsername);
    if (existing) {
      return res.status(409).json({ error: 'An account with that email or username already exists.' });
    }

    const hash = hashPassword(password);
    const result = db
      .prepare(
        'INSERT INTO users (username, name, email, password_hash, bio, points) VALUES (?, ?, ?, ?, ?, 100)'
      )
      .run(cleanUsername, String(name).trim(), cleanEmail, hash, String(bio || '').trim());

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    setSessionCookie(res, user);
    res.status(201).json({ user: serializeUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/username and password are required.' });
    }
    const clean = String(identifier).trim().toLowerCase();
    const user = db
      .prepare('SELECT * FROM users WHERE email = ? OR username = ?')
      .get(clean, clean);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }
    setSessionCookie(res, user);
    res.json({ user: serializeUser(user) });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get('kairo');
    if (!user) {
      return res.status(404).json({ error: 'Demo user not available.' });
    }
    setSessionCookie(res, user);
    res.json({ user: serializeUser(user) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getCurrentUser(req);
    res.json({ user: serializeUser(user) });
  });

  app.put('/api/auth/me', requireAuth, (req, res) => {
    const { name, bio, avatarUrl } = req.body || {};
    const nextName = name ? String(name).trim().slice(0, 80) : req.user.name;
    const nextBio = bio !== undefined ? String(bio).trim().slice(0, 280) : req.user.bio;
    const nextAvatar = avatarUrl !== undefined ? String(avatarUrl).trim().slice(0, 500) : req.user.avatar_url;

    db.prepare('UPDATE users SET name = ?, bio = ?, avatar_url = ? WHERE id = ?').run(
      nextName,
      nextBio,
      nextAvatar,
      req.user.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: serializeUser(updated) });
  });

  app.post('/api/upload', requireAuth, (req, res) => {
    const { dataUrl, filename } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'Missing image data.' });
    }
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Unsupported image format. Use PNG, JPEG, WEBP, or GIF.' });
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image must be smaller than 5MB.' });
    }
    const safeBase =
      String(filename || 'image')
        .replace(/[^a-z0-9_-]/gi, '')
        .slice(0, 24) || 'image';
    const outName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}.${ext}`;
    fs.writeFileSync(path.join(uploadDir, outName), buf);
    res.status(201).json({ url: `/uploads/${outName}` });
  });

  app.get('/api/tags', (_req, res) => {
    const rows = db
      .prepare("SELECT tags FROM posts WHERE status = 'published' AND visibility = 'public'")
      .all();
    const counts = new Map();
    for (const r of rows) {
      try {
        const list = JSON.parse(r.tags || '[]');
        for (const t of list) {
          const clean = String(t).trim();
          if (!clean) continue;
          counts.set(clean, (counts.get(clean) || 0) + 1);
        }
      } catch {
        // ignore invalid json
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
    res.json({ tags });
  });

  app.get('/api/posts', (req, res) => {
    const currentUser = getCurrentUser(req);
    const { tab = 'latest', tag = '', q = '', author = '' } = req.query;

    let sql = `
      SELECT p.*, u.username as author_username, u.name as author_name,
             u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
      FROM posts p
      JOIN users u ON u.id = p.author_id
      WHERE p.status = 'published' AND p.visibility = 'public'
    `;
    const params = [];

    if (author) {
      sql += ' AND u.username = ?';
      params.push(String(author).toLowerCase());
    }

    if (tab === 'following' && currentUser) {
      sql += ' AND p.author_id IN (SELECT following_id FROM follows WHERE follower_id = ?)';
      params.push(currentUser.id);
    }

    if (q) {
      const like = `%${String(q).trim()}%`;
      sql += ' AND (p.title LIKE ? OR p.subtitle LIKE ? OR p.excerpt LIKE ? OR p.tags LIKE ? OR u.name LIKE ?)';
      params.push(like, like, like, like, like);
    }

    sql += ' ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT 60';
    let rows = db.prepare(sql).all(...params);

    if (tag) {
      const target = String(tag).trim().toLowerCase();
      rows = rows.filter((r) => {
        try {
          return JSON.parse(r.tags || '[]').some((t) => String(t).toLowerCase() === target);
        } catch {
          return false;
        }
      });
    }

    const posts = rows.map((r) => {
      const enriched = enrichPostRow(r, currentUser?.id);
      const { contentHtml: _omit, ...summary } = enriched;
      return summary;
    });

    if (tab === 'trending') {
      posts.sort((a, b) => {
        const scoreA = a.clapsCount * 3 + a.commentsCount * 5 + a.views * 0.1;
        const scoreB = b.clapsCount * 3 + b.commentsCount * 5 + b.views * 0.1;
        return scoreB - scoreA;
      });
    }

    res.json({ posts });
  });

  app.get('/api/posts/mine', requireAuth, (req, res) => {
    const rows = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.author_id = ?
        ORDER BY p.updated_at DESC
      `)
      .all(req.user.id);

    const posts = rows.map((r) => enrichPostRow(r, req.user.id));
    res.json({ posts });
  });

  app.get('/api/posts/bookmarks', requireAuth, (req, res) => {
    const rows = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM bookmarks b
        JOIN posts p ON p.id = b.post_id
        JOIN users u ON u.id = p.author_id
        WHERE b.user_id = ? AND p.status = 'published'
        ORDER BY b.created_at DESC
      `)
      .all(req.user.id);

    const posts = rows.map((r) => {
      const enriched = enrichPostRow(r, req.user.id);
      const { contentHtml: _omit, ...summary } = enriched;
      return summary;
    });
    res.json({ posts });
  });

  app.get('/api/posts/by-id/:id', requireAuth, (req, res) => {
    const row = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.id = ?
      `)
      .get(Number(req.params.id));

    if (!row) return res.status(404).json({ error: 'Story not found.' });
    if (row.author_id !== req.user.id) return res.status(403).json({ error: 'Not authorized.' });
    res.json({ post: enrichPostRow(row, req.user.id) });
  });

  app.get('/api/posts/:slug', (req, res) => {
    const currentUser = getCurrentUser(req);
    const row = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p
        JOIN users u ON u.id = p.author_id
        WHERE p.slug = ?
      `)
      .get(req.params.slug);

    if (!row) return res.status(404).json({ error: 'Story not found.' });
    if (row.status !== 'published' && row.author_id !== currentUser?.id) {
      return res.status(404).json({ error: 'Story not found.' });
    }

    if (row.status === 'published') {
      db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(row.id);
      row.views += 1;
    }

    const post = enrichPostRow(row, currentUser?.id);
    const followerCount = db
      .prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?')
      .get(row.author_id).c;
    post.author.followersCount = followerCount;

    const comments = db
      .prepare(`
        SELECT c.id, c.body, c.created_at, u.id as user_id, u.username, u.name, u.avatar_url
        FROM comments c
        JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.created_at DESC
      `)
      .all(row.id)
      .map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.created_at,
        user: {
          id: c.user_id,
          username: c.username,
          name: c.name,
          avatarUrl: c.avatar_url || '',
        },
      }));

    res.json({ post, comments });
  });

  app.post('/api/posts', requireAuth, (req, res) => {
    const {
      title,
      subtitle = '',
      contentHtml = '<p></p>',
      coverImage = '',
      tags = [],
      status = 'draft',
      visibility = 'public',
    } = req.body || {};

    const cleanTitle = String(title || '').trim() || 'Untitled story';
    const cleanHtml = sanitizeHtml(contentHtml);
    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
      : [];
    const safeStatus = status === 'published' ? 'published' : 'draft';
    const safeVis = visibility === 'unlisted' ? 'unlisted' : 'public';

    const slug = makeUniqueSlug(db, cleanTitle);
    const readTime = estimateReadTime(cleanHtml);
    const excerpt = buildExcerpt(subtitle, cleanHtml);
    const publishedAt = safeStatus === 'published' ? new Date().toISOString() : null;

    const result = db
      .prepare(`
        INSERT INTO posts (
          author_id, title, subtitle, slug, content_html, excerpt, cover_image,
          tags, status, visibility, read_time_minutes, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        req.user.id,
        cleanTitle,
        String(subtitle || '').trim(),
        slug,
        cleanHtml,
        excerpt,
        String(coverImage || '').trim(),
        JSON.stringify(cleanTags),
        safeStatus,
        safeVis,
        readTime,
        publishedAt
      );

    if (safeStatus === 'published') {
      db.prepare('UPDATE users SET points = points + 25 WHERE id = ?').run(req.user.id);
    }

    const row = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.id = ?
      `)
      .get(result.lastInsertRowid);

    res.status(201).json({ post: enrichPostRow(row, req.user.id) });
  });

  app.put('/api/posts/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Story not found.' });
    if (existing.author_id !== req.user.id) return res.status(403).json({ error: 'Not authorized.' });

    const {
      title = existing.title,
      subtitle = existing.subtitle,
      contentHtml = existing.content_html,
      coverImage = existing.cover_image,
      tags,
      status = existing.status,
      visibility = existing.visibility,
    } = req.body || {};

    const cleanTitle = String(title).trim() || 'Untitled story';
    const cleanHtml = sanitizeHtml(contentHtml);
    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
      : JSON.parse(existing.tags || '[]');
    const safeStatus = status === 'published' ? 'published' : 'draft';
    const safeVis = visibility === 'unlisted' ? 'unlisted' : 'public';

    const nextSlug =
      existing.status === 'draft' && cleanTitle !== existing.title
        ? makeUniqueSlug(db, cleanTitle, id)
        : existing.slug;

    const readTime = estimateReadTime(cleanHtml);
    const excerpt = buildExcerpt(subtitle, cleanHtml);
    const newlyPublished = existing.status !== 'published' && safeStatus === 'published';
    const publishedAt = newlyPublished
      ? new Date().toISOString()
      : safeStatus === 'published'
        ? existing.published_at || new Date().toISOString()
        : null;

    db.prepare(`
      UPDATE posts
      SET title = ?, subtitle = ?, slug = ?, content_html = ?, excerpt = ?, cover_image = ?,
          tags = ?, status = ?, visibility = ?, read_time_minutes = ?,
          published_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      cleanTitle,
      String(subtitle || '').trim(),
      nextSlug,
      cleanHtml,
      excerpt,
      String(coverImage || '').trim(),
      JSON.stringify(cleanTags),
      safeStatus,
      safeVis,
      readTime,
      publishedAt,
      id
    );

    if (newlyPublished) {
      db.prepare('UPDATE users SET points = points + 25 WHERE id = ?').run(req.user.id);
    }

    const row = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.id = ?
      `)
      .get(id);

    res.json({ post: enrichPostRow(row, req.user.id) });
  });

  app.delete('/api/posts/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, author_id FROM posts WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Story not found.' });
    if (existing.author_id !== req.user.id) return res.status(403).json({ error: 'Not authorized.' });
    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  app.post('/api/posts/:id/clap', requireAuth, (req, res) => {
    const postId = Number(req.params.id);
    const post = db.prepare("SELECT id, author_id, status FROM posts WHERE id = ? AND status = 'published'").get(postId);
    if (!post) return res.status(404).json({ error: 'Story not found.' });

    const delta = Math.min(10, Math.max(1, Number(req.body?.amount || 1)));
    const existing = db.prepare('SELECT id, count FROM claps WHERE post_id = ? AND user_id = ?').get(postId, req.user.id);
    let nextUserClaps = delta;
    if (existing) {
      nextUserClaps = Math.min(50, existing.count + delta);
      db.prepare("UPDATE claps SET count = ?, updated_at = datetime('now') WHERE id = ?").run(nextUserClaps, existing.id);
    } else {
      nextUserClaps = Math.min(50, delta);
      db.prepare('INSERT INTO claps (post_id, user_id, count) VALUES (?, ?, ?)').run(postId, req.user.id, nextUserClaps);
    }

    if (post.author_id !== req.user.id) {
      db.prepare('UPDATE users SET points = points + 2 WHERE id = ?').run(post.author_id);
      db.prepare('UPDATE users SET points = points + 1 WHERE id = ?').run(req.user.id);
    }

    const total = db.prepare('SELECT COALESCE(SUM(count), 0) as total FROM claps WHERE post_id = ?').get(postId).total;
    res.json({ clapsCount: total, userClaps: nextUserClaps });
  });

  app.post('/api/posts/:id/comments', requireAuth, (req, res) => {
    const postId = Number(req.params.id);
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Comment cannot be empty.' });

    const post = db.prepare("SELECT id FROM posts WHERE id = ? AND status = 'published'").get(postId);
    if (!post) return res.status(404).json({ error: 'Story not found.' });

    const resInsert = db
      .prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)')
      .run(postId, req.user.id, body.slice(0, 1500));

    db.prepare('UPDATE users SET points = points + 3 WHERE id = ?').run(req.user.id);

    const row = db
      .prepare(`
        SELECT c.id, c.body, c.created_at, u.id as user_id, u.username, u.name, u.avatar_url
        FROM comments c JOIN users u ON u.id = c.user_id
        WHERE c.id = ?
      `)
      .get(resInsert.lastInsertRowid);

    res.status(201).json({
      comment: {
        id: row.id,
        body: row.body,
        createdAt: row.created_at,
        user: {
          id: row.user_id,
          username: row.username,
          name: row.name,
          avatarUrl: row.avatar_url || '',
        },
      },
    });
  });

  app.delete('/api/comments/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const comment = db
      .prepare(`
        SELECT c.id, c.user_id, p.author_id as post_author_id
        FROM comments c JOIN posts p ON p.id = c.post_id
        WHERE c.id = ?
      `)
      .get(id);
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });
    if (comment.user_id !== req.user.id && comment.post_author_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized.' });
    }
    db.prepare('DELETE FROM comments WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  app.post('/api/posts/:id/bookmark', requireAuth, (req, res) => {
    const postId = Number(req.params.id);
    const existing = db
      .prepare('SELECT id FROM bookmarks WHERE post_id = ? AND user_id = ?')
      .get(postId, req.user.id);

    if (existing) {
      db.prepare('DELETE FROM bookmarks WHERE id = ?').run(existing.id);
      return res.json({ isBookmarked: false });
    }
    db.prepare('INSERT INTO bookmarks (post_id, user_id) VALUES (?, ?)').run(postId, req.user.id);
    res.json({ isBookmarked: true });
  });

  app.get('/api/users/top', (req, res) => {
    const currentUser = getCurrentUser(req);
    const rows = db
      .prepare(`
        SELECT u.id, u.username, u.name, u.bio, u.avatar_url, u.points,
               (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id AND p.status = 'published') as posts_count,
               (SELECT COUNT(*) FROM follows f WHERE f.following_id = u.id) as followers_count
        FROM users u
        ORDER BY u.points DESC
        LIMIT 6
      `)
      .all();

    const users = rows.map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      bio: u.bio || '',
      avatarUrl: u.avatar_url || '',
      points: u.points,
      postsCount: u.posts_count,
      followersCount: u.followers_count,
      isFollowing: currentUser
        ? !!db.prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?').get(currentUser.id, u.id)
        : false,
    }));

    res.json({ users });
  });

  app.get('/api/users/:username', (req, res) => {
    const currentUser = getCurrentUser(req);
    const user = db
      .prepare('SELECT * FROM users WHERE username = ?')
      .get(String(req.params.username).toLowerCase());
    if (!user) return res.status(404).json({ error: 'Author not found.' });

    const followersCount = db.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?').get(user.id).c;
    const followingCount = db.prepare('SELECT COUNT(*) as c FROM follows WHERE follower_id = ?').get(user.id).c;
    const isFollowing = currentUser
      ? !!db.prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?').get(currentUser.id, user.id)
      : false;

    const postRows = db
      .prepare(`
        SELECT p.*, u.username as author_username, u.name as author_name,
               u.bio as author_bio, u.avatar_url as author_avatar_url, u.points as author_points
        FROM posts p JOIN users u ON u.id = p.author_id
        WHERE p.author_id = ? AND p.status = 'published' AND p.visibility = 'public'
        ORDER BY COALESCE(p.published_at, p.created_at) DESC
      `)
      .all(user.id);

    const posts = postRows.map((r) => {
      const enriched = enrichPostRow(r, currentUser?.id);
      const { contentHtml: _omit, ...summary } = enriched;
      return summary;
    });

    res.json({
      profile: {
        ...serializeUser(user),
        followersCount,
        followingCount,
        isFollowing,
      },
      posts,
    });
  });

  app.post('/api/users/:id/follow', requireAuth, (req, res) => {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot follow yourself.' });
    }
    const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const existing = db
      .prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?')
      .get(req.user.id, targetId);

    if (existing) {
      db.prepare('DELETE FROM follows WHERE id = ?').run(existing.id);
      const followersCount = db.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?').get(targetId).c;
      return res.json({ isFollowing: false, followersCount });
    }

    db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').run(req.user.id, targetId);
    const followersCount = db.prepare('SELECT COUNT(*) as c FROM follows WHERE following_id = ?').get(targetId).c;
    res.json({ isFollowing: true, followersCount });
  });

  app.get('/api/threads', (req, res) => {
    const currentUser = getCurrentUser(req);
    const rows = db
      .prepare(`
        SELECT t.*, u.username, u.name, u.avatar_url, u.points,
               (SELECT COUNT(*) FROM thread_likes tl WHERE tl.thread_id = t.id) as likes_count
        FROM threads t
        JOIN users u ON u.id = t.author_id
        ORDER BY t.created_at DESC
        LIMIT 50
      `)
      .all();

    const threads = rows.map((t) => ({
      id: t.id,
      body: t.body,
      tag: t.tag || 'General',
      createdAt: t.created_at,
      likesCount: t.likes_count,
      isLiked: currentUser
        ? !!db.prepare('SELECT id FROM thread_likes WHERE thread_id = ? AND user_id = ?').get(t.id, currentUser.id)
        : false,
      author: {
        id: t.author_id,
        username: t.username,
        name: t.name,
        avatarUrl: t.avatar_url || '',
        points: t.points,
      },
    }));

    res.json({ threads });
  });

  app.post('/api/threads', requireAuth, (req, res) => {
    const body = String(req.body?.body || '').trim();
    const tag = String(req.body?.tag || 'General').trim().slice(0, 30) || 'General';
    if (!body) return res.status(400).json({ error: 'Thread text cannot be empty.' });

    const result = db
      .prepare('INSERT INTO threads (author_id, body, tag) VALUES (?, ?, ?)')
      .run(req.user.id, body.slice(0, 500), tag);

    db.prepare('UPDATE users SET points = points + 5 WHERE id = ?').run(req.user.id);

    res.status(201).json({
      thread: {
        id: result.lastInsertRowid,
        body: body.slice(0, 500),
        tag,
        createdAt: new Date().toISOString(),
        likesCount: 0,
        isLiked: false,
        author: serializeUser(req.user),
      },
    });
  });

  app.post('/api/threads/:id/like', requireAuth, (req, res) => {
    const threadId = Number(req.params.id);
    const existing = db
      .prepare('SELECT id FROM thread_likes WHERE thread_id = ? AND user_id = ?')
      .get(threadId, req.user.id);

    if (existing) {
      db.prepare('DELETE FROM thread_likes WHERE id = ?').run(existing.id);
    } else {
      db.prepare('INSERT INTO thread_likes (thread_id, user_id) VALUES (?, ?)').run(threadId, req.user.id);
    }
    const likesCount = db.prepare('SELECT COUNT(*) as c FROM thread_likes WHERE thread_id = ?').get(threadId).c;
    res.json({ isLiked: !existing, likesCount });
  });

  app.delete('/api/threads/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, author_id FROM threads WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Thread not found.' });
    if (existing.author_id !== req.user.id) return res.status(403).json({ error: 'Not authorized.' });
    db.prepare('DELETE FROM threads WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 3001);
  const { app } = createApp();
  app.listen(PORT, () => {
    console.log(`Pendublogs Server listening on http://localhost:${PORT}`);
  });
}

module.exports = { createApp };
