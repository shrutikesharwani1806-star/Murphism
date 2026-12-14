'use client';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';

// ── Tier 1: load immediately (critical UX) ────────────────────────────────
const SmoothScroll = dynamic(() => import('./SmoothScroll'), { ssr: false });
const CustomCursor = dynamic(() => import('./CustomCursor'),  { ssr: false });

// ── Tier 2: load after 3s — chatbot not needed on first view ──────────────
const AIChatbot = dynamic(() => import('./AIChatbot'), { ssr: false });

export default function ClientWidgets() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');
  const isAuthRoute = pathname?.startsWith('/auth');

  const [showChatbot, setShowChatbot] = useState(false);

  useEffect(() => {
    // Unregister legacy service workers
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      }).catch(() => {});
    }

    if (isAdminRoute || isAuthRoute) return;

    // Tier 2: AIChatbot shortly after initial mount so it's ready right away
    const chatTimer = setTimeout(() => setShowChatbot(true), 800);

    return () => {
      clearTimeout(chatTimer);
    };
  }, [isAdminRoute, isAuthRoute]);

  // Keep /admin lightweight and responsive with native scrolling and cursor
  if (isAdminRoute) return null;

  return (
    <>
      {!isAuthRoute && <SmoothScroll />}
      <CustomCursor />

      {!isAuthRoute && showChatbot && <AIChatbot />}
    </>
  );
}
