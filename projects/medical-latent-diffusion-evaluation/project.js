(() => {
  function initializeGallery() {
    const gallery = document.getElementById('ae-image-gallery');
    if (!gallery || gallery.hasAttribute('data-ready')) return;

    const datasets = {
      ct: {
        name: 'Lung CT',
        anatomy: 'held-out LUNA16 central axial crop',
        caption: 'Held-out LUNA16 scan · central axial crop',
        display: 'CT window −1,000 to 400 HU.',
        inset: { x: 7, y: 9, size: 32, panel: 192 },
        configurations: {
          4: { codes: '16,384', finding: 'This 4× model had the lowest reconstruction error and ranked 22nd of 27 by MedicalNet FID.', table: '1' },
          8: { codes: '8,192', finding: 'Among the 8× CT models, this one had the lowest reconstruction error. Its MedicalNet FID was 0.0209.', table: 'S6' },
          16: { codes: '8,192', finding: 'Across 27 CT pipelines, this 16× model ranked first by MedicalNet FID and 25th by reconstruction error.', table: '1' }
        }
      },
      radiograph: {
        name: 'Chest X-ray',
        anatomy: 'held-out NIH ChestX-ray14 frontal radiograph',
        caption: 'Held-out ChestX-ray14 image · frontal projection',
        display: 'Input and reconstruction share a −1 to 1 display range.',
        inset: { x: 256, y: 327, size: 192, panel: 1024 },
        configurations: {
          4: { codes: '8,192', finding: 'This 4× model had the lowest reconstruction error and ranked third of 24 by RadImageNet FID.', table: '1' },
          8: { codes: '4,096', finding: 'Among the 8× radiography models, this one had the lowest reconstruction error. Its RadImageNet FID was 0.95.', table: 'S7' },
          16: { codes: '16,384', finding: 'Across 24 radiography pipelines, this 16× model ranked first by RadImageNet FID and 16th by reconstruction error.', table: '1' }
        }
      }
    };
    const tableAnchors = { '1': 'S3.T1', S6: 'S3.T6', S7: 'S3.T7' };
    const byId = id => gallery.querySelector(`#${id}`);
    const board = byId('ae-pair-board');
    const slider = byId('ae-wipe');
    const insetButton = byId('ae-inset');
    const insetBox = gallery.querySelector('.ae-inset-box');
    const planeButtons = gallery.querySelector('.ae-plane-buttons');
    const inputLabel = gallery.querySelector('.ae-input .ae-image-label');
    const reconstructionLabel = gallery.querySelector('.ae-reconstruction .ae-image-label');
    let modality = 'ct';
    let factor = '16';
    let plane = 'axial';
    let magnified = false;

    function updatePressed(selector, attribute, value) {
      gallery.querySelectorAll(selector).forEach(button => {
        button.setAttribute('aria-pressed', String(button.getAttribute(attribute) === value));
      });
    }

    function setImage(id, basename, alternative) {
      const image = byId(id);
      const relativePath = `assets/examples/${basename}.webp`;
      image.alt = alternative;
      if (image.getAttribute('src') !== relativePath) image.setAttribute('src', relativePath);
    }

    function render(announce) {
      const dataset = datasets[modality];
      const configuration = dataset.configurations[factor];
      const isCt = modality === 'ct';
      const region = dataset.inset;
      const regionLabel = `${region.size} × ${region.size}-pixel inset`;
      const detail = magnified ? `, with the ${regionLabel} enlarged` : '';
      const suffix = magnified ? '-inset' : '';
      const sampleDescription = isCt ? `Central ${plane} slice of the synthetic lung CT volume` : 'Synthetic frontal chest radiograph';

      setImage('ae-input-image', `${modality}-input${suffix}`, `Original ${dataset.anatomy} from Figure S11${detail}.`);
      setImage('ae-reconstruction-image', `${modality}-reconstruction-f${factor}${suffix}`, `Reconstruction of the same ${dataset.anatomy} with the ${factor}× autoencoder${detail}.`);
      setImage('ae-generated-image', `${modality}-sample-f${factor}${isCt ? `-${plane}` : ''}`, `${sampleDescription} independently generated with the ${factor}× configuration in Figure S12.`);
      byId('ae-pair-geometry').textContent = magnified ? `${dataset.name} · ${regionLabel}` : dataset.caption;
      byId('ae-plane-label').textContent = isCt ? 'Synthetic CT plane' : 'Frontal projection · 1,024 × 1,024 pixels';
      byId('ae-wipe-help').textContent = magnified ? 'Compare the same enlarged region.' : 'Drag the divider or use the arrow keys.';
      byId('ae-configuration').textContent = `${factor}× compression · ${configuration.codes} codebook entries · 8 dimensions per entry.`;
      byId('ae-display').textContent = dataset.display;
      byId('ae-finding').textContent = configuration.finding;
      const source = byId('ae-finding-source');
      source.href = `https://arxiv.org/html/2611.38239v1#${tableAnchors[configuration.table]}`;
      source.textContent = `Table ${configuration.table}`;

      board.style.setProperty('--ae-inset-x', `${100 * region.x / region.panel}%`);
      board.style.setProperty('--ae-inset-y', `${100 * region.y / region.panel}%`);
      board.style.setProperty('--ae-inset-size', `${100 * region.size / region.panel}%`);
      insetButton.setAttribute('aria-pressed', String(magnified));
      insetBox.hidden = magnified;
      planeButtons.hidden = !isCt;
      updatePressed('[data-ae-modality]', 'data-ae-modality', modality);
      updatePressed('[data-ae-factor]', 'data-ae-factor', factor);
      updatePressed('[data-ae-plane]', 'data-ae-plane', plane);
      if (announce) {
        const view = magnified ? 'enlarged published inset' : 'full published panel';
        const projection = isCt ? `central ${plane} slice` : 'frontal projection';
        byId('ae-gallery-status').textContent = `${dataset.name} at ${factor}× compression, ${view}. Independent synthetic sample in ${projection}. ${configuration.finding}`;
      }
    }

    function setReveal(rawValue) {
      const value = Math.max(0, Math.min(100, Math.round(rawValue)));
      slider.value = String(value);
      slider.setAttribute('aria-valuetext', `${value}% input and ${100 - value}% reconstruction`);
      board.style.setProperty('--ae-position', `${value}%`);
      inputLabel.hidden = value < 23;
      reconstructionLabel.hidden = value > 62;
    }

    gallery.querySelectorAll('[data-ae-modality]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.aeModality === modality) return;
        modality = button.dataset.aeModality;
        magnified = false;
        render(true);
      });
    });
    gallery.querySelectorAll('[data-ae-factor]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.aeFactor === factor) return;
        factor = button.dataset.aeFactor;
        render(true);
      });
    });
    gallery.querySelectorAll('[data-ae-plane]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.dataset.aePlane === plane) return;
        plane = button.dataset.aePlane;
        render(true);
      });
    });
    insetButton.addEventListener('click', () => {
      magnified = !magnified;
      render(true);
    });

    slider.addEventListener('input', () => setReveal(Number(slider.value)));
    let drag = null;
    function revealAt(event) {
      const bounds = board.getBoundingClientRect();
      if (bounds.width) setReveal(100 * (event.clientX - bounds.left) / bounds.width);
    }
    slider.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      slider.focus({ preventScroll: true });
      slider.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, active: event.pointerType !== 'touch' };
      if (drag.active) revealAt(event);
    });
    slider.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const horizontal = Math.abs(event.clientX - drag.x);
      if (!drag.active && horizontal > 5 && horizontal > Math.abs(event.clientY - drag.y)) drag.active = true;
      if (drag.active) revealAt(event);
    });
    slider.addEventListener('pointerup', event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.active || Math.abs(event.clientY - drag.y) <= 5) revealAt(event);
      drag = null;
    });
    slider.addEventListener('lostpointercapture', () => { drag = null; });

    gallery.querySelectorAll('.ae-layer img, .ae-generated-image').forEach(image => {
      image.addEventListener('load', () => {
        image.width = image.naturalWidth;
        image.height = image.naturalHeight;
      });
    });
    gallery.dataset.ready = 'true';
    gallery.querySelector('.ae-settings').hidden = false;
    gallery.querySelector('.ae-divider').hidden = false;
    byId('ae-pair-foot').hidden = false;
    slider.hidden = false;
    render(false);
    setReveal(Number(slider.value));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeGallery);
  else initializeGallery();
})();

