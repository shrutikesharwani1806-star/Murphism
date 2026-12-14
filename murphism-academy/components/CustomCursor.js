'use client';
import { useEffect, useRef, useState } from 'react';

function drawDot(ctx, x, y, size, alpha, color) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export default function CustomCursor() {
  const [isDesktop, setIsDesktop] = useState(false);

  const dotRef    = useRef(null);
  const ringRef   = useRef(null);
  const canvasRef = useRef(null);

  const mousePos   = useRef({ x: -200, y: -200 });
  const dotPos     = useRef({ x: -200, y: -200 });
  const ringPos    = useRef({ x: -200, y: -200 });
  const firstMove  = useRef(true);
  const isVisible  = useRef(false);
  const particles  = useRef([]);
  const lastSpawn  = useRef({ x: -999, y: -999 });
  const rafId      = useRef(null);

  // ── 1. Detect desktop pointer ─────────────────────────────────────────────
  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    const sync = () => setIsDesktop(mq.matches);
    const raf = requestAnimationFrame(sync);
    mq.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener('change', sync);
    };
  }, []);

  // ── 2. Single unified effect — canvas + cursor + events ───────────────────
  useEffect(() => {
    if (!isDesktop) return;

    // ── Show / hide helpers ──
    const show = () => {
      if (isVisible.current) return;
      isVisible.current = true;
      if (dotRef.current)  dotRef.current.style.opacity  = '1';
      if (ringRef.current) ringRef.current.style.opacity = '1';
    };
    const hide = () => {
      if (!isVisible.current) return;
      isVisible.current = false;
      if (dotRef.current)  dotRef.current.style.opacity  = '0';
      if (ringRef.current) ringRef.current.style.opacity = '0';
    };

    // ── Canvas setup ──
    const canvas = canvasRef.current;
    const ctx    = canvas ? canvas.getContext('2d') : null;

    const resize = () => {
      if (!canvas) return;
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const GOLD = ['#e8bf5a', '#f5d97a', '#ffd700', '#ffdd77', '#fff9c4', '#ffffff'];

    const spawnParticles = (x, y) => {
      const angle  = Math.random() * Math.PI * 2;
      const radius = 2 + Math.random() * 10;
      particles.current.push({
        x: x + Math.cos(angle) * radius,
        y: y + Math.sin(angle) * radius,
        vx:       (Math.random() - 0.5) * 1.0,
        vy:       (Math.random() - 0.5) * 1.0 - 0.4,
        gravity:  0.02 + Math.random() * 0.02,
        size:     1.0  + Math.random() * 1.5,
        color:    GOLD[Math.floor(Math.random() * GOLD.length)],
        alpha:    1,
        decay:    0.06 + Math.random() * 0.04,
        rot:      Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.1,
      });
      // Keep max 6 trail dots
      if (particles.current.length > 6) {
        particles.current.splice(0, particles.current.length - 6);
      }
    };

    // ── On-demand RAF loop: only runs while cursor/ring or particles are moving ──
    const scheduleLoop = () => {
      if (rafId.current === null) {
        rafId.current = requestAnimationFrame(loop);
      }
    };

    const loop = () => {
      rafId.current = null;

      // 1. Cursor position
      dotPos.current.x = mousePos.current.x;
      dotPos.current.y = mousePos.current.y;
      const dx = mousePos.current.x - ringPos.current.x;
      const dy = mousePos.current.y - ringPos.current.y;
      const ringMoving = Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25;

      if (ringMoving) {
        ringPos.current.x += dx * 0.22;
        ringPos.current.y += dy * 0.22;
      } else {
        ringPos.current.x = mousePos.current.x;
        ringPos.current.y = mousePos.current.y;
      }

      if (dotRef.current) {
        dotRef.current.style.transform =
          `translate3d(${dotPos.current.x}px,${dotPos.current.y}px,0) translate(-50%,-50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform =
          `translate3d(${ringPos.current.x}px,${ringPos.current.y}px,0) translate(-50%,-50%)`;
      }

      // 2. Particle canvas (only clear/draw when needed)
      let hasParticles = particles.current.length > 0;
      if (ctx && canvas && hasParticles) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = particles.current.length - 1; i >= 0; i--) {
          const p = particles.current[i];
          p.x  += p.vx;
          p.y  += p.vy;
          p.vy += p.gravity;
          p.alpha -= p.decay;
          p.rot   += p.rotSpeed;
          if (p.alpha <= 0) { particles.current.splice(i, 1); continue; }
          drawDot(ctx, p.x, p.y, p.size, p.alpha, p.color);
        }
        hasParticles = particles.current.length > 0;
        if (!hasParticles) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }

      if (ringMoving || hasParticles) {
        rafId.current = requestAnimationFrame(loop);
      }
    };

    // ── Event handlers (set cursor-active class once to avoid full-DOM style recalcs) ──
    document.body.classList.add('custom-cursor-active');
    document.documentElement.classList.add('custom-cursor-active');

    const onMouseMove = (e) => {
      mousePos.current = { x: e.clientX, y: e.clientY };

      if (firstMove.current) {
        firstMove.current   = false;
        dotPos.current      = { x: e.clientX, y: e.clientY };
        ringPos.current     = { x: e.clientX, y: e.clientY };
      }

      const insidePopup = !!e.target?.closest?.('[data-enable-cursor]');
      if (insidePopup) { hide(); } else { show(); }

      // Spawn trail particle
      const d = Math.hypot(e.clientX - lastSpawn.current.x, e.clientY - lastSpawn.current.y);
      if (d > 14) {
        lastSpawn.current = { x: e.clientX, y: e.clientY };
        spawnParticles(e.clientX, e.clientY);
      }

      scheduleLoop();
    };

    const onTouchMove = (e) => {
      if (!e.touches?.length) return;
      const t = e.touches[0];
      const d = Math.hypot(t.clientX - lastSpawn.current.x, t.clientY - lastSpawn.current.y);
      if (d > 14) {
        lastSpawn.current = { x: t.clientX, y: t.clientY };
        spawnParticles(t.clientX, t.clientY);
        scheduleLoop();
      }
    };

    const onMouseLeave = () => {
      hide();
    };
    const onMouseEnter = () => {
      show();
    };
    const onMouseOver = (e) => {
      const insidePopup = !!e.target?.closest?.('[data-enable-cursor]');
      if (insidePopup) { hide(); return; }
      show();
      const interactive = !!e.target?.closest(
        'a,button,input,select,textarea,label,[role="button"],.cursor-pointer'
      );
      dotRef.current?.classList.toggle('cursor-hovering', interactive);
      ringRef.current?.classList.toggle('cursor-hovering', interactive);
    };
    const onTouchEnd = () => hide();

    window.addEventListener('mousemove',   onMouseMove, { passive: true });
    window.addEventListener('touchmove',   onTouchMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);
    window.addEventListener('mouseover',   onMouseOver, { passive: true });
    window.addEventListener('touchend',    onTouchEnd,  { passive: true });
    window.addEventListener('touchcancel', onTouchEnd,  { passive: true });

    return () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
      window.removeEventListener('resize',      resize);
      window.removeEventListener('mousemove',   onMouseMove);
      window.removeEventListener('touchmove',   onTouchMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
      window.removeEventListener('mouseover',   onMouseOver);
      window.removeEventListener('touchend',    onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      document.body.classList.remove('custom-cursor-active');
      document.documentElement.classList.remove('custom-cursor-active');
    };
  }, [isDesktop]);

  if (!isDesktop) return null;

  return (
    <>
      <style jsx global>{`
        @media (pointer: fine) {
          .custom-cursor-active,
          .custom-cursor-active * {
            cursor: none !important;
          }
          .custom-cursor-active [data-enable-cursor],
          .custom-cursor-active [data-enable-cursor] * {
            cursor: default !important;
          }
          .custom-cursor-active [data-enable-cursor] button,
          .custom-cursor-active [data-enable-cursor] a,
          .custom-cursor-active [data-enable-cursor] [role="button"],
          .custom-cursor-active [data-enable-cursor] .cursor-pointer {
            cursor: pointer !important;
          }
        }
        .cursor-svg {
          width: 18px; height: 18px;
          transition: transform .2s ease;
          transform: scale(1);
          will-change: transform;
        }
        .custom-cursor-dot.cursor-hovering .cursor-svg {
          transform: scale(1.44);
        }
        .custom-cursor-ring-inner {
          width: 30px; height: 30px;
          border-radius: 50%;
          border: 1.5px solid rgba(201,162,39,0.4);
          background: transparent;
          transition: transform .22s ease, border-color .22s ease;
          transform: scale(1);
          will-change: transform;
        }
        .custom-cursor-ring.cursor-hovering .custom-cursor-ring-inner {
          transform: scale(1.46);
          border-color: rgba(245,217,122,0.7);
        }
      `}</style>

      {/* Sparkle canvas */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed', inset: 0,
          width: '100%', height: '100%',
          pointerEvents: 'none',
          zIndex: 2147483645,
        }}
      />

      {/* Star cursor dot */}
      <div
        ref={dotRef}
        className="custom-cursor-dot"
        style={{
          position: 'fixed', top: 0, left: 0,
          pointerEvents: 'none',
          zIndex: 2147483647,
          opacity: 0,
          transition: 'opacity .15s ease',
          willChange: 'transform',
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" className="cursor-svg">
          <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z" fill="#e8bf5a" />
          <path d="M12 5 L13.2 10.8 L19 12 L13.2 13.2 L12 19 L10.8 13.2 L5 12 L10.8 10.8 Z" fill="#f5d97a" opacity="0.7" />
        </svg>
      </div>

      {/* Trailing ring */}
      <div
        ref={ringRef}
        className="custom-cursor-ring"
        style={{
          position: 'fixed', top: 0, left: 0,
          pointerEvents: 'none',
          zIndex: 2147483646,
          opacity: 0,
          transition: 'opacity .15s ease',
          willChange: 'transform',
        }}
      >
        <div className="custom-cursor-ring-inner" />
      </div>
    </>
  );
}
