'use client';

import { useEffect, useState } from 'react';
import { modules } from '@/content/modules';
import { packages, type PackageId } from '@/content/packages';
import { ModuleIcon } from './ModuleIcon';
import { SceneToast } from './scenes/SceneToast';

/**
 * Hero visual: "modules compose into a package for your industry".
 * Picking an industry lights up its modules and plays its notification feed.
 * Rotates on its own until the visitor picks one (or reduced motion is on).
 */
const ROTATE_MS = 5200;
const FEED_STEP_MS = 900;

export function PackageConstructor({ fixed }: { fixed?: PackageId } = {}) {
  const [active, setActive] = useState<PackageId>(fixed ?? 'restaurant');
  const [userPicked, setUserPicked] = useState(Boolean(fixed));
  const [reduced, setReduced] = useState(true);
  const [shown, setShown] = useState(99);

  const pkg = packages.find((p) => p.id === active) ?? packages[0]!;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const update = () => setReduced(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Auto-rotate between packages.
  useEffect(() => {
    if (reduced || userPicked) return;
    const t = window.setTimeout(() => {
      const i = packages.findIndex((p) => p.id === active);
      setActive(packages[(i + 1) % packages.length]!.id);
    }, ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [active, reduced, userPicked]);

  // Feed: reveal items one by one after each switch.
  useEffect(() => {
    if (reduced) {
      setShown(99);
      return;
    }
    setShown(0);
    const timers = pkg.feed.map((_, i) => window.setTimeout(() => setShown(i + 1), (i + 1) * FEED_STEP_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pkg, reduced]);

  return (
    <div className="constructor">
      {fixed ? null : (
      <div className="constructor__chips" role="group" aria-label="業種を選ぶ">
        {packages.map((p) => (
          <button
            key={p.id}
            type="button"
            className="chip"
            aria-pressed={p.id === active}
            onClick={() => {
              setUserPicked(true);
              setActive(p.id);
            }}
          >
            {p.label}
            {p.status === 'soon' ? <span className="chip__soon">近日</span> : null}
          </button>
        ))}
      </div>
      )}

      <div className="constructor__stage">
        <ul className="constructor__modules" aria-label={`${pkg.name}に含まれる機能`}>
          {modules.map((m) => {
            const on = pkg.modules.includes(m.id);
            return (
              <li key={m.id} className={`module-tile${on ? ' is-on' : ''}`} aria-hidden={!on}>
                <ModuleIcon id={m.id} size={20} />
                <span>{m.shortName ?? m.name}</span>
              </li>
            );
          })}
        </ul>

        <div className="phone" aria-hidden="true">
          <div className="phone__notch" aria-hidden="true" />
          <div className="phone__head">
            <span className="phone__pkg">{pkg.name}</span>
            {pkg.status === 'soon' ? <span className="badge-soon">近日公開</span> : null}
          </div>
          <div className="phone__feed">
            {pkg.feed.map((item, i) => (
              <SceneToast key={`${pkg.id}-${i}`} show={i < shown} from={item.from} text={item.text} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
