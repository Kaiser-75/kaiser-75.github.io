(() => {
  const table = document.querySelector('.research-papers');
  if (!table) return;

  const rows = Array.from(table.rows);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const previews = new Map();
  let current = null;
  let frame = 0;
  let timer;

  function select(row) {
    if (current === row) return;
    clearTimeout(timer);
    current?.classList.remove('is-current');
    previews.get(current)?.stop();
    current = row;
    current?.classList.add('is-current');

    // Don't fetch a movie for every row passed during a quick scroll.
    const preview = previews.get(row);
    if (preview && !reducedMotion.matches && !navigator.connection?.saveData) {
      timer = setTimeout(preview.play, 180);
    }
  }

  for (const media of table.querySelectorAll('[data-preview]')) {
    const row = media.closest('tr');
    const name = row.querySelector('.paper-title').textContent.split(':')[0];
    const video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('aria-hidden', 'true');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preview-toggle';

    function display(playing) {
      media.classList.toggle('is-playing', playing);
      const action = playing ? 'Pause' : 'Play';
      button.setAttribute('aria-label', action + ' ' + name + ' preview');
    }

    function play() {
      if (current !== row || document.hidden) return;
      if (!video.src) video.src = media.dataset.preview;
      video.play().catch(() => {
        if (video.paused) display(false);
      });
    }

    function stop() {
      video.pause();
      display(false);
    }

    video.addEventListener('playing', () => {
      if (current === row && !video.paused) display(true);
      else stop();
    });
    video.addEventListener('pause', () => {
      if (video.paused) display(false);
    });
    video.addEventListener('error', () => {
      stop();
      button.remove();
      previews.delete(row);
    });
    button.addEventListener('click', () => {
      select(row);
      clearTimeout(timer);
      if (video.paused) play();
      else stop();
    });
    display(false);
    previews.set(row, { play, stop });
    media.append(video, button);
  }

  function followScroll() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const middle = window.innerHeight / 2;
      const bounds = table.getBoundingClientRect();
      if (document.hidden || bounds.top > middle + 32 || bounds.bottom < middle - 32) {
        select(null);
        return;
      }
      let nearest = null;
      let distance = Infinity;
      for (const row of rows) {
        const box = row.getBoundingClientRect();
        const delta = Math.abs(box.top + box.height / 2 - middle);
        if (delta < distance) {
          nearest = row;
          distance = delta;
        }
      }
      select(nearest);
    });
  }

  // A stationary pointer should not take over as rows scroll underneath it.
  table.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') select(event.target.closest('tr'));
  });
  table.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') select(null);
  });
  table.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) select(event.target.closest('tr'));
  });
  table.addEventListener('focusout', event => {
    if (!table.contains(event.relatedTarget)) select(null);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') select(null);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) select(null);
  });
  reducedMotion.addEventListener('change', () => select(null));
  window.addEventListener('scroll', followScroll, { passive: true });
  window.addEventListener('resize', followScroll);
  if (window.scrollY > 0) followScroll();
})();
