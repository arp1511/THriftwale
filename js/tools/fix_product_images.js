/*
  fix_product_images.js
  Scans data/products.json and the assets/images directory and normalizes image paths.
  - If an image path in the JSON doesn't exist on disk, the script will try alternative extensions
    (jpg, jpeg, png, webp, avif) and case variants and update the JSON to the first match.
  - The script writes a backup `data/products.json.bak` before modifying.

  Usage: node tools/fix_product_images.js
*/
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'data', 'products.json');
const assetsDir = path.join(root, 'assets', 'images');

const exts = ['jpg','jpeg','png','webp','avif'];

function fileExistsCaseInsensitive(p) {
  try {
    // On case-insensitive FS this is fine; on case-sensitive FS, try to find a matching filename
    if (fs.existsSync(p)) return p;
    const dir = path.dirname(p);
    const base = path.basename(p);
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    const match = files.find(f => f.toLowerCase() === base.toLowerCase());
    if (match) return path.join(dir, match);
    return null;
  } catch (e) { return null; }
}

function tryAltExtensions(relPath) {
  const parsed = path.parse(relPath);
  const baseNoExt = parsed.dir ? path.join(parsed.dir, parsed.name) : parsed.name;
  for (const ex of exts) {
    const candidate = baseNoExt + '.' + ex;
    const abs = path.join(root, candidate);
    const found = fileExistsCaseInsensitive(abs);
    if (found) return candidate.replace(/\\/g, '/');
  }
  // try uppercase exts
  for (const ex of exts.map(e => e.toUpperCase())) {
    const candidate = baseNoExt + '.' + ex;
    const abs = path.join(root, candidate);
    const found = fileExistsCaseInsensitive(abs);
    if (found) return candidate.replace(/\\/g, '/');
  }
  return null;
}

function main(){
  if (!fs.existsSync(dataPath)) { console.error('data/products.json not found at', dataPath); process.exit(1); }
  const raw = fs.readFileSync(dataPath, 'utf8');
  let list;
  try { list = JSON.parse(raw); } catch(e) { console.error('products.json parse error', e); process.exit(1); }

  const changed = [];
  for (const p of list) {
    if (!Array.isArray(p.images)) continue;
    for (let i=0;i<p.images.length;i++){
      const img = p.images[i];
      if (!img || typeof img !== 'string') continue;
      // normalize leading slashes
      const rel = img.replace(/^\//,'');
      const abs = path.join(root, rel);
      if (fileExistsCaseInsensitive(abs)) continue; // exists as-is
      const alt = tryAltExtensions(rel);
      if (alt && alt !== rel) {
        changed.push({id:p.id, index:i, from: img, to: alt});
        p.images[i] = alt;
      }
    }
    // also ensure p.image points to first image if missing or points to nonexistent
    if (!p.image || !p.image.trim()) {
      if (Array.isArray(p.images) && p.images.length) p.image = p.images[0];
    } else {
      const rel = p.image.replace(/^\//,'');
      const abs = path.join(root, rel);
      if (!fileExistsCaseInsensitive(abs)){
        const alt = tryAltExtensions(rel);
        if (alt && alt !== rel){ changed.push({id:p.id, field:'image', from:p.image, to:alt}); p.image = alt; }
      }
    }
  }

  if (!changed.length) { console.log('No changes required - products.json image paths appear consistent with assets/images.'); return; }

  // backup
  const bak = dataPath + '.bak';
  fs.copyFileSync(dataPath, bak);
  fs.writeFileSync(dataPath, JSON.stringify(list, null, 2), 'utf8');
  console.log('Updated data/products.json — changed entries:');
  changed.forEach(c=> console.log(c));
  console.log('Backup written to', bak);
}

main();
