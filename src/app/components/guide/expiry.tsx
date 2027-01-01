'use client';

import { useEffect } from 'react';

export default function Expiry({ remainingMs }: { remainingMs: number }) {
  useEffect(() => {
    const expires = Date.now() + remainingMs;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const remaining = expires - Date.now();
      if (remaining <= 0) window.location.reload();
      else timer = setTimeout(schedule, Math.min(remaining, 2_000_000_000));
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    schedule();
    window.addEventListener('pageshow', onShow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pageshow', onShow);
    };
  }, [remainingMs]);
  return null;
}
