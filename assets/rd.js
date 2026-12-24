/* Redesign behaviour: product carousel arrows and FAQ tabs. Cart, search and the
   mobile drawer still run from theme.js; Buy Now still runs from FlexyPe. */
(() => {
  const init = (root) => {
    root.querySelectorAll('[data-rd-carousel]').forEach((car) => {
      if (car.dataset.ready) return;
      car.dataset.ready = '1';
      const track = car.querySelector('[data-rd-track]');
      const prev = car.querySelector('[data-rd-prev]');
      const next = car.querySelector('[data-rd-next]');
      if (!track || !prev || !next) return;
      const step = () => {
        const [a, b] = track.children;
        return b ? b.offsetLeft - a.offsetLeft : track.clientWidth;
      };
      const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
      const sync = () => {
        const max = track.scrollWidth - track.clientWidth;
        prev.disabled = track.scrollLeft < 8;
        next.disabled = track.scrollLeft > max - 8;
      };
      prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: smooth() }));
      next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: smooth() }));
      track.addEventListener('scroll', sync, { passive: true });
      addEventListener('resize', sync, { passive: true });
      sync();
    });

    root.querySelectorAll('[data-rd-tabs]').forEach((box) => {
      if (box.dataset.ready) return;
      box.dataset.ready = '1';
      const tabs = [...box.querySelectorAll('[role="tab"]')];
      const show = (tab) => {
        tabs.forEach((t) => {
          const on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          const panel = document.getElementById(t.getAttribute('aria-controls'));
          if (panel) panel.hidden = !on;
        });
      };
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => show(t));
        t.addEventListener('keydown', (e) => {
          const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!d) return;
          e.preventDefault();
          const n = tabs[(i + d + tabs.length) % tabs.length];
          show(n);
          n.focus();
        });
      });
    });
  };

  // Following an in-page link from the mobile drawer should close the drawer.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('.rd-mnav a[href*="#"]');
    if (link && new URL(link.href).pathname === location.pathname) window.PurityTheme?.closeCart?.();
  });

  init(document);
  document.addEventListener('shopify:section:load', (e) => init(e.target));
})();
