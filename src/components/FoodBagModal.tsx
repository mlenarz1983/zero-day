import { useEffect, useState } from 'react';
import {
  evaluateFoodCombo,
  getFoodName,
  getFoodStaples,
  MAX_FOOD_DAYS,
  type FoodItemId,
} from '../data/food';
import {
  checkoutFoodCart,
  cookCampCombo,
  formatMoney,
  scaleCurrency,
  type StretchForecast,
} from '../engine/simulation';
import { hapticStamp, hapticTap } from '../engine/haptics';
import type { RunState, TrailConfig } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  isTown: boolean;
  forecast: StretchForecast | null;
  onPreviewCart: (preview: { cost: number; foodDays: number } | null) => void;
  onUpdateRun: (next: RunState, receipt: string) => void;
  onClose: () => void;
}

/**
 * Inline Town Grocery Basket + Culinary Roulette Camp Kitchen:
 *  - Expands directly below the sticky top bar so Funds, Dry Bag, and Living Hiker pack
 *    live-preview as you add/remove items.
 *  - Shows Next Resupply target ("~3.0d needed to Fontana Dam") right beside the 5-day bag meter.
 *  - Camp Kitchen keeps every 2-item concoction a pure Oregon-Trail surprise until cooked!
 */
export function FoodBagDrawer({
  trail,
  run,
  isTown,
  forecast,
  onPreviewCart,
  onUpdateRun,
  onClose,
}: Props) {
  const [cart, setCart] = useState<FoodItemId[]>([]);
  const [selectedCombo, setSelectedCombo] = useState<FoodItemId[]>([]);
  const [cookedReveal, setCookedReveal] = useState<{
    name: string;
    description: string;
    verdict: string;
  } | null>(null);

  const staples = getFoodStaples(trail.id);
  const pantry = (run.pantry ?? []) as FoodItemId[];

  const cartCost = cart.reduce((sum, id) => {
    const s = staples.find((x) => x.id === id);
    return sum + (s ? scaleCurrency(s.usdCost, trail) : 0);
  }, 0);
  const cartFood = cart.reduce((sum, id) => {
    const s = staples.find((x) => x.id === id);
    return sum + (s ? s.foodDays : 0);
  }, 0);

  const projectedFood = Math.min(MAX_FOOD_DAYS, Math.round((run.foodDays + cartFood) * 10) / 10);
  const projectedCash = run.cash - cartCost;
  const bagFullAfterCart = projectedFood >= MAX_FOOD_DAYS - 0.05;

  // Push live cart preview up to sticky top bar & Living Hiker pack
  useEffect(() => {
    if (cart.length === 0) {
      onPreviewCart(null);
    } else {
      onPreviewCart({ cost: cartCost, foodDays: projectedFood - run.foodDays });
    }
  }, [cart.length, cartCost, projectedFood, run.foodDays, onPreviewCart]);

  useEffect(() => {
    return () => onPreviewCart(null);
  }, [onPreviewCart]);

  const cartCounts: Partial<Record<FoodItemId, number>> = {};
  for (const id of cart) cartCounts[id] = (cartCounts[id] ?? 0) + 1;

  const pantryCounts: Partial<Record<FoodItemId, number>> = {};
  for (const id of pantry) pantryCounts[id] = (pantryCounts[id] ?? 0) + 1;
  const uniqueInBag = Object.keys(pantryCounts) as FoodItemId[];

  function addToCart(id: FoodItemId) {
    const item = staples.find((s) => s.id === id);
    if (!item) return;
    const cost = scaleCurrency(item.usdCost, trail);
    if (projectedCash < cost || bagFullAfterCart) return;
    hapticTap();
    setCart((prev) => [...prev, id]);
  }

  function removeFromCart(id: FoodItemId) {
    hapticTap();
    setCart((prev) => {
      const idx = prev.lastIndexOf(id);
      if (idx < 0) return prev;
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  }

  function handleCheckout() {
    if (cart.length === 0) return;
    hapticStamp();
    const next = checkoutFoodCart(run, cart);
    const msg = `Packed ${cart.length} item${cart.length > 1 ? 's' : ''} · Food ${run.foodDays.toFixed(1)} → ${next.foodDays.toFixed(1)}d · -${formatMoney(cartCost, trail)}`;
    setCart([]);
    onPreviewCart(null);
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

  function handleCookCombo() {
    if (selectedCombo.length !== 2 || run.foodDays < 0.5) return;
    hapticStamp();
    const cooked = evaluateFoodCombo(selectedCombo[0], selectedCombo[1], trail.id);
    const next = cookCampCombo(run, selectedCombo[0], selectedCombo[1]);
    const verdict =
      cooked.moraleDelta >= 8 && cooked.bodyDelta >= 4
        ? 'Surprisingly elite trail fuel.'
        : cooked.moraleDelta < 0 || cooked.bodyDelta < 0
          ? 'Your stomach immediately files a formal protest.'
          : 'Edible enough at mile 18. Pure hiker trash.';
    setCookedReveal({
      name: cooked.name,
      description: cooked.description,
      verdict,
    });
    setSelectedCombo([]);
    onUpdateRun(next, `Cooked "${cooked.name}" in camp (-0.5d Food)`);
  }

  const resupplyTargetFood = forecast?.nextResupplyWp ? forecast.estFoodToResupply : null;

  return (
    <section className="inline-food-drawer" aria-label="Food Bag and Town Grocery">
      <div className="inline-drawer-head">
        <div>
          <strong>{isTown ? 'Town Grocery & 5-Day Dry Bag' : '5-Day Dry Bag & Camp Kitchen'}</strong>
          {forecast?.nextResupplyWp && (
            <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', marginTop: '0.12rem' }}>
              Next resupply: <strong>{forecast.nextResupplyWp.name}</strong> (~{forecast.estFoodToResupply.toFixed(1)}d food · ~{forecast.estDaysToResupply}d)
            </div>
          )}
        </div>
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Close
        </button>
      </div>

      {/* Visual 5-Day Capacity Meter with Next-Resupply Target Tick */}
      <div className="bag-meter" aria-label={`Food bag ${projectedFood.toFixed(1)} of 5 days`}>
        <div
          className="bag-meter-current"
          style={{ width: `${Math.min(100, (run.foodDays / MAX_FOOD_DAYS) * 100)}%` }}
        />
        {cart.length > 0 && (
          <div
            className="bag-meter-pending"
            style={{
              left: `${Math.min(100, (run.foodDays / MAX_FOOD_DAYS) * 100)}%`,
              width: `${Math.max(
                0,
                Math.min(
                  100 - (run.foodDays / MAX_FOOD_DAYS) * 100,
                  ((projectedFood - run.foodDays) / MAX_FOOD_DAYS) * 100
                )
              )}%`,
            }}
          />
        )}
        {resupplyTargetFood !== null && resupplyTargetFood <= MAX_FOOD_DAYS && (
          <div
            className="bag-meter-target"
            style={{ left: `${Math.min(98, (resupplyTargetFood / MAX_FOOD_DAYS) * 100)}%` }}
            title={`Estimated ${resupplyTargetFood.toFixed(1)}d needed to reach ${forecast?.nextResupplyWp?.name}`}
          />
        )}
      </div>

      {/* Town Grocery Reversible Basket */}
      {isTown && (
        <div style={{ marginBottom: '0.9rem' }}>
          <div className="grocery-grid">
            {staples.map((item) => {
              const cost = scaleCurrency(item.usdCost, trail);
              const qty = cartCounts[item.id] ?? 0;
              const canAdd = !bagFullAfterCart && projectedCash >= cost;
              return (
                <div key={item.id} className={`grocery-row ${qty > 0 ? 'in-cart' : ''}`}>
                  <div className="grocery-row-info">
                    <div className="grocery-item-top">
                      <strong>{item.name}</strong>
                      <span className="mono" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                        {formatMoney(cost, trail)} · +{item.foodDays}d
                      </span>
                    </div>
                    <small>{item.note}</small>
                  </div>
                  <div className="grocery-stepper">
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ minWidth: '32px', padding: '0.18rem' }}
                      disabled={qty === 0}
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Remove ${item.shortName}`}
                    >
                      −
                    </button>
                    <span className="mono" style={{ minWidth: '18px', textAlign: 'center', fontWeight: 700 }}>
                      {qty}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ minWidth: '32px', padding: '0.18rem' }}
                      disabled={!canAdd}
                      onClick={() => addToCart(item.id)}
                      aria-label={`Add ${item.shortName}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {cart.length > 0 && (
            <div className="checkout-bar">
              <div className="mono" style={{ fontSize: '0.78rem' }}>
                <strong>{cart.length}</strong> item{cart.length > 1 ? 's' : ''} ·{' '}
                Food {run.foodDays.toFixed(1)} → <strong>{projectedFood.toFixed(1)}d</strong> ·{' '}
                Funds {formatMoney(run.cash, trail)} → <strong>{formatMoney(projectedCash, trail)}</strong>
              </div>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    hapticTap();
                    setCart([]);
                  }}
                >
                  Clear
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleCheckout}>
                  Pay {formatMoney(cartCost, trail)} &amp; Pack
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Camp Kitchen — Pure Culinary Roulette (Never spoils outcome before cooking!) */}
      <div className="camp-kitchen-box">
        <div className="section-label" style={{ marginBottom: '0.35rem' }}>
          Camp Kitchen — Toss 2 Staples in the Pot (Culinary Roulette)
        </div>
        {cookedReveal && (
          <div className="roulette-reveal-card">
            <strong>{cookedReveal.name}</strong>
            <p style={{ margin: '0.2rem 0 0.25rem', fontSize: '0.88rem' }}>{cookedReveal.description}</p>
            <small className="mono">{cookedReveal.verdict}</small>
          </div>
        )}
        {uniqueInBag.length < 2 ? (
          <p className="field-note-text" style={{ margin: 0 }}>
            Stock at least 2 different food items in your dry bag to experiment with a camp concoction.
          </p>
        ) : (
          <>
            <div className="pantry-chip-row">
              {uniqueInBag.map((id) => {
                const selected = selectedCombo.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`pantry-chip ${selected ? 'active' : ''}`}
                    onClick={() => toggleComboPick(id)}
                  >
                    {getFoodName(id, trail.id)} ×{pantryCounts[id]}
                  </button>
                );
              })}
            </div>
            {selectedCombo.length === 2 ? (
              <div className="combo-roulette-bar">
                <span style={{ fontSize: '0.86rem' }}>
                  Mixing <strong>{getFoodName(selectedCombo[0], trail.id)}</strong> +{' '}
                  <strong>{getFoodName(selectedCombo[1], trail.id)}</strong>{' '}
                  <span className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.75rem' }}>
                    (-0.5d Food · Outcome unknown)
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-stamp btn-sm"
                  disabled={run.foodDays < 0.5}
                  onClick={handleCookCombo}
                >
                  Cook &amp; See What Happens
                </button>
              </div>
            ) : (
              <small className="mono" style={{ color: 'var(--ink-muted)', display: 'block', marginTop: '0.35rem' }}>
                Pick {2 - selectedCombo.length} more item{2 - selectedCombo.length > 1 ? 's' : ''} — you won&rsquo;t know what you made until you taste it.
              </small>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export { FoodBagDrawer as FoodBagModal };
