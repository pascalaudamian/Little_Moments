import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import('/usr/local/share/bun-global/node_modules/playwright/index.mjs');

const BASE_URL = process.env.AUDIT_URL || 'http://localhost:3000';
const OUT_DIR = process.env.OUT_DIR || '/tmp/pw-audit/before';
fs.mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: '320x844', width: 320, height: 844 },
  { name: '360x800', width: 360, height: 800 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '844x390-land', width: 844, height: 390 },
];

const PUBLIC_ROUTES = [
  { id: 'home', path: '/' },
  { id: 'login', path: '/login' },
  { id: 'signup', path: '/signup' },
  { id: 'demo-advent', path: '/demo/advent-calendar' },
  { id: 'demo-wall', path: '/demo/memory-wall' },
  { id: 'demo-baby', path: '/demo/babys-first-year' },
  { id: 'demo-capsule', path: '/demo/time-capsule' },
  { id: 'demo-wedding', path: '/demo/weddings-pregnancy' },
  { id: 'demo-birthday', path: '/demo/birthdays-anniversaries' },
];

async function measureDOM(page, routeId, vpName) {
  return await page.evaluate(({ routeId, vpName }) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docScrollW = document.documentElement.scrollWidth;
    const bodyScrollW = document.body.scrollWidth;

    const isVisible = (el) => {
      if (!(el instanceof HTMLElement)) return false;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    const describeEl = (el) => {
      const tag = el.tagName.toLowerCase();
      const tid = el.getAttribute('data-testid');
      const aria = el.getAttribute('aria-label');
      const txt = (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const cls = (typeof el.className === 'string' ? el.className : '').split(/\s+/).slice(0, 4).join('.');
      return `${tag}${tid ? `[data-testid=${tid}]` : ''}${aria ? `[aria=${aria.slice(0, 20)}]` : ''}${txt ? `("${txt}")` : ''}${cls ? `.${cls}` : ''}`;
    };

    const viewportOverflowEls = [];
    const clippedTextEls = [];
    const smallTouchTargets = [];
    const buttonParentOverflow = [];
    const overlappingInteractive = [];

    const interactiveSelector = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button]';
    const interactiveEls = Array.from(document.querySelectorAll(interactiveSelector)).filter(isVisible);

    // Check elements exceeding viewport bounds (even when ancestor has overflow-x-hidden)
    const allEls = Array.from(document.querySelectorAll('*')).filter(isVisible);
    for (const el of allEls) {
      const st = getComputedStyle(el);
      // Skip decorative blurs / ambient particles explicitly aria-hidden or pointer-events-none inside overflow-hidden containers
      if (el.closest('[aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect();
      // Only flag interactive or text-bearing containers or non-decorative elements outside [0, vw]
      if (r.right > vw + 2 || r.left < -2) {
        // Ignore if element is deliberately clipped inside an ancestor with overflow-x: auto/scroll (horizontal carousels/tabs)
        let p = el.parentElement;
        let insideHScroll = false;
        let insideClip = false;
        while (p) {
          const pst = getComputedStyle(p);
          if (pst.overflowX === 'auto' || pst.overflowX === 'scroll') { insideHScroll = true; break; }
          if ((pst.overflowX === 'hidden' || pst.overflowX === 'clip') && p !== document.documentElement && p !== document.body) {
            insideClip = true;
          }
          p = p.parentElement;
        }
        if (!insideHScroll && !insideClip) {
          viewportOverflowEls.push({
            el: describeEl(el),
            left: Math.round(r.left),
            right: Math.round(r.right),
            vw,
          });
        }
      }
    }

    // Check interactive elements for touch target size, parent overflow, clipped text, and overlaps
    const interactiveRects = [];
    for (const el of interactiveEls) {
      if (el.closest('[aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      interactiveRects.push({ el, r, st });

      // Viewport check for every interactive element unconditionally
      if (r.right > vw + 1 || r.left < -1) {
        buttonParentOverflow.push({
          el: describeEl(el),
          issue: 'outside-viewport',
          left: Math.round(r.left),
          right: Math.round(r.right),
          vw,
        });
      }

      // Check immediate non-inline parent containment (excluding overflow-x: auto scrollers)
      const parent = el.parentElement;
      if (parent && parent !== document.body && parent !== document.documentElement) {
        const pst = getComputedStyle(parent);
        if (pst.overflowX !== 'auto' && pst.overflowX !== 'scroll') {
          const pr = parent.getBoundingClientRect();
          if (pr.width > 0 && (r.right > pr.right + 2 || r.left < pr.left - 2)) {
            buttonParentOverflow.push({
              el: describeEl(el),
              issue: 'exceeds-parent',
              elBox: `${Math.round(r.left)}..${Math.round(r.right)}`,
              parentBox: `${Math.round(pr.left)}..${Math.round(pr.right)}`,
            });
          }
        }
      }

      // Clipped text inside buttons/links (unless explicitly truncate)
      if ((el.tagName === 'BUTTON' || el.tagName === 'A') && !st.textOverflow.includes('ellipsis')) {
        if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
          clippedTextEls.push({
            el: describeEl(el),
            scrollW: el.scrollWidth,
            clientW: el.clientWidth,
          });
        }
      }

      // Touch target size on mobile/tablet (vw <= 768)
      if (vw <= 768) {
        // Ignore inline prose links inside paragraphs
        const isInlineProseLink = el.tagName === 'A' && st.display === 'inline' && !!el.closest('p, li');
        if (!isInlineProseLink && (r.height < 42 || r.width < 42)) {
          smallTouchTargets.push({
            el: describeEl(el),
            w: Math.round(r.width),
            h: Math.round(r.height),
          });
        }
      }
    }

    // Overlap check between visible interactive elements in the same flow (skip if one contains the other)
    for (let i = 0; i < interactiveRects.length; i++) {
      for (let j = i + 1; j < interactiveRects.length; j++) {
        const a = interactiveRects[i];
        const b = interactiveRects[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        // Skip elements where one is fixed/sticky and other is static/relative page content (handled separately for bottom nav / floating badges)
        const aFixed = a.st.position === 'fixed' || !!a.el.closest('[class*="fixed"]');
        const bFixed = b.st.position === 'fixed' || !!b.el.closest('[class*="fixed"]');
        if (aFixed !== bFixed) continue;

        const overlapX = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const overlapY = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (overlapX > 2 && overlapY > 2) {
          overlappingInteractive.push({
            a: describeEl(a.el),
            b: describeEl(b.el),
            overlapX: Math.round(overlapX),
            overlapY: Math.round(overlapY),
          });
        }
      }
    }

    return {
      routeId,
      vpName,
      vw,
      vh,
      docOverflowX: docScrollW > vw,
      docScrollW,
      bodyScrollW,
      viewportOverflowEls: viewportOverflowEls.slice(0, 15),
      buttonParentOverflow: buttonParentOverflow.slice(0, 15),
      clippedTextEls: clippedTextEls.slice(0, 15),
      overlappingInteractive: overlappingInteractive.slice(0, 15),
      smallTouchTargetCount: smallTouchTargets.length,
      smallTouchTargetsSample: smallTouchTargets.slice(0, 10),
    };
  }, { routeId, vpName });
}

const browser = await chromium.launch({ headless: true });
const report = [];

try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 844 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  // Accept cookie banner initially or inspect it once at 320x844
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="home-auth-loading"]', { state: 'detached', timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);

  // Screenshot cookie banner on 320x844 before accepting
  await page.screenshot({ path: path.join(OUT_DIR, 'cookie-banner-320x844.png'), fullPage: false });
  const acceptBtn = page.locator('[data-testid="cookie-banner"] button').first();
  if (await acceptBtn.isVisible().catch(() => false)) {
    await acceptBtn.click();
    await page.waitForTimeout(200);
  }

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const route of PUBLIC_ROUTES) {
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="home-auth-loading"]', { state: 'detached', timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(250);
      const metrics = await measureDOM(page, route.id, vp.name);
      report.push(metrics);

      // Save key screenshots
      if (
        (vp.name === '320x844' || vp.name === '375x812' || vp.name === '768x1024' || vp.name === '1280x800') &&
        ['home', 'login', 'demo-advent', 'demo-wall'].includes(route.id)
      ) {
        await page.screenshot({
          path: path.join(OUT_DIR, `${route.id}-${vp.name}.png`),
          fullPage: false,
        });
      }
    }
  }

  // Test non-English long labels (Romanian & French) on 320x844 home & demo
  await page.setViewportSize({ width: 320, height: 844 });
  for (const lang of ['ro', 'fr', 'es']) {
    await page.evaluate((l) => {
      window.localStorage.setItem('little_moments_language', l);
      window.localStorage.setItem('storynora_language', l);
    }, lang);
    for (const route of [{ id: `home-${lang}`, path: '/' }, { id: `demo-advent-${lang}`, path: '/demo/advent-calendar' }]) {
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="home-auth-loading"]', { state: 'detached', timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(250);
      report.push(await measureDOM(page, route.id, '320x844'));
      if (route.id === `home-${lang}`) {
        await page.screenshot({ path: path.join(OUT_DIR, `${route.id}-320x844.png`), fullPage: false });
      }
    }
  }

  fs.writeFileSync('/tmp/pw-audit/baseline-public-report.json', JSON.stringify(report, null, 2));

  // Print concise summary of issues found
  let issueRows = 0;
  for (const r of report) {
    const hasProblem =
      r.docOverflowX ||
      r.viewportOverflowEls.length > 0 ||
      r.buttonParentOverflow.length > 0 ||
      r.clippedTextEls.length > 0 ||
      r.overlappingInteractive.length > 0 ||
      r.smallTouchTargetCount > 0;
    if (hasProblem) {
      issueRows++;
      console.log(
        `[${r.vpName}] ${r.routeId}: docOverflow=${r.docOverflowX}(${r.docScrollW}/${r.vw}) vpOverflow=${r.viewportOverflowEls.length} btnOverflow=${r.buttonParentOverflow.length} clipped=${r.clippedTextEls.length} overlap=${r.overlappingInteractive.length} smallTargets=${r.smallTouchTargetCount}`
      );
      if (r.buttonParentOverflow.length) console.log('   btnOverflow:', JSON.stringify(r.buttonParentOverflow.slice(0, 4)));
      if (r.clippedTextEls.length) console.log('   clipped:', JSON.stringify(r.clippedTextEls.slice(0, 4)));
      if (r.overlappingInteractive.length) console.log('   overlap:', JSON.stringify(r.overlappingInteractive.slice(0, 4)));
    }
  }
  console.log(`Audited ${report.length} route×viewport checks; ${issueRows} checks flagged issues.`);
} finally {
  await browser.close();
}
