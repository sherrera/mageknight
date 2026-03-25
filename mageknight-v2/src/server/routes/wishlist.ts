import { Router } from 'express';
import db from '../db';
import { MINIATURE_INCLUDE, formatMiniature } from '../lib/miniature-format';

const router = Router();

// ---------------------------------------------------------------------------
// GET /api/wishlist
// Returns all wishlisted minis with full miniature data.
// ---------------------------------------------------------------------------
router.get('/', async (_req, res, next) => {
  try {
    const items = await db.wishlist_items.findMany({
      orderBy: { miniatures: { name: 'asc' } },
      include: { miniatures: { include: MINIATURE_INCLUDE } },
    });

    res.json(items.map((item) => ({
      id:        item.id,
      added_at:  item.added_at.toISOString(),
      miniature: formatMiniature(item.miniatures as Parameters<typeof formatMiniature>[0]),
    })));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/wishlist
// Adds a mini to the wishlist. Idempotent — if already present, returns 200.
// Body: { miniature_id: number }
// ---------------------------------------------------------------------------
router.post('/', async (req, res, next) => {
  try {
    const { miniature_id } = req.body as { miniature_id: number };
    if (!miniature_id) {
      res.status(400).json({ error: 'miniature_id is required' });
      return;
    }

    const existing = await db.wishlist_items.findUnique({ where: { miniature_id } });
    if (existing) {
      res.status(200).json({ id: existing.id, miniature_id });
      return;
    }

    const item = await db.wishlist_items.create({ data: { miniature_id } });
    res.status(201).json({ id: item.id, miniature_id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// DELETE /api/wishlist/:miniatureId
// Removes a mini from the wishlist.
// ---------------------------------------------------------------------------
router.delete('/:miniatureId', async (req, res, next) => {
  try {
    const miniature_id = Number(req.params.miniatureId);
    if (isNaN(miniature_id)) {
      res.status(400).json({ error: 'Invalid miniature_id' });
      return;
    }

    const existing = await db.wishlist_items.findUnique({ where: { miniature_id } });
    if (!existing) {
      res.status(404).json({ error: 'Mini not in wishlist' });
      return;
    }

    await db.wishlist_items.delete({ where: { miniature_id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
