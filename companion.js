// Kuro lives in her own scope so your existing script.js can keep doing its thing.
(() => {
  'use strict';
  function start() {
    if (document.getElementById('kuro-companion')) return;
    const root = document.createElement('div');
    root.id = 'kuro-companion';
    root.innerHTML = `<div class="kuro-pet"><p class="kuro-speech" role="status" aria-live="polite"></p><button class="kuro-character" type="button" aria-label="Pet Kuro"><span class="kuro-sprite" aria-hidden="true"></span></button><span class="kuro-hearts" aria-hidden="true">♥</span></div><button type="button" class="kuro-toggle" aria-controls="kuro-pet" aria-expanded="true">Hide Kuro</button>`;
    document.body.append(root);
    const pet = root.querySelector('.kuro-pet');
    pet.id = 'kuro-pet';
    const character = root.querySelector('.kuro-character');
    const speech = root.querySelector('.kuro-speech');
    const toggle = root.querySelector('.kuro-toggle');
    const sprite = root.querySelector('.kuro-sprite');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let hidden = false, lastActivity = performance.now(), lastFrame = 0;
    let x = 24, y = Math.max(90, innerHeight - 180), targetX = x, targetY = y;
    let bubbleUntil = 0, heartTimer, activeSection = null;
    let lovedUntil = 0, mood = "idle", moodSince = 0, facingLeft = false, patCount = 0;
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
      targetX = clamp(targetX, 8, innerWidth - 108);
      targetY = clamp(targetY, Math.min(100, innerHeight / 3), innerHeight - 135);
      x = clamp(x, 8, innerWidth - 108);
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
      patCount++;
      lovedUntil = performance.now() + 2200;
      say(patCount >= 3 ? 'Okay okay, I like you too!' : ['Hehe. More head pats please!', 'I am helping. Emotionally.', 'Okay, you can stay. ♥'][Math.floor(Math.random() * 3)]);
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
      if (value) { lovedUntil = 0; clearTimeout(heartTimer); pet.classList.remove('kuro-loved'); }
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
            (/home/.test(key) ? 'Hiii! I’m Kuro. I’ll show you around!' :
             /game|naomiverse/.test(key) ? 'Naomiverse is still growing. Adventures coming soon!' :
             /project|work/.test(key) ? 'She spent way too many nights working on these…' :
             /contact/.test(key) ? 'Want to say hi to Naomi? This is the spot.' :
             /about/.test(key) ? 'Here’s a little bit about my human.' :
             /skill/.test(key) ? 'Look at all the things she is learning!' :
             /resume|résumé|\bcv\b/.test(key) ? 'Psst… she’s looking for an internship!' :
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
        const distance = Math.hypot(targetX - x, targetY - y);
        const loved = now < lovedUntil;
        const moving = distance > 3 && !sleeping && !loved && !reducedMotion.matches && !pet.contains(document.activeElement);
        if (moving && Math.abs(targetX - x) > 3) facingLeft = targetX < x;
        const nextMood = loved ? 'happy' : sleeping ? 'sleep' : moving ? 'walk' : 'idle';
        if (nextMood !== mood) { mood = nextMood; moodSince = now; }
        const rows = {idle: 0, walk: 1, happy: 2, sleep: 3};
        const speeds = {idle: 650, walk: distance > 250 ? 110 : 170, happy: 300, sleep: 750};
        const cell = reducedMotion.matches ? (sleeping ? 0 : loved ? 3 : 0) : Math.floor((now - moodSince) / speeds[mood]) % 4;
        sprite.style.backgroundPosition = `${cell * 100 / 3}% ${rows[mood] * 100 / 3}%`;
        sprite.style.transform = moving && facingLeft ? 'scaleX(-1)' : 'none';
        character.setAttribute('aria-label', sleeping ? 'Wake and pet Kuro' : 'Pet Kuro');
        // Reduced-motion visitors get a stationary companion with all controls.
        if (!reducedMotion.matches && !sleeping && !loved && !pet.contains(document.activeElement)) {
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
