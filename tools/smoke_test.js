#!/usr/bin/env node
// Headless smoke test: boots the assembled page in Chrome and takes screenshots.
//   npm i puppeteer-core   (once)   then:
//   CHROME=/usr/bin/google-chrome node tools/smoke_test.js release/doom-port-for-scriptable-ios.page.html docs/previews
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const page_ = process.argv[2] || 'release/doom-port-for-scriptable-ios.page.html';
const outDir = process.argv[3] || 'docs/previews';
const prefix = process.env.PREFIX || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(outDir, {recursive: true});
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
  });
  const page = await browser.newPage();
  const logs = [];
  page.on('console', m => logs.push('console.' + m.type() + ': ' + m.text()));
  page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  await page.setViewport({width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
  const url = 'file://' + path.resolve(page_);
  const t0 = Date.now();
  await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 120000});
  await sleep(150);
  await page.screenshot({path: path.join(outDir, prefix + 'boot-loading.png')});
  let st;
  for (let i = 0; i < 600; i++) {
    st = await page.evaluate(() => window.DoomPocket ? window.DoomPocket.inspect() : null);
    if (st && (st.started || st.failed)) break;
    await sleep(100);
  }
  const bootMs = Date.now() - t0;
  await sleep(2500);
  st = await page.evaluate(() => window.DoomPocket.inspect());
  const status = await page.evaluate(() => document.getElementById('status').textContent);
  await page.screenshot({path: path.join(outDir, prefix + 'title-portrait.png')});
  const result = {bootMs, started: st.started, failed: st.failed, offsetsOK: st.offsetsOK, mode: st.mode, wad: st.wad,
    status, errors: st.errors.slice(-8), logs: st.logs.slice(-12), console: logs.slice(-12)};
  if (process.env.PLAY) {
    // Start a new game: menu -> New Game -> episode -> skill, using the on-screen A button.
    const tap = async (key) => {
      const el = await page.$(`[data-layout="pad"] [data-key="${key}"]`);
      const b = await el.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down(); await sleep(120); await page.mouse.up(); await sleep(450);
    };
    await tap('a'); await sleep(600);
    for (let i = 0; i < 3; i++) await tap('a');
    await sleep(2500);
    result.afterPlay = await page.evaluate(() => { const s = window.DoomPocket.inspect(); return {mode: s.mode, episode: s.episode, map: s.map}; });
    await tap('y'); // toggle always-run on: teal glow
    await tap('x'); await tap('x'); // strafe on, then off again
    // hold "fire" to show the pressed state and some action
    const el = await page.$('[data-layout="pad"] [data-key="a"]');
    const b = await el.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down(); await sleep(400);
    await page.screenshot({path: path.join(outDir, prefix + 'gameplay-portrait-pressed.png')});
    await page.mouse.up(); await sleep(300);
    // landscape
    await page.setViewport({width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await sleep(1200);
    await page.screenshot({path: path.join(outDir, prefix + 'gameplay-landscape.png')});
    // keyboard skin
    await page.evaluate(() => document.querySelector('[data-layout="pad"] [data-skin-toggle]').click());
    await sleep(700);
    await page.screenshot({path: path.join(outDir, prefix + 'keyboard-landscape.png')});
    await page.setViewport({width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await sleep(900);
    await page.screenshot({path: path.join(outDir, prefix + 'keyboard-portrait.png')});
    await page.evaluate(() => document.querySelector('[data-layout="keyboard"] [data-skin-toggle]').click());
    await sleep(500);
    // Options -> Game data page
    await tap('menu'); await sleep(400);
    await page.evaluate(() => { const b = [...document.querySelectorAll('.pp-item')].find(x => x.textContent.includes('GAME DATA')); b && b.click(); });
    await sleep(500);
    await page.screenshot({path: path.join(outDir, prefix + 'options-game-data.png')});
    await page.evaluate(() => { const b = [...document.querySelectorAll('.pp-item')].find(x => x.textContent.includes('NEXT LAUNCH')); b && b.click(); });
    await sleep(300);
    result.control = await page.evaluate(() => window.DoomPocket.takeControl());
    const errs = await page.evaluate(() => window.DoomPocket.inspect().errors.slice(-5));
    result.errorsAfterPlay = errs;
  }
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
  process.exit(result.started && !result.failed ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
