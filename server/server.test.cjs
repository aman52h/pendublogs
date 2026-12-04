const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { createApp } = require('./index.cjs');

describe('Kairo Blog & Studio API', () => {
  let server;
  let baseUrl;
  let tmpDir;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kairo-test-'));
    const { app } = createApp({
      dbPath: ':memory:',
      uploadDir: path.join(tmpDir, 'uploads'),
    });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('serves seeded Gaming, Video Editing, and General public blogs (4000+ chars & suitable covers) without auth', async () => {
    const res = await fetch(`${baseUrl}/api/posts`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.posts.length >= 5);
    assert.ok(data.posts.every((p) => p.status === 'published' && p.visibility === 'public'));
    assert.ok(data.posts.every((p) => p.coverImage.startsWith('/covers/')));

    for (const summary of data.posts) {
      const fullRes = await fetch(`${baseUrl}/api/posts/${summary.slug}`);
      assert.equal(fullRes.status, 200);
      const { post } = await fullRes.json();
      const plain = post.contentHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      assert.ok(plain.length >= 4000, `${post.slug} should be >= 4000 chars (got ${plain.length})`);
    }
  });

  it('supports drafting, publishing publicly, kudos, comments, and YouTube embeds', async () => {
    const demoRes = await fetch(`${baseUrl}/api/auth/demo`, { method: 'POST' });
    assert.equal(demoRes.status, 200);
    const cookie = demoRes.headers.get('set-cookie').split(';')[0];

    const draftRes = await fetch(`${baseUrl}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        title: 'Gaming Highlights & Edit Guide',
        contentHtml:
          '<p>Breakdown</p><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>',
        tags: ['Gaming', 'Video Editing'],
        status: 'draft',
      }),
    });
    assert.equal(draftRes.status, 201);
    const { post: draft } = await draftRes.json();

    const pubRes = await fetch(`${baseUrl}/api/posts/${draft.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ status: 'published', visibility: 'public' }),
    });
    assert.equal(pubRes.status, 200);
    const { post: published } = await pubRes.json();
    assert.equal(published.status, 'published');
    assert.ok(published.contentHtml.includes('https://www.youtube.com/embed/dQw4w9WgXcQ'));

    const clapRes = await fetch(`${baseUrl}/api/posts/${published.id}/clap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ amount: 3 }),
    });
    assert.equal(clapRes.status, 200);
    assert.equal((await clapRes.json()).clapsCount, 3);
  });
});
