(() => {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  function shape(name, attributes, content) {
    const node = document.createElementNS(svgNamespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function startImageExplorer(cohort) {
    if (!cohort || !Array.isArray(cohort.images) || cohort.images.length < 6) return;
    const images = cohort.images;
    const maxK = images.length - 1;
    const neighbours = images.map((source, sourceIndex) => images.flatMap((target, index) => {
      if (index === sourceIndex) return [];
      const squared = source.features.reduce((sum, value, feature) => sum + (value - target.features[feature]) ** 2, 0);
      return [{index, distance: Math.sqrt(squared)}];
    }).sort((a, b) => a.distance - b.distance || a.index - b.index).slice(0, maxK));
    const farthest = Math.max(...neighbours.map(row => row[maxK - 1].distance));
    const roughBin = (farthest || 1) / 10;
    const magnitude = 10 ** Math.floor(Math.log10(roughBin));
    const binWidth = magnitude * Math.ceil(2 * roughBin / magnitude) / 2;
    const binCount = Math.max(1, Math.ceil((farthest || 1) / binWidth));
    const limit = binCount * binWidth;
    const binOf = distance => Math.min(binCount - 1, Math.floor(distance / binWidth));
    const binsAtMaximum = Array(binCount).fill(0);
    for (const row of neighbours) {
      for (const pair of row) binsAtMaximum[binOf(pair.distance)]++;
    }
    const largestBin = Math.max(...binsAtMaximum);
    const roughTick = largestBin / 5;
    const tickMagnitude = 10 ** Math.floor(Math.log10(roughTick));
    const tickMultiple = [1, 2, 5, 10].find(value => value * tickMagnitude >= roughTick);
    const poolTick = Math.max(1, tickMultiple * tickMagnitude);
    const poolAxis = poolTick * Math.ceil(largestBin / poolTick);
    const format = value => Number(value.toPrecision(4)).toString();
    const binLabel = index => `${format(index * binWidth)}–${format((index + 1) * binWidth)}`;
    const controls = document.querySelectorAll('[data-wad-image], [data-wad-count]');
    const list = document.querySelector('#wad-neighbours');
    const rankSelect = document.querySelector('#wad-trace-rank');
    const previous = document.querySelector('#wad-previous');
    const next = document.querySelector('#wad-next');
    const rug = document.querySelector('#wad-image-rug');
    const histogram = document.querySelector('#wad-image-histogram');
    const scopeFields = document.querySelectorAll('[name="wad-scope"]');
    const playBuild = document.querySelector('#wad-build');
    const stepBuild = document.querySelector('#wad-step');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let buildCount = 0, buildTimer = null;
    let sourceIndex = 0, k = 3, rank = 1, scope = 'all';
    let resizeFrame;

    const node = (tag, name, value) => {
      const el = document.createElement(tag);
      if (name) el.className = name;
      if (value !== undefined) el.textContent = value;
      return el;
    };
    function imageTag(item) {
      const img = node('img');
      img.src = item.src;
      img.alt = '';
      img.width = 160;
      img.height = 160;
      return img;
    }
    function renderNeighbours() {
      const source = images[sourceIndex];
      const anchor = document.querySelector('#wad-anchor');
      const anchorFrame = node('span', 'wad-image-frame');
      anchorFrame.append(imageTag(source));
      anchor.replaceChildren(anchorFrame, node('figcaption', '', source.label));
      const entries = neighbours[sourceIndex].slice(0, k);
      list.replaceChildren(...entries.map((pair, i) => {
        const image = images[pair.index];
        const button = node('button', 'wad-portrait');
        button.type = 'button';
        button.dataset.rank = String(i + 1);
        button.setAttribute('aria-controls', 'wad-image-rug wad-image-histogram');
        button.setAttribute('aria-label', `Trace neighbour ${i + 1}, ${image.label}, distance ${format(pair.distance)}`);
        const frame = node('span', 'wad-image-frame');
        frame.append(imageTag(image), node('span', 'wad-rank-tag', i + 1));
        button.append(frame, node('span', 'wad-image-name', image.label), node('span', 'wad-image-distance', format(pair.distance)));
        const item = node('li');
        item.append(button);
        return item;
      }));
      document.querySelector('#wad-film-body').style.setProperty('--wad-visible', Math.min(5, k));
      rankSelect.replaceChildren(...entries.map((pair, i) => new Option(`${i + 1} · ${images[pair.index].label}`, String(i + 1))));
    }

    function renderRug(animate) {
      const width = Math.max(250, Math.round(rug.getBoundingClientRect().width));
      const pad = 14, span = width - 2 * pad;
      const entries = neighbours[sourceIndex].slice(0, k);
      const lanes = [];
      const spots = entries.map((pair, i) => {
        const x = pad + span * pair.distance / limit;
        let lane = lanes.findIndex(previous => x - previous >= 28);
        if (lane < 0) lane = lanes.length;
        lanes[lane] = x;
        return {x, lane, number: i + 1};
      });
      const baseline = 30 + 18 * (lanes.length - 1);
      rug.setAttribute('viewBox', `0 0 ${width} ${baseline + 22}`);
      rug.style.height = `${baseline + 22}px`;
      rug.setAttribute('aria-label', `Distances from ${images[sourceIndex].label} on a fixed axis from 0 to ${format(limit)}. ${entries.map((pair, i) => `Neighbour ${i + 1}: ${format(pair.distance)}`).join('. ')}.`);
      const marks = [shape('line', {x1: pad, y1: baseline, x2: width - pad, y2: baseline, class: 'wad-axis-rule'})];
      for (let i = 0; i <= binCount; i++) {
        const x = pad + span * i / binCount;
        marks.push(shape('line', {x1: x, y1: baseline, x2: x, y2: baseline + 4, class: 'wad-axis-rule'}));
        if (i === 0 || i === binCount || (i % (width < 440 ? 4 : 2) === 0 && i < binCount - 1)) {
          marks.push(shape('text', {x, y: baseline + 18, 'text-anchor': i === 0 ? 'start' : i === binCount ? 'end' : 'middle', class: 'wad-axis-text'}, format(binWidth * i)));
        }
      }
      for (const spot of spots) {
        const y = baseline - 16 - 18 * spot.lane;
        const active = spot.number === rank;
        const mark = shape('g', {class: `wad-rug-mark${active ? ' wad-active' : ''}${active && animate ? ' wad-tracing' : ''}`});
        mark.append(shape('line', {x1: spot.x, y1: y + 5, x2: spot.x, y2: baseline, pathLength: 1}), shape('circle', {cx: spot.x, cy: y, r: active ? 9 : 8}), shape('text', {x: spot.x, y: y + 3.7, 'text-anchor':'middle'}, spot.number));
        marks.push(mark);
      }
      rug.replaceChildren(...marks);
    }

    function drawConnector(animate) {
      const overlay = document.querySelector('#wad-connect');
      const tile = list.querySelector('[aria-pressed="true"] .wad-image-frame').getBoundingClientRect();
      const rail = list.getBoundingClientRect();
      const isHidden = window.matchMedia('(max-width: 760px)').matches || tile.right <= rail.left || tile.left >= rail.right;
      overlay.toggleAttribute('hidden', isHidden);
      if (isHidden) return;
      const frame = document.querySelector('.wad-film').getBoundingClientRect();
      const dot = rug.querySelector('.wad-active circle').getBoundingClientRect();
      const x1 = tile.left + tile.width / 2 - frame.left;
      const y1 = document.querySelector('#wad-film-body').getBoundingClientRect().bottom - frame.top;
      const x2 = dot.left + dot.width / 2 - frame.left, y2 = dot.top - frame.top;
      const bend = Math.max(8, (y2 - y1) * .65);
      overlay.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
      const wire = shape('path', {d:`M${x1} ${y1} C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`, pathLength:1, class:animate ? 'wad-flowing' : ''});
      overlay.replaceChildren(wire);
    }

    function drawHistogram(bins, animate) {
      const width = Math.max(250, Math.round(histogram.getBoundingClientRect().width));
      const height = width < 410 ? 210 : 225;
      const left = 28, right = width - 10, top = 23, bottom = height - 44;
      const slot = (right - left) / binCount;
      const tick = scope === 'all' ? poolTick : Math.max(1, Math.ceil(maxK / 4));
      const ymax = scope === 'all' ? poolAxis : tick * Math.ceil(maxK / tick);
      const y = count => bottom - count / ymax * (bottom - top);
      const elements = [shape('title', {id:'wad-hist-desc'}, 'Each bar counts directed neighbour distances in a fixed interval. The selected image and the traced pair are highlighted. Exact counts follow the chart.'), shape('text',{x:left,y:12,class:'wad-axis-text'}, 'Count')];
      for (let count = 0; count <= ymax; count += tick) {
        elements.push(shape('line',{x1:left,y1:y(count),x2:right,y2:y(count),class:'wad-hist-grid'}));
        elements.push(shape('text',{x:left-7,y:y(count)+4,'text-anchor':'end',class:'wad-axis-text'},count));
      }
      for (const [index, bin] of bins.entries()) {
        const x = left + slot * index;
        const group = shape('g', {'data-bin':index});
        group.append(shape('title',{},`${binLabel(index)} feature distance, ${bin.total} distances, ${bin.selected} from ${images[sourceIndex].label}.`));
        if (bin.traced) group.append(shape('rect',{x:x+.8,y:top,width:slot-1.6,height:bottom-top,rx:2,class:'wad-bin-guide'}));
        const w = Math.max(3,slot*.72), barX = x + (slot - w) / 2;
        let offset = 0;
        for (const [count, name] of [[bin.total-bin.selected-bin.added,'other'],[bin.added,'added'],[bin.selected-bin.traced,'selected'],[bin.traced,'traced']]) {
          if (!count) continue;
          group.append(shape('rect',{x:barX,y:y(offset+count),width:w,height:y(offset)-y(offset+count),class:`wad-bar-${name}${animate && (name === 'traced' || name === 'added') ? ' wad-bin-arrival' : ''}`}));
          offset += count;
        }
        if (bin.total) group.append(shape('text',{x:x+slot/2,y:y(bin.total)-5,'text-anchor':'middle',class:'wad-bin-count'},bin.total));
        if (bin.traced) {
          group.append(shape('path',{d:`M ${x+slot/2-4} ${top-7} h 8 l -4 5 z`,class:'wad-bin-pointer'}));
        }
        elements.push(group);
      }
      for (let i = 0; i <= binCount; i++) {
        const x = left + slot * i;
        elements.push(shape('line',{x1:x,x2:x,y1:bottom,y2:bottom+4,class:'wad-axis-rule'}));
        if (i === 0 || i === binCount || (i % (width < 410 ? 3 : 2) === 0 && i < binCount - 1)) {
          elements.push(shape('text',{x,y:bottom+17,'text-anchor':i === 0 ? 'start' : i === binCount ? 'end' : 'middle',class:'wad-axis-text'},format(i*binWidth)));
        }
      }
      elements.push(shape('text',{x:(right+left)/2,y:height-4,'text-anchor':'middle',class:'wad-axis-text'},'Euclidean feature distance'));
      histogram.setAttribute('viewBox',`0 0 ${width} ${height}`);
      histogram.style.height = `${height}px`;
      histogram.replaceChildren(...elements);
    }

    function revealTile(tile) {
      const rail = list.getBoundingClientRect();
      const box = tile.getBoundingClientRect();
      if (box.left < rail.left + 2) list.scrollLeft -= rail.left + 2 - box.left;
      if (box.right > rail.right - 2) list.scrollLeft += box.right - rail.right + 2;
    }

    function renderSelection(animate = false) {
      list.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.rank) === rank)));
      rankSelect.value = String(rank);
      document.querySelector('#wad-rank-nav').hidden = k === 1;
      document.querySelector('#wad-rank-position').textContent = `${rank} / ${k}`;
      previous.disabled = rank === 1;
      next.disabled = rank === k;
      revealTile(list.querySelector(`[data-rank="${rank}"]`));
      const pair = neighbours[sourceIndex][rank - 1];
      const traced = binOf(pair.distance);
      const source = images[sourceIndex], target = images[pair.index];
      const bins = Array.from({length:binCount}, () => ({total:0, selected:0, traced:0, added:0}));
      const includedCount = scope === 'one' ? 1 : buildCount || images.length;
      const lastIndex = (sourceIndex + includedCount - 1) % images.length;
      let distanceSum = 0;
      for (let i = 0; i < includedCount; i++) {
        const imageIndex = (sourceIndex + i) % images.length;
        for (const item of neighbours[imageIndex].slice(0,k)) {
          const bin = bins[binOf(item.distance)];
          bin.total++;
          if (buildCount > 1 && imageIndex === lastIndex) bin.added++;
          distanceSum += item.distance;
        }
      }
      neighbours[sourceIndex].slice(0,k).forEach(item => bins[binOf(item.distance)].selected++);
      bins[traced].traced = 1;
      const total = includedCount * k;
      for (const [id, item] of [['anchor',source],['neighbour',target]]) {
        document.querySelector(`#wad-pair-${id}`).src = item.src;
        document.querySelector(`#wad-pair-${id}-label`).textContent = item.label;
      }
      document.querySelector('#wad-pair-distance').textContent = format(pair.distance);
      document.querySelector('#wad-bin-readout').textContent = `This pair adds one count to the ${binLabel(traced)} bin.`;
      document.querySelector('#wad-pool-count').textContent = `${total} ${total === 1 ? 'distance' : 'distances'}`;
      const noun = k === 1 ? 'neighbour' : 'neighbours';
      document.querySelector('#wad-pool-equation').textContent = `${includedCount} ${includedCount === 1 ? 'image' : 'images'} × ${k} ${noun} = ${total} directed ${total === 1 ? 'distance' : 'distances'}.`;
      const meanDistance = format(distanceSum / total);
      const inProgress = buildCount > 0 && buildCount < images.length;
      let score = `WAD-Div to the zero reference is the mean distance, ${meanDistance}.`;
      if (scope === 'one') score = `Mean distance for ${source.label} is ${meanDistance}.`;
      if (inProgress) score = `Mean of the distances added so far is ${meanDistance}.`;
      document.querySelector('#wad-pool-score').textContent = score;
      updateBuildControls(inProgress, lastIndex, total);
      document.querySelector('#wad-pool-report').textContent = `${source.label}, ${k} ${noun}. ${total} ${total === 1 ? 'distance' : 'distances'} shown. Neighbour ${rank}, ${target.label}, distance ${format(pair.distance)}, bin ${binLabel(traced)}.`;
      document.querySelector('.wad-key-others').hidden = scope === 'one' || buildCount === 1;
      document.querySelector('.wad-key-added').hidden = buildCount < 2;
      document.querySelector('#wad-bins-table').replaceChildren(...bins.map((bin, i) => {
        const row = node('tr',bin.traced ? 'wad-tabled-trace' : '');
        const label = node('th','',binLabel(i));
        label.scope = 'row';
        row.append(label,node('td','',bin.selected),node('td','',bin.total-bin.selected),node('td','',bin.total));
        return row;
      }));
      renderRug(animate);
      drawConnector(animate);
      drawHistogram(bins,animate);
    }

    function stopTimer() {
      if (buildTimer !== null) window.clearInterval(buildTimer);
      buildTimer = null;
    }
    function resetBuild() {
      stopTimer();
      buildCount = 0;
    }
    function updateBuildControls(inProgress, lastIndex, total) {
      scopeFields.forEach(input => { input.checked = !inProgress && input.value === scope; });
      if (buildTimer !== null) playBuild.textContent = 'Pause build';
      else if (inProgress) playBuild.textContent = motion.matches ? 'Restart build' : 'Resume build';
      else playBuild.textContent = buildCount === images.length ? 'Replay build' : 'Build histogram';
      stepBuild.textContent = inProgress ? 'Next image' : 'Step through';
      const thumbnail = document.querySelector('#wad-build-image');
      thumbnail.hidden = buildCount === 0;
      const status = document.querySelector('#wad-build-status');
      const detail = document.querySelector('#wad-build-detail');
      if (buildCount === 0) {
        status.textContent = '';
        detail.textContent = 'Add each image’s distances in turn. Neighbours are measured against the full dataset.';
      } else {
        thumbnail.src = images[lastIndex].src;
        const message = `${buildCount} of ${images.length} images · ${total} of ${images.length * k} distances`;
        if (status.textContent !== message) status.textContent = message;
        detail.textContent = `${images[lastIndex].label} added ${k} ${k === 1 ? 'distance' : 'distances'}.`;
      }
    }
    function advanceBuild() {
      scope = 'all';
      buildCount = buildCount % images.length + 1;
      if (buildCount === images.length) stopTimer();
      renderSelection(true);
    }
    playBuild.addEventListener('click', () => {
      if (buildTimer !== null) {
        stopTimer();
        renderSelection();
        return;
      }
      if (motion.matches) {
        buildCount = 0;
        advanceBuild();
        return;
      }
      buildTimer = window.setInterval(advanceBuild, 950);
      if (buildCount === 0 || buildCount === images.length) advanceBuild();
      else renderSelection();
    });
    stepBuild.addEventListener('click', () => { stopTimer(); advanceBuild(); });
    function pauseBuild() {
      if (buildTimer === null) return;
      stopTimer();
      renderSelection();
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) pauseBuild(); });
    motion.addEventListener('change', event => { if (event.matches) pauseBuild(); });
    window.addEventListener('pagehide', stopTimer);

    for (const select of controls) {
      const isImage = select.hasAttribute('data-wad-image');
      const options = isImage ? images.map((image, i) => new Option(image.label,String(i))) : Array.from({length:maxK}, (_,i) => new Option(String(i + 1),String(i + 1)));
      select.replaceChildren(...options);
      select.value = String(isImage ? sourceIndex : k);
      select.addEventListener('change', () => {
        resetBuild();
        if (isImage) { sourceIndex = Number(select.value); rank = 1; }
        else { const next = Number(select.value); rank = next > k ? next : Math.min(rank,next); k = next; }
        controls.forEach(control => { control.value = String(control.hasAttribute('data-wad-image') ? sourceIndex : k); });
        renderNeighbours();
        renderSelection(true);
      });
    }
    list.addEventListener('click', event => {
      const button = event.target.closest('button[data-rank]');
      if (!button) return;
      resetBuild();
      rank = Number(button.dataset.rank);
      renderSelection(true);
    });
    previous.addEventListener('click', () => { resetBuild(); rank--; renderSelection(true); });
    next.addEventListener('click', () => { resetBuild(); rank++; renderSelection(true); });
    list.addEventListener('focusin', event => {
      const tile = event.target.closest('button[data-rank]');
      if (!tile) return;
      if (tile.matches(':focus-visible') && rank !== Number(tile.dataset.rank)) {
        resetBuild();
        rank = Number(tile.dataset.rank);
        renderSelection(true);
      } else {
        revealTile(tile);
      }
    });
    list.addEventListener('scroll', () => drawConnector(false), {passive:true});
    list.addEventListener('keydown', event => {
      const focusedRank = Number(event.target.closest('button[data-rank]')?.dataset.rank) || rank;
      const movement = {ArrowLeft: focusedRank - 1, ArrowRight: focusedRank + 1, Home: 1, End: k};
      if (!(event.key in movement)) return;
      event.preventDefault();
      resetBuild();
      rank = Math.max(1, Math.min(k, movement[event.key]));
      renderSelection(true);
      list.querySelector(`[data-rank="${rank}"]`).focus({preventScroll:true});
    });
    rankSelect.addEventListener('change', () => { resetBuild(); rank = Number(rankSelect.value); renderSelection(true); });
    scopeFields.forEach(input => input.addEventListener('click', () => { resetBuild(); scope = input.value; renderSelection(true); }));
    document.querySelectorAll('[data-wad-interactive]').forEach(el => { el.hidden = false; });
    document.querySelector('#wad-pool-live').hidden = false;
    document.querySelector('#wad-pool-default').hidden = true;
    renderNeighbours();
    renderSelection();
    const initialWidths = new WeakMap();
    const observer = new ResizeObserver(entries => {
      let changed = false;
      for (const entry of entries) {
        const width = Math.round(entry.contentRect.width);
        if (initialWidths.get(entry.target) !== width) { initialWidths.set(entry.target,width); changed = true; }
      }
      if (!changed) return;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => renderSelection());
    });
    observer.observe(rug);
    observer.observe(histogram);
  }
  startImageExplorer(window.wadImageCohort);

  const count = 24;
  const positions = Array.from({length: count}, (_, i) => {
    const position = (i * 7 + 7) % count;
    const col = position % 6;
    const row = Math.floor(position / 6);
    return {x: .11 + .3 * col + .035 * Math.sin(i * 1.4), y: .11 + .234 * row + .044 * Math.cos(i * 3.6)};
  });
  const uniqueInput = document.querySelector('#wad-unique');
  const kInput = document.querySelector('#wad-k');
  const refInput = document.querySelector('#wad-baseline');

  function neighbourDistances(samples, k) {
    return samples.flatMap((sample, i) => samples.filter((_, j) => j !== i)
      .map(other => Math.hypot(other.x - sample.x, other.y - sample.y))
      .sort((a, b) => a - b).slice(0, k)).sort((a, b) => a - b);
  }

  function drawCloud(multiplicities) {
    const cloud = document.querySelector('#wad-cloud');
    const elements = [shape('rect', {x: 12, y: 7, width: 334, height: 157, rx: 4, class: 'wad-cloud-field'})];
    for (const [i, n] of multiplicities.entries()) {
      const {x, y} = positions[i];
      const circle = shape('circle', {cx: 24 + 180 * x, cy: 157 - 166 * y, r: n ? 4.1 * Math.sqrt(n) : 2, class: n ? 'wad-cloud-point' : 'wad-empty'});
      circle.append(shape('title', {}, `${n} ${n === 1 ? 'observation' : 'observations'} at position ${i + 1}`));
      elements.push(circle);
    }
    cloud.replaceChildren(...elements);
  }

  function drawDistributions(observed, reference) {
    const chart = document.querySelector('#wad-cdf');
    const maxDistance = Math.max(.4, Math.ceil(Math.max(observed.at(-1), reference.at(-1)) * 10) / 10);
    const left = 40, right = 340, top = 15, bottom = 146;
    const elements = [];
    for (const p of [0, .5, 1]) {
      const y = bottom - (bottom - top) * p;
      elements.push(shape('line', {x1: left, y1: y, x2: right, y2: y, class: 'wad-axis-grid'}));
      elements.push(shape('text', {x: left - 7, y: y + 4, 'text-anchor': 'end'}, `${p * 100}%`));
    }
    for (const t of [0, .5, 1]) {
      elements.push(shape('text', {x: left + (right - left) * t, y: bottom + 16, 'text-anchor': 'middle'}, Number((t * maxDistance).toFixed(2))));
    }
    elements.push(shape('text', {x: (left + right) / 2, y: 179, 'text-anchor': 'middle'}, 'Distance (feature units)'));
    for (const [values, name] of [[observed, 'observed'], [reference, 'reference']]) {
      let line = `M ${left} ${bottom}`;
      values.forEach((value, i) => {
        const x = left + (right - left) * value / maxDistance;
        const y = bottom - (bottom - top) * (i + 1) / values.length;
        line += ` H ${x.toFixed(2)} V ${y.toFixed(2)}`;
      });
      elements.push(shape('path', {d: `${line} H ${right}`, class: `wad-cdf-${name}`}));
    }
    chart.replaceChildren(...elements);
  }

  function updateLab() {
    const unique = Number(uniqueInput.value);
    const k = Number(kInput.value);
    const samples = Array.from({length: count}, (_, i) => positions[i % unique]);
    const multiplicities = positions.map(point => samples.filter(sample => sample === point).length);
    const observed = neighbourDistances(samples, k);
    const zero = refInput.value === 'zero';
    const reference = zero ? observed.map(() => 0) : neighbourDistances(positions, k);
    const score = observed.reduce((total, value, i) => total + Math.abs(value - reference[i]), 0) / observed.length;
    const label = `${unique} of ${count}`;
    uniqueInput.setAttribute('aria-valuetext', `${unique} distinct positions out of ${count}`);
    document.querySelector('#wad-unique-value').textContent = label;
    document.querySelector('#wad-score').textContent = score.toFixed(3);
    document.querySelector('#wad-interpretation').textContent = zero
      ? `Against complete collapse, this is the mean of the ${observed.length} neighbour distances. Repeated positions can contribute distances of zero.`
      : `This compares ${observed.length} neighbour distances on each side. A score of zero means the two spacing distributions coincide.`;
    drawCloud(multiplicities);
    drawDistributions(observed, reference);
  }
  uniqueInput.addEventListener('input', updateLab);
  kInput.addEventListener('change', updateLab);
  refInput.addEventListener('change', updateLab);
  updateLab();
  document.querySelector('.wad-lab-live').hidden = false;
})();
