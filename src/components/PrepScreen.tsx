import { useState } from 'react';
import { ARCHETYPES, GEAR_ITEMS } from '../data/archetypes';
import { generateTrailSeed } from '../engine/rng';
import { formatMoney, scaleCurrency } from '../engine/simulation';
import { hapticStamp, hapticTap } from '../engine/haptics';
import type { ArchetypeId, TrailConfig } from '../types/game';

interface Props {
  trail: TrailConfig;
  seed: string;
  onChangeSeed: (seed: string) => void;
  onBack: () => void;
  onStartHike: (archetypeId: ArchetypeId, gearIds: string[]) => void;
}

export function PrepScreen({ trail, seed, onChangeSeed, onBack, onStartHike }: Props) {
  const [archetypeId, setArchetypeId] = useState<ArchetypeId>('dirtbag');
  const [shelterId, setShelterId] = useState<string>('tarp-bivy');
  const [footwearId, setFootwearId] = useState<string>('trail-runners');
  const [luxuryId, setLuxuryId] = useState<string>('jetboil-coffee');

  const arch = ARCHETYPES.find((a) => a.id === archetypeId) ?? ARCHETYPES[0];
  const chosenGearIds = [shelterId, footwearId, luxuryId];
  const gearWeightOz = chosenGearIds.reduce(
    (sum, id) => sum + (GEAR_ITEMS.find((g) => g.id === id)?.weightOz ?? 0),
    0
  );
  const totalBaseWeightLbs = (arch.baseWeightLbs + gearWeightOz / 16).toFixed(1);
  const startCash = Math.max(
    scaleCurrency(180, trail),
    trail.startingCash + scaleCurrency(arch.modifiers.cashBonus, trail)
  );

  const shelterOptions = GEAR_ITEMS.filter((g) => g.slot === 'shelter');
  const footwearOptions = GEAR_ITEMS.filter((g) => g.slot === 'footwear');
  const luxuryOptions = GEAR_ITEMS.filter((g) => g.slot === 'luxury');

  return (
    <main className="page-wrap">
      <header className="zine-masthead">
        <div>
          <span className="stamp-tag stamp-accent" style={{ marginBottom: '0.35rem' }}>
            60-Second Trailhead Prep · {trail.country}
          </span>
          <h1 className="masthead-title" style={{ fontSize: 'clamp(1.7rem, 4vw, 2.5rem)' }}>
            {trail.name}
          </h1>
          <p className="masthead-sub">{trail.subtitle}</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={onBack}>
          ← All Trails
        </button>
      </header>

      {/* Real-world trail briefing */}
      <section className="zine-sheet" style={{ marginBottom: '1.15rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.6rem' }}>
          <span className="stamp-tag">
            Length: {trail.totalDistance.toLocaleString()} {trail.distanceUnit}
          </span>
          <span className="stamp-tag">Start: {trail.startDateLabel}</span>
          <span className="stamp-tag stamp-warn">Cutoff: {trail.seasonDeadlineLabel}</span>
          <span className="stamp-tag stamp-accent">
            Signature: {trail.signatureGauge.label}
          </span>
        </div>
        <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', fontSize: '0.94rem' }}>
          {trail.highlights.map((h) => (
            <li key={h} style={{ marginBottom: '0.2rem' }}>
              {h}
            </li>
          ))}
        </ul>
      </section>

      <div className="section-label">1. Pick Your Hiker Archetype</div>
      <section className="prep-grid" aria-label="Hiker archetypes">
        {ARCHETYPES.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`pick-card ${archetypeId === a.id ? 'selected' : ''}`}
            onClick={() => {
              hapticTap();
              setArchetypeId(a.id);
            }}
          >
            <h3>{a.name}</h3>
            <p>{a.tagline}</p>
            <div className="pick-card-meta">
              <div>+ {a.perks}</div>
              <div style={{ color: 'var(--warn)', marginTop: '0.2rem' }}>− {a.drawback}</div>
            </div>
          </button>
        ))}
      </section>

      <div className="section-label">2. Outfitter 3-Item Shakeout</div>
      <section className="gear-slots" aria-label="Outfitter gear picks">
        {[
          { title: 'Shelter System', items: shelterOptions, selected: shelterId, set: setShelterId },
          { title: 'Footwear & Traction', items: footwearOptions, selected: footwearId, set: setFootwearId },
          { title: 'Camp Utility / Luxury', items: luxuryOptions, selected: luxuryId, set: setLuxuryId },
        ].map((group) => (
          <div key={group.title} className="gear-slot-group">
            <div className="lever-title">{group.title}</div>
            <div className="gear-slot-options">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`pick-card ${group.selected === item.id ? 'selected' : ''}`}
                  style={{ padding: '0.65rem 0.75rem' }}
                  onClick={() => {
                    hapticTap();
                    group.set(item.id);
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <strong style={{ fontSize: '0.94rem' }}>{item.name}</strong>
                    <span className="mono" style={{ fontSize: '0.72rem' }}>
                      {item.weightOz} oz
                    </span>
                  </div>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem' }}>{item.description}</p>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="next-leg-box">
        <div>
          <div className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
            Base Weight: {totalBaseWeightLbs} lbs · Starting Funds: {formatMoney(startCash, trail)} ·
            Seed: {seed}
          </div>
          <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
            Your Trail Name will be earned organically on the trail.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              onChangeSeed(generateTrailSeed());
            }}
          >
            New Seed
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              hapticStamp();
              onStartHike(archetypeId, chosenGearIds);
            }}
          >
            Step onto {trail.waypoints[0].name} →
          </button>
        </div>
      </section>
    </main>
  );
}
