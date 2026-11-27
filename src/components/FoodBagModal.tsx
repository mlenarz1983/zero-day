import { useState } from 'react';
import {
  evaluateFoodCombo,
  getFoodName,
  getFoodStaples,
  MAX_FOOD_DAYS,
  type FoodItemId,
} from '../data/food';
import {
  buyFoodItem,
  cookCampCombo,
  formatMoney,
  scaleCurrency,
} from '../engine/simulation';
import { hapticStamp, hapticTap } from '../engine/haptics';
import type { RunState, TrailConfig } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  isTown: boolean;
  onUpdateRun: (next: RunState, receipt: string) => void;
  onClose: () => void;
}

/**
 * Town Grocery Resupply + Disgusting Camp Kitchen Modal:
 *  - Lets players buy real thru-hiker staples (capped at realistic 5.0d bag!)
 *  - Lets players combine any 2 items in their bag into a glorious/cursed camp meal!
 */
export function FoodBagModal({ trail, run, isTown, onUpdateRun, onClose }: Props) {
  const [selectedCombo, setSelectedCombo] = useState<FoodItemId[]>([]);
  const [localReceipt, setLocalReceipt] = useState<string | null>(null);

  const staples = getFoodStaples(trail.id);
  const pantry = (run.pantry ?? []) as FoodItemId[];
  const bagFull = run.foodDays >= MAX_FOOD_DAYS - 0.05;

  // Count quantities of each staple in pantry
  const counts: Partial<Record<FoodItemId, number>> = {};
  for (const id of pantry) {
    counts[id] = (counts[id] ?? 0) + 1;
  }
  const uniqueInBag = Object.keys(counts) as FoodItemId[];

  function handleBuy(itemId: FoodItemId) {
    const item = staples.find((s) => s.id === itemId);
    if (!item) return;
    const cost = scaleCurrency(item.usdCost, trail);
    if (run.cash < cost || bagFull) return;
    hapticStamp();
    const next = buyFoodItem(run, itemId);
    const msg = `✓ PACKED: ${item.shortName} (+${item.foodDays}d Food · -${formatMoney(cost, trail)})`;
    setLocalReceipt(msg);
    onUpdateRun(next, msg);
  }

  function toggleComboPick(itemId: FoodItemId) {
    hapticTap();
    setSelectedCombo((prev) => {
      if (prev.includes(itemId)) return prev.filter((x) => x !== itemId);
      if (prev.length >= 2) return [prev[1], itemId];
      return [...prev, itemId];
    });
  }

  const comboPreview =
    selectedCombo.length === 2
      ? evaluateFoodCombo(selectedCombo[0], selectedCombo[1], trail.id)
      : null;

  function handleCookCombo() {
    if (selectedCombo.length !== 2 || run.foodDays < 0.5) return;
    hapticStamp();
    const next = cookCampCombo(run, selectedCombo[0], selectedCombo[1]);
    const cooked = evaluateFoodCombo(selectedCombo[0], selectedCombo[1], trail.id);
    const msg = `✓ COOKED: ${cooked.name} (${cooked.bodyDelta >= 0 ? '+' : ''}${cooked.bodyDelta} Body, ${cooked.moraleDelta >= 0 ? '+' : ''}${cooked.moraleDelta} Morale)`;
    setLocalReceipt(msg);
    setSelectedCombo([]);
    onUpdateRun(next, msg);
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="food-bag-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet" style={{ maxWidth: '680px' }}>
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent" style={{ marginBottom: '0.3rem' }}>
              5-Day Dry Bag · {run.foodDays.toFixed(1)} / {MAX_FOOD_DAYS.toFixed(1)}d Full ·{' '}
              Funds: {formatMoney(run.cash, trail)}
            </span>
            <h2 id="food-bag-title">
              {isTown ? 'Town Resupply & Hiker Food Bag' : 'Hiker Food Bag & Camp Kitchen'}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Done
          </button>
        </div>

        {localReceipt && (
          <div className="committed-toast" style={{ marginBottom: '0.8rem' }}>
            {localReceipt}
          </div>
        )}

        {/* Current Food Bag Contents + Cook a Disgusting Combo */}
        <div className="section-label">
          Inside Your Food Bag ({pantry.length} items · Pick any 2 to Cook a Camp Combo)
        </div>
        {uniqueInBag.length === 0 ? (
          <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Your dry bag is empty crumbs and olive-oil residue. Stock up at the next town!
          </p>
        ) : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.65rem' }}>
              {uniqueInBag.map((id) => {
                const picked = selectedCombo.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`btn btn-sm ${picked ? 'btn-stamp' : ''}`}
                    onClick={() => toggleComboPick(id)}
                  >
                    {getFoodName(id, trail.id)} ×{counts[id]} {picked ? '✓' : ''}
                  </button>
                );
              })}
            </div>

            {comboPreview && (
              <div className="combo-preview-box">
                <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--stamp)' }}>
                  CAMP CONCOCTION PREVIEW:
                </div>
                <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem' }}>
                  {comboPreview.name}
                </strong>
                <p style={{ margin: '0.25rem 0 0.55rem', fontSize: '0.9rem' }}>
                  {comboPreview.description}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="mono" style={{ fontSize: '0.75rem' }}>
                    Effect: {comboPreview.bodyDelta >= 0 ? '+' : ''}{comboPreview.bodyDelta} Body ·{' '}
                    {comboPreview.moraleDelta >= 0 ? '+' : ''}{comboPreview.moraleDelta} Morale · Uses 0.5d Food
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={run.foodDays < 0.5}
                    onClick={handleCookCombo}
                  >
                    Cook &amp; Eat Now (Final)
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Town Grocery Aisles (Only when at a Resupply Stop) */}
        {isTown && (
          <>
            <div className="section-label" style={{ marginTop: '1rem' }}>
              Town Grocery Aisle — Tap Items to Stuff Your Bag (Purchases Are Final · 5.0d Max)
            </div>
            {bagFull && (
              <div className="spartan-alert" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--ink)' }}>
                <strong>FOOD BAG FULL ({run.foodDays.toFixed(1)} / {MAX_FOOD_DAYS.toFixed(1)}d):</strong> Your 13L dry bag &amp; bear can won&apos;t fit another calorie!
              </div>
            )}
            <div className="grocery-grid">
              {staples.map((item) => {
                const cost = scaleCurrency(item.usdCost, trail);
                const disabled = bagFull || run.cash < cost;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="grocery-item-btn"
                    disabled={disabled}
                    onClick={() => handleBuy(item.id)}
                  >
                    <div className="grocery-item-top">
                      <strong>{item.name}</strong>
                      <span className="stamp-tag stamp-accent">
                        {formatMoney(cost, trail)} · +{item.foodDays}d
                      </span>
                    </div>
                    <small>{item.note}</small>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
