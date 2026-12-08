// Attach only to the Enter Naomiverse link. The rest of the portfolio stays yours.
(() => {
  'use strict';
  const scriptURL = document.currentScript?.src || location.href;
  const gameURL = new URL('naomiverse.html?portal=1', scriptURL);
  function init() {
    const link = document.querySelector('[data-naomiverse-enter]') ||
      [...document.querySelectorAll('a')].find(a => a.textContent.trim().toLowerCase() === 'enter naomiverse');
    if (!link || link.dataset.nvConnected) return;
    link.dataset.nvConnected = 'true';
    link.href = new URL('naomiverse.html', scriptURL).href;
    let active = false;
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (active) return;
      active = true;
      const previousFocus = document.activeElement;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const shell = document.createElement('div');
      shell.className = 'nv-portal';
      shell.setAttribute('role', 'dialog');
      shell.setAttribute('aria-modal', 'true');
      shell.setAttribute('aria-label', 'Travel to Naomiverse');
      shell.innerHTML = `<iframe title="Naomiverse 3D game" tabindex="-1"></iframe><div class="nv-transit"><canvas aria-hidden="true"></canvas><div class="nv-transit-content"><small>LEAVING THE FAMILIAR</small><h2>NAOMIVERSE</h2><p role="status" aria-live="polite">Opening your passage…</p><button type="button" class="nv-skip">Skip intro</button><button type="button" class="nv-cancel">Back to portfolio</button></div></div>`;
      const frame = shell.querySelector('iframe');
      const transit = shell.querySelector('.nv-transit');
      const status = shell.querySelector('[role="status"]');
      const skip = shell.querySelector('.nv-skip');
      const cancel = shell.querySelector('.nv-cancel');
      const canvas = shell.querySelector('canvas');
      const ctx = canvas.getContext('2d');
      const hiddenSiblings = [...document.body.children].map(el => [el, el.inert]);
      hiddenSiblings.forEach(([el]) => { el.inert = true; });
      document.body.append(shell);
      document.body.classList.add('nv-traveling');
      let closed = false, ready = false, arrived = false, skipped = false, raf = 0, finishedTimer = 0;
      const began = performance.now();
      function close() {
        if (closed) return;
        closed = true;
        clearTimeout(timeout); clearTimeout(finishedTimer); cancelAnimationFrame(raf);
        window.removeEventListener('message', message);
        shell.removeEventListener('keydown', keyboard);
        hiddenSiblings.forEach(([el, wasInert]) => { el.inert = wasInert; });
        shell.remove(); document.body.classList.remove('nv-traveling');
        active = false;
        previousFocus?.focus();
      }
      function arrive() {
        if (!ready || arrived || closed) return;
        arrived = true; clearTimeout(timeout); cancelAnimationFrame(raf);
        shell.classList.add('nv-arrived');
        transit.hidden = true;
        frame.tabIndex = 0;
        frame.contentWindow.postMessage({ type:'nv-start' }, location.origin);
        frame.focus();
      }
      function message(event) {
        if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
        if (event.data?.type === 'nv-ready') {
          ready = true;
          status.textContent = 'Passage stable. Welcome to Naomiverse.';
          finishedTimer = setTimeout(arrive, skipped || reduced ? 0 : Math.max(0, 2200 - (performance.now() - began)));
        } else if (event.data?.type === 'nv-exit') close();
        else if (event.data?.type === 'nv-error') {
          clearTimeout(timeout);
          status.textContent = 'This device couldn’t open the 3D scene. You can return to the portfolio.';
          skip.hidden = true;
        }
      }
      function keyboard(event) {
        if (event.key === 'Escape') { event.preventDefault(); close(); }
        if (event.key === 'Tab' && !arrived) {
          const buttons = [skip,cancel].filter(el => !el.hidden);
          const current = buttons.indexOf(document.activeElement);
          event.preventDefault(); buttons[(current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
        }
      }
      const timeout = setTimeout(() => {
        status.textContent = 'The passage is taking longer than expected. You can wait or return and try again.';
      }, 12000);
      window.addEventListener('message', message);
      shell.addEventListener('keydown', keyboard);
      cancel.addEventListener('click', close);
      skip.addEventListener('click', () => { skipped = true; if (ready) arrive(); else status.textContent = 'Waiting for the arrival area to be ready…'; });
      frame.src = gameURL.href;
      cancel.focus();
      // A star tunnel while the separate game page prepares itself. No flashes.
      if (ctx && !reduced) {
        const stars = Array.from({length:100},(_,i) => ({angle:i*2.39996, depth:(i+1)/100}));
        function draw(now) {
          const width = shell.clientWidth, height = shell.clientHeight;
          if (canvas.width !== width || canvas.height !== height) { canvas.width=width; canvas.height=height; }
          ctx.fillStyle='#050711'; ctx.fillRect(0,0,width,height);
          const t=(now-began)/1000;
          const radius=Math.max(width,height)*.65;
          for (const star of stars) {
            const progress=(star.depth+t*.36)%1;
            const r=progress*progress*radius;
            const x=width/2+Math.cos(star.angle)*r, y=height/2+Math.sin(star.angle)*r;
            ctx.strokeStyle=`rgba(174,155,255,${.15+progress*.65})`; ctx.lineWidth=1+progress;
            ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+Math.cos(star.angle)*r*.14,y+Math.sin(star.angle)*r*.14); ctx.stroke();
          }
          ctx.strokeStyle='#9981d866'; ctx.lineWidth=2;
          ctx.beginPath(); ctx.ellipse(width/2,height/2,100+Math.sin(t)*8,150+Math.sin(t)*12,0,0,Math.PI*2); ctx.stroke();
          raf=requestAnimationFrame(draw);
        }
        raf=requestAnimationFrame(draw);
      }
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
