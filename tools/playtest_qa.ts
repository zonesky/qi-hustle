import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve(process.cwd(), 'qa_output');
const FRAMES_DIR = path.join(OUT_DIR, 'frames');
const CONTACT_SHEET_PATH = path.join(OUT_DIR, 'playtest_contact_sheet.png');

async function waitForServer(url: string, timeoutMs = 20000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Vite dev server did not become ready at ${url} within ${timeoutMs}ms`);
}

async function main(): Promise<void> {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const viteProc = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
    stdio: 'ignore',
    detached: true,
    env: { ...process.env, BROWSER: 'none' },
  });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  try {
    await waitForServer(BASE_URL);

    const userLibDir = path.join(os.homedir(), '.local/lib/playwright-deps/usr/lib/x86_64-linux-gnu');
    const launchEnv = fs.existsSync(userLibDir)
      ? {
          ...process.env,
          LD_LIBRARY_PATH: [userLibDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'),
        }
      : process.env;

    const browser = await chromium.launch({
      headless: true,
      env: launchEnv,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
    });

    try {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(err.message || String(err));
      });

      // 1. Open main game with ?debug=1
      await page.goto(`${BASE_URL}/?debug=1`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__qiGame), { timeout: 15000 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(FRAMES_DIR, '01_title_shutter.png') });

      // 2. Unlock shutter -> StarterSelect or Dialogue
      await page.evaluate(() => window.__qiGame!.sendAction('unlockShutter'));
      await page.waitForFunction(() => window.__qiGame!.getState().phase !== 'TITLE_LOCKED', {
        timeout: 5000,
      });
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(FRAMES_DIR, '02_starter_select.png') });

      // 3. Select starter + skip dialogue -> IDLE on Day 1 (+ dismiss Day 1 guide modal)
      await page.evaluate(() => {
        window.__qiGame!.sendAction('selectStarter', 'starter_boba_king');
        window.__qiGame!.sendAction('skipDialogue');
        window.__qiGame!.sendAction('dismissDayGuide');
      });
      await page.waitForFunction(() => window.__qiGame!.getState().phase === 'IDLE', {
        timeout: 5000,
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(FRAMES_DIR, '03_day1_idle.png') });

      // 4. Tap spawner 2x, attempt merge, run self-tests
      await page.evaluate(() => {
        window.__qiGame!.sendAction('tapFirstSpawner');
        window.__qiGame!.sendAction('tapFirstSpawner');
        window.__qiGame!.sendAction('autoMergeOnce');
      });
      await page.waitForTimeout(250);
      const selfTests = await page.evaluate(() => window.__qiGame!.runSelfTests());
      const beforeReload = await page.evaluate(() => {
        const s = window.__qiGame!.getState();
        return {
          day: s.day,
          stepsLeft: s.stepsLeft,
          prngState: s.prngState,
        };
      });
      await page.screenshot({ path: path.join(FRAMES_DIR, '04_after_spawn_merge.png') });

      // 5. Reload and verify atomic snapshot restore
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__qiGame), { timeout: 15000 });
      await page.waitForTimeout(300);
      const afterReload = await page.evaluate(() => {
        const s = window.__qiGame!.getState();
        return {
          day: s.day,
          stepsLeft: s.stepsLeft,
          prngState: s.prngState,
        };
      });
      const reloadRestored =
        afterReload.day === beforeReload.day &&
        afterReload.stepsLeft === beforeReload.stepsLeft &&
        afterReload.prngState.seed === beforeReload.prngState.seed &&
        afterReload.prngState.state === beforeReload.prngState.state &&
        afterReload.prngState.calls === beforeReload.prngState.calls;
      await page.screenshot({ path: path.join(FRAMES_DIR, '05_reload_restored.png') });

      // 6. Test live tuning + Day 3 + Joker + resources
      const tuningAfter = await page.evaluate(() => {
        const t = window.__qiGame!.tuning.applyPreset('snappy');
        window.__qiGame!.sendAction('jumpDay', 3);
        window.__qiGame!.sendAction('dismissDayGuide');
        window.__qiGame!.sendAction('addJoker', 'dandan_black_card');
        window.__qiGame!.sendAction('addResources', { steps: 10, gold: 50, fever: 60 });
        return t;
      });
      const tuningVerified =
        tuningAfter.dragThresholdPx === 6 && tuningAfter.jokerHighlightStepMs === 110;
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(FRAMES_DIR, '06_day3_jokers_tuning.png') });

      // 7. Desktop viewport verification pass (1280x800)
      const desktopContext = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      });
      const desktopPage = await desktopContext.newPage();

      desktopPage.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(`[desktop] ${msg.text()}`);
        }
      });
      desktopPage.on('pageerror', (err) => {
        pageErrors.push(`[desktop] ${err.message || String(err)}`);
      });

      await desktopPage.goto(`${BASE_URL}/?debug=1`, { waitUntil: 'domcontentloaded' });
      await desktopPage.waitForFunction(() => Boolean(window.__qiGame), { timeout: 15000 });
      await desktopPage.evaluate(() => {
        window.__qiGame!.sendAction('unlockShutter');
        window.__qiGame!.sendAction('selectStarter', 'starter_boba_king');
        window.__qiGame!.sendAction('skipDialogue');
        window.__qiGame!.sendAction('dismissDayGuide');
      });
      await desktopPage.waitForFunction(() => window.__qiGame!.getState().phase === 'IDLE', {
        timeout: 5000,
      });
      await desktopPage.waitForTimeout(300);

      const desktopIdleOverflow = await desktopPage.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      await desktopPage.screenshot({ path: path.join(FRAMES_DIR, '07_desktop_day1_idle.png') });

      await desktopPage.evaluate(() => {
        window.__qiGame!.sendAction('jumpDay', 3);
        window.__qiGame!.sendAction('dismissDayGuide');
        window.__qiGame!.sendAction('addJoker', 'joker_bobo_smile');
        window.__qiGame!.sendAction('addJoker', 'joker_ahong_bento');
        window.__qiGame!.sendAction('addResources', { steps: 10, gold: 30, fever: 50 });
        window.__qiGame!.sendAction('openShop');
      });
      await desktopPage.waitForFunction(() => window.__qiGame!.getState().phase === 'SHOP_PHASE', {
        timeout: 5000,
      });
      await desktopPage.waitForTimeout(300);

      const desktopShopOverflow = await desktopPage.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      await desktopPage.screenshot({ path: path.join(FRAMES_DIR, '08_desktop_shop.png') });
      await desktopContext.close();

      // 8. Navigate to /art-sandbox
      await page.goto(`${BASE_URL}/art-sandbox`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(FRAMES_DIR, '09_art_sandbox.png') });

      // Build Contact Sheet
      const pyExe = fs.existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python3';
      const sheetRes = spawnSync(
        pyExe,
        [
          'tools/qa_contact_sheet.py',
          '--mode',
          'grid',
          '--input-dir',
          FRAMES_DIR,
          '--output',
          CONTACT_SHEET_PATH,
          '--cols',
          '4',
        ],
        { encoding: 'utf-8' },
      );

      if (sheetRes.status !== 0) {
        throw new Error(`qa_contact_sheet.py failed: ${sheetRes.stderr || sheetRes.stdout}`);
      }

      const desktopZeroOverflow =
        !desktopIdleOverflow.horizontalOverflow && !desktopShopOverflow.horizontalOverflow;

      const ok =
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        selfTests.ok &&
        reloadRestored &&
        tuningVerified &&
        desktopZeroOverflow;

      const report = {
        ok,
        consoleErrors,
        pageErrors,
        selfTests,
        reloadRestored,
        beforeReload,
        afterReload,
        tuningVerified,
        desktopIdleOverflow,
        desktopShopOverflow,
        contactSheetPath: CONTACT_SHEET_PATH,
      };
      console.log(JSON.stringify(report, null, 2));

      if (!ok) {
        process.exitCode = 1;
      }
    } finally {
      await browser.close();
    }
  } finally {
    if (viteProc.pid) {
      try {
        process.kill(-viteProc.pid, 'SIGTERM');
      } catch {
        viteProc.kill('SIGKILL');
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
