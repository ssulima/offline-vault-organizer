"use strict";
// Seeded random mutations of synthetic vaults, shared by the Node tests and the browser test.
const { individualVault, orgVault } = require("./fixtures.js");

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

const JUNK = [null, undefined, 0, -1, 1.5, "", "x", "a".repeat(1000), true, false, [], {}, [1], { a: 1 }, NaN, Infinity, "__proto__", "constructor"];

function collect(v, path, out) {
  out.push(path);
  if (v && typeof v === "object") for (const k of Object.keys(v)) collect(v[k], path.concat(k), out);
}

/** Returns one randomly damaged copy of a fixture vault, as plain JSON data. */
function mutatedVault(rand) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const v = JSON.parse(JSON.stringify(rand() < 0.5 ? individualVault() : orgVault()));
  for (let m = 0, k = 1 + Math.floor(rand() * 3); m < k; m++) {
    const paths = []; collect(v, [], paths);
    const path = pick(paths.filter((p) => p.length));
    let parent = v; for (const key of path.slice(0, -1)) parent = parent[key];
    const last = path[path.length - 1];
    if (rand() < 0.15) delete parent[last]; else parent[last] = structuredClone(pick(JUNK));
  }
  // What a JSON file can actually carry: NaN / Infinity / undefined do not survive serialization.
  return JSON.parse(JSON.stringify(v, (k, x) => (typeof x === "number" && !isFinite(x) ? null : x)));
}

module.exports = { rng, mutatedVault };
