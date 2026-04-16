/**
 * Armies list page — shows all armies with summary stats.
 * Clicking an army card navigates to army.html?id=<id>.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ArmySummary {
  id: number;
  name: string;
  description: string | null;
  created_at: string | null;
  total_points: number;
  miniatures: Array<{ name: string | null; rank: string | null; point_cost: number | null; quantity: number }>;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

async function fetchArmies(): Promise<ArmySummary[]> {
  const res = await fetch('/api/armies');
  if (!res.ok) throw new Error('Failed to load armies');
  return res.json();
}

const DEFAULT_ARMY_NAME = 'New Army';

async function createArmy(name: string): Promise<ArmySummary> {
  const res = await fetch('/api/armies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error('Failed to create army');
  return res.json();
}

async function deleteArmy(id: number): Promise<void> {
  const res = await fetch(`/api/armies/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete army');
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderArmyRow(a: ArmySummary): string {
  const miniList = a.miniatures.length > 0
    ? a.miniatures.map((m) => {
        const rankClass = m.rank ? `rank--${m.rank.toLowerCase()}` : '';
        const qty = m.quantity > 1 ? ` ×${m.quantity}` : '';
        const cost = m.point_cost != null ? ` (${(m.point_cost) * m.quantity})` : '';
        return `<span class="army-row__mini ${rankClass}">${m.name ?? '—'}${qty}${cost}</span>`;
      }).join('')
    : '<span class="army-row__empty">No minis yet</span>';

  return `
    <tr class="army-row" data-army-id="${a.id}">
      <td class="army-row__name">
        ${a.name}
        ${a.description ? `<span class="army-row__desc">${a.description}</span>` : ''}
      </td>
      <td class="army-row__points">${a.total_points} pts</td>
      <td class="army-row__minis">${miniList}</td>
      <td class="army-row__actions" data-stop-nav>
        <sl-icon-button name="trash" label="Delete army" data-action="delete" data-id="${a.id}"
          style="color:var(--sl-color-danger-600)"></sl-icon-button>
      </td>
    </tr>`;
}

let armies: ArmySummary[] = [];

function renderGrid(): void {
  const grid = document.getElementById('army-cards')!;
  const visible = armies.filter((a) => a.name !== DEFAULT_ARMY_NAME);
  if (visible.length === 0) {
    grid.innerHTML = '<p class="state-message">No armies yet. Create one to get started.</p>';
    return;
  }
  grid.innerHTML = `
    <table class="armies-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Points</th>
          <th>Minis</th>
          <th></th>
        </tr>
      </thead>
      <tbody>${visible.map(renderArmyRow).join('')}</tbody>
    </table>`;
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
// Boot
// ---------------------------------------------------------------------------

async function init(): Promise<void> {
  applyTheme(localStorage.getItem('theme') === 'dark');
  document.getElementById('btn-dark-mode')!.addEventListener('click', () => {
    applyTheme(!document.documentElement.classList.contains('sl-theme-dark'));
  });

  // Card grid — navigate to army detail or handle delete button
  document.getElementById('army-cards')!.addEventListener('click', async (e: Event) => {
    const deleteBtn = (e.target as HTMLElement).closest('[data-action="delete"]') as HTMLElement | null;
    if (deleteBtn) {
      e.stopPropagation();
      const id = Number(deleteBtn.dataset.id);
      const army = armies.find((a) => a.id === id);
      if (!army) return;
      // Simple confirm — no modal needed for a destructive action this straightforward
      if (!confirm(`Delete "${army.name}"? This cannot be undone.`)) return;
      try {
        await deleteArmy(id);
        armies = armies.filter((a) => a.id !== id);
        renderGrid();
      } catch (err) { console.error(err); }
      return;
    }

    // Navigate to army detail on row click (but not on action button clicks)
    const row = (e.target as HTMLElement).closest<HTMLElement>('.army-row');
    if (row && !(e.target as HTMLElement).closest('[data-stop-nav]')) {
      window.location.href = `/army.html?id=${row.dataset.armyId}`;
    }
  });

  document.getElementById('btn-new-army')!.addEventListener('click', async () => {
    try {
      const army = await createArmy(DEFAULT_ARMY_NAME);
      window.location.href = `/army.html?id=${army.id}`;
    } catch (err) { console.error(err); }
  });

  try {
    armies = await fetchArmies();
    renderGrid();
  } catch (err) {
    document.getElementById('army-cards')!.innerHTML =
      '<p class="state-message">Error loading armies.</p>';
    console.error(err);
  }
}

init().catch(console.error);
