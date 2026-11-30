import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const url = "http://127.0.0.1:3217";
const output = "docs/tasks/GALERY-IMG-RETRY";
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
assert(chrome, "Existing Chrome/Edge required; no downloads");
const profile = await mkdtemp(path.join(tmpdir(), "galery-img-retry-browser-"));
const child = spawn(chrome, ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-pings", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank"], { stdio: "ignore", windowsHide: true });
let socket;
let nextId = 0;
const pending = new Map();
const requests = [];
const failures = new Map();
const network = [];
const exceptions = [];
const checks = [];
const pass = (text) => { checks.push(text); console.log(`PASS ${text}`); };
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout ${method}`)); }, 30000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function ready(expression, label) {
  for (let i = 0; i < 250; i++) {
    if (await evaluate(expression)) return;
    await delay(100);
  }
  throw new Error(`Timeout ${label}`);
}
const card = (n) => `.pin-card:nth-child(${n})`;
const image = (n) => `${card(n)} .pin-image`;
const retry = (n) => `${card(n)} .image-retry`;
const has = (selector) => `!!document.querySelector(${JSON.stringify(selector)})`;
const loaded = (selector) => `(() => {const i=document.querySelector(${JSON.stringify(selector)}); return i?.complete && i.naturalWidth>0})()`;
const count = (src) => requests.filter((r) => r.url === src).length;
const current = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).currentSrc`);
async function click(selector) {
  const rect = await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)}); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, ...rect, button: "left", clickCount: 1 });
}
async function key(key, code, number) {
  for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: number, nativeVirtualKeyCode: number });
}
async function focusRetry(selector) {
  // Begin before the control, then use real Tab navigation to reach it.
  await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)}).previousElementSibling; e.tabIndex=-1; e.focus()})()`);
  await key("Tab", "Tab", 9);
  assert(await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(selector)})`), "Tab must focus retry");
}
async function quiet(src, expected) {
  await delay(700);
  assert.equal(count(src), expected, `No automatic retry for ${src}`);
}
async function intercept(params) {
  const target = new URL(params.request.url);
  if (!['http:', 'https:'].includes(target.protocol)) return send("Fetch.continueRequest", { requestId: params.requestId });
  if (target.origin !== url) {
    exceptions.push(`External resource blocked: ${target.origin}`);
    return send("Fetch.failRequest", { requestId: params.requestId, errorReason: "BlockedByClient" });
  }
  if (target.pathname !== "/_next/image") return send("Fetch.continueRequest", { requestId: params.requestId });
  const source = target.searchParams.get("url");
  const main = Number(target.searchParams.get("w")) >= 128;
  if (!failures.has(target.href)) failures.set(target.href, main ? source.endsWith("fixture-1") ? 1 : source.endsWith("fixture-3") ? 2 : source.endsWith("reset-error") ? Infinity : 0 : 0);
  const remaining = failures.get(target.href);
  const fail = remaining > 0;
  if (fail) failures.set(target.href, remaining - 1);
  requests.push({ url: target.href, source, requestId: params.networkId, response: fail ? 503 : "optimizer", at: Date.now() });
  if (fail) return send("Fetch.fulfillRequest", { requestId: params.requestId, responseCode: 503, responseHeaders: [{ name: "Cache-Control", value: "no-store" }, { name: "Content-Type", value: "text/plain" }], body: Buffer.from("Synthetic image failure").toString("base64") });
  // Delay success enough to test disabled retry against rapid duplicate clicks.
  await delay(200);
  return send("Fetch.continueRequest", { requestId: params.requestId });
}
try {
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile) && i < 100; i++) await delay(100);
  const port = (await readFile(portFile, "utf8")).split("\n")[0];
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(pages.find((page) => page.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  socket.addEventListener("message", (event) => {
    const data = JSON.parse(event.data);
    if (data.method === "Fetch.requestPaused") void intercept(data.params).catch((error) => exceptions.push(error.message));
    if (data.method === "Network.requestWillBeSent" && data.params.request.url.includes("/_next/image")) network.push({ requestId: data.params.requestId, url: data.params.request.url });
    if (data.method === "Runtime.exceptionThrown") exceptions.push(data.params.exceptionDetails.text);
    const request = pending.get(data.id);
    if (!request) return;
    pending.delete(data.id); clearTimeout(request.timer);
    if (data.error) request.reject(new Error(data.error.message)); else request.resolve(data.result);
  });
  for (const method of ["Page.enable", "Runtime.enable", "Network.enable"]) await send(method);
  await send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  await ready(`${has(retry(1))} && ${has(retry(3))}`, "initial real failures");
  const first = await current(image(1));
  const third = await current(image(3));
  assert.equal(count(first), 1); assert.equal(count(third), 1);
  await quiet(first, 1); await quiet(third, 1);
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(image(1))}).naturalWidth`), 0);
  await ready(loaded(image(2)), "healthy second photo");
  assert.equal(await evaluate("document.querySelectorAll('.image-retry').length"), 2);
  pass("first requests fail as HTTP 503; exactly one initial request; healthy photo isolated");

  const before = await evaluate(`(() => { const i=document.querySelector(${JSON.stringify(image(1))}); return {src:i.src,srcset:i.srcset,sizes:i.sizes,loading:i.loading,width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height}; })()`);
  await click(retry(1));
  assert(await evaluate(`document.querySelector(${JSON.stringify(retry(1))}).disabled`));
  await click(retry(1));
  await ready(loaded(image(1)), "feed retry success");
  await quiet(first, 2);
  assert.equal(await current(image(1)), first);
  assert(!await evaluate(has("dialog")));
  const after = await evaluate(`(() => { const i=document.querySelector(${JSON.stringify(image(1))}); return {src:i.src,srcset:i.srcset,sizes:i.sizes,loading:i.loading,width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height}; })()`);
  assert.deepEqual(after, before, "Stable src/srcset/sizes/loading and photo box");
  assert(!await evaluate(has(retry(1)))); assert(await evaluate(has(retry(3))));
  pass(`feed mouse retry: 1 -> 2 requests at exact same URL ${first}; disabled rapid second click; stable layout/props; no dialog`);

  await focusRetry(retry(3)); await key("Enter", "Enter", 13);
  await ready(`document.querySelector(${JSON.stringify(retry(3))})?.disabled===false`, "second failure");
  await quiet(third, 2);
  assert(await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(retry(3))})`));
  await key(" ", "Space", 32); await ready(loaded(image(3)), "Space retry");
  await quiet(third, 3);
  pass(`feed repeated failure, Tab/Enter/Space: 1 -> 2 -> 3 requests at ${third}`);

  for (const n of [1, 3]) {
    await click(`${card(n)} .pin-title`);
    await ready(`${has("dialog[open] .image-retry")}`, "detail failure");
    const src = await current(".detail-image img");
    assert.equal(count(src), 1); await quiet(src, 1);
    if (n === 3) {
      await focusRetry(".detail-image .image-retry"); await key("Enter", "Enter", 13);
      await ready("document.querySelector('.detail-image .image-retry')?.disabled===false", "detail fails again");
      await quiet(src, 2); await key(" ", "Space", 32);
    } else await click(".detail-image .image-retry");
    await ready(loaded(".detail-image img"), "detail retry success");
    await quiet(src, n === 3 ? 3 : 2);
    assert.equal(await current(".detail-image img"), src);
    assert(await evaluate(has("dialog[open]")));
    assert.equal(await evaluate("document.querySelector('.download-button').getAttribute('href')"), `/api/images/s3-fixture-${n}?download=1`);
    assert(await evaluate("document.querySelector('.download-button').hasAttribute('download')"));
    await click(".detail-actions .button-primary");
    assert(await evaluate("document.querySelector('.detail-actions .button-primary').textContent.includes('Tersimpan')"));
    await key("Escape", "Escape", 27); await ready(`!${has("dialog")}`, "Escape close");
    pass(`detail ${n}: exact same URL ${src}; ${n === 3 ? '1 -> 2 -> 3 via Enter/Space' : '1 -> 2 via click'}; stays open, save/download intact`);
  }
  await click(`${card(2)} .pin-open`); await ready(loaded(".detail-image img"), "healthy detail");
  assert(!await evaluate(has("dialog .image-retry")));
  await key("Escape", "Escape", 27); await ready(`!${has("dialog")}`, "close healthy");
  await click(".side-nav button:nth-child(2)"); await ready("document.querySelectorAll('.pin-card').length===2", "saved view");
  await click(".side-nav button:first-child"); await ready("document.querySelectorAll('.pin-card').length===6", "explore");
  await click(".category-chip:nth-child(2)"); await ready("document.querySelectorAll('.pin-card').length===3", "Prewed filter");
  await click(".category-chip:first-child"); await ready("document.querySelectorAll('.pin-card').length===6", "all photos");
  pass("healthy detail, open/Escape, saved and category filters preserved");

  await click("#replace-pin"); await ready(has(retry(1)), "same id new failing source");
  const reset = await current(image(1)); await quiet(reset, 1);
  await click("#replace-pin"); await ready(loaded(image(1)), "same id healthy replacement");
  assert(!await evaluate(has(retry(1))));
  assert((await current(image(1))).includes("s3-replacement"));
  pass("same pin id source change clears old failure; unrelated photos remain healthy");

  for (const [width, columns] of [[1440, 5], [1024, 4], [768, 3], [390, 2], [320, 2]]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: width < 640 });
    await delay(200);
    assert(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"), `No overflow at ${width}`);
    assert.equal(await evaluate("Number(getComputedStyle(document.querySelector('.masonry')).columnCount)"), columns);
    assert.equal(await evaluate("document.querySelectorAll('button button, button a, a button').length"), 0);
    pass(`responsive ${width}px: ${columns} columns, no overflow or nested controls`);
  }
  assert.equal(exceptions.length, 0, exceptions.join("\n"));
  for (const request of requests) assert(network.some((item) => item.requestId === request.requestId && item.url === request.url), `Real Network request evidence missing: ${request.url}`);
  pass("all intercepted image attempts match real CDP Network.requestWillBeSent IDs/URLs; no external page resources or runtime exceptions");
} finally {
  await mkdir(output, { recursive: true });
  await writeFile(`${output}/browser-evidence.json`, JSON.stringify({ fixture: url, checks, requests, network, exceptions, temporaryBrowserProfile: profile }, null, 2) + "\n");
  if (socket?.readyState === WebSocket.OPEN) {
    await writeFile(`${output}/browser-final-state.json`, JSON.stringify(await evaluate("({text:document.body.innerText, nestedButtons:document.querySelectorAll('button button').length})"), null, 2));
    socket.close();
  }
  child.kill();
  for (const request of pending.values()) clearTimeout(request.timer);
}
