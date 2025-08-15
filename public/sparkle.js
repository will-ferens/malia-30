(function () {
  const COLORS = ['#fffacd','#fff','#ffe066','#e6f7ff','#ffd1ff']; 
  const MAX_PER_BURST = 6;
  const container = document.body;
  let drawing = false;
  let lastT = 0;

  function sparkAt(x, y) {
    const count = 3 + Math.floor(Math.random() * (MAX_PER_BURST - 2));
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = Math.random() < 0.4 ? '✦' : '✧';
      s.style.left = x + (Math.random() * 24 - 12) + 'px';
      s.style.top  = y + (Math.random() * 24 - 12) + 'px';
      s.style.color = COLORS[(Math.random() * COLORS.length) | 0];
      s.style.animationDuration = (350 + Math.random() * 500) + 'ms';
      container.appendChild(s);
      setTimeout(() => s.remove(), 900);
    }
  }

  function maybeSpark(e) {
    const now = performance.now();
    if (now - lastT < 25) return; // ~40fps max
    lastT = now;

    const x = e.clientX ?? (e.touches && e.touches[0]?.clientX);
    const y = e.clientY ?? (e.touches && e.touches[0]?.clientY);
    if (x == null || y == null) return;
    sparkAt(x, y);
  }

  window.addEventListener('pointerdown', (e) => {
    drawing = true;
    maybeSpark(e);
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    maybeSpark(e);
  }, { passive: true });

  ['pointerup','pointercancel','pointerleave'].forEach(t =>
    window.addEventListener(t, () => { drawing = false; }, { passive: true })
  );

  window.addEventListener('mousemove', (e) => {
    if (e.pointerType) return; 
    maybeSpark(e);
  }, { passive: true });

  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (mq.matches) {
    window.removeEventListener('pointerdown', () => {});
    window.removeEventListener('pointermove', () => {});
  }
})();