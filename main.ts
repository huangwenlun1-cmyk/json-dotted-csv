// Nested JSON array -> dotted-column CSV, tuned for least CPU time.
//
// One JSON.parse, one flattening walk, one emit pass. The walk builds
// each leaf's dotted column name, looks it up in a null-prototype
// dictionary (so __proto__/constructor keys are safe), and stores the
// cell already converted to its final CSV text as flat
// [columnIndex, cellText] pairs for all rows in a single array.
// Numbers, booleans and null never need CSV quoting; strings and
// arrays are quote-checked once, during the walk. After the column
// names are sorted (default UTF-16 order), dense rows are emitted
// through a reused array joined with commas, while sparse rows (few
// filled cells among many columns) are sorted by column position and
// stitched together with cached comma runs.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const NEED_QUOTE = /[",\n\r]/;

function quote(s) {
  if (!NEED_QUOTE.test(s)) return s;
  return '"' + (s.includes('"') ? s.replaceAll('"', '""') : s) + '"';
}

function arrayCell(v) {
  if (v.length === 0) return '[]';
  const s = JSON.stringify(v);
  // Compact JSON text never holds a raw LF/CR, so only a comma or a
  // double quote can force CSV quoting; 2+ items always hold a comma.
  if (s.includes('"')) return '"' + s.replaceAll('"', '""') + '"';
  return v.length > 1 || s.includes(',') ? '"' + s + '"' : s;
}

let colIdx;   // dotted column name -> column index (null-prototype)
let names;    // column index -> dotted column name
let entries;  // flat [columnIndex, cellText, ...] for every row

// prefix is '' at the row root and ends with '.' below it, so a leaf's
// column name is always prefix + key. A dotted key ("a.b") and a nested
// path (a -> b) build the same name and share one column.
function walk(o, prefix) {
  for (const k in o) {
    const v = o[k];
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      walk(v, prefix + k + '.');
      continue;
    }
    const name = prefix + k;
    let i = colIdx[name];
    if (i === undefined) {
      i = names.length;
      colIdx[name] = i;
      names.push(name);
    }
    entries.push(i, t === 'string' ? quote(v)
      : t === 'number' ? String(v)
      : t === 'boolean' ? (v ? 'true' : 'false')
      : v === null ? ''
      : arrayCell(v));
  }
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inDir)[0];
const data = JSON.parse(readFileSync(inDir + '/' + file, 'utf8'));

colIdx = Object.create(null);
names = [];
entries = [];
const starts = [0];
for (let r = 0; r < data.length; r++) {
  walk(data[r], '');
  starts.push(entries.length);
}

// Default sort: UTF-16 code-unit order over the whole dotted names.
names.sort();
const n = names.length;
const pos = new Int32Array(n); // column index -> position in header
for (let i = 0; i < n; i++) pos[colIdx[names[i]]] = i;

const header = new Array(n);
for (let i = 0; i < n; i++) header[i] = quote(names[i]);
const parts = [header.join(','), '\n'];
const row = new Array(n).fill('');
const commaRuns = [''];

for (let r = 0; r < data.length; r++) {
  const a = starts[r];
  const b = starts[r + 1];
  const cnt = (b - a) >> 1;
  if (cnt * 6 < n && cnt <= 64) {
    // Sparse row: sort its few entries by header position (insertion
    // sort in place) and join them with cached runs of commas for the
    // empty fields between them.
    for (let j = a; j < b; j += 2) entries[j] = pos[entries[j]];
    for (let i = a + 2; i < b; i += 2) {
      const p = entries[i];
      const cell = entries[i + 1];
      let j = i - 2;
      while (j >= a && entries[j] > p) {
        entries[j + 2] = entries[j];
        entries[j + 3] = entries[j + 1];
        j -= 2;
      }
      entries[j + 2] = p;
      entries[j + 3] = cell;
    }
    let prev = -1;
    for (let j = a; j < b; j += 2) {
      const p = entries[j];
      const commas = prev < 0 ? p : p - prev;
      let run = commaRuns[commas];
      if (run === undefined) run = commaRuns[commas] = ','.repeat(commas);
      parts.push(run, entries[j + 1]);
      prev = p;
    }
    const tail = cnt === 0 ? (n > 0 ? n - 1 : 0) : n - 1 - prev;
    let run = commaRuns[tail];
    if (run === undefined) run = commaRuns[tail] = ','.repeat(tail);
    parts.push(run, '\n');
  } else {
    // Dense row: scatter cells into a reused array, join, then clear
    // only the slots this row touched.
    for (let j = a; j < b; j += 2) {
      const p = pos[entries[j]];
      entries[j] = p;
      row[p] = entries[j + 1];
    }
    parts.push(row.join(','), '\n');
    for (let j = a; j < b; j += 2) row[entries[j]] = '';
  }
}

writeFileSync(outDir + '/' + file.slice(0, -3) + '.out', parts.join(''));
