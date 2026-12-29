import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
const bytes = (name) => readFileSync(new URL(name, import.meta.url));
const source = (name) => bytes('src/' + name).toString('utf8');
const data = (file) => {
  const mime = {
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.mp3': 'audio/mpeg',
    '.woff2': 'font/woff2',
  }[extname(file)];
  return 'data:' + mime + ';base64,' + bytes('assets/' + file).toString('base64');
};
const game = [
  'bridge',
  'space',
  'worlds',
  'cosmos',
  'nightjar',
  'exoplanets',
  'deepsky',
  'catalogue',
  'encounters',
  'postcards',
  'solar',
  'flight',
  'swoop',
  'hearts',
  'galaxy',
  'beacon',
  'signals',
  'chart',
  'dispatchArt',
  'dispatchBoard',
  'dispatch',
  'dot',
  'recipients',
  'post',
  'story',
  'orbit',
  'panorama',
  'chase',
  'cockpit',
  'rainbird',
  'towel',
  'pass',
  'moonphone',
  'petunias',
  'glimpses',
  'main',
]
  .map((n) => source(n + '.js'))
  .join('\n');
new Function('bundle', game); // Fail the build on a syntax error.
const bundle = {
  engine: bytes('engine/starpost.wasm').toString('base64'),
  pictures: Object.fromEntries(
    ['sky', 'saturn', 'ember', 'home', 'whale', 'rock0', 'rock1', 'rock2', 'post'].map((n) => [
      n,
      data(n + (n === 'post' ? '.svg' : '.webp')),
    ]),
  ),
  frames: Array.from({ length: 72 }, (_, i) => data('pippa/' + String(i).padStart(2, '0') + '.webp')),
  anchors: JSON.parse(bytes('assets/turn/anchors.json')),
  bankPoses: JSON.parse(bytes('assets/swoop/anchors.json')),
  banks: Array.from({ length: 17 }, (_, i) => data('swoop/' + String(i).padStart(2, '0') + '.webp')),
  rearPoses: JSON.parse(bytes('assets/chase/anchors.json')),
  rear: Array.from({ length: 22 }, (_, i) => data('chase/' + String(i).padStart(2, '0') + '.webp')),
  turns: Array.from({ length: 9 }, (_, i) => data('turn/0' + i + '.webp')),
};
const html = source('game.html')
  .replace(
    '@@styles@@',
    () =>
      source('style.css') +
      '\n' +
      source('chart.css') +
      '\n' +
      source('dispatchBoard.css') +
      '\n' +
      source('orbit.css') +
      '\n' +
      source('story.css') +
      '\n' +
      source('post.css') +
      '\n' +
      source('actions.css') +
      '\n' +
      source('camera.css'),
  )
  .replace('@@bundle@@', () => JSON.stringify(bundle))
  .replace('@@code@@', () => game)
  .replace(/@@([\w.-]+)@@/g, (_, name) => data(name))
  .replace(
    '</html>',
    () =>
      '<!--\n' +
      bytes('assets/Space-Grotesk-LICENSE.txt').toString('utf8') +
      '\nBlood runtime\n' +
      bytes('engine/Blood-LICENSE.txt').toString('utf8') +
      '\n-->\n</html>',
  );
writeFileSync(new URL('Starpost.html', import.meta.url), html);
console.log('Packed Starpost.html (' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB)');
