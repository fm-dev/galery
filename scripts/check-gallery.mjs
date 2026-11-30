import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

// Run against the local dev/production server; uses its own disposable Chrome profile.
const url = process.env.GALLERY_TEST_URL || "http://127.0.0.1:3000";
const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((file) => file && existsSync(file));
assert(chrome, "Chrome/Edge tidak ditemukan. Atur CHROME_PATH.");
assert((await fetch(url)).ok, "Jalankan npm run dev terlebih dahulu.");
const profile = await mkdtemp(path.join(tmpdir(), "galery-browser-test-"));
const child = spawn(
  chrome,
  [
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${profile}`,
    "--remote-debugging-port=0",
    "about:blank",
  ],
  { stdio: "ignore", windowsHide: true },
);
let socket;
let nextId = 0;
const pending = new Map();
const exceptions = [];
const pausedImages = new Set();

async function waitFor(check, label, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    if (await check()) return;
    await delay(100);
  }
  throw new Error(`Timeout: ${label}`);
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`CDP timeout: ${method}`));
    }, 15000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      result.exceptionDetails.exception?.description ||
        result.exceptionDetails.text,
    );
  return result.result.value;
}

const ready = (expression, label) => waitFor(() => evaluate(expression), label);
async function fill(selector, value) {
  await evaluate(
    `(() => { const input = document.querySelector(${JSON.stringify(selector)}); input.focus(); input.select(); })()`,
  );
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Backspace",
    code: "Backspace",
    windowsVirtualKeyCode: 8,
    nativeVirtualKeyCode: 8,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Backspace",
    code: "Backspace",
    windowsVirtualKeyCode: 8,
    nativeVirtualKeyCode: 8,
  });
  if (value) await send("Input.insertText", { text: value });
}

async function chooseTheme(preference) {
  await evaluate(
    `(() => { const toggle = document.querySelector('.theme-switcher'); if (toggle.getAttribute('aria-checked') !== ${JSON.stringify(String(preference === "dark"))}) toggle.click(); })()`,
  );
  await ready(
    `document.documentElement.dataset.theme === ${JSON.stringify(preference)} && document.querySelector('.theme-switcher').getAttribute('aria-checked') === ${JSON.stringify(String(preference === "dark"))}`,
    `theme preference ${preference}`,
  );
}

const emulateTheme = (scheme) =>
  send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: scheme }],
  });

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  await waitFor(() => existsSync(portFile), "Chrome startup");
  const port = (await readFile(portFile, "utf8")).split("\n")[0];
  const pages = await (
    await fetch(`http://127.0.0.1:${port}/json/list`)
  ).json();
  socket = new WebSocket(
    pages.find((page) => page.type === "page").webSocketDebuggerUrl,
  );
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const data = JSON.parse(event.data);
    if (data.method === "Fetch.requestPaused")
      pausedImages.add(data.params.requestId);
    if (data.method === "Runtime.exceptionThrown")
      exceptions.push(
        data.params.exceptionDetails.exception?.description ||
          data.params.exceptionDetails.text,
      );
    const request = pending.get(data.id);
    if (!request) return;
    clearTimeout(request.timer);
    pending.delete(data.id);
    if (data.error) request.reject(new Error(data.error.message));
    else request.resolve(data.result);
  });
  await send("Page.enable");
  await send("Runtime.enable");
  await emulateTheme("light");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url });
  await ready(
    "document.querySelectorAll('.pin-card').length > 0",
    "initial gallery",
  );
  const total = await evaluate(
    "Number(document.querySelector('.masonry').dataset.total)",
  );
  const initialCount = Math.min(20, total);
  assert.equal(
    await evaluate("document.querySelectorAll('.pin-card').length"),
    initialCount,
  );
  assert(
    await evaluate(
      "[...document.querySelectorAll('.pin-image')].every(image => image.src.includes('/_next/image') && image.src.includes('api%2Fimages%2Fs3-'))",
    ),
    "Gallery must use optimized S3 images",
  );
  await ready(
    "[...document.querySelectorAll('.pin-image')].slice(0,1).every(image => image.complete && image.naturalWidth > 0)",
    "S3 image loads",
  );
  await waitFor(
    async () => {
      await send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "/",
        code: "Slash",
        windowsVirtualKeyCode: 191,
        nativeVirtualKeyCode: 191,
      });
      await send("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "/",
        code: "Slash",
        windowsVirtualKeyCode: 191,
        nativeVirtualKeyCode: 191,
      });
      return evaluate("document.activeElement?.id === 'gallery-search'");
    },
    "gallery hydration",
    450,
  );
  assert.equal(
    await evaluate("document.documentElement.dataset.theme"),
    "light",
  );
  await chooseTheme("dark");
  assert.equal(
    await evaluate(
      "document.querySelector('.theme-switcher').getAttribute('role')",
    ),
    "switch",
  );
  await evaluate("document.querySelector('.theme-switcher').focus()");
  for (const type of ["keyDown", "keyUp"]) {
    await send("Input.dispatchKeyEvent", {
      type,
      key: " ",
      code: "Space",
      windowsVirtualKeyCode: 32,
      nativeVirtualKeyCode: 32,
    });
  }
  await ready(
    "document.documentElement.dataset.theme === 'light'",
    "keyboard theme toggle",
  );
  await chooseTheme("dark");
  await ready("document.documentElement.dataset.theme === 'dark'", "dark mode");
  assert.equal(
    await evaluate("getComputedStyle(document.body).backgroundColor"),
    "rgb(23, 29, 25)",
  );
  assert(
    await evaluate(
      "getComputedStyle(document.querySelector('.wordmark .brand-dark')).display === 'block' && getComputedStyle(document.querySelector('.wordmark .brand-light')).display === 'none'",
    ),
  );
  assert.equal(
    await evaluate(
      "getComputedStyle(document.querySelector('.pin-image')).filter",
    ),
    "none",
  );
  const previousDocument = await evaluate("performance.timeOrigin");
  await send("Page.reload");
  await ready(
    `performance.timeOrigin !== ${previousDocument} && document.querySelector('.theme-switcher')?.getAttribute('aria-checked') === 'true' && document.documentElement.dataset.theme === 'dark'`,
    "theme persists after reload",
  );
  await emulateTheme("dark");
  await emulateTheme("light");
  assert.equal(
    await evaluate("document.documentElement.dataset.theme"),
    "dark",
  );
  await evaluate(
    "localStorage.removeItem('aya-iyan:theme:v1'); window.dispatchEvent(new StorageEvent('storage', { key: 'aya-iyan:theme:v1' }));",
  );
  await ready(
    "document.documentElement.dataset.theme === 'light'",
    "system light mode",
  );
  await emulateTheme("dark");
  await ready(
    "document.documentElement.dataset.theme === 'dark'",
    "live system dark mode",
  );
  await chooseTheme("light");
  assert.equal(
    await evaluate("document.documentElement.dataset.theme"),
    "light",
  );
  await evaluate(
    "localStorage.setItem('aya-iyan:theme:v1', 'dark'); window.dispatchEvent(new StorageEvent('storage', { key: 'aya-iyan:theme:v1', newValue: 'dark' }));",
  );
  await ready(
    "document.documentElement.dataset.theme === 'dark' && document.querySelector('.theme-switcher').getAttribute('aria-checked') === 'true'",
    "theme storage event synchronization",
  );
  await evaluate(
    "localStorage.setItem('aya-iyan:theme:v1', 'invalid'); window.dispatchEvent(new StorageEvent('storage', { key: 'aya-iyan:theme:v1', newValue: 'invalid' }));",
  );
  await ready(
    "document.documentElement.dataset.themePreference === 'system' && document.documentElement.dataset.theme === 'dark'",
    "invalid theme follows system",
  );
  await emulateTheme("light");
  await ready(
    "document.documentElement.dataset.theme === 'light'",
    "system updates to light",
  );
  await chooseTheme("light");
  console.log(
    "PASS light/dark theme, persistence, system changes, storage synchronization, and dark logos",
  );
  assert(
    await evaluate(
      "!document.querySelector('.profile-avatar, .top-profile, .top-upload, .create-nav, .mobile-create, input[type=file]')",
    ),
    "Visitor profile/create controls must be absent",
  );
  assert(
    await evaluate("!/(Buat pin|Karyaku)/i.test(document.body.innerText)"),
    "Removed features still visible",
  );
  await evaluate(
    "localStorage.setItem('galery:collection:v1', JSON.stringify({ savedIds: [], uploads: [{ id: 'local-legacy', title: 'Legacy private photo', image: 'data:image/webp;base64,YWJj', width: 1, height: 1, category: 'Fotografi', tags: [], source: 'Pribadi' }] })); window.dispatchEvent(new Event('storage'));",
  );
  assert.equal(
    await evaluate("Number(document.querySelector('.masonry').dataset.total)"),
    total,
  );
  assert(
    await evaluate("!document.body.innerText.includes('Legacy private photo')"),
  );
  console.log(
    "PASS public gallery: no visitor profile, creation, or private-image controls",
  );
  if (total > initialCount) {
    await evaluate("document.querySelector('.load-more button').click()");
    await ready(
      `document.querySelectorAll('.pin-card').length === ${Math.min(40, total)}`,
      "load more images",
    );
    await evaluate("document.querySelector('.side-nav button').click()");
    await ready(
      `document.querySelectorAll('.pin-card').length === ${initialCount}`,
      "reset page size",
    );
  }
  await delay(700);

  const firstTitle = await evaluate(
    "document.querySelector('.pin-title').textContent.trim()",
  );
  await fill("#gallery-search", firstTitle);
  await ready(
    "document.querySelectorAll('.pin-card').length > 0 && document.querySelector('.feed-label h2').textContent.includes('Hasil untuk')",
    "live search",
  );
  await fill("#gallery-search", "");
  await ready(
    `document.querySelectorAll('.pin-card').length === ${initialCount}`,
    "clear search",
  );
  const albumCategories = await evaluate(
    "[...document.querySelectorAll('.category-chip')].slice(1).map(button => button.textContent.trim())",
  );
  const albumCounts = {};
  for (const category of albumCategories) {
    await evaluate(
      `[...document.querySelectorAll('.category-chip')].find(button => button.textContent.trim() === ${JSON.stringify(category)}).click()`,
    );
    await ready(
      `[...document.querySelectorAll('.category-chip')].find(button => button.textContent.trim() === ${JSON.stringify(category)})?.getAttribute('aria-pressed') === 'true'`,
      `category ${category}`,
    );
    assert(
      await evaluate(
        `[...document.querySelectorAll('.pin-meta')].every(item => item.textContent.includes(${JSON.stringify(category)}))`,
      ),
    );
    const count = await evaluate(
      "Number(document.querySelector('.masonry').dataset.total)",
    );
    assert(count > 0, `Album ${category} must contain images`);
    albumCounts[category] = count;
    if (category === "Prewed" || category === "Wedding") {
      assert(
        await evaluate(`[...document.querySelectorAll('.pin-image')].every(image => {
        const source = new URL(image.src).searchParams.get('url');
        const id = source.match(/s3-([A-Za-z0-9_-]+)/)[1];
        const key = atob(id.replaceAll('-', '+').replaceAll('_', '/'));
        return key.split('/').slice(0, -1).some(folder => folder.toLowerCase() === ${JSON.stringify(category.toLowerCase())});
      })`),
        `Album ${category} contains an image from another path`,
      );
    }
    console.log(`PASS album ${category}: ${count} photos`);
  }
  await fill("#gallery-search", "qzx-no-result");
  await ready(
    "!!document.querySelector('.empty-gallery')",
    "search empty state",
  );
  await evaluate("document.querySelector('.empty-gallery button').click()");
  await ready(
    `document.querySelectorAll('.pin-card').length === ${initialCount}`,
    "reset filters",
  );
  console.log("PASS search, category, empty state, reset");

  const alternatingCount = Math.min(
    initialCount,
    2 * Math.min(albumCounts.Prewed || 0, albumCounts.Wedding || 0),
  );
  const mixedAlbums = await evaluate(
    "[...document.querySelectorAll('.pin-meta')].map(item => item.textContent.trim().startsWith('Prewed') ? 'Prewed' : item.textContent.trim().startsWith('Wedding') ? 'Wedding' : 'Other')",
  );
  for (let index = 0; index < alternatingCount; index++) {
    assert.equal(
      mixedAlbums[index],
      index % 2 === 0 ? "Prewed" : "Wedding",
      `Album order at index ${index}`,
    );
  }
  if (total > initialCount) {
    await evaluate("document.querySelector('.load-more button').click()");
    await ready(
      `document.querySelectorAll('.pin-card').length === ${Math.min(40, total)}`,
      "load more mixed albums",
    );
    const expanded = await evaluate(
      "[...document.querySelectorAll('.pin-meta')].map(item => item.textContent.trim().startsWith('Prewed') ? 'Prewed' : item.textContent.trim().startsWith('Wedding') ? 'Wedding' : 'Other')",
    );
    const limit = Math.min(
      expanded.length,
      2 * Math.min(albumCounts.Prewed || 0, albumCounts.Wedding || 0),
    );
    for (let index = 0; index < limit; index++)
      assert.equal(expanded[index], index % 2 === 0 ? "Prewed" : "Wedding");
    await evaluate("document.querySelector('.side-nav button').click()");
    await ready(
      `document.querySelectorAll('.pin-card').length === ${initialCount}`,
      "reset mixed page size",
    );
  }
  console.log("PASS alternating Prewed/Wedding ordering and load more");

  await evaluate("document.querySelector('.save-pin').click()");
  await ready(
    "document.querySelectorAll('.save-pin.is-saved').length === 1",
    "save pin",
  );
  assert(
    await evaluate(
      "JSON.parse(localStorage.getItem('galery:collection:v1')).uploads.length === 1",
    ),
    "Legacy data must remain intact",
  );
  assert(
    await evaluate(
      "!Object.hasOwn(JSON.parse(localStorage.getItem('galery:favorites:v1')), 'uploads')",
    ),
    "New storage must contain favorites only",
  );
  await send("Page.reload");
  await ready(
    "document.querySelectorAll('.save-pin.is-saved').length === 1",
    "save survives reload",
  );
  await evaluate(
    "document.querySelector('.side-nav button:nth-child(2)').click()",
  );
  await ready(
    "document.querySelectorAll('.pin-card').length === 1",
    "saved collection",
  );
  await evaluate("document.querySelector('.save-pin').click()");
  await ready("!!document.querySelector('.empty-gallery')", "remove saved pin");
  await evaluate("document.querySelector('.side-nav button').click()");
  await ready(
    `document.querySelectorAll('.pin-card').length === ${initialCount}`,
    "back to explore",
  );
  console.log("PASS save, reload persistence, collection, unsave");

  await chooseTheme("dark");
  await evaluate("document.querySelector('.pin-open').click()");
  await ready("!!document.querySelector('.pin-detail[open]')", "detail dialog");
  assert.equal(
    await evaluate(
      "getComputedStyle(document.querySelector('.pin-detail')).backgroundColor",
    ),
    "rgb(23, 29, 25)",
  );
  assert(
    await evaluate(
      "document.querySelector('dialog').contains(document.activeElement)",
    ),
    "Dialog focus escaped",
  );
  assert(
    await evaluate(
      "document.querySelector('.download-button').hasAttribute('download')",
    ),
    "Missing download",
  );
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await ready("!document.querySelector('dialog')", "Escape closes dialog");
  await chooseTheme("light");
  console.log("PASS detail dialog, focus, download, Escape");

  await evaluate("document.querySelector('.toast.visible button')?.click()");

  await mkdir(".taste-skill/shots", { recursive: true });
  for (const [width, height, columns] of [
    [1440, 1000, 5],
    [1024, 768, 4],
    [768, 1024, 3],
    [390, 844, 2],
    [320, 760, 2],
  ]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 640,
    });
    await delay(200);
    assert(
      await evaluate(
        "!document.querySelector('.profile-avatar, .top-profile, .top-upload, .create-nav, .mobile-create, input[type=file]')",
      ),
    );
    assert(
      await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),
      `Horizontal overflow at ${width}`,
    );
    assert.equal(
      await evaluate(
        "Number(getComputedStyle(document.querySelector('.masonry')).columnCount)",
      ),
      columns,
    );
    if (width < 640)
      assert(
        await evaluate(
          "getComputedStyle(document.querySelector('.mobile-nav')).display === 'flex'",
        ),
      );
    if (width === 1440 || width === 390) {
      const screenshot = await send("Page.captureScreenshot", {
        format: "png",
      });
      await writeFile(
        `.taste-skill/shots/viewport-${width}.png`,
        Buffer.from(screenshot.data, "base64"),
      );
      await chooseTheme("dark");
      await delay(250);
      assert(
        await evaluate(
          "document.documentElement.scrollWidth <= innerWidth + 1",
        ),
        `Dark mode overflow at ${width}`,
      );
      const darkShot = await send("Page.captureScreenshot", { format: "png" });
      await writeFile(
        `.taste-skill/shots/dark-viewport-${width}.png`,
        Buffer.from(darkShot.data, "base64"),
      );
      await chooseTheme("light");
    }
    console.log(`PASS responsive ${width}px (${columns} columns, no overflow)`);
  }
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const firstImageSource = await evaluate(
    "new URL(document.querySelector('.pin-image').src).searchParams.get('url')",
  );
  await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  await send("Network.setBlockedURLs", {
    urls: [`*${encodeURIComponent(firstImageSource)}*`],
  });
  await send("Page.reload", { ignoreCache: true });
  await ready("!!document.querySelector('.pin-card .image-retry')", "failed image retry");
  assert(
    await evaluate(`(() => {
      const button = document.querySelector('.pin-card .image-retry');
      const box = button.getBoundingClientRect();
      return button.textContent.trim() === '' && !!button.querySelector('svg') &&
        button.getAttribute('aria-label').startsWith('Muat ulang gambar ') &&
        box.width >= 44 && box.height >= 44;
    })()`),
    "Retry must be an accessible icon with a 44px target",
  );
  const retryShot = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(".taste-skill/shots/image-retry.png", Buffer.from(retryShot.data, "base64"));
  await evaluate("document.querySelector('.pin-card .image-retry').click()");
  await ready(
    "document.querySelector('.pin-card .image-retry')?.disabled === false",
    "retry remains available after repeated failure",
  );
  assert.equal(await evaluate(
    "document.querySelector('.pin-card .image-retry-status').textContent.trim()",
  ), "Gagal memuat. Coba lagi.");
  await send("Network.setBlockedURLs", { urls: [] });
  await send("Fetch.enable", {
    patterns: [{ urlPattern: `*${encodeURIComponent(firstImageSource)}*` }],
  });
  await evaluate("document.querySelector('.pin-card .image-retry').click()");
  await waitFor(() => pausedImages.size > 0, "pending retry request");
  assert(await evaluate(`(() => {
    const card = document.querySelector('.pin-card');
    const skeleton = card.querySelector('.image-skeleton');
    const image = card.querySelector('.pin-image');
    return skeleton?.getAttribute('aria-hidden') === 'true' &&
      skeleton.getBoundingClientRect().height > 0 &&
      image.getAttribute('aria-busy') === 'true' &&
      getComputedStyle(image).opacity === '0' &&
      card.querySelector('.image-retry').disabled;
  })()`), "Skeleton must cover the pending image during retry");
  await send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-reduced-motion", value: "no-preference" },
      { name: "prefers-color-scheme", value: "light" },
    ],
  });
  const shimmerPosition = () => evaluate(
    "getComputedStyle(document.querySelector('.pin-card .image-skeleton'), '::after').backgroundPositionX",
  );
  const firstShimmerPosition = await shimmerPosition();
  await delay(250);
  assert.notEqual(await shimmerPosition(), firstShimmerPosition, "Skeleton shimmer must visibly advance while loading");
  assert(await evaluate(`(() => {
    const card = document.querySelector('.pin-card');
    const button = card.querySelector('.image-retry');
    const status = card.querySelector('.image-retry-status');
    return status.textContent.trim() === 'Memuat ulang…' &&
      status.getAttribute('role') === 'status' &&
      status.getBoundingClientRect().top >= button.getBoundingClientRect().bottom &&
      getComputedStyle(button.querySelector('svg')).animationName === 'image-retry-spin';
  })()`), "Retry shows a spinner and loading status below the button");
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  assert.equal(await evaluate(
    "getComputedStyle(document.querySelector('.pin-card .image-skeleton'), '::after').animationName",
  ), "none", "Skeleton respects reduced motion");
  await send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-reduced-motion", value: "no-preference" },
      { name: "prefers-color-scheme", value: "light" },
    ],
  });
  await delay(350);
  const skeletonShot = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(".taste-skill/shots/image-skeleton.png", Buffer.from(skeletonShot.data, "base64"));
  await send("Fetch.disable");
  pausedImages.clear();
  await ready(
    "!document.querySelector('.pin-card:first-child .image-retry, .pin-card:first-child .image-skeleton') && document.querySelector('.pin-image').naturalWidth > 0 && document.querySelector('.pin-image').getAttribute('aria-busy') === 'false'",
    "image recovers after retry",
  );
  assert(await evaluate("!document.querySelector('dialog[open]')"), "Retry must not open detail");
  assert.equal(await evaluate(
    "document.querySelector('.pin-card .image-retry-status').textContent.trim()",
  ), "", "Loading status clears once the image loads");
  console.log("PASS icon-only accessible retry, repeated failure, successful recovery");
  await send("Fetch.enable", {
    patterns: [{ urlPattern: `*${encodeURIComponent(firstImageSource)}*` }],
  });
  await evaluate("document.querySelector('.pin-open').click()");
  await waitFor(() => pausedImages.size > 0, "pending detail image");
  assert(await evaluate(
    "!!document.querySelector('.detail-image .image-skeleton') && document.querySelector('.detail-image img').getAttribute('aria-busy') === 'true'",
  ), "Detail displays a skeleton while loading");
  await send("Fetch.disable");
  pausedImages.clear();
  await ready(
    "!document.querySelector('.detail-image .image-skeleton') && document.querySelector('.detail-image img').naturalWidth > 0",
    "detail skeleton clears on load",
  );
  console.log("PASS feed and detail skeleton loading, recovery, reduced motion");
  assert.equal(exceptions.length, 0, exceptions.join("\n"));
  console.log("Gallery browser checks passed.");
} catch (error) {
  if (socket?.readyState === WebSocket.OPEN) {
    console.error(
      "Browser diagnostic:",
      await evaluate(
        "({ search: document.querySelector('#gallery-search')?.value, cards: document.querySelectorAll('.pin-card').length, text: document.body.innerText.slice(0, 1200) })",
      ),
    );
  }
  console.error("Browser exceptions:", exceptions);
  throw error;
} finally {
  socket?.close();
  child.kill();
  for (const request of pending.values()) clearTimeout(request.timer);
  const relative = path.relative(tmpdir(), profile);
  if (
    relative.startsWith("galery-browser-test-") &&
    !relative.includes(path.sep)
  ) {
    await delay(500);
    await rm(profile, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 300,
    }).catch(() => {});
  }
}