(() => {
  const root = document.querySelector('[data-pipeline-grid]');
  if (!root) return;

  const matrix = root.querySelector('.pgx-matrix');
  const datasets = {
    ct: {name: 'Lung CT', feature: 'MedicalNet', reference: '800 generated volumes and 49 held-out LUNA16 scans'},
    xray: {name: 'Chest X-ray', feature: 'RadImageNet', reference: '5,000 generated radiographs and 5,000 held-out ChestX-ray14 images'}
  };
  const buttons = new Map();
  const narrow = window.matchMedia('(max-width: 680px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const samples = sampleViewer();
  let dataset, selected;

  root.querySelectorAll('[data-pgx-data]').forEach(table => {
    const data = datasets[table.dataset.pgxData];
    data.pipelines = [...table.tBodies[0].rows].map(row => {
      const values = [...row.cells].map(cell => cell.textContent.trim());
      const [factor, codebook, dimension, mae, reconstructionRank, fid] = values;
      return {modality: table.dataset.pgxData, factor, codebook, dimension, mae, reconstructionRank, fid,
        score: Number(fid), recall: values[8], frd: values[13], ...row.dataset};
    });
    data.scores = data.pipelines.map(pipeline => pipeline.score).sort((a, b) => a - b);
  });

  function sampleViewer() {
    const figure = root.querySelector('.pgx-sample');
    const stage = figure.querySelector('.pgx-sample-stage');
    const status = figure.querySelector('.pgx-image-status');
    const alternative = stage.querySelector('.pgx-sample-alternative');
    const readout = figure.querySelector('.pgx-slice-readout');
    const output = figure.querySelector('#pgx-slice-output');
    const catalogUrl = 'assets/pipeline-samples/catalog.json';
    let catalog, catalogLoading = false, key, sample, image, canvas, imageDelay, playback, alternativePipeline;
    let frameIndex = 0, stageVisible = false, inspecting = false;

    function sampleKey(modality, factor, codebook, dimension) {
      return [modality, Number(factor), Number(String(codebook).replaceAll(',', '')), Number(dimension)].join(':');
    }
    function stopPlayback() {
      window.clearInterval(playback);
      playback = 0;
    }
    function canPlay() {
      return canvas && sample.indices.length > 1 && stageVisible && !document.hidden && !inspecting && !reducedMotion.matches;
    }
    function syncPlayback() {
      if (!canPlay()) {
        stopPlayback();
        return;
      }
      if (playback) return;
      const currentCanvas = canvas;
      playback = window.setInterval(() => {
        if (canvas === currentCanvas && canPlay()) {
          drawFrame((frameIndex + 1) % sample.indices.length);
        }
      }, 240);
    }
    function showStatus(message, busy = false) {
      stage.setAttribute('aria-busy', String(busy));
      status.textContent = message;
      status.hidden = !message;
    }
    function resetImage() {
      window.clearTimeout(imageDelay);
      stopPlayback();
      if (image) {
        image.onload = null;
        image.onerror = null;
        if (!image.complete) image.removeAttribute('src');
      }
      image = canvas = sample = null;
      inspecting = false;
      stage.querySelector('.pgx-sample-image')?.remove();
      readout.hidden = alternative.hidden = true;
      figure.querySelector('.pgx-sample-index').textContent = '';
    }
    function drawFrame(frame) {
      if (!sample || !image || !canvas) return;
      const {width, height, columns, indices, totalSlices} = sample;
      canvas.getContext('2d').drawImage(image, (frame % columns) * width, Math.floor(frame / columns) * height,
        width, height, 0, 0, width, height);
      const slice = indices[frame] + 1;
      const label = 'Axial slice ' + slice + ' of ' + totalSlices;
      frameIndex = frame;
      output.value = slice + ' / ' + totalSlices;
      canvas.setAttribute('aria-label', label + ' from our generated CT volume');
    }
    function showLoaded(requestedKey) {
      if (key !== requestedKey) return;
      const sweep = sample.kind === 'sweep';
      if (sweep) {
        const {width, height, columns, rows, indices, totalSlices} = sample;
        const valid = sample.modality === 'ct' && [width, height, columns, rows, totalSlices].every(n => Number.isInteger(n) && n > 0) &&
          Array.isArray(indices) && indices.length > 0 && indices.length <= columns * rows &&
          indices.every(i => Number.isInteger(i) && i >= 0 && i < totalSlices) &&
          image.naturalWidth >= columns * width && image.naturalHeight >= Math.ceil(indices.length / columns) * height;
        if (!valid) { showStatus('We could not load the slice sequence for this configuration.'); return; }
        canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.className = 'pgx-sample-image';
        canvas.tabIndex = 0;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-description', 'When motion is enabled, focus the image to hold this slice. Move focus away to resume.');
        canvas.addEventListener('focus', () => { inspecting = true; stopPlayback(); });
        canvas.addEventListener('blur', () => { inspecting = false; syncPlayback(); });
        const defaultFrame = Number.isInteger(sample.defaultFrame) ? sample.defaultFrame : Math.floor(indices.length / 2);
        drawFrame(Math.max(0, Math.min(indices.length - 1, defaultFrame)));
        stage.append(canvas);
        readout.hidden = false;
        syncPlayback();
      } else {
        image.className = 'pgx-sample-image';
        image.alt = sample.modality === 'ct' ? 'A slice from the CT volume we generated with this pipeline' : 'A chest radiograph we generated with this pipeline';
        stage.append(image);
      }
      const number = figure.querySelector('.pgx-sample-index');
      number.textContent = Number.isInteger(sample.sampleIndex) ? 'Sample ' + sample.sampleIndex : '';
      showStatus('');
    }
    function loadSelectedImage() {
      sample = catalog.get(key);
      if (!sample || !sample.src || !['sweep','image'].includes(sample.kind)) {
        showStatus('We have no verified sample in this gallery for this configuration.');
        const available = dataset.pipelines.filter(p => catalog.has(sampleKey(p.modality, p.factor, p.codebook, p.dimension)));
        alternativePipeline = available.find(p => p.preference === 'fid') || available.find(p => p.preference === 'mae') || available[0];
        if (alternativePipeline) {
          const label = alternativePipeline.preference ? 'lowest-' + alternativePipeline.preference.toUpperCase() + ' pipeline' :
            'pipeline at f = ' + alternativePipeline.factor + ', K = ' + alternativePipeline.codebook + ', c = ' + alternativePipeline.dimension;
          alternative.textContent = 'Select the ' + label;
          alternative.hidden = false;
        }
        return;
      }
      const requestedKey = key;
      imageDelay = window.setTimeout(() => {
        if (key !== requestedKey) return;
        image = new Image();
        image.decoding = 'async';
        image.onload = () => showLoaded(requestedKey);
        image.onerror = () => {
          if (key === requestedKey) showStatus('We could not load the generated sample for this configuration.');
        };
        image.src = sample.src;
      }, 50);
    }
    async function fetchCatalog() {
      if (catalog || catalogLoading) return;
      catalogLoading = true;
      try {
        const response = await fetch(catalogUrl);
        if (!response.ok) throw new Error('Sample catalog unavailable');
        const data = await response.json();
        catalog = new Map(data.samples.map(item => [sampleKey(item.modality, item.f, item.k, item.c), item]));
        if (key) loadSelectedImage();
      } catch {
        showStatus('We could not load the sample catalog.');
      } finally {
        catalogLoading = false;
      }
    }
    function select(pipeline, interactive) {
      const next = sampleKey(pipeline.modality, pipeline.factor, pipeline.codebook, pipeline.dimension);
      if (key !== next) {
        resetImage();
        key = next;
        stage.dataset.pipeline = key;
        figure.querySelector('h4').textContent = pipeline.modality === 'ct' ? 'Generated lung CT' : 'Generated radiograph';
        showStatus('Loading sample…', true);
        if (catalog) loadSelectedImage();
      }
      if (interactive && !catalog) fetchCatalog();
    }
    document.addEventListener('pointerdown', event => {
      if (!canvas) return;
      if (event.target === canvas) canvas.focus({preventScroll: true});
      else if (inspecting) canvas.blur();
    });
    alternative.addEventListener('click', () => {
      describe(alternativePipeline);
      root.querySelector('#pgx-selected-title').focus({preventScroll: true});
    });
    reducedMotion.addEventListener('change', syncPlayback);
    document.addEventListener('visibilitychange', syncPlayback);
    function setVisible(visible) {
      stageVisible = visible;
      if (visible) fetchCatalog();
      syncPlayback();
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        const latest = entries[entries.length - 1];
        setVisible(latest.isIntersecting && latest.intersectionRatio >= .1);
      }, {threshold: .1}).observe(stage);
    } else {
      const checkViewport = () => {
        const box = stage.getBoundingClientRect();
        setVisible(box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth);
      };
      window.addEventListener('scroll', checkViewport, {passive: true});
      window.addEventListener('resize', checkViewport);
      window.requestAnimationFrame(checkViewport);
    }
    return {select};
  }

  function generationRank(pipeline) {
    if (pipeline.generationRank) return 'Rank ' + pipeline.generationRank + ' of ' + dataset.pipelines.length;
    const start = dataset.scores.indexOf(pipeline.score) + 1;
    const end = dataset.scores.lastIndexOf(pipeline.score) + 1;
    if (start === end) return 'Rank ' + start + ' of ' + dataset.scores.length;
    return 'Ranks ' + start + '–' + end + ' of ' + dataset.scores.length + ' at table precision';
  }

  function describe(pipeline, announce = true) {
    selected = pipeline;
    for (const [entry, button] of buttons) {
      const active = entry === pipeline;
      button.setAttribute('aria-pressed', String(active));
      button.tabIndex = active ? 0 : -1;
    }
    root.querySelectorAll('[data-pgx-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.pgxChoice === pipeline.preference));
    });
    const label = pipeline.preference === 'mae' ? 'Lowest reconstruction MAE' :
      pipeline.preference === 'fid' ? 'Lowest ' + dataset.feature + ' FID' : 'Selected pipeline';
    root.querySelector('.pgx-selection-kind').textContent = label;
    root.querySelector('#pgx-selected-title').textContent = 'Compression f = ' + pipeline.factor;
    root.querySelector('.pgx-description').textContent = pipeline.codebook + ' codebook entries · embedding dimension ' + pipeline.dimension;
    root.querySelector('.pgx-mae-value').textContent = pipeline.mae;
    root.querySelector('.pgx-mae-rank').textContent = 'Rank ' + pipeline.reconstructionRank + ' of ' + dataset.pipelines.length;
    const fid = pipeline.preciseFid || pipeline.fid;
    const rank = generationRank(pipeline);
    root.querySelector('.pgx-fid-value').textContent = fid;
    root.querySelector('.pgx-fid-rank').textContent = rank;
    root.querySelector('.pgx-frd').textContent = pipeline.preciseFrd || pipeline.frd;
    root.querySelector('.pgx-recall').textContent = pipeline.preciseRecall || pipeline.recall;
    samples.select(pipeline, announce);
    if (announce) {
      const score = ' Reconstruction MAE ' + pipeline.mae + ', rank ' + pipeline.reconstructionRank + '.';
      root.querySelector('#pgx-update').textContent = dataset.name + '. ' + label + '. Compression ' + pipeline.factor +
        ', codebook ' + pipeline.codebook + ', dimension ' + pipeline.dimension + '.' + score + ' ' + dataset.feature + ' FID ' + fid + '. ' + rank + '.';
    }
  }

  function header(text, scope) {
    const th = document.createElement('th');
    th.scope = scope;
    th.textContent = text;
    return th;
  }

  function drawMatrix() {
    [...matrix.tBodies].forEach(body => body.remove());
    buttons.clear();
    const {pipelines, scores, feature} = dataset;
    const codebooks = [...new Set(pipelines.map(p => p.codebook))];
    const low = Math.log(scores[0]);
    const span = Math.log(scores.at(-1)) - low;
    for (const codebook of codebooks) {
      const body = matrix.createTBody();
      for (const dimension of ['8', '16', '32']) {
        const row = body.insertRow();
        if (dimension === '8') {
          const group = header(codebook, 'rowgroup');
          group.rowSpan = 3;
          row.append(group);
        }
        row.append(header(dimension, 'row'));
        for (const factor of ['4', '8', '16']) {
          const entry = pipelines.find(p => p.factor === factor && p.codebook === codebook && p.dimension === dimension);
          const cell = row.insertCell();
          if (!entry) {
            cell.className = 'pgx-untrained';
            cell.textContent = '—';
            cell.setAttribute('aria-label', 'Did not converge');
            continue;
          }
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = entry.fid;
          button.setAttribute('aria-controls', 'pgx-selected-pipeline');
          button.dataset.tone = String(Math.min(5, Math.floor(6 * (Math.log(entry.score) - low) / span)));
          if (entry.preference) {
            const marker = document.createElement('i');
            marker.className = 'pgx-key pgx-' + entry.preference;
            marker.setAttribute('aria-hidden', 'true');
            button.append(marker);
          }
          const suffix = entry.preference === 'mae' ? ', lowest reconstruction MAE' : entry.preference === 'fid' ? ', lowest FID' : '';
          button.setAttribute('aria-label', 'Compression ' + factor + ', codebook ' + codebook + ', dimension ' + dimension + ', ' + feature + ' FID ' + entry.fid + suffix);
          button.addEventListener('click', event => {
            describe(entry);
            if (event.detail === 0) return;
            const imageBounds = root.querySelector('#pgx-image-stage').getBoundingClientRect();
            const mastBottom = document.querySelector('.v-nav')?.getBoundingClientRect().bottom || 0;
            if (narrow.matches || imageBounds.bottom < mastBottom + 32 || imageBounds.top > innerHeight - 32) {
              const heading = root.querySelector('#pgx-selected-title');
              heading.focus({preventScroll: true});
              heading.scrollIntoView({block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
            }
          });
          buttons.set(entry, button);
          cell.append(button);
        }
      }
    }
    root.querySelector('#pgx-map-title').textContent = feature + ' FID across ' + pipelines.length + ' pipelines';
    root.querySelector('.pgx-reference').textContent = 'We calculated ' + feature + ' FID using ' + dataset.reference + ' per pipeline.';
    root.querySelector('.pgx-missing-note').hidden = dataset !== datasets.xray;
  }

  function changeDataset(key, announce = true) {
    const old = selected;
    dataset = datasets[key];
    root.querySelectorAll('[data-pgx-modality]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.pgxModality === key));
    });
    drawMatrix();
    const match = old && dataset.pipelines.find(p => old.preference ? p.preference === old.preference :
      p.factor === old.factor && p.codebook === old.codebook && p.dimension === old.dimension);
    describe(match || dataset.pipelines.find(p => p.preference === 'mae'), announce);
  }

  matrix.addEventListener('keydown', event => {
    const steps = {ArrowLeft: [0,-1], ArrowRight: [0,1], ArrowUp: [-1,0], ArrowDown: [1,0]};
    const step = steps[event.key];
    const button = event.target.closest('button');
    if (!step || !button) return;
    event.preventDefault();
    const rows = [...matrix.tBodies].flatMap(body => [...body.rows]);
    const rowIndex = rows.indexOf(button.closest('tr'));
    const cols = row => [...row.cells].filter(cell => cell.tagName === 'TD');
    const col = cols(rows[rowIndex]).indexOf(button.closest('td'));
    let r = rowIndex + step[0], c = col + step[1];
    while (r >= 0 && r < rows.length && c >= 0 && c < 3) {
      const next = cols(rows[r])[c].querySelector('button');
      if (next) { next.focus(); next.click(); return; }
      r += step[0]; c += step[1];
    }
  });
  root.querySelectorAll('[data-pgx-modality]').forEach(button => {
    button.addEventListener('click', () => changeDataset(button.dataset.pgxModality));
  });
  root.querySelectorAll('[data-pgx-choice]').forEach(button => {
    button.addEventListener('click', () => describe(dataset.pipelines.find(p => p.preference === button.dataset.pgxChoice)));
  });
  root.querySelector('.pgx-return').addEventListener('click', () => {
    const point = buttons.get(selected);
    point.focus({preventScroll: true});
    point.scrollIntoView({block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  });
  changeDataset('ct', false);
  root.querySelector('.pgx-tools').hidden = false;
  root.querySelector('.pgx-layout').hidden = false;
})();

(() => {
  const example = document.getElementById('eval-perturbation');
  if (!example) return;
  const kind = example.querySelector('#eval-perturbation-kind');
  const level = example.querySelector('#eval-perturbation-level');
  const play = example.querySelector('#eval-perturbation-play');
  const clean = example.querySelector('#eval-perturbation-clean');
  const changed = example.querySelector('#eval-perturbation-after');
  const response = document.getElementById('eval-metric-response');
  const measurements = JSON.parse(document.getElementById('eval-response-values').textContent);
  const familyControls = response.querySelector('#eval-response-family');
  const familyOptions = familyControls.querySelector('.eval-family-options');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ranksText = ['Clean', 's₁', 's₂', 's₃', 's₄'];
  const families = {
    fid: { label: 'FID', raw: 'FID', meaning: 'Fréchet inception distance compares feature means and covariances. A positive change means the perturbed cohort moved farther from the real reference.' },
    kid: { label: 'KID', raw: 'KID', meaning: 'Kernel inception distance compares feature distributions using a polynomial kernel. A positive change means the perturbed cohort differed more from the reference.' },
    prdc_recall: { label: 'PRDC recall', raw: 'recall', meaning: 'Recall measures how much of the real reference distribution is covered by the cohort. We orient the change so a loss of recall gives a positive response.' },
    wad_div_zero_reference: { label: 'WAD-Div', raw: 'local spread', meaning: 'Zero-reference WAD-Div measures local feature-space spread through nearest-neighbour distances. We measure the absolute change from each replicate’s clean spread.' },
    c2st_absolute_balanced_accuracy_gap: { label: 'C2ST gap', raw: 'accuracy gap', meaning: 'The classifier two-sample test measures the absolute gap between balanced accuracy and chance (0.5). A positive change means the classifier could better distinguish the two cohorts.' },
    global_hu_wasserstein: { label: 'HU Wasserstein', raw: 'HU distance', meaning: 'This Wasserstein distance compares whole-scan intensity distributions. A positive change means the perturbed CT intensities moved farther from the real reference, in Hounsfield units.' }
  };
  const conditions = {
    'xray-blur': {
      clean: 'Frontal chest radiograph',
      title: 'Gaussian blur',
      effect: 'Gaussian smoothing with a standard deviation of',
      explanation: 'We increased the width of the Gaussian smoothing kernel. The fine lung markings soften as its standard deviation increases.'
    },
    'xray-deformation': {
      clean: 'Frontal chest radiograph with a dashed thoracic boundary and a cyan inset marker',
      title: 'Thoracic deformation',
      effect: 'a thoracic deformation of',
      explanation: 'We deformed the anatomy inside the dashed ellipse. Displacement tapers to zero at its boundary. The inset follows the same region at every severity.'
    },
    'ct-intensity': {
      clean: 'Axial lung CT',
      title: 'Intensity shift',
      effect: 'an intensity offset of',
      explanation: 'We added a constant offset to the CT values. Both panels use the same display window of −1,000 to 400 Hounsfield units.'
    },
    'ct-repetition': {
      clean: 'Coronal lung CT with a lower-right inset',
      title: 'Repeated slices',
      effect: 'slice repetition affecting',
      explanation: 'We replaced selected axial slices with their clean predecessors. In this 269-slice scan, cyan ticks mark 13, 27 or 108 replacements as severity increases.'
    },
    'ct-window': {
      clean: 'Axial lower-chest CT slice from the public CT-ORG reference volume',
      title: 'HU window narrowing',
      effect: 'intensities clipped to',
      origin: 'Independent CT-ORG illustration',
      explanation: 'We clipped the attenuation values into progressively narrower windows. The display stays fixed at −1,000 to +1,000 HU, so very dark and very bright structures lose contrast.'
    },
    'xray-noise': {
      clean: 'Lung and mediastinal crop of a frontal NIH chest radiograph',
      title: 'Gaussian noise',
      effect: 'Gaussian noise with a standard deviation of',
      origin: 'Independent NIH ChestX-ray14 illustration',
      explanation: 'We added fine random grain to this native-resolution crop. The noise level is its standard deviation as a fraction of the full grayscale range.'
    },
    'xray-contrast': {
      clean: 'Frontal chest radiograph from the public NIH reference sample',
      title: 'Contrast reduction',
      effect: 'a contrast gain of',
      origin: 'Independent NIH ChestX-ray14 illustration',
      explanation: 'We moved grayscale values toward mid-gray (0.5). Lower gains make the lungs and bones look more alike in brightness.'
    },
    'xray-checkerboard': {
      clean: 'Central crop of a frontal NIH chest radiograph',
      title: 'Local checkerboard',
      effect: 'a central checkerboard with intensity amplitude',
      origin: 'Independent NIH ChestX-ray14 illustration',
      explanation: 'We alternately brightened and darkened 16 × 16-pixel blocks inside the central quarter of each image axis. The larger crop shows the surrounding anatomy.'
    }
  };
  let timer = null;
  let activeKind = '';
  let activeFamily = 'fid';
  let activeMetric = null;
  let shownRank = 2;
  let metricRows = [];
  const plot = response.querySelector('svg');
  const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });

  function formatValue(value, signed = false) {
    if (value === null || value === undefined) return 'Unavailable';
    if (value === 0) return '0';
    const magnitude = Math.abs(value);
    const digits = magnitude < 0.0001 || magnitude >= 1000000
      ? magnitude.toExponential(2).replace('e-', 'e−').replace('e+', 'e')
      : number.format(magnitude);
    return (value < 0 ? '−' : signed ? '+' : '') + digits;
  }

  function decision(point, rank) {
    if (rank === 0) return 'Clean reference';
    if (point.detected === true) return 'Detected';
    if (point.detected === false) return 'Not detected';
    return 'Unreported';
  }

  function showDecision(cell, point, rank) {
    cell.dataset.detected = rank === 0 ? 'reference' : String(point.detected ?? 'unreported');
    const label = document.createElement('span');
    label.className = 'eval-decision-label';
    label.textContent = decision(point, rank);
    cell.replaceChildren(label);
  }

  function svgNode(tag, attributes, label) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    plot.append(node);
    return node;
  }

  function drawResponse(metric, rank, settings) {
    const measured = metric.points.map((point, index) => ({...point, index})).filter(point => Number.isFinite(point.median));
    const limits = measured.flatMap(point => [point.median, point.low, point.high]).filter(Number.isFinite);
    if (Number.isFinite(metric.threshold)) limits.push(metric.threshold);
    const low = Math.min(0, ...limits);
    const high = Math.max(0, ...limits);
    const padding = (high - low || 1) * .09;
    const yMin = low < 0 ? low - padding : 0;
    const yMax = high + padding;
    const x = index => 54 + index * 75;
    const y = value => 85 - 73 * (value - yMin) / (yMax - yMin);
    plot.replaceChildren();
    svgNode('title', {}, metric.name + ', ' + metric.feature + '. Median paired change by severity rank. Selected ' + (rank ? 'severity ' + rank : 'clean reference') + '.');
    const tickValues = [0];
    if (low < 0 && Math.abs(y(low) - y(0)) > 16) tickValues.unshift(low);
    if (high > 0 && Math.abs(y(high) - y(0)) > 16) tickValues.push(high);
    for (const tick of tickValues) {
      svgNode('line', {x1:51, x2:354, y1:y(tick), y2:y(tick), class:tick === 0 ? 'eval-response-zero' : 'eval-response-grid'});
      svgNode('text', {x:46, y:y(tick) + 3, 'text-anchor':'end', class:'eval-response-tick'}, formatValue(tick));
    }
    if (measured.length && measured.every(point => Number.isFinite(point.low) && Number.isFinite(point.high))) {
      const top = measured.map(point => x(point.index) + ',' + y(point.high));
      const bottom = measured.slice().reverse().map(point => x(point.index) + ',' + y(point.low));
      svgNode('polygon', {points:top.concat(bottom).join(' '), class:'eval-response-band'});
    }
    if (Number.isFinite(metric.threshold)) {
      svgNode('line', {x1:51, x2:354, y1:y(metric.threshold), y2:y(metric.threshold), class:'eval-response-threshold'});
    }
    svgNode('line', {x1:x(rank), x2:x(rank), y1:7, y2:86, class:'eval-response-position'});
    svgNode('polyline', {points:measured.map(point => x(point.index) + ',' + y(point.median)).join(' '), class:'eval-response-line'});
    for (const point of measured) {
      if (point.index === rank) svgNode('circle', {cx:x(point.index), cy:y(point.median), r:7, class:'eval-response-halo'});
      const marker = svgNode('circle', {cx:x(point.index), cy:y(point.median), r:point.index === rank ? 3.8 : 2.8, class:'eval-response-dot'});
      const tooltip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      tooltip.textContent = settings[point.index] + '. Median change ' + formatValue(point.median, true) + '. ' + decision(point, point.index) + '.';
      marker.append(tooltip);
    }
    for (const [index, label] of ['Clean','s₁','s₂','s₃','s₄'].entries()) {
      svgNode('text', {x:x(index), y:103, 'text-anchor':'middle', class:'eval-response-tick' + (index === rank ? ' eval-response-active-rank' : '')}, label);
    }
  }

  function listMeasurements(metric, settings, selectedRank) {
    const body = response.querySelector('#eval-response-all');
    body.replaceChildren();
    for (const [rank, point] of metric.points.entries()) {
      const row = body.insertRow();
      if (rank === selectedRank) row.setAttribute('aria-current', 'true');
      const setting = document.createElement('th');
      setting.scope = 'row';
      setting.textContent = settings[rank];
      row.append(setting);
      const value = row.insertCell();
      value.textContent = formatValue(point.median, true);
      if (rank && Number.isFinite(point.low) && Number.isFinite(point.high)) {
        const bounds = document.createElement('span');
        bounds.textContent = '[' + formatValue(point.low, true) + ', ' + formatValue(point.high, true) + ']';
        value.append(bounds);
      }
      showDecision(row.insertCell(), point, rank);
    }
  }

  function selectFamily(family) {
    const condition = measurements[kind.value];
    const matches = condition.metrics.filter(metric => metric.family === family);
    activeFamily = family;
    activeMetric = matches.find(metric => metric.extractor === activeMetric?.extractor) || matches[0];
    for (const input of familyOptions.querySelectorAll('input')) input.checked = input.value === family;
    const body = response.querySelector('tbody');
    body.replaceChildren();
    metricRows = matches.map(metric => {
      const row = body.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      row.append(heading);
      const choice = document.createElement(matches.length > 1 ? 'button' : 'span');
      const label = document.createElement('strong');
      label.textContent = metric.feature;
      choice.append(label);
      heading.append(choice);
      if (matches.length > 1) {
        choice.type = 'button';
        choice.className = 'eval-response-choice';
        choice.setAttribute('aria-controls', 'eval-response-profile');
        choice.setAttribute('aria-label', 'Trace ' + metric.name + ' in ' + metric.feature + ' features');
        choice.addEventListener('click', () => {
          pause();
          activeMetric = metric;
          example.querySelector('#eval-perturbation-status').textContent = showResponse(shownRank);
        });
      } else {
        choice.className = 'eval-response-static-label';
        choice.dataset.current = 'true';
      }
      return { choice, metric, value: row.insertCell(), status: row.insertCell() };
    });
  }

  function configureFamilies() {
    const enabled = new Set(measurements[kind.value].metrics.map(metric => metric.family));
    familyOptions.replaceChildren();
    for (const [family, description] of Object.entries(families)) {
      if (!enabled.has(family)) continue;
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'eval-response-family';
      input.value = family;
      input.setAttribute('aria-controls', 'eval-response-table eval-response-profile');
      const caption = document.createElement('span');
      caption.textContent = description.label;
      label.append(input, caption);
      familyOptions.append(label);
    }
    selectFamily(enabled.has(activeFamily) ? activeFamily : 'fid');
    familyControls.hidden = false;
  }

  function rawReading(family, metric, point, rank, setting) {
    const name = families[family].raw;
    const baseline = formatValue(metric.points[0].raw);
    const value = formatValue(point.raw);
    if (!rank) return 'Median raw ' + name + ' in the clean cohort was ' + baseline + '.';
    if (value === baseline) return 'Median raw ' + name + ' was ' + value + ' at clean and at ' + setting + ' to the precision shown.';
    const direction = point.raw > metric.points[0].raw ? 'rose' : 'fell';
    return 'Median raw ' + name + ' ' + direction + ' from ' + baseline + ' in the clean cohort to ' + value + ' at ' + setting + '.';
  }

  function showResponse(rank) {
    const condition = measurements[kind.value];
    const metric = activeMetric;
    const point = metric.points[rank];
    const setting = condition.settings[rank];
    const unit = kind.value.startsWith('ct-') ? 'CT volumes' : 'radiographs';
    response.querySelector('#eval-response-scope').textContent = conditions[kind.value].title + ' · ' + setting;
    response.querySelector('#eval-response-sampling').textContent = metric.replicates + ' paired replicates, ' + metric.n.toLocaleString('en') + ' ' + unit + ' per cohort.';
    for (const row of metricRows) {
      const current = row.metric.points[rank];
      row.value.textContent = formatValue(current.median, true);
      showDecision(row.status, current, rank);
      if (row.choice.tagName === 'BUTTON') row.choice.setAttribute('aria-pressed', String(row.metric === metric));
    }
    response.querySelector('#eval-response-metric').textContent = metric.name + ' · ' + metric.feature;
    const interval = response.querySelector('#eval-response-interval');
    interval.textContent = rank === 0 ? 'The clean condition is its own baseline. Its paired change is zero.' :
      Number.isFinite(point.low) && Number.isFinite(point.high) ? '95% bootstrap interval ' + formatValue(point.low, true) + ' to ' + formatValue(point.high, true) + '.' : 'A numerical interval is unavailable for this severity.';
    response.querySelector('#eval-response-reference').textContent = families[activeFamily].meaning;
    response.querySelector('#eval-response-raw').textContent = rawReading(activeFamily, metric, point, rank, setting);
    response.querySelector('#eval-response-noise').textContent = Number.isFinite(metric.threshold) ? 'Clean-variation threshold ' + formatValue(metric.threshold) + '.' : '';
    drawResponse(metric, rank, condition.settings);
    listMeasurements(metric, condition.settings, rank);
    return metric.name + ', ' + metric.feature + '. Median paired change ' + formatValue(point.median, true) + '. ' + decision(point, rank) + '.';
  }

  function configureImage() {
    const condition = measurements[kind.value];
    const ranks = condition.frameRanks;
    const closest = ranks.reduce((best, rank) => Math.abs(rank - shownRank) < Math.abs(best - shownRank) ? rank : best);
    level.max = String(ranks.length - 1);
    level.value = String(ranks.indexOf(closest));
    const marks = example.querySelector('.eval-levels');
    marks.replaceChildren(...ranks.map(rank => {
      const label = document.createElement('span');
      label.textContent = ranksText[rank];
      return label;
    }));
    const origin = example.querySelector('#eval-perturbation-origin');
    const details = conditions[kind.value];
    const independent = Boolean(details.origin);
    origin.href = independent ? 'assets/perturbations/illustration-sources.json' : 'https://arxiv.org/html/2611.38239v1#S2.F7';
    origin.textContent = independent ? details.origin : 'Image from our benchmark · Figure S7';
    example.querySelector('#eval-perturbation-cohort').textContent = kind.value === 'ct-window' ? 'We measured the response in LUNA16.' : independent ? 'We measured the response in our NIH benchmark cohorts.' : '';
    activeKind = kind.value;
    configureFamilies();
  }

  function showLevel(announce = true) {
    if (activeKind !== kind.value) configureImage();
    const condition = conditions[kind.value];
    const data = measurements[kind.value];
    const rank = data.frameRanks[level.valueAsNumber];
    shownRank = rank;
    const setting = data.settings[rank];
    const root = 'assets/perturbations/' + kind.value + '-';
    const cleanSource = root + '0.webp';
    if (clean.getAttribute('src') !== cleanSource) clean.src = cleanSource;
    changed.src = root + rank + '.webp';
    clean.alt = condition.clean + ' before perturbation.';
    const units = kind.value === 'ct-repetition' ? ' of slices' : '';
    changed.alt = rank === 0 ? clean.alt : condition.clean + ' after ' + condition.effect + ' ' + setting + units + '.';
    const label = rank === 0 ? 'Clean · ' + setting : 's' + rank + ' · ' + setting;
    const spoken = rank === 0 ? 'Clean image, ' + setting : 'Severity ' + rank + ', ' + setting;
    example.querySelector('#eval-perturbation-reading').value = label;
    example.querySelector('#eval-perturbation-caption').textContent = condition.title + ' · ' + setting;
    example.querySelector('#eval-perturbation-explanation').textContent = condition.explanation;
    level.setAttribute('aria-valuetext', spoken);
    const responseSummary = showResponse(rank);
    if (announce) example.querySelector('#eval-perturbation-status').textContent = condition.title + '. ' + spoken + '. ' + responseSummary;
  }

  function setPlayback(active) {
    play.setAttribute('aria-pressed', String(active));
    play.querySelector('span').textContent = active ? 'Pause' : 'Play levels';
    play.querySelector('i').className = active ? 'bi bi-pause-fill' : 'bi bi-play-fill';
  }

  function pause() {
    window.clearInterval(timer);
    timer = null;
    setPlayback(false);
  }

  play.addEventListener('click', () => {
    if (timer !== null) {
      pause();
      return;
    }
    level.value = '0';
    showLevel(false);
    setPlayback(true);
    timer = window.setInterval(() => {
      level.value = String(level.valueAsNumber + 1);
      showLevel(false);
      if (level.valueAsNumber === Number(level.max)) {
        pause();
        example.querySelector('#eval-perturbation-status').textContent = 'Reached the highest illustrated severity.';
      }
    }, 1600);
  });
  familyOptions.addEventListener('change', event => {
    if (event.target.name !== 'eval-response-family') return;
    pause();
    selectFamily(event.target.value);
    example.querySelector('#eval-perturbation-status').textContent = showResponse(shownRank);
  });
  kind.addEventListener('change', () => { pause(); showLevel(); });
  level.addEventListener('input', () => { pause(); showLevel(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) pause();
    }).observe(example);
  }
  function applyMotionPreference() {
    pause();
    play.hidden = reducedMotion.matches;
  }
  reducedMotion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
  showLevel(false);
  example.querySelector('.eval-method-controls').hidden = false;
})();

