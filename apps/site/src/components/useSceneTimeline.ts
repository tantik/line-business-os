'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Shared motion engine for every scene: steps through `durations` in a loop
 * while the scene is on screen. With `prefers-reduced-motion` the scene shows
 * its final step and never moves. One engine = one rhythm across modules.
 */
export function useSceneTimeline(durations: readonly number[]) {
  const ref = useRef<HTMLDivElement | null>(null);
  const last = durations.length - 1;
  const [step, setStep] = useState(last);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible) {
      setStep(last);
      return;
    }
    setStep(0);
  }, [reduced, visible, last]);

  useEffect(() => {
    if (reduced || !visible) return;
    const t = window.setTimeout(() => setStep((s) => (s >= last ? 0 : s + 1)), durations[step] ?? 2000);
    return () => window.clearTimeout(t);
  }, [step, reduced, visible, last, durations]);

  return { ref, step, animated: !reduced };
}
