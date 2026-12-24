'use client';

import { useState } from 'react';
import { getModule, type ModuleId } from '@/content/modules';
import { shiftScenes } from '@/content/scenes';
import { ModuleIcon } from './ModuleIcon';
import { ShiftScene } from './scenes/ShiftScene';

/**
 * Tabs over modules; each tab = scene on a tinted panel + benefit + 3 points.
 * Scenes are per module and reused by every package (`variant` = demo data).
 * Modules without a finished scene show their icon card (prototype step 1).
 */
export function ModuleShowcase({
  ids,
  variant,
}: {
  ids: readonly ModuleId[];
  variant: keyof typeof shiftScenes;
}) {
  const [active, setActive] = useState<ModuleId>(ids[0] ?? 'shifts');
  const mod = getModule(active);

  return (
    <div className="showcase">
      <div className="showcase__tabs" role="tablist" aria-label="機能">
        {ids.map((id) => {
          const m = getModule(id);
          const selected = id === active;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={selected}
              aria-controls="showcase-panel"
              tabIndex={selected ? 0 : -1}
              className="showcase__tab"
              onClick={() => setActive(id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                const i = ids.indexOf(id);
                const next = ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]!;
                setActive(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              <ModuleIcon id={id} size={18} />
              {m.name}
            </button>
          );
        })}
      </div>

      <div className="showcase__panel" role="tabpanel" id="showcase-panel" aria-labelledby={`tab-${active}`}>
        <div className="showcase__visual">
          {active === 'shifts' ? (
            <ShiftScene data={shiftScenes[variant]} />
          ) : (
            <div className="scene scene--static">
              <div className="screen screen--icon">
                <ModuleIcon id={active} size={56} />
              </div>
            </div>
          )}
        </div>
        <div className="showcase__copy">
          <p className="eyebrow">{mod.name}</p>
          <h3>{mod.benefit}</h3>
          <ul className="checks">
            {mod.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
