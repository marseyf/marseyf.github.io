(() => {
  const explorer = document.getElementById('cmr-explorer');
  if (!explorer) return;

  const slice = document.getElementById('cmr-slice');
  const frame = document.getElementById('cmr-frame');
  const matrix = document.getElementById('cmr-matrix');
  const planes = document.getElementById('cmr-planes');
  const play = document.getElementById('cmr-play');
  const modeButtons = explorer.querySelectorAll('button[data-mode]');
  let timer = null;

  function updatePosition() {
    const depth = slice.valueAsNumber;
    const phase = frame.valueAsNumber;
    matrix.style.setProperty('--x', ((phase - 1) * 100 / 32) + '%');
    matrix.style.setProperty('--y', ((depth - 1) * 100 / 6) + '%');
    document.getElementById('cmr-position').textContent = 'Slice ' + depth + ' · Frame ' + phase;
    document.getElementById('cmr-slice-value').textContent = depth + ' / 6';
    document.getElementById('cmr-frame-value').textContent = phase + ' / 32';
    planes.querySelectorAll('[data-plane]').forEach(plane => {
      plane.classList.toggle('is-selected', Number(plane.dataset.plane) === depth);
    });
    planes.setAttribute('aria-label', 'Schematic of six parallel short-axis planes with slice ' + depth + ' selected');
    slice.setAttribute('aria-valuetext', 'Slice ' + depth + ' of 6');
    frame.setAttribute('aria-valuetext', 'Frame ' + phase + ' of 32');
  }

  function pause() {
    window.clearInterval(timer);
    timer = null;
    play.setAttribute('aria-pressed', 'false');
    play.querySelector('span').textContent = 'Play frames';
    play.querySelector('i').className = 'bi bi-play-fill';
  }

  modeButtons.forEach(button => button.addEventListener('click', () => {
    pause();
    const mode = button.dataset.mode;
    explorer.dataset.mode = mode;
    modeButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    document.getElementById('cmr-mode-note').textContent = mode === 'time'
      ? 'Each row is one slice over 32 frames. The autoencoder encodes its spatial and temporal structure together.'
      : 'Each column is one frame at six depths. The diffusion model draws on information across all six slice sequences.';
  }));

  [slice, frame].forEach(input => input.addEventListener('input', () => {
    pause();
    updatePosition();
  }));
  matrix.addEventListener('click', event => {
    const bounds = matrix.getBoundingClientRect();
    frame.value = Math.floor((event.clientX - bounds.left) * 32 / bounds.width) + 1;
    slice.value = Math.floor((event.clientY - bounds.top) * 6 / bounds.height) + 1;
    pause();
    updatePosition();
  });
  matrix.style.cursor = 'crosshair';
  play.addEventListener('click', () => {
    if (timer !== null) {
      pause();
      return;
    }
    play.setAttribute('aria-pressed', 'true');
    play.querySelector('span').textContent = 'Pause frames';
    play.querySelector('i').className = 'bi bi-pause-fill';
    timer = window.setInterval(() => {
      frame.value = frame.valueAsNumber % 32 + 1;
      updatePosition();
    }, 200);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#explore') pause();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (entries[0].intersectionRatio < 0.12) pause();
    }, { threshold: 0.12 }).observe(explorer);
  }
  updatePosition();
  explorer.querySelectorAll('[data-map-controls]').forEach(control => { control.hidden = false; });
})();
