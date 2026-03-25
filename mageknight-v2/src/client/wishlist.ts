/**
 * Wishlist admin page — lists wishlisted minis with NoblekKnight search links
 * and a remove button for each.
 */

interface WishlistItem {
  id: number;
  added_at: string;
  miniature: {
    id: number;
    name: string | null;
    set_name: string | null;
    set_display_name: string | null;
    rank: string | null;
    point_cost: number | null;
    collector_number: number | null;
    image_url: string | null;
    factions: string[];
  };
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
// Rendering
// ---------------------------------------------------------------------------

function nobleKnightUrl(name: string): string {
  return `https://www.nobleknight.com/Search-Results?zQuery=${encodeURIComponent(name + ' mage knight')}`;
}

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
          <span class="wishlist-item__name">${name}</span>
          <span class="wishlist-item__rank rank--${rank.toLowerCase()}">${rank}</span>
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

function renderList(items: WishlistItem[]): void {
  const list  = document.getElementById('wishlist-list')!;
  const count = document.getElementById('wishlist-count')!;

  if (items.length === 0) {
    list.innerHTML = '<p class="state-message">Your wishlist is empty. Add minis from the Browse page.</p>';
    count.textContent = '0 minis';
    return;
  }

  list.innerHTML = items.map(renderItem).join('');
  count.textContent = `${items.length} mini${items.length === 1 ? '' : 's'}`;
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

  // Remove via event delegation
  document.getElementById('wishlist-list')!.addEventListener('click', async (e: Event) => {
    const btn = (e.target as HTMLElement).closest('[data-action="remove"]') as HTMLElement | null;
    if (!btn) return;
    const id = Number(btn.dataset.id);
    try {
      await removeFromWishlist(id);
      const item = document.querySelector<HTMLElement>(`.wishlist-item[data-miniature-id="${id}"]`);
      if (item) item.remove();
      const list = document.getElementById('wishlist-list')!;
      const remaining = list.querySelectorAll('.wishlist-item').length;
      const count = document.getElementById('wishlist-count')!;
      if (remaining === 0) {
        list.innerHTML = '<p class="state-message">Your wishlist is empty. Add minis from the Browse page.</p>';
        count.textContent = '0 minis';
      } else {
        count.textContent = `${remaining} mini${remaining === 1 ? '' : 's'}`;
      }
    } catch (err) {
      console.error(err);
    }
  });

  try {
    const items = await loadWishlist();
    renderList(items);
  } catch (err) {
    document.getElementById('wishlist-list')!.innerHTML = '<p class="state-message">Error loading wishlist.</p>';
    console.error(err);
  }
}

init().catch(console.error);
