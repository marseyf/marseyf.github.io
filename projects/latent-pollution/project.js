(() => {
  const calculator = document.querySelector('[data-carbon-calculator]');
  const resolution = calculator.querySelector('#lp-resolution');
  const phase = calculator.querySelector('#lp-phase');
  const grid = calculator.querySelector('#lp-grid');
  const count = calculator.querySelector('#lp-count');
  const play = calculator.querySelector('#lp-play');
  const map = calculator.querySelector('#lp-map');
  const follow = calculator.querySelector('#lp-map-follow');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const grids = [...document.querySelector('#lp-grid-factors').rows];
  const workloads = [];
  const format = value => value.toLocaleString('en-US', {
    maximumFractionDigits: value >= 10 ? 1 : value >= 1 ? 2 : 4
  });
  const carKgPerKm = 0.1082;
  let trip, mapFrame = 0, sweepFrame = 0, selectedKm = 0, displayedKm = 0;
  let tracking = window.matchMedia('(max-width: 650px)').matches;

  document.querySelectorAll('.lp-chart-view').forEach(view => {
    const group = document.createElement('optgroup');
    const isVolume = view.dataset.view === 'volume';
    group.label = isVolume ? '3D volumes' : '2D images';
    view.querySelectorAll('tr[data-resolution]').forEach(row => {
      const size = row.dataset.resolution;
      group.append(new Option((isVolume ? '3D · ' : '2D · ') + size, workloads.length));
      workloads.push({
        size, dimension: isVolume ? '3D' : '2D', units: isVolume ? 'volumes' : 'images',
        train: Number(row.querySelector('.lp-train-value').textContent),
        generate: Number(row.querySelector('.lp-generate-value').textContent)
      });
    });
    resolution.append(group);
  });
  resolution.selectedIndex = workloads.findIndex(workload => workload.size === '256² × 192');
  grids.forEach((row, index) => grid.add(new Option(row.cells[0].textContent, index)));
  const euIntensity = Number(grids[0].cells[1].textContent);

  function positionCar(km) {
    if (!trip) return;
    displayedKm = km;
    const {points, stops, svg, car, trace, lengths, size} = trip;
    let lo = 0, hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid][0] > km) hi = mid;
      else lo = mid;
    }
    const [d, x0, y0] = points[lo], [next, x1, y1] = points[hi];
    const along = Math.max(0, Math.min(1, (km - d) / (next - d)));
    const x = x0 + (x1-x0) * along, y = y0 + (y1-y0) * along;
    const traveled = lengths[lo] + (lengths[hi]-lengths[lo]) * along;
    trace.style.strokeDasharray = traveled + ' ' + (lengths.at(-1) + 5);
    trace.style.visibility = km === 0 ? 'hidden' : 'visible';
    const width = map.clientWidth, height = map.clientHeight;
    const ratio = width / Math.max(1, height);
    const vw = tracking ? Math.min(size[0] * .58, Math.max(180, width * .7)) : Math.max(size[0], size[1] * ratio);
    const vh = vw / ratio;
    const left = tracking ? Math.max(0, Math.min(size[0] - vw, x - vw*.5)) : (size[0]-vw)/2;
    const top = tracking ? Math.max(0, Math.min(size[1] - vh, y - vh*.48)) : (size[1]-vh)/2;
    svg.setAttribute('viewBox', [left,top,vw,vh].join(' '));
    const symbolScale = vw / Math.max(1,width);
    const angle = Math.atan2(y1-y0,x1-x0) * 180 / Math.PI;
    car.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+') scale('+symbolScale*1.18+')');
    const turn = Math.max(1,stops.findIndex(stop => stop[1] >= km));
    const from = stops[turn-1], to = stops[turn];
    let location = 'Between ' + from[0] + ' and ' + to[0];
    if (km < .05) location = 'Starting in ' + stops[0][0];
    else if (Math.abs(to[1]-km) < .25) location = 'At ' + to[0];
    const label = calculator.querySelector('#lp-map-position');
    if (label.textContent !== location) label.textContent = location;
  }

  function showDistance(km, animate) {
    cancelAnimationFrame(mapFrame);
    selectedKm = km;
    if (!trip) return;
    if (!animate || reduced.matches || document.hidden || Math.abs(displayedKm-km) < .02) {
      positionCar(km);
      return;
    }
    const origin = displayedKm, start = performance.now();
    const duration = Math.min(850, 170 + Math.abs(km-origin)*.25);
    function slide(now) {
      const t = Math.min(1, (now-start)/duration);
      positionCar(origin+(km-origin)*(1-(1-t)**3));
      if (t<1) mapFrame = requestAnimationFrame(slide);
    }
    mapFrame = requestAnimationFrame(slide);
  }

  function setCamera() {
    if (!trip) return;
    follow.setAttribute('aria-pressed', String(tracking));
    map.parentElement.classList.toggle('lp-following', tracking);
    positionCar(displayedKm);
  }
  function loadTrip() {
    if (trip) return;
    let svg;
    try { svg = map.contentDocument?.documentElement; } catch { return; }
    const metadata = svg?.querySelector('#road-data');
    if (!metadata) return;
    const geometry = JSON.parse(metadata.textContent);
    const lengths = [0];
    for (let i=1; i<geometry.points.length; i++) {
      const [,x,y] = geometry.points[i], [,a,b] = geometry.points[i-1];
      lengths.push(lengths[i-1] + Math.hypot(x-a,y-b));
    }
    const trace = svg.querySelector('#driven');
    trace.setAttribute('d', svg.querySelector('#road').getAttribute('d'));
    trip = {...geometry, svg, trace, lengths, car: svg.querySelector('#vehicle')};
    displayedKm = selectedKm;
    follow.hidden = false;
    setCamera();
    if ('ResizeObserver' in window) new ResizeObserver(() => positionCar(displayedKm)).observe(map);
  }

  function metric(elementId, unitId, raw, units) {
    const [unit, scale] = units.find(([,s]) => raw*s >= 1) || (raw === 0 ? units[0] : units.at(-1));
    const value = format(raw*scale);
    calculator.querySelector(elementId).textContent = value;
    calculator.querySelector(unitId).textContent = unit;
    return value + ' ' + unit;
  }
  function update(animate = true, announce = true) {
    const generating = phase.value === 'generate';
    const workload = workloads[resolution.selectedIndex];
    const selectedGrid = grids[grid.selectedIndex], gridName = selectedGrid.cells[0].textContent;
    const intensity = Number(selectedGrid.cells[1].textContent);
    const perBenchmark = generating ? workload.generate : workload.train;
    const facilityEnergy = perBenchmark * 1000 / euIntensity * Number(count.value) / (generating ? 10000 : 150000);
    const emissions = facilityEnergy * intensity / 1000;
    const km = emissions / carKgPerKm;
    const countLabel = Number(count.value).toLocaleString('en-US');
    const unit = generating ? workload.dimension + ' ' + workload.units : 'training iterations';
    calculator.querySelector('#lp-count-label').textContent = generating ? 'Generated ' + unit : 'Training iterations';
    calculator.querySelector('#lp-count-out').value = countLabel;
    calculator.querySelector('#lp-count-max').textContent = Number(count.max).toLocaleString('en-US');
    count.setAttribute('aria-valuetext', countLabel + ' ' + unit);
    const massText = metric('#lp-emissions','#lp-mass-unit',emissions,[['kg CO₂e',1],['g CO₂e',1000],['mg CO₂e',1000000]]);
    const distanceText = metric('#lp-road-distance','#lp-distance-unit',km,[['km',1],['m',1000],['cm',100000]]);
    calculator.querySelector('#lp-emissions').dataset.kg = emissions;
    calculator.querySelector('#lp-road-distance').dataset.km = km;
    calculator.querySelector('#lp-energy').textContent = facilityEnergy && facilityEnergy < .001 ? facilityEnergy.toPrecision(2) : format(facilityEnergy);
    calculator.querySelector('#lp-intensity').textContent = String(intensity);
    calculator.querySelector('#lp-settings-summary').textContent = workload.dimension + (generating?' synthesis':' training') + ' · ' + workload.size + ' · ' + gridName;
    if (announce) calculator.querySelector('#lp-status').textContent =
      countLabel+' '+unit+'. Estimated '+massText+'. Driving equivalent '+distanceText+'.';
    grids.forEach(row => {
      row.classList.toggle('lp-selected-grid',row === selectedGrid);
      const kg = facilityEnergy * Number(row.cells[1].textContent) / 1000;
      row.cells[2].textContent = kg && kg < .001 ? kg.toPrecision(2) : format(kg);
    });
    showDistance(km,animate);
  }
  function setPlaying(playing) {
    play.setAttribute('aria-pressed',String(playing));
    play.querySelector('i').className = playing ? 'bi bi-pause-fill' : 'bi bi-play-fill';
    play.querySelector('span').textContent = playing ? 'Pause sweep' : 'Play sweep';
  }
  function stopSweep() {
    cancelAnimationFrame(sweepFrame);
    sweepFrame = 0;
    setPlaying(false);
  }
  function playSweep() {
    if (sweepFrame) { stopSweep(); update(false); return; }
    const start = performance.now(), maximum = Number(count.max);
    const initial = Number(count.value) === maximum ? 0 : Number(count.value);
    const duration = Math.max(1600, 9500*(1-initial/maximum));
    count.value = String(initial);
    setPlaying(true);
    update(false,false);
    function tick(now) {
      const t = Math.min(1,(now-start)/duration);
      const next = String(Math.round(initial+(maximum-initial)*t*t*(3-2*t)));
      if (count.value !== next) { count.value = next; update(false,false); }
      if (t<1) sweepFrame = requestAnimationFrame(tick);
      else { stopSweep(); update(false); }
    }
    sweepFrame = requestAnimationFrame(tick);
  }
  function selectWorkload() {
    stopSweep();
    update();
  }
  phase.addEventListener('change',() => {
    const fraction = Number(count.value) / Number(count.max);
    count.max = phase.value === 'generate' ? '10000' : '150000';
    count.value = String(Math.round(fraction*Number(count.max)));
    selectWorkload();
  });
  resolution.addEventListener('change',selectWorkload);
  grid.addEventListener('change',selectWorkload);
  count.addEventListener('input',selectWorkload);
  play.addEventListener('click',playSweep);
  follow.addEventListener('click',() => { tracking = !tracking; setCamera(); });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) { stopSweep(); showDistance(selectedKm,false); }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting && sweepFrame) { stopSweep(); update(false); }
    }).observe(calculator);
  }
  function configureMotion() {
    stopSweep();
    showDistance(selectedKm,false);
    play.hidden = reduced.matches;
  }
  reduced.addEventListener('change',configureMotion);
  const level = document.querySelector('#lp-ct-level');
  const slice = document.querySelector('#lp-ct-slice');
  level.addEventListener('input',() => {
    const label = 'Level ' + level.value + ' of 17';
    slice.src = 'assets/ct-example/slice-' + level.value.padStart(2,'0') + '.webp';
    slice.alt = 'Axial level ' + level.value + ' of 17 sampled from the same public CT-ORG scan';
    document.querySelector('#lp-ct-output').value = level.value + ' of 17';
    level.setAttribute('aria-valuetext',label);
  });
  document.querySelector('.lp-ct-depth').hidden = false;
  calculator.querySelector('.lp-inputs').hidden = false;
  calculator.querySelector('.lp-slider-ui').hidden = false;
  update(false,false);
  configureMotion();
  map.addEventListener('load',loadTrip);
  loadTrip();
})();
