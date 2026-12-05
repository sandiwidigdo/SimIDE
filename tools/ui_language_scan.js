#!/usr/bin/env node
// P126: UI language gate — SimIDE UI text must be English (docs/UI_STYLE_RULES.md §5).
// Scans string literals (JS/Python) and HTML text for distinctive Indonesian words; comments are ignored.
// Usage: node tools/ui_language_scan.js [--list]   (exit 1 when Indonesian UI text is found)
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const WORDS = [
  "yang",
  "terlebih",
  "perbaiki",
  "diblokir",
  "simulasi",
  "tidak",
  "belum",
  "dengan",
  "untuk",
  "sudah",
  "klik",
  "simpan",
  "hapus",
  "pilih",
  "tutup",
  "batal",
  "gagal",
  "berhasil",
  "halaman",
  "pastikan",
  "terpasang",
  "dipakai",
  "silakan",
  "ditemukan",
  "lewat",
  "bila",
  "tanpa",
  "perlu",
  "mohon",
  "dijalankan",
  "sedang",
  "setelah",
  "sebelum",
  "peringatan",
  "harus",
  "bisa",
  "akan",
  "jika",
  "atau",
  "dari",
  "pada",
  "oleh",
  "agar",
  "supaya",
  "baris",
  "kosong",
  "masih",
  "hanya",
  "semua",
  "dimuat",
  "disimpan",
  "tersimpan",
  "terhubung",
  "sambungan",
  "nilai",
  "pengaturan",
  "tampilkan",
  "sembunyikan",
  "unduh",
  "kirim",
  "tambah",
  "ubah",
  "ganti",
  "cari",
  "mulai",
  "berhenti",
  "selesai",
  "siap",
  "kesalahan",
  "keterangan",
  "catatan",
  "contoh",
  "dipilih",
  "menunggu",
  "memasang",
  "dipasang",
  "membaca",
  "menjalankan",
  "lanjutkan",
  "ulang",
  "diperiksa",
  "periksa",
  "dibuat",
  "membuat",
];
const RE = new RegExp("(^|[^A-Za-z_])(" + WORDS.join("|") + ")(?![A-Za-z_])", "i");
// Files that render UI text. Example data (assets/examples, projects/) and docs/ are out of scope.
const FILES = ["simide_studio_modular.html", "simide_bridge.py", "simide_desktop.py"]
  .concat(
    fs.existsSync(path.join(ROOT, "bridge_parts"))
      ? fs
          .readdirSync(path.join(ROOT, "bridge_parts"))
          .filter((f) => f.endsWith(".py"))
          .map((f) => "bridge_parts/" + f)
      : [],
  )
  .concat(
    fs
      .readdirSync(path.join(ROOT, "src"))
      .filter((f) => f.endsWith(".js"))
      .map((f) => "src/" + f),
  );
// Lines that are not UI text (parsers of user firmware / data, regexes). Keep this list short and specific.
const ALLOW = [/re\.(compile|search|findall|match|sub)\(/, /new RegExp\(/, /\/\^?\(\?:/, /simide-allow-id/];

function stripComments(src, py) {
  if (py) return src.split("\n").map((l) => (/^\s*#/.test(l) ? "" : l));
  // JS/HTML: blank out /* */ and <!-- --> blocks (keep line count) and // line comments outside strings (rough)
  const blank = (s) => s.replace(/[^\n]/g, " ");
  src = src.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/<!--[\s\S]*?-->/g, blank);
  return src.split("\n").map((l) => (/^\s*\/\//.test(l) ? "" : l));
}

function scan() {
  const hits = [];
  for (const rel of FILES) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const py = rel.endsWith(".py"),
      html = rel.endsWith(".html");
    let inScript = false;
    stripComments(fs.readFileSync(full, "utf8"), py).forEach((line, i) => {
      if (html) {
        if (/<script\b/i.test(line)) inScript = true;
        if (/<\/script>/i.test(line)) inScript = false;
      }
      if (ALLOW.some((r) => r.test(line))) return;
      if (py && /^\s*("""|''')/.test(line)) return; // docstrings
      const parts = [];
      for (const m of line.matchAll(/(["'`])((?:\\.|(?!\1).)*?)\1/g)) parts.push(m[2]);
      if (html && !inScript) parts.push(line.replace(/<[^>]*>/g, " "));
      const bad = parts.find((s) => /\s/.test(s) && RE.test(s));
      if (bad) hits.push({ file: rel, line: i + 1, text: bad.trim().slice(0, 140) });
    });
  }
  return hits;
}

if (require.main === module) {
  const hits = scan();
  if (process.argv.includes("--list") || hits.length) hits.forEach((h) => console.log(`${h.file}:${h.line}: ${h.text}`));
  console.log(`[ui-language] ${hits.length} Indonesian UI string(s)`);
  process.exit(hits.length ? 1 : 0);
}
module.exports = { scan };
