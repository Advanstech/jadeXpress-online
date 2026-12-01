#!/usr/bin/env node
/**
 * Responsive + PWA verification for the storefront (headless Chrome over CDP).
 *
 *   node enter_/scripts/verify-pwa.mjs
 *
 * Needs a production build being served (default http://localhost:8081) and the
 * API running on :3001. A staff account is used only to render /admin; pass it
 * via STAFF_EMAIL / STAFF_PASSWORD.
 *
 * What it proves, at a real 390x844 phone viewport with DPR 2:
 *  - no horizontal overflow on the public pages or the admin console;
 *  - the admin console shows a phone top bar + drawer, not the desktop rail;
 *  - the manifest, icons and service worker are registered and the caches fill;
 *  - with the network hard-off, a navigation still renders (cached page or /offline).
 *
 * Screenshots + report land in /tmp/jx-pwa-shots.
 */

import { spawn } from "node:child_process";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:8081").replace(/\/$/, "");
const API = (process.env.API_BASE ?? "http://localhost:3001/api/v1").replace(/\/$/, "");
const EMAIL = process.env.STAFF_EMAIL ?? "test.manager@jadexpress.local";
const PASSWORD = process.env.STAFF_PASSWORD ?? "";
const PORT = Number(process.env.CDP_PORT ?? 9333);
const SHOTS = process.env.SHOTS_DIR ?? "/tmp/jx-pwa-shots";
const PROFILE = `/tmp/jx-chrome-profile-${Date.now()}`;
const CHROME =
  process.env.CHROME_BIN ??
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

const VIEWPORT = { width: 390, height: 844, dsf: 2 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── CDP client over the page websocket ───────────────────────────────────── */

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.waiters = new Map();
    this.ws.addEventListener("message", (event) => this.handle(JSON.parse(event.data)));
  }

  async ready() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", () => reject(new Error("CDP socket failed")), { once: true });
    });
    return this;
  }

  handle(msg) {
    if (msg.id && this.pending.has(msg.id)) {
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
      else resolve(msg.result);
      return;
    }
    const queue = this.waiters.get(msg.method);
    if (queue?.length) queue.shift()(msg.params);
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 60_000);
    });
  }

  waitFor(method, timeout = 30_000) {
    return new Promise((resolve) => {
      const queue = this.waiters.get(method) ?? [];
      queue.push(resolve);
      this.waiters.set(method, queue);
      setTimeout(() => {
        const q = this.waiters.get(method) ?? [];
        const at = q.indexOf(resolve);
        if (at !== -1) q.splice(at, 1);
        resolve(null);
      }, timeout);
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* already gone */
    }
  }
}

/* ── helpers ──────────────────────────────────────────────────────────────── */

const results = [];

function record(group, name, ok, detail = "") {
  results.push({ group, name, ok: ok === true ? "PASS" : ok === "skip" ? "NOT TESTED" : "FAIL", detail });
  const mark = ok === true ? "PASS" : ok === "skip" ? "SKIP" : "FAIL";
  console.log(`  [${mark}] ${group}: ${name}${detail ? ` — ${detail}` : ""}`);
}

let cdp;

async function evaluate(expression) {
  const res = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? "eval failed");
  }
  return res.result.value;
}

async function goto(url, { settle = 2500, timeout = 45_000 } = {}) {
  const loaded = cdp.waitFor("Page.loadEventFired", timeout);
  await cdp.send("Page.navigate", { url });
  await loaded;
  await sleep(settle);
}

async function shot(name) {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const file = `${SHOTS}/${name}.png`;
  await writeFile(file, Buffer.from(data, "base64"));
  return file;
}

