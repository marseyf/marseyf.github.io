(() => {
  document.querySelectorAll('[data-switcher]').forEach((group, groupIndex) => {
    const withinGroup = (selector) => [...group.querySelectorAll(selector)]
      .filter((element) => element.closest('[data-switcher]') === group);
    const buttons = withinGroup('button[data-show]');
    const views = withinGroup('[data-view]');
    if (!buttons.length || !views.length) return;
    views.forEach((view, index) => {
      if (!view.id) view.id = `study-view-${groupIndex}-${index}`;
    });
    const select = (key) => {
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.show === key)));
      views.forEach((view) => { view.hidden = view.dataset.view !== key; });
    };
    buttons.forEach((button) => {
      const panels = views.filter((view) => view.dataset.view === button.dataset.show);
      button.setAttribute('aria-controls', panels.map((panel) => panel.id).join(' '));
      button.addEventListener('click', () => select(button.dataset.show));
    });
    select(buttons[0].dataset.show);
    group.setAttribute('data-ready', '');
  });

  const copy = document.querySelector('.v-copy');
  const citation = document.querySelector('.v-citation code');
  const status = document.querySelector('.v-copy-status');
  copy.hidden = false;
  let resetCopy;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(citation.textContent);
      copy.querySelector('span').textContent = 'Copied';
      status.textContent = 'BibTeX citation copied.';
      clearTimeout(resetCopy);
      resetCopy = setTimeout(() => {
        copy.querySelector('span').textContent = 'Copy';
        status.textContent = '';
      }, 2500);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(citation);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Citation selected. Press Control+C or Command+C to copy.';
    }
  });

  const links = [...document.querySelectorAll('.v-nav-sections a')];
  const sections = links.map((link) => document.querySelector(link.hash));
  const masthead = document.querySelector('.v-nav');
  let pending = false;
  function updateNavigation() {
    const trigger = masthead.getBoundingClientRect().bottom + 80;
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top > trigger) break;
      current = section;
    }
    if (Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight) {
      current = sections[sections.length - 1];
    }
    links.forEach((link) => {
      if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    pending = false;
  }
  function scheduleNavigation() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(updateNavigation);
  }
  window.addEventListener('scroll', scheduleNavigation, { passive: true });
  window.addEventListener('resize', scheduleNavigation);
  new ResizeObserver(scheduleNavigation).observe(document.querySelector('.v-project'));
  updateNavigation();
})();
