// Pulls a finished wall from LMG Tools (/galerie) into this repo.
//
//   node scripts/import.mjs <wall link or id> [--full-names]
//
// Downloads every file into works/<slot>/ and writes works.json.
// By default only first names are kept, because the repo is public.

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://lmg-tools.vercel.app";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const fullNames = args.includes("--full-names");
const input = args.find((a) => !a.startsWith("--"));
if (!input) {
  console.error("Usage: node scripts/import.mjs <wall link or id> [--full-names]");
  process.exit(1);
}

// Accept a bare id or any link that carries it (…/galerie/?w=<id>, …/abgabe?w=<id>).
function wallId(text) {
  try {
    const url = new URL(text);
    for (const key of ["wand", "id", "w"]) {
      const v = url.searchParams.get(key);
      if (v) return v;
    }
    return url.pathname.split("/").filter(Boolean).pop();
  } catch {
    return text.trim();
  }
}

const EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "application/pdf": ".pdf",
};

const slug = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "exhibit";

const id = wallId(input);
const res = await fetch(`${BASE}/api/galerie/${encodeURIComponent(id)}`, { cache: "no-store" });
if (!res.ok) {
  console.error(`Could not load wall "${id}": HTTP ${res.status} ${await res.text()}`);
  process.exit(1);
}
const wall = await res.json();
console.log(`Wall "${wall.titel}": ${wall.plaetze.length} slots`);

const worksDir = path.join(root, "works");
await rm(worksDir, { recursive: true, force: true });
await mkdir(worksDir, { recursive: true });
await writeFile(path.join(worksDir, ".gitkeep"), "");

const works = [];
const usedDirs = new Set();
for (const platz of wall.plaetze) {
  if (!platz.dateien.length) continue;
  const name = fullNames ? platz.name.trim() : platz.name.trim().split(/\s+/)[0];
  let dir = slug(name);
  for (let n = 2; usedDirs.has(dir); n++) dir = `${slug(name)}-${n}`;
  usedDirs.add(dir);
  await mkdir(path.join(worksDir, dir), { recursive: true });

  const files = [];
  for (const [i, datei] of [...platz.dateien].sort((a, b) => a.zeit - b.zeit).entries()) {
    const ext = EXT[datei.typ] ?? (path.extname(new URL(datei.url).pathname) || "");
    const file = `${String(i + 1).padStart(2, "0")}${ext}`;
    const r = await fetch(datei.url);
    if (!r.ok) {
      console.warn(`  ! ${name}: ${datei.name} failed (HTTP ${r.status})`);
      continue;
    }
    await writeFile(path.join(worksDir, dir, file), Buffer.from(await r.arrayBuffer()));
    files.push({ src: `works/${dir}/${file}`, type: datei.typ });
  }
  console.log(`  ${name}: ${files.length} file(s)`);
  if (files.length) works.push({ name, files });
}

works.sort((a, b) => a.name.localeCompare(b.name, "de"));
await writeFile(path.join(root, "works.json"), JSON.stringify(works, null, 2) + "\n");
const empty = wall.plaetze.filter((p) => !p.dateien.length).length;
console.log(`Done: ${works.length} exhibits written to works.json (${empty} empty slots skipped).`);
