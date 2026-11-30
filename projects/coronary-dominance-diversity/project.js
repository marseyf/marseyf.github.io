(() => {
  const explorer = document.getElementById('cd-compare');
  if (!explorer) return;

  const controls = explorer.querySelector('#cd-denominators');
  const buttons = controls.querySelectorAll('button');
  const exclusionRow = explorer.querySelector('#cd-exclusions');
  const note = explorer.querySelector('#cd-denominator-note');

  buttons.forEach(button => button.addEventListener('click', () => {
    const includeExcluded = button.dataset.group === 'all';
    buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    exclusionRow.hidden = !includeExcluded;
    explorer.querySelectorAll('.cd-generated').forEach(row => {
      if (!includeExcluded && !row.hasAttribute('data-reported')) return;
      const percent = includeExcluded ? Number(row.dataset.count) * 100 / 60 : Number(row.dataset.reported);
      row.querySelector('.cd-track i').style.width = percent + '%';
      row.querySelector('strong').textContent = percent === 0 ? '0%' : percent.toFixed(1) + '%';
    });
    note.textContent = includeExcluded
      ? 'All 60 scans contribute to the synthetic percentages. Four fell outside the anatomical categories, and rounding brings the total to 100.1%.'
      : 'The synthetic percentages use the 56 classifiable scans. The real percentages are those printed for the study cohort.';
  }));
  controls.hidden = false;
})();
