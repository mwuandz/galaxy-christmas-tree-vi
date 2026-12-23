import assert from 'node:assert/strict';
import test from 'node:test';
import { BlessingFinale } from '../src/ui/BlessingFinale.js';
import { Controls } from '../src/ui/Controls.js';
import { sanitizeManifest } from '../supabase/functions/tree-share/validation.mjs';

test('keeps optional firework text in shared blessings and bounds both fields', () => {
  const shareId = '12345678-1234-4123-8123-123456789abc';
  const blessing = { to: '给你', lines: ['Giáng sinh an lành'] };
  const manifest = { photos: [], files: [], blessing };
  assert.deepEqual(sanitizeManifest(manifest, shareId).blessing, blessing);

  manifest.blessing = {
    ...blessing,
    sender: '  Minh Quân  ',
    fireworkText: '  愿你 天天开心' + '!'.repeat(24),
  };
  assert.deepEqual(sanitizeManifest(manifest, shareId).blessing, {
    ...blessing,
    sender: 'Minh Quân',
    fireworkText: ('愿你 天天开心' + '!'.repeat(24)).slice(0, 24),
  });

  manifest.blessing = { ...blessing, sender: '雪'.repeat(20), fireworkText: ' ' };
  assert.deepEqual(sanitizeManifest(manifest, shareId).blessing, {
    ...blessing,
    sender: '雪'.repeat(16),
  });
});

test('the show without photos mixes single and consecutive bursts half a second apart', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const noop = () => {};
  let frame;
  globalThis.requestAnimationFrame = (render) => { frame = render; return 1; };
  globalThis.cancelAnimationFrame = () => { frame = null; };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });

  for (const [width, height, count, minRadius] of [[390, 844, 8, 90], [1280, 720, 10, 155]]) {
    let now = 0;
    let radius = 0;
    const flashes = new Map();
    const ctx = {
      createRadialGradient: () => ({ addColorStop: noop }),
      measureText: () => ({ width: 30 }),
      getImageData: () => ({ data: [] }),
      setTransform: noop, clearRect: noop, fillRect: noop, fillText: noop, strokeText: noop,
      beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop,
      drawImage(_sprite, left, top, diameter) {
        const x = Math.round(left + diameter / 2);
        const y = Math.round(top + diameter / 2);
        if (diameter >= 40 && !flashes.has(`${x},${y}`)) flashes.set(`${x},${y}`, { x, y, now });
        if (now === 1080 && this.strokeStyle === '#ffc877') {
          const first = flashes.values().next().value;
          radius = Math.max(radius, Math.hypot(x - first.x, y - first.y));
        }
      },
    };
    const canvas = { getContext: () => ctx, setAttribute: noop };
    globalThis.window = { innerWidth: width, innerHeight: height, matchMedia: () => ({ matches: false }) };
    globalThis.document = { createElement: () => canvas };
    const finale = new BlessingFinale(canvas, () => ({ accent: '#ffd082', textColor: '#fff7e2' }));
    const complete = t.mock.fn();
    Controls.prototype.playFireworksWithoutPhotos.call({ finale, blessing: {} }, complete);

    for (; frame && now <= 15000; now += 40) frame(now);

    const sideBursts = [...flashes.values()].filter((flash) => flash.x !== width / 2);
    assert.equal(sideBursts.length, count);
    assert.ok(radius > minRadius, `Burst radius ${radius} should exceed ${minRadius}`);
    for (let index = 1; index < sideBursts.length; index++) {
      const gap = sideBursts[index].now - sideBursts[index - 1].now;
      assert.ok(gap >= 460 && gap <= 540, `Unexpected gap of ${gap} ms`);
    }
    const sides = sideBursts.map(({ x }) => x < width / 2 ? 'L' : 'R').join('');
    for (const pattern of ['LL', 'RR', 'LRL', 'RLR']) {
      assert.ok(sides.includes(pattern), `Missing ${pattern} in ${sides}`);
    }
    assert.equal(complete.mock.callCount(), 1);
  }
});

function mockOpening(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const element = () => ({
    children: [],
    textContent: '',
    classList: { add: t.mock.fn(), remove() {}, toggle() {}, contains: () => true },
    appendChild(child) { this.children.push(child); },
    remove() {},
  });
  globalThis.document = { createElement: element };
  globalThis.localStorage = { getItem: () => null };
  globalThis.requestAnimationFrame = () => {};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.localStorage;
    delete globalThis.requestAnimationFrame;
  });

  return Object.assign(Object.create(Controls.prototype), {
    blessing: { to: '雪', lines: ['Lời chúc', ''] },
    blessingModal: element(),
    introPoetry: element(),
    poetryToEl: element(),
    poetryLinesEl: element(),
    poetryRunId: 0,
    poetryTimers: [],
    experience: {
      mode: 'TREE', photoFireworks: { playing: false }, cancelCountdown() {},
      photoWall: { items: [] },
      startCountdown: t.mock.fn(), startPhotoFireworks: t.mock.fn(),
    },
    finale: { cancel() {}, play: t.mock.fn() },
    _preloadBlessingFonts: async () => true,
    _waitForBlessingFonts: async () => true,
  });
}


function prepare(t, photos = []) {
  const controls = mockOpening(t);
  controls.blessing = controls._loadBlessing();
  controls.letter = {textContent: [controls.blessing.to,...controls.blessing.lines].join('')};
  const end = Promise.withResolvers();
  controls.card = {getAnimations: () => [
    {animationName:'neonReveal',finished: Promise.resolve()},
    {animationName:'neonReveal',finished:end.promise},
    {animationName:'twinkle',finished:new Promise(()=>{})},
  ]};
  controls.experience.photoWall.items = photos;
  return {controls,end};
}

test('default card launches 2.5 seconds after the last line, without photos or a countdown', async t => {
  const {controls,end} = prepare(t);
  const show = controls.playIntroPoetry();
  await Promise.resolve();
  assert.equal(controls.finale.play.mock.callCount(),0);
  end.resolve();
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(2499);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(controls.finale.play.mock.callCount(),0);
  t.mock.timers.tick(1);
  await show;
  assert.equal(controls.finale.play.mock.callCount(),1);
  controls.finale.play.mock.calls[0].arguments[1]();
  assert.equal(controls.experience.startPhotoFireworks.mock.callCount(),0);
  assert.equal(controls.experience.startCountdown.mock.callCount(),0);
  assert.equal(controls.openingPlaying,false);
});
test('custom card follows the first fireworks with its photos', async t => {
  const {controls,end} = prepare(t,[{dataUrl:'image'}]);
  controls.blessing.fireworkText='Chúc mừng';
  const show=controls.playIntroPoetry();
  end.resolve();
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(2500);
  await show;
  assert.equal(controls.finale.play.mock.callCount(),1);
  controls.finale.play.mock.calls[0].arguments[1]();
  assert.equal(controls.experience.startPhotoFireworks.mock.callCount(),1);
});
test('cancelling the opening stops pending fireworks', async t => {
  const {controls,end}=prepare(t);
  const show=controls.playIntroPoetry();
  controls.cancelIntroPoetry();
  end.resolve();
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(2500);
  await show;
  assert.equal(controls.finale.play.mock.callCount(),0);
});
test('replaying only fires the newest opening', async t => {
  const {controls,end}=prepare(t);
  const first=controls.playIntroPoetry();
  const second=controls.playIntroPoetry();
  end.resolve();
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(2500);
  await Promise.all([first,second]);
  assert.equal(controls.finale.play.mock.callCount(),1);
});
