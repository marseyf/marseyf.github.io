(() => {
  const gallery = document.querySelector('.med-samples');
  const films = [...gallery.querySelectorAll('video')];
  function pauseFilms() {
    films.forEach(film => film.pause());
  }
  gallery.querySelectorAll('[data-show]').forEach(button => button.addEventListener('click', pauseFilms));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseFilms();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) entry.target.pause();
      });
    });
    films.forEach(film => observer.observe(film));
  }

  const explorer = document.querySelector('[data-dice-explorer]');
  const rows = [...explorer.querySelector('tbody').rows];
  const selector = explorer.querySelector('select');
  const details = explorer.querySelector('details');
  rows.forEach((row, index) => {
    selector.add(new Option(row.cells[0].textContent, index));
  });
  function showStructure() {
    const [name, mask, real, synthetic] = [...rows[selector.selectedIndex].cells].map(cell => cell.textContent);
    const median = reading => reading.split(' ')[0];
    const cohort = name === 'Lung' ? 'LUNA16 · Lung CT' : 'PCCTA · Coronary CT';
    explorer.querySelector('#med-structure').textContent = name;
    explorer.querySelector('#med-cohort').textContent = cohort;
    explorer.querySelector('#med-dice-score').textContent = median(mask);
    explorer.querySelector('#med-real-score').textContent = median(real);
    explorer.querySelector('#med-synthetic-score').textContent = median(synthetic);
    explorer.querySelector('#med-real-bar').style.width = Number(median(real)) * 100 + '%';
    explorer.querySelector('#med-synthetic-bar').style.width = Number(median(synthetic)) * 100 + '%';
    explorer.querySelector('#med-dice-status').textContent =
      name + '. Mask overlap ' + median(mask) + '. Downstream Dice ' + median(real) +
      ' with real training data and ' + median(synthetic) + ' with synthetic training data.';
  }
  selector.addEventListener('change', showStructure);
  showStructure();
  details.open = false;
  explorer.querySelector('.med-dice-display').hidden = false;
  explorer.querySelector('.med-dice-toolbar').hidden = false;
})();
