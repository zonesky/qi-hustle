import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Page } from 'playwright';

interface UiAuditViolation {
  type: 'font_size' | 'font_family' | 'icon_text_alignment';
  detail: string;
}

interface UiAuditResult {
  label: string;
  ok: boolean;
  checkedTextCount: number;
  checkedAlignmentCount: number;
  violations: UiAuditViolation[];
}

async function runUiDesignAudit(page: Page, label: string): Promise<UiAuditResult> {
  return page.evaluate((auditLabel) => {
    const violations: UiAuditViolation[] = [];
    let checkedTextCount = 0;
    let checkedAlignmentCount = 0;

    // 1 & 2. Leaf text elements: fontSize >= 12px (11.9 tolerance) & fontFamily includes Noto Sans TC
    const allEls = Array.from(document.body.querySelectorAll<HTMLElement>('*'));
    for (const el of allEls) {
      if (el.closest('svg') || el.closest('[aria-hidden="true"]')) continue;
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'CANVAS') continue;
      if (el.offsetWidth <= 0 || el.offsetHeight <= 0) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none' || Number.parseFloat(st.opacity) <= 0) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      const hasDirectText = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim().length > 0,
      );
      if (!hasDirectText) continue;

      checkedTextCount++;
      const fontSize = Number.parseFloat(st.fontSize);
      if (Number.isFinite(fontSize) && fontSize < 11.9) {
        violations.push({
          type: 'font_size',
          detail: `${tag}.${el.className?.toString().slice(0, 60)} computed fontSize=${fontSize.toFixed(2)}px text="${(el.textContent ?? '').trim().slice(0, 30)}"`,
        });
      }
      if (!st.fontFamily.includes('Noto Sans TC')) {
        violations.push({
          type: 'font_family',
          detail: `${tag} computed fontFamily="${st.fontFamily}"`,
        });
      }
    }

    // 3. Icon-to-text vertical center alignment <= 1.5px in single-row .qh-hud-pill, .qh-tag, button
    const rowContainers = Array.from(
      document.querySelectorAll<HTMLElement>('.qh-hud-pill, .qh-tag, button'),
    );
    for (const container of rowContainers) {
      if (container.closest('[aria-hidden="true"]')) continue;
      if (container.offsetWidth <= 0 || container.offsetHeight <= 0) continue;
      const st = getComputedStyle(container);
      if (st.visibility === 'hidden' || st.display === 'none' || Number.parseFloat(st.opacity) <= 0) {
        continue;
      }
      const isRowFlex =
        (st.display === 'flex' || st.display === 'inline-flex') && st.flexDirection === 'row';
      if (!isRowFlex) continue;

      const iconEl = Array.from(container.querySelectorAll<HTMLElement>('img, svg')).find((ic) => {
        if (ic.closest('[aria-hidden="true"]')) return false;
        const icRect = ic.getBoundingClientRect();
        if (icRect.width <= 0 || icRect.height <= 0) return false;
        const icStyle = getComputedStyle(ic);
        return (
          icStyle.visibility !== 'hidden' &&
          icStyle.display !== 'none' &&
          Number.parseFloat(icStyle.opacity) > 0 &&
          icStyle.position !== 'absolute'
        );
      });
      if (!iconEl) continue;

      const iconRect = iconEl.getBoundingClientRect();

      let textRect: DOMRect | null = null;
      if (iconEl.parentElement === container) {
        const textSpan = Array.from(container.children).find((ch) => {
          if (!(ch instanceof HTMLElement)) return false;
          if (ch.tagName !== 'SPAN') return false;
          if (ch === iconEl || ch.contains(iconEl) || iconEl.contains(ch)) return false;
          if (ch.closest('[aria-hidden="true"]') || ch.offsetWidth <= 0 || ch.offsetHeight <= 0) return false;
          if ((ch.textContent ?? '').trim().length === 0) return false;
          const spStyle = getComputedStyle(ch);
          return (
            spStyle.visibility !== 'hidden' &&
            spStyle.display !== 'none' &&
            Number.parseFloat(spStyle.opacity) > 0 &&
            spStyle.position !== 'absolute'
          );
        }) as HTMLElement | undefined;

        if (textSpan) {
          textRect = textSpan.getBoundingClientRect();
        } else {
          const directTextNode = Array.from(container.childNodes).find(
            (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim().length > 0,
          );
          if (directTextNode) {
            const range = document.createRange();
            range.selectNodeContents(directTextNode);
            const r = range.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
              textRect = r;
            }
          }
        }
      }

      if (!textRect) continue;
      checkedAlignmentCount++;
      const iconCenterY = iconRect.top + iconRect.height / 2;
      const textCenterY = textRect.top + textRect.height / 2;
      const delta = Math.abs(iconCenterY - textCenterY);
      if (delta > 1.5) {
        violations.push({
          type: 'icon_text_alignment',
          detail: `${container.tagName}.${container.className?.toString().slice(0, 50)} delta=${delta.toFixed(2)}px text="${(container.textContent ?? '').trim().slice(0, 24)}"`,
        });
      }
    }

    return {
      label: auditLabel,
      ok: violations.length === 0,
      checkedTextCount,
      checkedAlignmentCount,
      violations,
    };
  }, label);
}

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

      const uiAudits: UiAuditResult[] = [];

      // 2. Unlock shutter -> StarterSelect or Dialogue
      await page.evaluate(() => window.__qiGame!.sendAction('unlockShutter'));
      await page.waitForFunction(() => window.__qiGame!.getState().phase !== 'TITLE_LOCKED', {
        timeout: 5000,
      });
      await page.waitForTimeout(450);
      uiAudits.push(await runUiDesignAudit(page, 'mobile_starter_select'));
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
      uiAudits.push(await runUiDesignAudit(page, 'mobile_day1_idle'));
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
      uiAudits.push(await runUiDesignAudit(page, 'mobile_day3_jokers'));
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
      uiAudits.push(await runUiDesignAudit(desktopPage, 'desktop_day1_idle'));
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
      uiAudits.push(await runUiDesignAudit(desktopPage, 'desktop_shop_modal'));
      await desktopPage.screenshot({ path: path.join(FRAMES_DIR, '08_desktop_shop.png') });
      await desktopContext.close();

      // 7b. Half-screen desktop viewport verification pass (800x600)
      const halfContext = await browser.newContext({
        viewport: { width: 800, height: 600 },
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      });
      const halfPage = await halfContext.newPage();

      halfPage.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(`[halfscreen] ${msg.text()}`);
        }
      });
      halfPage.on('pageerror', (err) => {
        pageErrors.push(`[halfscreen] ${err.message || String(err)}`);
      });

      await halfPage.goto(`${BASE_URL}/?debug=1`, { waitUntil: 'domcontentloaded' });
      await halfPage.waitForFunction(() => Boolean(window.__qiGame), { timeout: 15000 });
      await halfPage.evaluate(() => {
        window.__qiGame!.sendAction('unlockShutter');
        window.__qiGame!.sendAction('selectStarter', 'starter_boba_king');
        window.__qiGame!.sendAction('skipDialogue');
        window.__qiGame!.sendAction('dismissDayGuide');
        window.__qiGame!.sendAction('tapFirstSpawner');
      });
      await halfPage.waitForFunction(() => window.__qiGame!.getState().phase === 'IDLE', {
        timeout: 5000,
      });
      await halfPage.waitForTimeout(300);

      const halfScreenMetrics = await halfPage.evaluate(() => {
        const gridEl = document.querySelector<HTMLElement>('[data-cell-size]');
        const cellSize = gridEl ? Number(gridEl.dataset.cellSize) : 0;
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          cellSize,
        };
      });

      // Verify tap-to-select -> tap-to-move/merge on 800x600
      const tapMoveCoords = await halfPage.evaluate(() => {
        const gridEl = document.querySelector<HTMLElement>('[data-cell-size]');
        if (!gridEl) return null;
        const cellEls = Array.from(gridEl.querySelectorAll<HTMLElement>('[data-row][data-col]'));
        const byCoord = new Map<string, HTMLElement>();
        for (const el of cellEls) {
          byCoord.set(`${el.dataset.row},${el.dataset.col}`, el);
        }
        const dirs = [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ];
        for (const srcEl of cellEls) {
          const itemId = srcEl.dataset.itemId ?? '';
          const obstacle = srcEl.dataset.obstacle ?? 'NONE';
          const terrain = srcEl.dataset.terrain ?? 'NORMAL';
          if (!itemId || itemId.startsWith('spawner_') || obstacle !== 'NONE' || terrain === 'VOID') {
            continue;
          }
          const r = Number(srcEl.dataset.row);
          const c = Number(srcEl.dataset.col);
          for (const [dr, dc] of dirs) {
            const dstEl = byCoord.get(`${r + dr},${c + dc}`);
            if (!dstEl) continue;
            if (
              dstEl.dataset.terrain !== 'VOID' &&
              dstEl.dataset.obstacle === 'NONE' &&
              (dstEl.dataset.itemId ?? '') === ''
            ) {
              const sRect = srcEl.getBoundingClientRect();
              const dRect = dstEl.getBoundingClientRect();
              return {
                src: { row: r, col: c, itemId, x: sRect.left + sRect.width / 2, y: sRect.top + sRect.height / 2 },
                dst: { row: r + dr, col: c + dc, x: dRect.left + dRect.width / 2, y: dRect.top + dRect.height / 2 },
              };
            }
          }
        }
        return null;
      });

      let tapToMoveVerified = false;
      if (tapMoveCoords) {
        await halfPage.mouse.click(tapMoveCoords.src.x, tapMoveCoords.src.y);
        await halfPage.waitForTimeout(150);
        const selectedOk = await halfPage.evaluate((coords) => {
          const el = document.querySelector<HTMLElement>(
            `[data-row="${coords.src.row}"][data-col="${coords.src.col}"]`
          );
          return el?.dataset.selected === 'true';
        }, tapMoveCoords);

        await halfPage.mouse.click(tapMoveCoords.dst.x, tapMoveCoords.dst.y);
        await halfPage.waitForTimeout(200);
        const afterMove = await halfPage.evaluate((coords) => {
          const srcEl = document.querySelector<HTMLElement>(
            `[data-row="${coords.src.row}"][data-col="${coords.src.col}"]`
          );
          const dstEl = document.querySelector<HTMLElement>(
            `[data-row="${coords.dst.row}"][data-col="${coords.dst.col}"]`
          );
          return {
            srcSelected: srcEl?.dataset.selected ?? null,
            srcItemAfter: srcEl?.dataset.itemId ?? null,
            dstItemAfter: dstEl?.dataset.itemId ?? null,
          };
        }, tapMoveCoords);

        tapToMoveVerified =
          selectedOk &&
          afterMove.srcSelected === null &&
          afterMove.srcItemAfter === '' &&
          afterMove.dstItemAfter === tapMoveCoords.src.itemId;
      }

      await halfPage.screenshot({ path: path.join(FRAMES_DIR, '09_halfscreen_800x600.png') });
      await halfContext.close();

      // 8. Navigate to /art-sandbox
      await page.goto(`${BASE_URL}/art-sandbox`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(FRAMES_DIR, '10_art_sandbox.png') });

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
      const halfScreenVerified =
        !halfScreenMetrics.horizontalOverflow &&
        halfScreenMetrics.cellSize >= 44 &&
        tapToMoveVerified;

      const uiAuditAllOk = uiAudits.every((a) => a.ok);

      const ok =
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        selfTests.ok &&
        reloadRestored &&
        tuningVerified &&
        desktopZeroOverflow &&
        halfScreenVerified &&
        uiAuditAllOk;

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
        halfScreenMetrics,
        tapToMoveVerified,
        uiAudit: {
          ok: uiAuditAllOk,
          audits: uiAudits,
        },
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
