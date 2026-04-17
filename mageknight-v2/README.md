# Mage Knight

Personal tool for browsing and managing a Mage Knight miniatures collection.
Live at **https://mageknight-production.up.railway.app** (browse + collection, read-only).

## Prerequisites

- Node.js 22+
- PostgreSQL running locally with the `mageknight_db` database

The database should already be populated. If starting from scratch, restore from
the backup in `../backups/`.

## Setup

```bash
cd mageknight-v2
npm install
npx prisma generate   # generates the typed DB client from prisma/schema.prisma
```

Create a `.env` file (already exists locally):

```
DATABASE_URL="postgresql://mageknight_user:test@localhost:5432/mageknight_db"
PORT=3000
PUBLIC_MODE=false
```

Set `PUBLIC_MODE=true` to hide collection/army features (what Railway uses).

## Running locally

Two terminals — Express serves the API while Vite provides hot module replacement:

```bash
# Terminal 1 — Express API on :3000
npm run dev:server

# Terminal 2 — Vite dev server on :5173 (proxies /api to :3000)
npm run dev:client
```

Open http://localhost:5173. `GET /api/health` confirms the DB is reachable.

## Building for production

```bash
npm run build        # Vite build + tsc → dist/
node dist/index.js   # serves everything on :3000
```

## Deploying to Railway

```bash
railway up --detach  # run from mageknight-v2/ directory
```

Railway environment variables (set in the Railway dashboard):
- `DATABASE_URL` — set automatically by the Postgres addon
- `PUBLIC_MODE=true`
- `NODE_ENV=production`

## Image pipeline

Processed images (background removed, WebP) are committed to `public/images-webp/{id}.webp`
and served directly by the app. 1,084 images total.

To reprocess images (e.g. after adding new minis):

```bash
# Requires Python 3, rembg, Pillow, psycopg2, CUDA recommended
python3 scripts/process_images.py           # process next 10 unprocessed
python3 scripts/process_images.py --limit 50  # process next 50
python3 scripts/process_images.py --all       # process everything

# Outputs:
#   output/godot/{id}.png  — full-res transparent PNG (for Godot game)
#   output/web/{id}.webp   — 500×500 WebP (for webapp)

# Copy web images into the app:
cp output/web/*.webp public/images-webp/
```

Background removal uses the BiRefNet model via rembg (~22s/image on GPU with CUDA).
CUDA setup: `libcublasLt` via `cuda-libraries-12-6` apt package +
`nvidia-cudnn-cu12` pip package with `LD_LIBRARY_PATH` pointing to its lib dir.

## If the DB schema changes

```bash
npx prisma db pull      # re-introspects the live DB into schema.prisma
npx prisma generate     # regenerates the typed client
```

## Project structure

```
src/server/         Express backend
  index.ts          App entrypoint, middleware, PUBLIC_MODE flag
  db.ts             Prisma client singleton
  routes/           minis.ts, collection.ts, armies.ts, wishlist.ts,
                    abilities.ts, metrics.ts
src/client/
  components/       mini-card.ts, filter-panel.ts — shared across pages
  styles/           Per-page CSS
  *.html / *.ts     Per-page entry points (browse, collection, army, wishlist)
prisma/
  schema.prisma     Introspected from DB — edit via db pull + generate
public/
  images/           Original source images (gitignored)
  images-webp/      Processed WebP images served by the app (committed)
scripts/
  process_images.py     Full rembg pipeline (godot PNG + web WebP)
  scrape_knightware_images.py
  scrape_nobleknight_candidates.py
```
