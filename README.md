# Pendublogs

A full-stack public blogging & 3D creator landing site built with React, TypeScript, Tailwind CSS, Framer Motion, WebGL, Express, and Node's built-in `node:sqlite`.

## Features
- **Interactive 3D Living Portrait Hero**: WebGL elastic soft-body mesh portrait with gaze tracking, expressions, and physics.
- **Gaming, Video Editing & General Blogs**: Public feed, category filters, search, **Pulse Notes**, Kudos, comments, bookmarks, and creator profiles.
- **Rich-Text Editor**: Cover uploads, copyright-free SVG cover presets, inline images, YouTube video embeds, drafts, and public publishing.

## Run Locally
```bash
npm install
npm run build
npm start
```
Then open `http://localhost:3001`.

## Run Tests
```bash
npm test
```

## Deploy to Cloudflare (Workers + D1 + Static Assets)
1. Authenticate Wrangler once:
   ```bash
   npx wrangler login
   ```
2. Create the D1 database and update `database_id` in `wrangler.jsonc`:
   ```bash
   npx wrangler d1 create pendublogs-db
   ```
3. Build and deploy:
   ```bash
   npm run cf:deploy
   ```
   *(You can also connect `aman52h/pendublogs` directly in the **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**, bind a D1 database as `DB`, set build command `npm run build`, and deploy automatically on every Git push!)*
