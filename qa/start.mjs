// Стартовый стол: снимки на разных экранах. node qa/start.mjs → qa/shots/start-*.png
import { chromium } from 'playwright-core';
import { bundle } from '../tools/bundle.mjs';
import { attach, slot } from '../tools/page.mjs';
const built = await bundle(),
  free = await slot(),
  b = await chromium.launch({ channel: 'chrome', headless: true });
try {
  await Promise.all(
    [[1280, 720], [390, 844], [844, 390], [768, 1024], [320, 568]].map(async ([width, height]) => {
      const p = await b.newPage({ viewport: { width, height } });
      await attach(p, built);
      await p.addInitScript(() => localStorage.setItem('lat:game-works', '[1,2,3]'));
      await p.goto('http://qa.local/');
      await p.waitForTimeout(900);
      await p.screenshot({ path: `qa/shots/start-${width}.png` });
      const over = await p.evaluate(() => [...document.querySelectorAll('.letter')].flatMap(l => [...l.children].filter(c => c.getBoundingClientRect().bottom > l.getBoundingClientRect().bottom + 1).map(c => c.className)));
      console.log(width, height, over.length ? 'вылезает: ' + over : 'помещается');
      await p.close();
    }),
  );
} finally {
  await b.close();
  free();
}
