'use client';
import { useEffect, useState, useRef } from 'react';

export default function MotionBackground() {
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const canvasRef = useRef(null);
  const spotlightRef = useRef(null);
  
  useEffect(() => {
    setMounted(true);
    const checkMobile = () => {
      const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
      const smallScreen = window.innerWidth < 1024;
      setIsMobile(coarsePointer || smallScreen);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (!mounted || isMobile) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animationFrameId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Track mouse coordinates normalized between -1 and 1
    let targetMouseX = 0;
    let targetMouseY = 0;
    let mouseX = 0;
    let mouseY = 0;

    // Track mouse coordinates in pixels for the spotlight glow
    let targetMousePxX = window.innerWidth / 2;
    let targetMousePxY = window.innerHeight / 2;
    let mousePxX = window.innerWidth / 2;
    let mousePxY = window.innerHeight / 2;

    const handleMouseMove = (e) => {
      targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      targetMousePxX = e.clientX;
      targetMousePxY = e.clientY;
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      targetMousePxX = window.innerWidth / 2;
      targetMousePxY = window.innerHeight / 2;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    // Particle class
    class Particle {
      constructor() {
        this.reset();
        // Scatter z initially to avoid all starting close
        this.z = Math.random() * 800 - 400;
      }

      reset() {
        this.x = (Math.random() - 0.5) * 1000;
        this.y = (Math.random() - 0.5) * 1000;
        this.z = 400; // start at back
        this.size = Math.random() * 1.5 + 1;
        this.speedX = (Math.random() - 0.5) * 0.2;
        this.speedY = (Math.random() - 0.5) * 0.2;
        this.speedZ = -0.5 - Math.random() * 0.5; // moving forward
        this.color = Math.random() > 0.3 ? '#c9a227' : '#e8bf5a';
      }

      update() {
        // Move particle
        this.x += this.speedX;
        this.y += this.speedY;
        this.z += this.speedZ;

        // Reset if it goes past front clipping plane
        if (this.z < -400) {
          this.reset();
        }
      }
    }

    const particleCount = window.innerWidth < 768 ? 18 : (window.innerWidth < 1200 ? 28 : 35);
    const particles = Array.from({ length: particleCount }, () => new Particle());

    // 3D rotation function
    const rotateX = (x, y, z, angle) => {
      const rad = (angle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      return {
        x,
        y: y * cos - z * sin,
        z: y * sin + z * cos,
      };
    };

    const rotateY = (x, y, z, angle) => {
      const rad = (angle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      return {
        x: x * cos + z * sin,
        y,
        z: -x * sin + z * cos,
      };
    };

    // Auto rotation angles
    let angleX = 0;
    let angleY = 0;

    const render = () => {
      if (document.hidden) {
        animationFrameId = null;
        return;
      }

      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, width, height);

      // Lerp mouse coordinates for inertia (lighter factor = less per-frame work)
      mouseX += (targetMouseX - mouseX) * 0.03;
      mouseY += (targetMouseY - mouseY) * 0.03;
      mousePxX += (targetMousePxX - mousePxX) * 0.03;
      mousePxY += (targetMousePxY - mousePxY) * 0.03;

      // Idle rotation — slowed down to reduce per-frame matrix work
      angleX += 0.012;
      angleY += 0.018;

      const currentAngleX = angleX + mouseY * 15;
      const currentAngleY = angleY + mouseX * 15;

      const focalLength = 400;
      const centerX = width / 2;
      const centerY = height / 2;

      // Update and project particles
      const projectedParticles = [];

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.update();

        // 3D rotation
        let rot = rotateX(p.x, p.y, p.z, currentAngleX);
        rot = rotateY(rot.x, rot.y, rot.z, currentAngleY);

        // Z-clipping check
        if (rot.z + focalLength > 0) {
          const scale = focalLength / (focalLength + rot.z);
          const px = rot.x * scale + centerX;
          const py = rot.y * scale + centerY;

          projectedParticles.push({
            x: px,
            y: py,
            z: rot.z,
            size: p.size * scale,
            color: p.color,
            alpha: Math.min(1, scale),
          });
        }
      }

      // Skip depth sort — not needed with reduced particle count, saves O(n log n) per frame

      // Connection lines removed — was O(n²) and caused frame drops

      // Draw particles
      for (let i = 0; i < projectedParticles.length; i++) {
        const p = projectedParticles[i];
        
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha * 0.8;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, p.size), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      // Position the spotlight glow using transform translate3d (GPU accelerated, avoids style invalidation)
      if (spotlightRef.current) {
        spotlightRef.current.style.transform = `translate3d(${mousePxX - 260}px, ${mousePxY - 260}px, 0)`;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && animationFrameId === null) {
        animationFrameId = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    render();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [mounted, isMobile]);

  if (!mounted) return null;

  return (
    <div 
      className="fixed inset-0 w-full h-full pointer-events-none overflow-hidden z-[-1] bg-[#050505]"
    >
      {/* Cursor spotlight glow (positioned via translate3d for max performance) */}
      {!isMobile && (
        <div 
          ref={spotlightRef}
          className="absolute w-[520px] h-[520px] rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(201, 162, 39, 0.08) 0%, rgba(201, 162, 39, 0.02) 50%, transparent 100%)',
            top: 0,
            left: 0,
            willChange: 'transform',
            transform: 'translate3d(-999px, -999px, 0)',
          }}
        />
      )}

      {/* Live 3D Particle Canvas */}
      {!isMobile && (
        <canvas 
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
        />
      )}

      {/* Subtle moving radial glow 1 (Gold) — soft gradient avoids expensive CSS blur filter */}
      {!isMobile && (
        <div 
          className="absolute w-[700px] h-[700px] rounded-full opacity-[0.04] pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(201, 162, 39, 0.7) 0%, rgba(201, 162, 39, 0.2) 35%, transparent 70%)',
            top: '-10%',
            left: '10%',
            willChange: 'transform',
            animation: 'float-slow 28s ease-in-out infinite alternate',
          }}
        />
      )}

      {/* Subtle moving radial glow 2 (Warm Amber Gold) */}
      {!isMobile && (
        <div 
          className="absolute w-[800px] h-[800px] rounded-full opacity-[0.04] pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(232, 191, 90, 0.7) 0%, rgba(232, 191, 90, 0.2) 35%, transparent 70%)',
            bottom: '5%',
            right: '5%',
            willChange: 'transform',
            animation: 'float-slow-reverse 32s ease-in-out infinite alternate',
          }}
        />
      )}

      {/* Subtle moving radial glow 3 (Warm Bronze) */}
      {!isMobile && (
        <div 
          className="absolute w-[600px] h-[600px] rounded-full opacity-[0.03] pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(139, 105, 20, 0.7) 0%, rgba(139, 105, 20, 0.2) 35%, transparent 70%)',
            top: '35%',
            right: '25%',
            willChange: 'transform',
            animation: 'float-slow-diagonal 30s ease-in-out infinite alternate',
          }}
        />
      )}

      {/* CSS Styles for animations */}
      <style jsx global>{`
        @keyframes float-slow {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          50% {
            transform: translate(80px, 60px) scale(1.08);
          }
          100% {
            transform: translate(-40px, 120px) scale(0.95);
          }
        }
        @keyframes float-slow-reverse {
          0% {
            transform: translate(0px, 0px) scale(1.05);
          }
          50% {
            transform: translate(-100px, -80px) scale(0.9);
          }
          100% {
            transform: translate(50px, -110px) scale(1.1);
          }
        }
        @keyframes float-slow-diagonal {
          0% {
            transform: translate(0px, 0px) scale(0.95);
          }
          50% {
            transform: translate(60px, -90px) scale(1.05);
          }
          100% {
            transform: translate(-70px, 50px) scale(1.0);
          }
        }
      `}</style>
    </div>
  );
}
