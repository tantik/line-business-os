'use client';

import type { ReactNode } from 'react';
import { useSceneTimeline } from '../useSceneTimeline';
import { SceneToast } from './SceneToast';

/**
 * Scene "シフト": requests arrive → 自動作成 → the grid fills → published.
 * The same scene serves every package; only `data` changes.
 */
export type ShiftSceneData = {
  title: string;
  staff: readonly { name: string; role?: string }[];
  /** Per staff row, 7 days: '' = off, otherwise the shift label (e.g. 早 / 遅). */
  plan: readonly (readonly string[])[];
  requestToast: string;
  publishToast: string;
};

const DAYS = ['月', '火', '水', '木', '金', '土', '日'] as const;
// Steps: 0 requests arrive, 1 auto-create pressed, 2 grid fills, 3 published.
const DURATIONS = [1800, 900, 2200, 2800] as const;

export function ShiftScene({ data }: { data: ShiftSceneData }) {
  const { ref, step, animated } = useSceneTimeline(DURATIONS);
  const filled = step >= 2;
  let cellIndex = 0;

  return (
    <div ref={ref} className="scene" data-animated={animated || undefined}>
      <div className="screen" aria-hidden="true">
        <div className="screen__head">
          <span className="screen__title">{data.title}</span>
          <span className={`screen__button${step === 1 ? ' is-pressed' : ''}`}>自動作成</span>
        </div>
        <div className="shift-grid" style={{ gridTemplateColumns: `minmax(64px,1.3fr) repeat(7, minmax(0,1fr))` }}>
          <span />
          {DAYS.map((d) => (
            <span key={d} className="shift-grid__day">
              {d}
            </span>
          ))}
          {data.staff.map((person, row) => (
            <ShiftRow key={person.name} person={person}>
              {(data.plan[row] ?? []).map((label, day) => {
                const i = cellIndex++;
                const on = filled && label !== '';
                return (
                  <span
                    key={day}
                    className={`shift-grid__cell${on ? ' is-on' : ''}${label === '遅' ? ' is-late' : ''}`}
                    style={animated ? { transitionDelay: `${i * 35}ms` } : undefined}
                  >
                    {on ? label : ''}
                  </span>
                );
              })}
            </ShiftRow>
          ))}
        </div>
      </div>
      <div className="scene__toasts" aria-hidden="true">
        <SceneToast show={step === 0} from="シフト" text={data.requestToast} />
        <SceneToast show={step === 3} from="シフト" text={data.publishToast} done />
      </div>
    </div>
  );
}

function ShiftRow({ person, children }: { person: { name: string; role?: string }; children: ReactNode }) {
  return (
    <>
      <span className="shift-grid__name">
        {person.name}
        {person.role ? <small>{person.role}</small> : null}
      </span>
      {children}
    </>
  );
}
