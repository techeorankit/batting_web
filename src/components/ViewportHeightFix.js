 'use client';
 
 import { useEffect } from 'react';
 
 function getViewportHeight() {
   if (typeof window === 'undefined') return null;
   const vv = window.visualViewport;
   const h = vv?.height ?? window.innerHeight;
   return Number.isFinite(h) ? Math.round(h) : null;
 }
 
 export default function ViewportHeightFix() {
   useEffect(() => {
     if (typeof window === 'undefined') return undefined;
 
     let raf = 0;
     const apply = () => {
       raf = 0;
       const h = getViewportHeight();
       if (!h) return;
       document.documentElement.style.setProperty('--app-height', `${h}px`);
     };
 
     const schedule = () => {
       if (raf) return;
       raf = window.requestAnimationFrame(apply);
     };
 
     schedule();
 
     const vv = window.visualViewport;
     window.addEventListener('resize', schedule, { passive: true });
     vv?.addEventListener('resize', schedule, { passive: true });
     vv?.addEventListener('scroll', schedule, { passive: true });
 
     return () => {
       if (raf) window.cancelAnimationFrame(raf);
       window.removeEventListener('resize', schedule);
       vv?.removeEventListener('resize', schedule);
       vv?.removeEventListener('scroll', schedule);
     };
   }, []);
 
   return null;
 }