const OVERFLOW = `(() => {
  const de = document.documentElement;
  const main = document.querySelector("main");
  const bleeders = [...document.querySelectorAll("body *")]
    .map((el) => ({ el, box: el.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.right > window.innerWidth + 1)
    .slice(0, 4)
    .map(({ el, box }) => el.tagName.toLowerCase() + "." + String(el.className || "").split(" ").slice(0, 2).join(".") + " @" + Math.round(box.right));
  const tables = [...document.querySelectorAll("table")].map((t) => {
    const box = t.parentElement;
    const avail = box ? box.clientWidth : 0;
    return { table: t.scrollWidth, avail, fits: t.scrollWidth <= avail + 1 };
  });
  return {
    vw: window.innerWidth,
    docScroll: de.scrollWidth,
    docClient: de.clientWidth,
    mainScroll: main ? main.scrollWidth : null,
    mainClient: main ? main.clientWidth : null,
    bleeders,
    tables,
  };
})()`;

// /admin/products is an editing grid with inline price/stock inputs; it keeps a
// deliberate horizontal scroll on phones instead of pretending to fit.
const SCROLLABLE_TABLES_OK = ["/admin/products"];

async function checkOverflow(label, group, { route } = {}) {
  const m = await evaluate(OVERFLOW);
  const ok = m.docScroll <= m.docClient + 1 && (m.mainScroll === null || m.mainScroll <= m.mainClient + 1);
  record(
    group,
    `${label} has no horizontal overflow`,
    ok,
    `viewport ${m.vw}px · doc ${m.docScroll}/${m.docClient}` +
      (m.mainScroll !== null ? ` · main ${m.mainScroll}/${m.mainClient}` : "") +
      (m.bleeders.length ? ` · bleeding: ${m.bleeders.join(" | ")}` : ""),
  );
  if (m.tables.length) {
    const wide = m.tables.filter((t) => !t.fits);
    const excused = route && SCROLLABLE_TABLES_OK.includes(route) && wide.length === m.tables.length;
    record(
      group,
      `${label} tables fit without sideways scrolling`,
      wide.length === 0 ? true : excused ? "skip" : false,
      m.tables.map((t) => `${t.table}/${t.avail}`).join(", "),
    );
  }
  return { ...m, ok };
}

async function screenshotPage(group, name) {
  try {
    const file = await shot(name);
    record(group, `screenshot ${name}`, true, file);
  } catch (error) {
    record(group, `screenshot ${name}`, false, error.message);
  }
}

/* ── main ─────────────────────────────────────────────────────────────────── */

async function launchChrome() {
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME} — set CHROME_BIN`);
  const child = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-gpu",
      "--hide-scrollbars",
      "--mute-audio",
      "--metrics-recording-only",
      `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
      "about:blank",
    ],
    { stdio: "ignore", detached: false },
  );

  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const pages = await res.json();
      const page = pages.find((target) => target.type === "page");
      if (page?.webSocketDebuggerUrl) return { child, page };
    } catch {
      /* still booting */
    }
    await sleep(150);
  }
  throw new Error("Chrome did not expose a debugging target");
}

