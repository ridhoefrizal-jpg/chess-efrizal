// Menyalin engine Stockfish (lite, single-thread) dari node_modules ke public/stockfish
// supaya bisa dimuat sebagai Web Worker dari domain yang sama.
// Dijalankan otomatis sebelum "dev" dan "build" lewat package.json.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const pkgDir = join(process.cwd(), 'node_modules', 'stockfish');
const outDir = join(process.cwd(), 'public', 'stockfish');

function fail(message) {
  console.error(`[stockfish] ${message}`);
  process.exit(1);
}

if (!existsSync(pkgDir)) {
  fail('paket "stockfish" belum terpasang (jalankan npm install).');
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const all = walk(pkgDir);
const fileSet = new Set(all);

// Cari pasangan .js + .wasm bernama sama, lalu pilih build single-thread.
// Urutan prioritas: "lite" + "single" (kecil, tanpa header khusus) lalu "single".
const candidates = all
  .filter((f) => f.endsWith('.js') && fileSet.has(f.slice(0, -3) + '.wasm'))
  .map((js) => {
    const name = basename(js).toLowerCase();
    let score = 99;
    if (name.includes('lite') && name.includes('single')) score = 0;
    else if (name.includes('single')) score = 1;
    return { js, wasm: js.slice(0, -3) + '.wasm', score };
  })
  .filter((c) => c.score < 99)
  .sort((a, b) => a.score - b.score || statSync(a.wasm).size - statSync(b.wasm).size);

if (candidates.length === 0) {
  const names = all.map((f) => basename(f)).join(', ');
  fail(`build single-thread tidak ditemukan. Berkas di paket: ${names}`);
}

const pick = candidates[0];
mkdirSync(outDir, { recursive: true });

// engine.js + engine.wasm: nama tetap yang dipakai aplikasi.
copyFileSync(pick.js, join(outDir, 'engine.js'));
copyFileSync(pick.wasm, join(outDir, 'engine.wasm'));
// Salinan .wasm dengan nama aslinya, kalau engine mencari berkas itu.
copyFileSync(pick.wasm, join(outDir, basename(pick.wasm)));

const mb = (statSync(pick.wasm).size / 1024 / 1024).toFixed(1);
console.log(`[stockfish] memakai ${basename(pick.js)} (wasm ${mb} MB) -> public/stockfish/`);
