/**
 * End-to-end check for the courier / tracking admin flow, at phone width:
 *
 *   /admin/orders  →  open the "courier & tracking" dialog for one order,
 *                     fill it in, save
 *   ±every write  →  GET /storefront/orders/track must show the courier block
 *   /track-order   →  the customer page renders the progress strip + courier
 *
 * Needs a real probe order (api/scratch/probe-order.cjs create) and a running
 * build of this app; nothing else is written.
 *
 *   BASE_URL=http://localhost:8081 \
 *   API_BASE=http://localhost:3001/api/v1 \
 *   STAFF_EMAIL=… STAFF_PASSWORD=… \
 *   PROBE_ORDER=JX-PROBE-123 PROBE_EMAIL=…@jadexpress.test \
 *   node scripts/verify-courier-ui.mjs
 */
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";

const BASE = (process.env.BASE_URL ?? "http://localhost:8081").replace(/\/$/, "");
const API = (process.env.API_BASE ?? "http://localhost:3001/api/v1").replace(/\/$/, "");
const EMAIL = process.env.STAFF_EMAIL ?? "";
const PASSWORD = process.env.STAFF_PASSWORD ?? "";
const PROBE_ORDER = process.env.PROBE_ORDER ?? "";
const PROBE_EMAIL = process.env.PROBE_EMAIL ?? "";
const PORT = Number(process.env.CDP_PORT ?? 9335);
const SHOTS = process.env.SHOTS_DIR ?? "/tmp/jx-courier-shots";
const CHROME =
  process.env.CHROME_BIN ??
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const PROFILE = `/tmp/jx-courier-profile-${Date.now()}`;

const VIEWPORT = { width: 390, height: 844, dsf: 2 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
const results = [];
function record(name, ok, detail = "") {
  results.push({ name, status: ok === true ? "PASS" : ok === "skip" ? "SKIP" : "FAIL", detail });
  const mark = ok === true ? "PASS" : ok === "skip" ? "SKIP" : "FAIL";
  console.log(`  [${mark}] ${name}${detail ? ` — ${detail}` : ""}`);
  if (ok === false) failures++;
}

/* ── CDP client ───────────────────────────────────────────────────────────── */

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

let cdp;

async function evaluate(expression) {
  const res = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.exceptionDetails) {
    throw new Error(
      res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? "eval failed",
    );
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
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: false,
  });
  const file = `${SHOTS}/${name}.png`;
  await writeFile(file, Buffer.from(data, "base64"));
  return file;
}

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
      `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
      "about:blank",
    ],
    { stdio: "ignore", detached: false },
  );

  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = pages.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return { child, page };
    } catch {
      /* still booting */
    }
    await sleep(150);
  }
  throw new Error("Chrome did not expose a debugging target");
}

async function loginStaff() {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`staff login failed: ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
  const data = json?.data ?? json;
  if (!data?.accessToken) throw new Error("staff login returned no token");
  return {
    access: data.accessToken,
    refresh: data.refreshToken,
    email: data.staff?.email ?? EMAIL,
  };
}

async function trackOrder() {
  const url =
    `${API}/storefront/orders/track?orderNumber=${encodeURIComponent(PROBE_ORDER)}` +
    `&email=${encodeURIComponent(PROBE_EMAIL)}`;
  const res = await fetch(url);
  const json = await res.json().catch(() => null);
  return json?.data ?? json;
}

/* ── main ─────────────────────────────────────────────────────────────────── */

