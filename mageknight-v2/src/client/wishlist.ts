/**
 * Wishlist admin page — lists wishlisted minis with NoblekKnight search links
 * and a remove button for each.
 */

import { renderCard, type Miniature } from './components/mini-card';

interface WishlistItem {
  id: number;
  added_at: string;
  miniature: Miniature;
}

// ---------------------------------------------------------------------------
// Dark mode
// ---------------------------------------------------------------------------

function applyTheme(dark: boolean): void {
  document.documentElement.classList.toggle('sl-theme-dark', dark);
  const btn = document.getElementById('btn-dark-mode') as HTMLElement & { name: string };
  btn.name = dark ? 'sun' : 'moon';
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}

// ---------------------------------------------------------------------------
// Hover preview — same pattern as army.ts roster preview
// ---------------------------------------------------------------------------

let previewEl: HTMLDivElement | null = null;

function getPreviewEl(): HTMLDivElement {
  if (!previewEl) {
    previewEl = document.createElement('div');
    previewEl.id = 'wishlist-preview';
    document.body.appendChild(previewEl);
  }
  return previewEl;
}

function showPreview(mini: Miniature, anchor: HTMLElement): void {
  const el  = getPreviewEl();
  el.innerHTML = renderCard(mini, {});
  el.style.display = 'block';

  const rect  = anchor.getBoundingClientRect();
  const GAP   = 12;
  const width = 280;
  let left = rect.right + GAP;
  let top  = rect.top;

  if (left + width > window.innerWidth - 8) {
    left = rect.left - width - GAP;
  }
  const maxTop = window.innerHeight - el.offsetHeight - 8;
  top = Math.max(8, Math.min(top, maxTop));

  el.style.left = `${left}px`;
  el.style.top  = `${top}px`;
}

function hidePreview(): void {
  if (previewEl) previewEl.style.display = 'none';
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function nobleKnightUrl(name: string): string {
  return `https://www.nobleknight.com/Search-Results?zQuery=${encodeURIComponent(name + ' mage knight')}`;
}

let items: WishlistItem[] = [];

function renderItem(item: WishlistItem): string {
  const mini = item.miniature;
  const name = mini.name ?? 'Unknown';
  const img  = mini.image_url ?? '/images/No_Image_Available.jpg';
  const rank = mini.rank?.toUpperCase() ?? '?';
  const setLabel = [mini.set_display_name ?? mini.set_name, mini.collector_number != null ? `#${mini.collector_number}` : null]
    .filter(Boolean).join(' ');
  const factionTags = mini.factions.map((f) => `<span class="faction-tag">${f}</span>`).join('');
  const buyUrl = nobleKnightUrl(name);

  return `
    <div class="wishlist-item" data-miniature-id="${mini.id}">
      <img class="wishlist-item__image" src="${img}" alt="${name}" loading="lazy" />
      <div class="wishlist-item__info">
        <div class="wishlist-item__name-row">
          <span class="wishlist-item__name" data-hover-id="${mini.id}">${name}</span>
          <span class="wishlist-item__rank">${rank}</span>
          ${mini.point_cost != null ? `<span class="wishlist-item__cost">${mini.point_cost} pts</span>` : ''}
        </div>
        <div class="wishlist-item__meta">${setLabel}</div>
        ${mini.factions.length > 0 ? `<div class="wishlist-item__factions">${factionTags}</div>` : ''}
      </div>
      <div class="wishlist-item__actions">
        <a class="wishlist-item__buy-btn" href="${buyUrl}" target="_blank" rel="noopener noreferrer">
          Search on Noble Knight
        </a>
        <sl-icon-button
          name="heart-fill"
          label="Remove from wishlist"
          data-action="remove"
          data-id="${mini.id}"
          class="wishlist-btn wishlist-btn--active"
          title="Remove from wishlist"
        ></sl-icon-button>
      </div>
    </div>`;
}

function renderList(): void {
  const list  = document.getElementById('wishlist-list')!;
  const count = document.getElementById('wishlist-count')!;

  if (items.length === 0) {
    list.innerHTML = '<p class="state-message">Your wishlist is empty. Add minis from the Browse page.</p>';
    count.textContent = '0 minis';
    return;
  }

  list.innerHTML = items.map(renderItem).join('');
  count.textContent = `${items.length} mini${items.length === 1 ? '' : 's'}`;
  wireHovers();
}

function wireHovers(): void {
  document.querySelectorAll<HTMLElement>('[data-hover-id]').forEach((nameEl) => {
    const id   = Number(nameEl.dataset.hoverId);
    const item = items.find((i) => i.miniature.id === id);
    if (!item) return;
    nameEl.addEventListener('mouseenter', () => showPreview(item.miniature, nameEl));
    nameEl.addEventListener('mouseleave', hidePreview);
  });
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

async function loadWishlist(): Promise<WishlistItem[]> {
  const res = await fetch('/api/wishlist');
  if (!res.ok) throw new Error('Failed to load wishlist');
  return res.json();
}

async function removeFromWishlist(miniatureId: number): Promise<void> {
  const res = await fetch(`/api/wishlist/${miniatureId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to remove from wishlist');
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function init(): Promise<void> {
  applyTheme(localStorage.getItem('theme') === 'dark');

  document.getElementById('btn-dark-mode')!.addEventListener('click', () => {
    applyTheme(!document.documentElement.classList.contains('sl-theme-dark'));
  });

  document.getElementById('wishlist-list')!.addEventListener('click', async (e: Event) => {
    const btn = (e.target as HTMLElement).closest('[data-action="remove"]') as HTMLElement | null;
    if (!btn) return;
    const id = Number(btn.dataset.id);
    try {
      await removeFromWishlist(id);
      items = items.filter((i) => i.miniature.id !== id);
      hidePreview();
      renderList();
    } catch (err) {
      console.error(err);
    }
  });

  try {
    items = await loadWishlist();
    renderList();
  } catch (err) {
    document.getElementById('wishlist-list')!.innerHTML = '<p class="state-message">Error loading wishlist.</p>';
    console.error(err);
  }
}

init().catch(console.error);
