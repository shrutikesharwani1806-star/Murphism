'use client';
import { useState, useEffect, useCallback } from 'react';
import Preloader from './Preloader';

// Track across SPA route changes so returning from /admin or /auth doesn't re-lock scroll
let hasPreloadedInSession = false;

export default function HomeClientWrapper({ children }) {
  const [loading, setLoading] = useState(!hasPreloadedInSession);

  useEffect(() => {
    if (hasPreloadedInSession) return;
    // Sync with new preloader: 10ms start + 45ms×8 letters + 60ms hold + 130ms fade ≈ 560ms
    const timer = setTimeout(() => {
      hasPreloadedInSession = true;
      setLoading(false);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  const handleComplete = useCallback(() => {
    hasPreloadedInSession = true;
    setLoading(false);
  }, []);

  return (
    <>
      {loading && <Preloader onComplete={handleComplete} />}
      {/* Children always rendered — preloader z-index covers, no layout flash */}
      <div>{children}</div>
    </>
  );
}
