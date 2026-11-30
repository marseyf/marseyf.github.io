(() => {
  const dataTable = document.querySelector('#mem-source-data');
  const rows = [...dataTable.tBodies[0].rows].map(row => {
    const [cohort, model, samples, train, generated] = Array.from(row.cells, cell => cell.textContent);
    return {cohort, model, samples, train, generated};
  });
  const units = {PCCTA: '3D coronary CT patches', MRNet: 'knee MRI volumes', fastMRI: 'brain MRI volumes', 'Chest X-ray': 'chest radiographs'};
  const cohortSelect = document.querySelector('#mem-cohort');
  const controls = document.querySelector('#mem-controls');
  function drawComparison() {
    const cohort = cohortSelect.value;
    const measure = controls.querySelector('input:checked').value;
    const visible = rows.filter(row => cohort === 'all' || row.cohort === cohort);
    const chart = document.querySelector('#mem-compare-chart');
    const heading = measure === 'train' ? 'Training samples with a detected copy' : 'Generated samples identified as copies';
    chart.dataset.metric = measure;
    document.querySelector('#mem-chart-heading').textContent = heading;
    const bars = visible.map(record => {
      const row = document.createElement('div');
      row.className = 'mem-bar-row';
      const label = document.createElement('div');
      label.className = 'mem-row-label';
      const dataset = document.createElement('strong');
      dataset.textContent = record.cohort;
      const model = document.createElement('span');
      model.textContent = record.model;
      label.append(dataset, model);
      const track = document.createElement('div');
      track.className = 'mem-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const bar = document.createElement('i');
      bar.style.width = record[measure];
      track.append(bar);
      const value = document.createElement('b');
      value.className = 'mem-bar-value';
      value.textContent = record[measure];
      row.append(label, track, value);
      return row;
    });
    document.querySelector('#mem-chart-rows').replaceChildren(...bars);
    const sampleSet = measure === 'train' ? 'training' : 'generated';
    document.querySelector('#mem-chart-context').textContent = cohort === 'all'
      ? `All seven settings are shown. Rates use the ${sampleSet} set as the denominator in each experiment.`
      : `${cohort}: ${visible[0].samples} ${units[cohort]} in each ${sampleSet} set. ${visible.length === 1 ? 'One diffusion model is reported.' : 'Each model used the same sample count.'}`;
  }
  controls.addEventListener('change', drawComparison);
  drawComparison();
  controls.hidden = false;
  document.querySelector('.mem-data').open = false;

  const repeat = document.querySelector('#mem-repeat');
  function showRepeats() {
    const n = Number(repeat.value);
    const description = `${n} of 6`;
    repeat.setAttribute('aria-valuetext', `${n} of six generated outputs copy item A`);
    document.querySelector('#mem-repeat-value').textContent = description;
    [...document.querySelector('#mem-example-outputs').children].forEach((token, i) => {
      token.textContent = i < n ? 'A' : '○';
      token.classList.toggle('mem-output-copy', i < n);
    });
    document.querySelector('#mem-example-result').textContent = `1 of 6 training items was memorized. ${n} of 6 generated outputs ${n === 1 ? 'is a copy' : 'are copies'}.`;
  }
  repeat.addEventListener('input', showRepeats);
  repeat.closest('label').hidden = false;

  const namespace = 'http://www.w3.org/2000/svg';
  function shape(name, attributes, label) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    return node;
  }

  const runSelect = document.getElementById('mem-training-run');
  const step = document.getElementById('mem-training-step');
  const plot = document.getElementById('mem-trajectory-plot');
  const checkpointDetails = document.getElementById('mem-checkpoint-values');
  const referenceLink = document.getElementById('mem-reference-full');
  const referenceScan = document.getElementById('mem-reference-scan');
  const referenceCredit = document.getElementById('mem-reference-credit');
  const referenceLicense = document.getElementById('mem-reference-license');
  const referencePairs = document.getElementById('mem-reference-pairs');
  const references = {
    xray: {
      title: 'Chest radiograph', pairLabel: 'chest X-ray', figure: 6,
      image: referenceLink.getAttribute('href'), alt: referenceScan.alt,
      creator: referenceCredit.textContent, source: referenceCredit.href,
      license: referenceLicense.textContent, licenseUrl: referenceLicense.href
    },
    ct: {
      title: 'Coronary CT', pairLabel: 'coronary CT', figure: 8,
      image: 'assets/reference-coronary.webp', alt: 'A contrast-enhanced cardiac CT plane cropped from Hellerhoff’s public reference image.',
      creator: 'Hellerhoff', source: 'https://commons.wikimedia.org/wiki/File:Intraatrialer_Verlauf_der_rechten_Koronararterie_43M_-_CT_-_001.jpg',
      license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
    },
    knee: {
      title: 'Knee MRI', pairLabel: 'knee MRI', figure: 4,
      image: 'assets/reference-knee.webp', alt: 'Public anatomical reference MRI showing the knee joint.',
      creator: 'Test21', source: 'https://commons.wikimedia.org/wiki/File:Knie_mr.jpg',
      license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/'
    },
    brain: {
      title: 'Brain MRI', pairLabel: 'brain MRI', figure: 5,
      image: 'assets/reference-brain.webp', alt: 'Public axial T2-weighted anatomical reference MRI of the brain.',
      creator: 'Novaksean', source: 'https://commons.wikimedia.org/wiki/File:Normal_axial_T2-weighted_MR_image_of_the_brain.jpg',
      license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
    }
  };
  const runs = new Map();
  for (const header of checkpointDetails.querySelectorAll('th[data-run]')) {
    const table = header.closest('table');
    const entries = Array.from(table.tBodies[0].rows, row => ({
      step: parseInt(row.cells[0].textContent, 10),
      count: Number(row.cells[header.cellIndex].textContent.replaceAll(',', ''))
    }));
    const {run, total, unit, ceiling} = header.dataset;
    runs.set(run, {entries, total: Number(total), unit, ceiling: Number(ceiling)});
  }

  let coordinates = [];
  let selectedCurve, selectedPoint;
  let currentIteration = 13;
  function selectCheckpoint() {
    const run = runs.get(runSelect.value);
    const index = step.valueAsNumber;
    const {count, step: iteration} = run.entries[index];
    currentIteration = iteration;
    const {x, y} = coordinates[index];
    document.getElementById('mem-current-count').textContent = '≈' + count.toLocaleString('en-US');
    document.getElementById('mem-current-denominator').textContent = 'of ' + run.total.toLocaleString('en-US') + ' ' + run.unit;
    document.getElementById('mem-step-label').textContent = iteration + 'k';
    const reading = iteration + ' thousand training iterations. About ' + count.toLocaleString('en-US') +
      ' of ' + run.total.toLocaleString('en-US') + ' ' + run.unit + ' had a detected copy.';
    step.setAttribute('aria-valuetext', reading);
    document.getElementById('mem-check-announcement').textContent = reading;
    selectedCurve.setAttribute('points', coordinates.slice(0, index + 1).map(p => p.x + ',' + p.y).join(' '));
    selectedPoint.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }

  function prepareTrajectory() {
    const run = runs.get(runSelect.value);
    const modality = runSelect.value.split('-')[0];
    const reference = references[modality];
    referenceScan.src = reference.image;
    referenceScan.alt = reference.alt;
    referenceLink.href = reference.image;
    referenceLink.setAttribute('aria-label', 'Open the full ' + reference.title + ' reference image');
    document.getElementById('mem-reference-title').textContent = reference.title;
    document.getElementById('mem-reference-note').textContent = modality === 'ct' ? 'Independent cropped example' : 'Independent example';
    referenceCredit.textContent = reference.creator;
    referenceCredit.href = reference.source;
    referenceLicense.textContent = reference.license;
    referenceLicense.href = reference.licenseUrl;
    referencePairs.textContent = 'Published ' + reference.pairLabel + ' pairs';
    referencePairs.href = 'https://www.nature.com/articles/s41551-025-01468-8/figures/' + reference.figure;
    const first = run.entries[0].step;
    const last = run.entries[run.entries.length - 1].step;
    const left = 35, right = 331, top = 11, bottom = 87;
    coordinates = run.entries.map(entry => ({
      x: left + (entry.step - first) / (last - first) * (right - left),
      y: bottom - entry.count / run.ceiling * (bottom - top)
    }));
    plot.replaceChildren();
    for (const [y, label] of [[top, run.ceiling], [(top + bottom) / 2, run.ceiling / 2], [bottom, 0]]) {
      plot.append(shape('line', {x1: left, x2: right, y1: y, y2: y, class: 'mem-line-grid'}));
      plot.append(shape('text', {x: left - 5, y: y + 3, 'text-anchor': 'end'}, label.toLocaleString('en-US')));
    }
    plot.append(shape('text', {x: left, y: 107}, first + 'k'));
    plot.append(shape('text', {x: right, y: 107, 'text-anchor': 'end'}, last + 'k'));
    plot.append(shape('polyline', {points: coordinates.map(p => p.x + ',' + p.y).join(' '), class: 'mem-curve-all'}));
    selectedCurve = shape('polyline', {class: 'mem-curve-so-far'});
    plot.append(selectedCurve);
    for (const p of coordinates) plot.append(shape('circle', {cx: p.x, cy: p.y, r: 2.2, class: 'mem-curve-dot'}));
    selectedPoint = shape('g', {class: 'mem-curve-selected'});
    selectedPoint.append(shape('circle', {r: 6.5, class: 'mem-curve-halo'}), shape('circle', {r: 3.7}));
    plot.append(selectedPoint);
    step.max = run.entries.length - 1;
    step.value = run.entries.reduce((nearest, entry, index) =>
      Math.abs(entry.step - currentIteration) < Math.abs(run.entries[nearest].step - currentIteration) ? index : nearest, 0);
    selectCheckpoint();
  }
  step.addEventListener('input', selectCheckpoint);
  runSelect.addEventListener('change', prepareTrajectory);
  plot.addEventListener('click', event => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(plot.getScreenCTM().inverse());
    let nearest = 0;
    coordinates.forEach((p, i) => {
      if (Math.abs(p.x - point.x) < Math.abs(coordinates[nearest].x - point.x)) nearest = i;
    });
    step.value = nearest;
    selectCheckpoint();
  });
  document.querySelector('a[href="#mem-checkpoint-values"]').addEventListener('click', () => { checkpointDetails.open = true; });
  if (location.hash === '#mem-checkpoint-values') checkpointDetails.open = true;
  prepareTrajectory();
  document.querySelector('.mem-run-select').hidden = false;
  document.querySelector('.mem-check-control').hidden = false;
  plot.removeAttribute('hidden');

  for (const view of document.querySelectorAll('.mem-budget [data-view]')) {
    const chart = view.querySelector('svg');
    const values = Array.from(view.querySelector('tbody').rows, row => Array.from(row.cells, cell => cell.textContent));
    const left = 45, right = 329, bottom = 165, top = 18;
    const y = percent => bottom - parseFloat(percent) / 60 * (bottom - top);
    for (const tick of [0, 20, 40, 60]) {
      chart.append(shape('line', {x1: left, x2: right, y1: y(tick), y2: y(tick), class: 'mem-line-grid'}));
      chart.append(shape('text', {x: left - 7, y: y(tick) + 4, 'text-anchor': 'end'}, `${tick}%`));
    }
    const x = i => left + (right - left) * i / 2;
    for (const [i, row] of values.entries()) chart.append(shape('text', {x: x(i), y: bottom + 18, 'text-anchor': 'middle'}, row[0]));
    chart.append(shape('text', {x: (left + right) / 2, y: 204, 'text-anchor': 'middle'}, 'Generated samples (doubling at each step)'));
    for (const [col, name] of [[1, 'training'], [2, 'copies']]) {
      chart.append(shape('polyline', {points: values.map((row, i) => `${x(i)},${y(row[col])}`).join(' '), class: `mem-line-${name}`}));
      for (const [i, row] of values.entries()) {
        const attributes = col === 1 ? {cx: x(i), cy: y(row[col]), r: 4.1} : {x: x(i) - 3.6, y: y(row[col]) - 3.6, width: 7.2, height: 7.2};
        chart.append(shape(col === 1 ? 'circle' : 'rect', {...attributes, class: `mem-marker-${name}`}));
      }
    }
    chart.parentElement.classList.add('mem-chart-ready');
  }
  document.querySelector('.mem-line-key').hidden = false;
})();
