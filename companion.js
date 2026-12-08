// Kuro lives in her own scope so your existing script.js can keep doing its thing.
(() => {
  'use strict';
  function start() {
    if (document.getElementById('kuro-companion')) return;
    const root = document.createElement('div');
    root.id = 'kuro-companion';
    root.innerHTML = `<div class="kuro-pet"><p class="kuro-speech" role="status" aria-live="polite"></p><button class="kuro-character" type="button" aria-label="Pet Kuro"><svg viewBox="0 0 32 36" aria-hidden="true" shape-rendering="crispEdges"><path fill="#201c30" d="M5 2h5v4h3v5h6V8h3V4h5v13h2v8h-4v7h-4v3h-6v-3h-2v3H7v-4H5v-6H3v-9h2Z"/><path fill="#9886bd" d="M7 5h2v8H7zm16 2h2v6h-2ZM8 26h16v5H8Z"/><path fill="#f8eafb" d="M8 15h15v2h3v6h-3v3H9v-2H6v-6h2Z"/><path fill="#e4b7ff" d="M17 10h5v2h-3v2h3v2h-5v-2h-2v-2h2Z"/><g class="kuro-eyes" fill="#302239"><path d="M10 18h2v3h-2zm10 0h2v3h-2Z"/></g><path class="kuro-sleep-eyes" fill="#302239" d="M9 20h4v1H9zm10 0h4v1h-4Z"/><path fill="#e59bbf" d="M7 22h4v1H7zm15 0h3v1h-3Z"/><path fill="#302239" d="M15 23h3v1h-3Z"/><path fill="#e4b7ff" d="M13 28h6v3h-6Z"/></svg></button><span class="kuro-hearts" aria-hidden="true">♥</span></div><button type="button" class="kuro-toggle" aria-controls="kuro-pet" aria-expanded="true">Hide Kuro</button>`;
    document.body.append(root);
    const pet = root.querySelector('.kuro-pet');
    pet.id = 'kuro-pet';
    const character = root.querySelector('.kuro-character');
    const speech = root.querySelector('.kuro-speech');
    const toggle = root.querySelector('.kuro-toggle');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let hidden = false, lastActivity = performance.now(), lastFrame = 0;
    let x = 24, y = Math.max(90, innerHeight - 180), targetX = x, targetY = y;
    let bubbleUntil = 0, heartTimer, activeSection = null;
    const clamp = (n, min, max) => Math.max(min, Math.min(Math.max(min, max), n));
    function say(line) {
      speech.textContent = line;
      speech.hidden = false;
      bubbleUntil = performance.now() + 4500;
    }
    function wake() {
      lastActivity = performance.now();
      pet.classList.remove('kuro-sleeping');
    }
    function bounds() {
      targetX = clamp(targetX, 8, innerWidth - 80);
      targetY = clamp(targetY, Math.min(100, innerHeight / 3), innerHeight - 135);
      x = clamp(x, 8, innerWidth - 80);
      y = clamp(y, Math.min(100, innerHeight / 3), innerHeight - 135);
    }
    document.addEventListener('pointermove', event => {
      if (hidden || event.pointerType !== 'mouse' || root.contains(event.target)) return;
      wake();
      // Stay 120px away from the cursor, switching sides near the right edge.
      targetX = event.clientX + (event.clientX < innerWidth - 220 ? 120 : -190);
      targetY = event.clientY + 35;
      bounds();
    }, { passive: true });
    document.addEventListener('keydown', wake);
    document.addEventListener('pointerdown', wake, { passive: true });
    document.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', bounds);
    character.addEventListener('click', () => {
      wake();
      say(['Hehe. More head pats please!', 'I am helping. Emotionally.', 'Okay, you can stay. ♥'][Math.floor(Math.random() * 3)]);
      pet.classList.remove('kuro-loved');
      void pet.offsetWidth;
      pet.classList.add('kuro-loved');
      clearTimeout(heartTimer);
      heartTimer = setTimeout(() => pet.classList.remove('kuro-loved'), 1000);
    });
    function setHidden(value) {
      hidden = value;
      pet.hidden = value;
      toggle.textContent = value ? 'Show Kuro' : 'Hide Kuro';
      toggle.setAttribute('aria-expanded', String(!value));
      try { localStorage.setItem('kuro-hidden', String(value)); } catch { /* Storage can be disabled. */ }
      if (value) { clearTimeout(heartTimer); pet.classList.remove('kuro-loved'); }
      else { wake(); bounds(); say('Back on tour-guide duty!'); }
    }
    toggle.addEventListener('click', () => setHidden(!hidden));
    // Use real section headings; add data-kuro-dialogue for a custom line.
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.target === activeSection) continue;
          activeSection = entry.target;
          if (hidden) continue;
          const heading = entry.target.querySelector('h1, h2, h3');
          const title = (heading?.textContent || entry.target.id || '').trim();
          const key = `${entry.target.id} ${title}`.toLowerCase();
          const line = entry.target.dataset.kuroDialogue ||
            (/project|work/.test(key) ? 'Psst… Naomi made these. Have a look!' :
             /contact/.test(key) ? 'Want to say hi to Naomi? This is the spot.' :
             /about/.test(key) ? 'Meet Naomi! I am her unofficial tiny assistant.' :
             /skill/.test(key) ? 'Look at all the things she is learning!' :
             /resume|résumé|\bcv\b/.test(key) ? 'Hiring Naomi? Excellent taste.' :
             title ? `Next stop: ${title.slice(0, 65)}.` : 'Welcome to Naomi’s little corner of the internet!');
          say(line);
        }
      }, { rootMargin: '-20% 0px -45% 0px', threshold: 0 });
      document.querySelectorAll('main section, section[id], [data-kuro-dialogue]').forEach(section => observer.observe(section));
    }
    function frame(now) {
      const dt = Math.min((now - lastFrame) / 1000 || 0, 0.05);
      lastFrame = now;
      if (!hidden && !document.hidden) {
        const idle = now - lastActivity;
        const sleeping = idle > 30000;
        if (sleeping && !pet.classList.contains('kuro-sleeping')) say('Zzz… five more minutes.');
        pet.classList.toggle('kuro-sleeping', sleeping);
        pet.classList.toggle('kuro-idle', idle > 8000);
        // Reduced-motion visitors get a stationary companion with all controls.
        if (!reducedMotion.matches && !sleeping && !pet.contains(document.activeElement)) {
          const ease = 1 - Math.exp(-4 * dt);
          x += (targetX - x) * ease;
          y += (targetY - y) * ease;
        }
        pet.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        speech.style.left = `${clamp(x - 44, 8, innerWidth - 168) - x}px`;
        if (now > bubbleUntil) speech.hidden = true;
      }
      requestAnimationFrame(frame);
    }
    bounds();
    say('Hi! I’m Kuro. Click me for head pats.');
    try { if (localStorage.getItem('kuro-hidden') === 'true') setHidden(true); } catch { /* Optional preference. */ }
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
