/* eslint-disable @typescript-eslint/no-require-imports -- Node preload runs as CommonJS. */
// Process-scoped guard for offline checks/fixtures; never loaded by the product.
const net = require("node:net");
const dns = require("node:dns");
const cp = require("node:child_process");
const { syncBuiltinESMExports } = require("node:module");
const local = (host) => !host || ["localhost", "127.0.0.1", "::1"].includes(host);
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const values = Array.isArray(args[0]) ? args[0] : args;
  const options = values[0];
  const host = typeof options === "object" ? options.host : typeof values[1] === "string" ? values[1] : undefined;
  if (!local(host)) throw new Error(`Offline guard: connection blocked to ${host}`);
  return connect.apply(this, args);
};
const lookup = dns.lookup;
dns.lookup = function (host, ...args) {
  if (!local(host)) throw new Error(`Offline guard: DNS blocked for ${host}`);
  return lookup.call(this, host, ...args);
};
for (const name of ["exec", "execSync", "execFile", "execFileSync", "spawn", "spawnSync"]) {
  const original = cp[name];
  cp[name] = function (command, ...args) {
    if (/(^|[\\/\s"'])git(?:\.exe)?(?:[\s"']|$)|\b(curl|wget)\b/i.test(String(command))) {
      throw new Error(`Offline guard: child command blocked (${name})`);
    }
    return original.call(this, command, ...args);
  };
}
syncBuiltinESMExports();
