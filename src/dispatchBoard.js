// Previewing a job leaves the courier's current progress intact.
function renderDispatchBoard(context) {
  const { offers, finished, passed } = context;
  const activeJob = finished ? 0 : context.active;
  const completed = (type) => !!(passed & (1 << (type - 1)));
  const points = (value) => value.toLocaleString('en-US');
  const primary = $('primary'),
    secondary = $('secondary'),
    exit = $('exit');
  $('heading').textContent = 'Job board';
  primary.hidden = secondary.hidden = exit.hidden = false;
  secondary.textContent = activeJob ? 'Drop job' : finished ? 'Keep flying' : 'Free flight';
  secondary.onclick = () => (activeJob ? context.accept(0) : context.resume());
  exit.onclick = () => context.resume();
  $('copy').innerHTML = `
    <div id="dispatchBoard">
      <div id="dispatchStatus" role="status"></div>
      <div id="dispatchJobs" role="group" aria-label="Available jobs"></div>
      <article id="dispatchCard" aria-live="polite">
        <canvas id="dispatchScene" width="1200" height="510" aria-hidden="true"></canvas>
        <div id="dispatchBrief">
          <div id="dispatchLocation"></div>
          <h3 id="dispatchTitle"></h3>
          <div id="dispatchDetail"></div>
        </div>
      </article>
      <div id="dispatchRank">
        <svg><use href="#cup"/></svg>
        <div><strong></strong><span></span></div>
      </div>
    </div>`;
  const status = $('dispatchStatus'),
    jobs = $('dispatchJobs');
  const rank = $('dispatchRank');
  rank.querySelector('strong').textContent =
    context.rank + '  ·  ' + context.count + (context.count === 1 ? ' job' : ' jobs');
  rank.querySelector('span').textContent = context.nextRank;
  const cheers = [
    '',
    'Drone rescued!',
    'Race won!',
    'Shards collected!',
    'Beacon online!',
    'Parcel delivered!',
  ];
  const colors = ['', '#7cfaff', '#ffc56a', '#b5caff', '#91ffca', '#ffc0eb'];
  const buttons = [];
  function show(offer) {
    const continuing = activeJob === offer.type;
    for (const [i, button] of buttons.entries()) {
      button.setAttribute('aria-pressed', String(offers[i] === offer));
    }
    if (finished) {
      status.innerHTML =
        '<strong></strong><span><svg><use href="#star"/></svg>+' + points(context.reward) + '</span>';
      status.querySelector('strong').textContent = cheers[finished];
    } else if (activeJob) {
      status.textContent = continuing ? 'Job in progress' : 'Switching resets your current job.';
      status.classList.toggle('dispatchSwitch', !continuing);
    } else {
      status.textContent =
        offers.filter((job) => completed(job.type)).length + ' / ' + offers.length + ' jobs completed';
    }
    const next = offer.type === story.step + 1;
    $('dispatchLocation').textContent = (next ? 'Dot’s story   •   ' : '') + offer.location;
    $('dispatchTitle').textContent = offer.title;
    $('dispatchTitle').classList.toggle('dispatchLong', offer.title.length > 18);
    $('dispatchDetail').textContent = offer.detail;
    primary.textContent = continuing ? 'Resume job' : activeJob ? 'Switch job' : 'Accept job';
    primary.onclick = () => context.accept(offer.type);
    if (next) drawChapterScene($('dispatchScene'), story.step, true);
    else paintDispatchScene($('dispatchScene'), offer.type);
  }
  offers.forEach((offer, i) => {
    const row = document.createElement('button');
    row.style.setProperty('--color', colors[offer.type]);
    row.innerHTML = `
      <canvas width="132" height="132" aria-hidden="true"></canvas>
      <span class="dispatchName"></span>
      <span class="dispatchReward"><svg><use href="#star"/></svg><span></span></span>`;
    const name = row.querySelector('.dispatchName');
    name.textContent = offer.title;
    const next = offer.type === story.step + 1;
    if (offer.type === activeJob || next || completed(offer.type)) {
      const badge = document.createElement('span');
      badge.textContent = offer.type === activeJob ? 'Active' : next ? '✦ Story' : '✓';
      badge.ariaLabel = offer.type === activeJob ? 'Active job' : next ? 'Next story chapter' : 'Completed';
      name.append(badge);
    }
    const reward = row.querySelector('.dispatchReward');
    reward.querySelector('span').textContent = points(offer.reward);
    reward.ariaLabel = points(offer.reward) + ' points';
    const comet = offer.type === 3;
    drawDispatchArt(
      artContext(row.querySelector('canvas')),
      offer.type,
      comet ? 86 : 66,
      66,
      comet ? 34 : 49,
      1,
    );
    row.onclick = () => show(offer);
    buttons.push(row);
    jobs.append(row);
  });
  // Preserve a paused job. After a success, offer something different
  // even when the courier has already completed all five assignments.
  const start = 1 + offers.findIndex((job) => job.type === finished);
  const order = [...offers.slice(start), ...offers.slice(0, start)];
  show(
    offers.find((job) => job.type === activeJob) ||
      offers.find((job) => job.type === story.step + 1) ||
      order.find((job) => job.type !== finished && !completed(job.type)) ||
      order[0],
  );
}

function paintDispatchScene(scene, type) {
  const g = artContext(scene);
  g.save();
  g.scale(2, 2);
  if (type === 1) g.drawImage(art.sky, 0, 0, 600, 300);
  else drawDeepSky(g, type - 1, 600, 255, 4, 0, 900);
  const horizon = [0, art.saturn, art.ember, art.saturn, art.ember, art.home][type];
  const width = type === 5 ? 196 : type % 2 ? 470 : 280;
  const height = (width * horizon.height) / horizon.width;
  g.drawImage(horizon, -width * 0.31, -height * 0.5, width, height);
  // The courier and her target are drawn from the actual in-flight poses.
  g.save();
  g.translate(192, 148);
  g.rotate(0.13);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(-53, 42);
  g.rotate(-0.4);
  g.drawImage(art.plume, -220, -44, 224, 88);
  g.restore();
  g.drawImage(frames[(type * 7) % 48] || frames[0], -111, -111, 222, 222);
  g.restore();
  drawDispatchArt(g, type, type === 3 ? 481 : 446, 117, type === 3 ? 78 : 85, 1.3);
  g.restore();
}
