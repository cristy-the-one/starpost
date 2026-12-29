// The album is a souvenir of earlier flights. It never grants stamps
// or changes the current flight's encounter and discovery masks.
let savedMail = Number(storage('postcards')) & 31;
let lastCard = 0;
const postcards = [
  null,
  [
    'Fly alongside the sky manta for two seconds.',
    'Dear Mum, the manta let me ride beside her. When I cut the engine, she slowed down too.',
  ],
  [
    'Dash through the forge bell.',
    'Dear Mum, I rang the biggest bell in the galaxy. My ears are still going like tuning forks.',
  ],
  [
    'Hover inside the looking glass.',
    'Dear Mum, there’s another me out here! I waved with my left paw. So did she.',
  ],
  [
    'Collect three flowers around the star cocoon.',
    'Dear Mum, a butterfly hatched on my rounds. It followed me all the way to the edge of spring.',
  ],
  [
    'Bring Dot’s seedling to Lantern Post and hover below 170 m/s.',
    'Dear Mum, Dot found home! We woke the letter tree and years of lost mail took wing. I asked if she’d stay. She buckled herself in beside me.',
  ],
];
function keepCard(sys) {
  const bit = 1 << (sys - 1);
  lastCard = sys;
  if ((savedMail & bit) !== 0) return false;
  savedMail |= bit;
  storage('postcards', String(savedMail));
  return true;
}
function album() {
  const panel = $('album'),
    toggle = $('openMail'),
    map = $('chart');
  const count = story.step >= 4 ? 5 : 4;
  const collected = savedMail & ((1 << count) - 1);
  toggle.textContent = 'Postcards  ' + bits(collected) + ' / ' + count;
  let index = lastCard || trip.system || postcards.findIndex((_, i) => i && collected & (1 << (i - 1)));
  if (index < 1 || index > count) index = 1;
  function paint() {
    const unlocked = !!(collected & (1 << (index - 1)));
    const pic = $('mailArt'),
      g = artContext(pic);
    const [clue, note] = postcards[index];
    $('mailNote').classList.toggle('nightjarMail', index === 5);
    $('mailText').textContent = unlocked
      ? note
      : index === 5 && story.step >= 5
        ? 'Hover beside Lantern Post below 170 m/s to collect your card.'
        : clue;
    $('mailSign').textContent = unlocked
      ? 'Love, Pippa  ♥'
      : 'Complete this encounter to collect the postcard.';
    $('mailIndex').textContent = '0' + index + '   /   0' + count;
    pic.ariaLabel = (unlocked ? 'Postcard from ' : 'Missing postcard from ') + systemName(index);
    g.save();
    g.scale(2, 2);
    drawDeepSky(g, index, 560, 270, 5, 0, 1800);
    drawStarCore(g, index, 430, 53, 24, 1);
    drawExoplanet(g, index, 15, 37, 2, 101, 2);
    drawExoplanet(g, index, 20, 135, 62, 22, 2);
    if (unlocked) {
      g.save();
      g.translate(179, 157);
      g.rotate(0.21);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.translate(-45, 37);
      g.rotate(-0.4);
      g.drawImage(art.plume, -169, -35, 177, 70);
      g.restore();
      g.drawImage(frames[1] || frames[0], -92, -94, 184, 184);
      g.restore();
      drawEncounter(g, index, 366, 145, index === 1 ? 101 : 86, 2, true);
      if (index === 5) drawDispatchArt(g, 1, 260, 86, 31, 1, 2);
      g.save();
      g.translate(505, 59);
      g.rotate(0.14);
      g.drawImage(stampArt[index + 5], -35, -40, 70, 80);
      g.restore();
    } else {
      g.fillStyle = '#06132d66';
      g.fillRect(0, 0, 560, 270);
      g.font = 'bold 92px Space';
      g.textAlign = 'center';
      g.fillStyle = '#fff0c4';
      g.fillText('?', 280, 155);
    }
    const shade = g.createLinearGradient(0, 208, 0, 270);
    shade.addColorStop(0, '#00082000');
    shade.addColorStop(1, '#000820ea');
    g.fillStyle = shade;
    g.fillRect(0, 208, 560, 62);
    g.font = 'bold 29px Space';
    g.textAlign = 'left';
    g.fillStyle = '#fff3c6';
    g.fillText(systemName(index).toUpperCase(), 20, 252);
    g.restore();
  }
  function open(yes) {
    panel.hidden = !yes;
    map.hidden = yes;
    toggle.setAttribute('aria-pressed', String(yes));
    if (yes) paint();
  }
  toggle.onclick = () => open(panel.hidden);
  $('mailBack').onclick = () => open(false);
  $('mailPrev').onclick = () => {
    index = index === 1 ? count : index - 1;
    paint();
  };
  $('mailNext').onclick = () => {
    index = (index % count) + 1;
    paint();
  };
  return () => open(false);
}