(() => {
  const panel = document.getElementById("ldb-detection");
  if (!panel) return;

  const controls = panel.querySelector(".ldb-controls");
  const modalityInputs = controls.querySelectorAll('[name="ldb-modality"]');
  const family = controls.querySelector("#ldb-family");
  const tables = new Map(
    Array.from(panel.querySelectorAll(".ldb-source-table"), table => [table.dataset.modality, table])
  );
  const strip = panel.querySelector(".ldb-strip");
  const output = id => document.getElementById("ldb-" + id);

  function update(announce) {
    const modality = controls.querySelector("input:checked").value;
    const table = tables.get(modality);
    const row = table.querySelector('[data-family="' + family.value + '"]');
    const counts = Array.from(row.querySelectorAll("td"), cell => Number(cell.textContent));
    const [neither, firstOnly, firstEarlier, same, secondEarlier, secondOnly] = counts;
    const only = firstOnly + secondOnly;
    const earlier = firstEarlier + secondEarlier;
    const agreed = neither + same;
    const changed = only + earlier;
    const total = changed + agreed;
    const percentage = (100 * changed / total).toFixed(1).replace(/\.0$/, "") + "%";

    output("percent").textContent = percentage;
    output("fraction").querySelector("b").textContent = changed + " of " + total;
    output("only-count").textContent = only;
    output("earlier-count").textContent = earlier;
    output("agree-count").textContent = agreed;
    strip.querySelector(".ldb-only").style.flexGrow = only;
    strip.querySelector(".ldb-earlier").style.flexGrow = earlier;
    strip.querySelector(".ldb-agree").style.flexGrow = agreed;
    panel.querySelector("[data-first-name]").textContent = table.dataset.first;
    panel.querySelector("[data-second-name]").textContent = table.dataset.second;
    output("first-only").textContent = firstOnly;
    output("second-only").textContent = secondOnly;
    output("first-earlier").textContent = firstEarlier;
    output("second-earlier").textContent = secondEarlier;
    output("same-count").textContent = same;
    output("same-unit").textContent = same === 1 ? "comparison" : "comparisons";
    output("neither-count").textContent = neither;
    output("setting").textContent = row.dataset.setting;
    if (announce) {
      const modalityLabel = controls.querySelector("input:checked + span").textContent;
      const familyLabel = family.selectedOptions[0].textContent;
      output("announce").textContent = modalityLabel + ", " + familyLabel + ". Changing the feature extractor changed " + changed + " of " + total + " comparisons, " + percentage + ".";
    }
  }

  for (const input of modalityInputs) input.addEventListener("change", () => update(true));
  family.addEventListener("change", () => update(true));
  update(false);
  controls.hidden = false;
})();