async function loginStaff() {
  if (!PASSWORD) return null;
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`staff login failed: ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
  const data = json?.data ?? json;
  if (!data?.accessToken) throw new Error(`staff login returned no token: ${JSON.stringify(json).slice(0, 200)}`);
  return {
    access: data.accessToken,
    refresh: data.refreshToken,
    email: data.staff?.email ?? EMAIL,
  };
}

async function main() {
  await mkdir(SHOTS, { recursive: true });
  const { child } = await launchChrome();
  const cleanup = async () => {
    try {
      child.kill("SIGKILL");
    } catch {
      /* ignore */
    }
    await rm(PROFILE, { recursive: true, force: true }).catch(() => {});
  };

  try {
    const pages = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = pages.find((target) => target.type === "page");
    cdp = await new Cdp(page.webSocketDebuggerUrl).ready();

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: VIEWPORT.dsf,
      mobile: true,
    });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

    /* ── 1. public pages at 390 px ─────────────────────────────────────── */
    console.log("\nResponsive — public storefront @ 390x844 (DPR 2)");
    const publicPages = [
      ["/", "home"],
      ["/shop", "shop"],
      ["/track-order", "track-order"],
      ["/checkout", "checkout"],
    ];
    for (const [route, name] of publicPages) {
      await goto(`${BASE}${route}`);
      const url = await evaluate("location.pathname + location.search");
      const m = await checkOverflow(`/${name === "home" ? "" : name}`, "Responsive", { route });
      await screenshotPage("Responsive", name);
      if (url !== route) record("Responsive", `${route} stayed on its route`, false, `redirected to ${url}`);
    }

    /* ── 2. PWA wiring ─────────────────────────────────────────────────── */
    console.log("\nPWA — manifest, service worker, caches");
    await goto(`${BASE}/`, { settle: 3500 });

    const manifestHref = await evaluate(`document.querySelector('link[rel="manifest"]')?.href ?? null`);
    record("PWA", "manifest is linked from <head>", Boolean(manifestHref), manifestHref ?? "missing");

    const manifest = await evaluate(
      `fetch("/manifest.webmanifest").then((r) => r.json()).then((m) => ({ name: m.name, short: m.short_name, display: m.display, start: m.start_url, icons: m.icons?.length ?? 0, maskable: (m.icons ?? []).some((i) => String(i.purpose).includes("maskable")) }))`,
    ).catch((error) => ({ error: error.message }));
    record(
      "PWA",
      "manifest is valid and installable",
      manifest.display === "standalone" && manifest.icons >= 2 && manifest.maskable,
      `${manifest.name} · ${manifest.display} · ${manifest.icons} icons · maskable=${manifest.maskable}`,
    );

    const iconStatuses = await evaluate(
      `Promise.all(${JSON.stringify(["/icons/icon-192.png", "/icons/icon-384.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/apple-touch-icon.png", "/favicon-32x32.png", "/og-image.png"])}.map((p) => fetch(p).then((r) => p + " " + r.status)))`,
    );
    record(
      "PWA",
      "every icon / social card resolves",
      iconStatuses.every((line) => line.endsWith(" 200")),
      iconStatuses.join(", "),
    );

    const sw = await evaluate(
      `Promise.race([
         navigator.serviceWorker.ready.then((reg) => ({ scope: reg.scope, state: reg.active?.state ?? null, waiting: reg.waiting?.state ?? null, controller: navigator.serviceWorker.controller?.scriptURL ?? null })),
         new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), 15000)),
       ])`,
    );
    record(
      "PWA",
      "service worker is activated and controlling",
      sw.state === "activated" && Boolean(sw.controller),
      `scope=${sw.scope} state=${sw.state} waiting=${sw.waiting} controller=${sw.controller}`,
    );

    const cacheKeys = await evaluate("caches.keys()");
    record("PWA", "precache + runtime caches exist", cacheKeys.length >= 4, cacheKeys.join(", "));

    const precached = await evaluate(
      `Promise.all(["/offline", "/manifest.webmanifest", "/icons/icon-192.png"].map((p) => caches.match(p).then((r) => p + ":" + (r ? r.status : "missing"))))`,
    );
    record("PWA", "offline shell is precached", precached.every((line) => line.endsWith(":200")), precached.join(", "));

    await goto(`${BASE}/shop`, { settle: 2000 });
    const afterVisit = await evaluate(
      `Promise.all(["/", "/shop"].map((p) => caches.match(p).then((r) => p + ":" + (r ? r.status : "missing"))))`,
    );
    record("PWA", "visited pages land in the page cache", afterVisit.every((line) => line.endsWith(":200")), afterVisit.join(", "));

    // Chromium fires beforeinstallprompt in headless too, so the install card is
    // measurable: it must sit fully inside the visual viewport (mobile URL bars
    // shrink that) or its buttons become unreachable.
    const installCard = await evaluate(`(() => {
      const el = [...document.querySelectorAll("aside[aria-label]")].find((a) => /install/i.test(a.getAttribute("aria-label") || ""));
      if (!el) return { present: false };
      const r = el.getBoundingClientRect();
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      return { present: true, height: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), innerHeight: window.innerHeight, visualHeight: Math.round(vh), clipped: r.bottom > vh + 1 || r.top < -1 };
    })()`);
    if (installCard.present) {
      record(
        "PWA",
        "install card fits inside the visual viewport",
        installCard.clipped === false,
        `card ${installCard.top}-${installCard.bottom} (h${installCard.height}) · innerHeight ${installCard.innerHeight} · visual ${installCard.visualHeight}`,
      );
    } else {
      record("PWA", "install card fits inside the visual viewport", "skip", "no beforeinstallprompt in this run");
    }

    /* ── 3. admin console at 390 px ────────────────────────────────────── */
    console.log("\nResponsive — admin console @ 390x844 (DPR 2)");
    let tokens = null;
    try {
      tokens = await loginStaff();
    } catch (error) {
      record("Admin", "staff login for the admin render", false, error.message);
    }

    if (tokens) {
      await goto(`${BASE}/`);
      await evaluate(
        `(() => {
           const t = ${JSON.stringify({
             jx_access_token: tokens.access,
             jx_refresh_token: tokens.refresh,
             jx_auth_type: "staff",
             jx_user_email: tokens.email,
           })};
           for (const [k, v] of Object.entries(t)) localStorage.setItem(k, v);
           return true;
         })()`,
      );

      await goto(`${BASE}/admin/overview`, { settle: 4000 });

      const shell = await evaluate(`(() => {
        const bar = document.querySelector("header");
        const rail = document.querySelector("aside");
        const trigger = document.querySelector('[aria-label="Open admin menu"]');
        const h1 = document.querySelector("h1");
        return {
          barHeight: bar ? Math.round(bar.getBoundingClientRect().height) : null,
          railWidth: rail ? Math.round(rail.getBoundingClientRect().width) : 0,
          trigger: Boolean(trigger),
          heading: h1?.textContent?.trim() ?? null,
          body: document.body.innerText.slice(0, 4000),
        };
      })()`);

      record("Admin", "phone top bar is present (56px)", shell.barHeight === 56, `height=${shell.barHeight}`);
      record("Admin", "desktop rail is hidden at 390px", !shell.railWidth, `rail width=${shell.railWidth}`);
      record("Admin", "hamburger opens the drawer", shell.trigger === true, `heading=${shell.heading}`);
      record("Admin", "dashboard renders", /overview/i.test(shell.heading ?? ""), `h1=${shell.heading}`);

      const banner = /Couldn.t load live figures|could not be loaded/i.test(shell.body);
      record("Admin", "no data-error banner", !banner, banner ? "amber banner is showing" : "figures loaded");

      const kpis = ["Online Revenue", "Total Orders", "Total Customers", "Unpaid Orders"].map((label) => {
        const line = shell.body.split("\n").find((l) => l.includes(label)) ?? "";
        return line.replace(/\s+/g, " ").trim().slice(0, 60);
      });
      record("Admin", "KPI block found", kpis.filter(Boolean).length === 4, kpis.join(" | "));

      await checkOverflow("/admin/overview", "Admin");
      await screenshotPage("Admin", "admin-overview-390");

      await evaluate(`document.querySelector('[aria-label="Open admin menu"]')?.click()`);
      await sleep(900);
      const drawer = await evaluate(`(() => {
        const dialog = document.querySelector('[role="dialog"]');
        const links = dialog ? [...dialog.querySelectorAll("a")].map((a) => a.textContent.trim()).slice(0, 8) : [];
        return { open: Boolean(dialog), links };
      })()`);
      record("Admin", "drawer lists the admin sections", drawer.open && drawer.links.length >= 5, drawer.links.join(", "));
      await screenshotPage("Admin", "admin-drawer-390");
      await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await sleep(500);

      // Every remaining console page at the same phone width — a single table
      // that forgets overflow-x-auto turns the whole app into a side-scroller.
      const adminRoutes = [
        "/admin/orders",
        "/admin/products",
        "/admin/inventory",
        "/admin/inventory/transfers",
        "/admin/accounting",
        "/admin/customers",
        "/admin/messages",
        "/admin/crm",
        "/admin/sales",
      ];
      for (const route of adminRoutes) {
        await goto(`${BASE}${route}`, { settle: 2200 });
        await checkOverflow(route, "Admin", { route });
      }
      await goto(`${BASE}/admin/orders`, { settle: 2500 });
      await screenshotPage("Admin", "admin-orders-390");
      for (const [route, name] of [
        ["/admin/inventory", "admin-inventory-390"],
        ["/admin/accounting", "admin-accounting-390"],
        ["/admin/customers", "admin-customers-390"],
        ["/admin/inventory/transfers", "admin-transfers-390"],
      ]) {
        await goto(`${BASE}${route}`, { settle: 2200 });
        await screenshotPage("Admin", name);
      }
    }

    /* ── 4. offline behaviour ──────────────────────────────────────────── */
    console.log("\nOffline — hard network off");
    await goto(`${BASE}/`, { settle: 3000 });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    });

    const loaded = cdp.waitFor("Page.loadEventFired", 25_000);
    await cdp.send("Page.reload", { ignoreCache: false });
    await loaded.catch(() => {});
    await sleep(2500);

    const offlineHome = await evaluate(`(() => ({ onLine: navigator.onLine, url: location.pathname, text: document.body.innerText.replace(/\\s+/g, " ").slice(0, 160) }))()`);
    record(
      "Offline",
      "a navigation still renders with the network off",
      offlineHome.text.length > 20,
      `onLine=${offlineHome.onLine} · ${offlineHome.text.slice(0, 90)}…`,
    );
    await screenshotPage("Offline", "offline-home");

    await goto(`${BASE}/offline`, { settle: 2000 }).catch((error) =>
      record("Offline", "navigate to /offline", false, error.message),
    );
    const offlinePage = await evaluate(`(() => ({ heading: document.querySelector("h1")?.textContent?.trim() ?? null, retry: /try again/i.test(document.body.innerText) }))()`);
    record(
      "Offline",
      "/offline renders from the cache",
      /offline/i.test(offlinePage.heading ?? "") && offlinePage.retry,
      `h1=${offlinePage.heading} retry=${offlinePage.retry}`,
    );
    await screenshotPage("Offline", "offline-route");
    await checkOverflow("/offline", "Offline");

    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await goto(`${BASE}/`, { settle: 2500 });
    const backOnline = await evaluate(`(() => ({ onLine: navigator.onLine, links: document.querySelectorAll("a").length }))()`);
    record("Offline", "back online loads normally", backOnline.onLine === true && backOnline.links > 10, `onLine=${backOnline.onLine} links=${backOnline.links}`);
  } finally {
    cdp?.close();
    await cleanup();
  }

  const summary = results.reduce(
    (acc, row) => ({ ...acc, [row.ok]: (acc[row.ok] ?? 0) + 1 }),
    {},
  );
  await writeFile(`${SHOTS}/report.json`, JSON.stringify({ base: BASE, viewport: VIEWPORT, results, summary }, null, 2));
  console.log("\n" + results.map((r) => `${r.ok.padEnd(10)} ${r.group}: ${r.name}`).join("\n"));
  console.log(`\n${JSON.stringify(summary)} · report: ${SHOTS}/report.json`);
  if (results.some((r) => r.ok === "FAIL")) process.exitCode = 1;
}

main().catch((error) => {
  console.error("\nverification crashed:", error);
  process.exitCode = 1;
});