async function main() {
  if (!PASSWORD || !PROBE_ORDER) {
    console.error("STAFF_PASSWORD and PROBE_ORDER are required");
    process.exit(2);
  }

  await mkdir(SHOTS, { recursive: true });
  const { child } = await launchChrome();

  try {
    const pages = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = pages.find((t) => t.type === "page");
    cdp = await new Cdp(page.webSocketDebuggerUrl).ready();

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: VIEWPORT.dsf,
      mobile: true,
    });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

    console.log(`\nCourier admin flow @ ${VIEWPORT.width}x${VIEWPORT.height} — ${BASE}`);

    const tokens = await loginStaff();
    record("staff login", true, tokens.email);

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

    /* ── 1. the order card offers the courier action ─────────────────────── */
    await goto(`${BASE}/admin/orders`, { settle: 4500 });

    const before = await trackOrder();
    record("probe order exists before the UI write", Boolean(before?.orderNumber), before?.orderNumber);

    const listing = await evaluate(`(() => ({
      path: location.pathname,
      cards: document.querySelectorAll("li").length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.innerText.replace(/\\s+/g, " ").slice(0, 220),
    }))()`);
    record(
      "admin orders page rendered",
      listing.cards > 0,
      `${listing.path} · ${listing.cards} li · ${listing.body}`,
    );
    record(
      "admin orders page does not scroll sideways",
      listing.overflow <= 0,
      `overflow ${listing.overflow}px`,
    );

    const card = await evaluate(`(() => {
      const needle = ${JSON.stringify(`Courier and tracking for ${PROBE_ORDER}`)};
      const action = document.querySelector('button[aria-label="' + needle + '"]');
      const li = action?.closest("li") ?? null;
      return {
        found: Boolean(li),
        action: action ? action.textContent.replace(/\\s+/g, " ").trim() : null,
        units: li ? /1 unit/.test(li.textContent) : false,
      };
    })()`);
    record("phone card found for the probe order", card.found === true);
    record(
      "card shows the courier button (with the saved summary)",
      Boolean(card.action),
      card.action ?? "no button matched",
    );
    record("card counts the line item", card.units === true, "1 unit expected");
    await shot("admin-orders-courier");

    /* ── 2. open the dialog ──────────────────────────────────────────────── */
    await evaluate(`(() => {
      const needle = ${JSON.stringify(`Courier and tracking for ${PROBE_ORDER}`)};
      document.querySelector('button[aria-label="' + needle + '"]')?.click();
      return true;
    })()`);
    await sleep(900);

    const dialog = await evaluate(`(() => {
      const d = document.querySelector('[role="dialog"]');
      if (!d) return { open: false };
      const fields = [...d.querySelectorAll("input, textarea, select, button[role=combobox]")].map(
        (el) => el.id || el.tagName.toLowerCase(),
      );
      return {
        open: true,
        title: d.querySelector("h2")?.textContent?.trim() ?? "",
        fields,
        fits: d.scrollWidth <= d.clientWidth + 1,
        width: Math.round(d.getBoundingClientRect().width),
      };
    })()`);
    record("courier dialog opens", dialog.open === true);
    record("dialog is titled for courier work", /courier/i.test(dialog.title ?? ""), dialog.title ?? "");
    record(
      "dialog has status, courier, service, waybill, eta, note",
      ["delivery-status", "delivery-provider", "delivery-service", "delivery-tracking", "delivery-eta", "delivery-note"].every(
        (id) => (dialog.fields ?? []).includes(id),
      ),
      (dialog.fields ?? []).join(", "),
    );
    record("dialog fits 390px", dialog.fits === true, `width ${dialog.width}`);
    await shot("courier-dialog-390");

    /* ── 3. fill it in and save ──────────────────────────────────────────── */
    const filled = await evaluate(`(() => {
      const set = (id, value) => {
        const el = document.getElementById(id);
        if (!el) return false;
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      };
      return [
        set("delivery-provider", "Speedaf Express"),
        set("delivery-service", "Same-day"),
        set("delivery-tracking", "SPD-UI-7788"),
        set("delivery-eta", "Tomorrow by noon"),
        set("delivery-note", "Courier collected the parcel from Dzorwulu."),
      ].every(Boolean);
    })()`);
    record("all fields accept input", filled === true);

    await evaluate(`(() => {
      const d = document.querySelector('[role="dialog"]');
      const save = [...d.querySelectorAll("button")].find((b) => /save/i.test(b.textContent));
      if (!save) return false;
      save.click();
      return true;
    })()`);
    await sleep(3000);

    const afterSave = await evaluate(`(() => ({
      dialog: Boolean(document.querySelector('[role="dialog"]')),
      toast: document.querySelector('[data-sonner-toast]')?.textContent?.trim() ?? "",
    }))()`);
    record("dialog closes after saving", afterSave.dialog === false);
    record(
      "a success toast is shown",
      /updated|delivered/i.test(afterSave.toast ?? ""),
      afterSave.toast || "no toast seen",
    );
    await shot("admin-orders-after-save");

    /* ── 4. the API (what the customer sees) carries the courier ─────────── */
    const after = await trackOrder();
    const courier = after?.shippingAddress?.courier ?? {};
    record("waybill stored", courier.trackingNumber === "SPD-UI-7788", courier.trackingNumber);
    record("courier stored", courier.provider === "Speedaf Express", courier.provider);
    record("service stored", courier.service === "Same-day", courier.service);
    record("eta stored", courier.eta === "Tomorrow by noon", courier.eta);
    const lastEvent = (after?.timeline ?? []).at(-1);
    record(
      "timeline carries the admin note",
      lastEvent?.note === "Courier collected the parcel from Dzorwulu.",
      lastEvent?.note,
    );

    /* ── 5. the customer tracking page renders it ────────────────────────── */
    await goto(
      `${BASE}/track-order?order=${encodeURIComponent(PROBE_ORDER)}&email=${encodeURIComponent(PROBE_EMAIL)}`,
      { settle: 4000 },
    );

    // The order panel sits below the search form — bring it into view so the
    // screenshot actually shows the progress strip and courier card.
    await evaluate(`(() => {
      const needle = ${JSON.stringify(PROBE_ORDER)};
      const card = [...document.querySelectorAll("div")].find(
        (el) => String(el.className).includes("overflow-hidden") && el.textContent.includes(needle),
      );
      card?.scrollIntoView({ block: "start" });
      window.scrollBy(0, -80);
      const dismiss = document.querySelector('[aria-label="Not now"]');
      dismiss?.click();
      return Boolean(card);
    })()`);
    await sleep(700);

    const view = await evaluate(`(() => {
      const body = document.body.innerText;
      const de = document.documentElement;
      return {
        body: body.slice(0, 3000),
        overflow: de.scrollWidth - de.clientWidth,
      };
    })()`);
    record("tracking page shows the order", view.body.includes(PROBE_ORDER));
    record("tracking page shows the courier", view.body.includes("Speedaf Express"), "Speedaf Express");
    record("tracking page shows the waybill", view.body.includes("SPD-UI-7788"), "SPD-UI-7788");
    record(
      "tracking page shows the delivery note",
      view.body.includes("Courier collected the parcel from Dzorwulu."),
    );
    record(
      "progress strip has all four stages",
      ["Placed", "Confirmed", "On the way", "Delivered"].every((s) => view.body.includes(s)),
    );
    record("tracking page does not scroll sideways", view.overflow <= 0, `overflow ${view.overflow}px`);
    await shot("track-order-courier-390");

    // Second frame: the courier card itself, which lives under the map.
    await evaluate(`(() => {
      const el = [...document.querySelectorAll("div")].find((d) =>
        /Discovery|Tracking\\s+SPD-UI-7788|Courier/.test(d.textContent ?? "") &&
        d.querySelectorAll("p").length <= 6 &&
        /Tracking/.test(d.textContent ?? ""),
      );
      el?.scrollIntoView({ block: "center" });
      return Boolean(el);
    })()`);
    await sleep(600);
    await shot("track-order-courier-card-390");
  } finally {
    cdp?.close();
    try {
      child.kill("SIGKILL");
    } catch {
      /* ignore */
    }
    await rm(PROFILE, { recursive: true, force: true }).catch(() => {});
  }

  const passed = results.filter((r) => r.status === "PASS").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  await writeFile(`${SHOTS}/report.json`, JSON.stringify({ passed, skipped, failures, results }, null, 2));
  console.log(`\n${passed} pass · ${skipped} skip · ${failures} fail`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("ABORT", err?.message ?? err);
  process.exit(1);
});
