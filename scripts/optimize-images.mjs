// Turns the client's originals (design/originals) into the art-directed images the site ships (public/images).
//
//  - FRAMED: a project's screenshot or mockup cropped to fill its 16:10 card edge to edge.
//  - COVER: a photograph cropped to fill (print, brand and apparel work on the gallery wall; team portraits).
//
// Output: <name>-<width>.webp, plus the logo mark and favicons. Run: npm run images
import sharp from 'sharp';
import { access, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

const SRC = 'design/originals';
const CUTOUT_SRC = 'design/cutouts';
const OUT = 'public/images';
const STYLE_VERSION = 3; // bump to force every framed/cover/cutout image to redraw
const CONCURRENCY = 4;

/** web and UI work: full-bleed 16:10 */
const FRAMED = [
  { src: 'WEB1.jpeg', name: 'work-rentifytech' },
  { src: 'web3.jpeg', name: 'work-aaryan' },
  { src: 'web2.jpeg', name: 'work-travel' },
  { src: 'webimg6.jpg', name: 'work-business' },
  { src: 'webimg8.avif', name: 'work-coffee' },
  { src: 'wev1.jpeg', name: 'work-fintech' },
  { src: 'SEO-audit-dashboard.png', name: 'work-seo', position: 'top' },
  { src: 'ui.2jpeg.webp', name: 'work-portfolio-app' },
];

/** photographs cropped to fill: [src, name, widths, ratio w/h, opt] */
const COVER = [
  // gallery wall, 4:5
  ['100.jpg', 'wall-book-knife', [520], 4 / 5],
  ['99.jpg', 'wall-book-silence', [520], 4 / 5],
  ['102.jpg', 'wall-book-adhd', [520], 4 / 5],
  ['101.jpg', 'wall-book-dark', [520], 4 / 5],
  ['103.jpg', 'wall-calendar-green', [520], 4 / 5],
  ['104.jpg', 'wall-calendar-blue', [520], 4 / 5],
  ['10.jpg', 'wall-folder-teal', [520], 4 / 5, { centre: true }],
  ['11.jpg', 'wall-folder-green', [520], 4 / 5, { centre: true }],
  ['7.jpg', 'wall-tee-impossible', [520], 4 / 5, { extract: 'right' }],
  ['8.jpg', 'wall-tee-dreams', [520], 4 / 5, { extract: 'right' }],
  ['9.jpg', 'wall-tee-discipline', [520], 4 / 5, { extract: 'right' }],
  ['7.jpg', 'wall-print-impossible', [520], 4 / 5, { extract: 'left' }],
  ['booklogo.jpeg', 'wall-logo-boisell', [520], 4 / 5, { contain: 0.86 }],
  // team portraits, 4:5
  ['team-ataur.jpg', 'team-ataur', [360, 640], 4 / 5],
  ['team-farhana.jpg', 'team-farhana', [360, 640], 4 / 5],
  ['team-shoumo.jpg', 'team-shoumo', [360, 640], 4 / 5],
  ['ripa.jpeg', 'team-ripa', [360, 640], 4 / 5],
  ['hasan.jpeg', 'team-hasan', [360, 640], 4 / 5],
  ['team-sayem.jpg', 'team-sayem', [360, 640], 4 / 5],
];

const INK = { r: 0x0b, g: 0x0c, b: 0x0b };
const CUTOUTS = ['team-ataur', 'team-farhana', 'team-shoumo', 'team-ripa', 'team-hasan', 'team-sayem'];

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function runPool(tasks, limit = CONCURRENCY) {
  const queue = [...tasks];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const fn = queue.shift();
      if (fn) await fn();
    }
  });
  await Promise.all(workers);
}

async function fresh(out, src) {
  try {
    const [o, s, me] = await Promise.all([stat(out), stat(src), stat(new URL(import.meta.url))]);
    const marker = path.join(OUT, `.style-v${STYLE_VERSION}`);
    const m = await stat(marker).catch(() => null);
    return Boolean(m) && o.mtimeMs >= s.mtimeMs && o.mtimeMs >= me.mtimeMs && o.mtimeMs >= m.mtimeMs;
  } catch {
    return false;
  }
}

async function studio(name) {
  const w = 800, h = 1000;
  const src = path.join(OUT, `${name}-cut-800.webp`);
  const out = path.join(OUT, `${name}-studio-800.webp`);
  if (!(await exists(src))) return;
  if (await fresh(out, src)) return;

  const ground = Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="g" cx="50%" cy="62%" r="58%">
        <stop offset="0" stop-color="#c5f25a" stop-opacity="0.42"/>
        <stop offset="0.5" stop-color="#c5f25a" stop-opacity="0.1"/>
        <stop offset="1" stop-color="#c5f25a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="#121512"/>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <circle cx="${w / 2}" cy="${h * 0.42}" r="${w * 0.34}" fill="none" stroke="#c5f25a" stroke-opacity="0.6" stroke-width="4"/>
  </svg>`);

  const shade = await sharp(src).ensureAlpha().extractChannel(3).toColourspace('b-w').blur(18).toBuffer();
  const shadow = await sharp({ create: { width: w, height: h, channels: 3, background: { r: 0, g: 0, b: 0 } } })
    .joinChannel(await sharp(shade).linear(0.55, 0).toBuffer())
    .png()
    .toBuffer();

  await sharp(ground)
    .composite([{ input: shadow, left: 14, top: 10 }, { input: src }])
    .webp({ quality: 82, effort: 5 })
    .toFile(out);
}

async function cutout(name) {
  const candidates = [path.join(CUTOUT_SRC, `${name}.png`), path.join(SRC, 'cutouts', `${name}.png`)];
  let file = null;
  for (const c of candidates) {
    if (await exists(c)) {
      file = c;
      break;
    }
  }
  if (!file) {
    console.warn(`[skip] cutout missing for ${name}`);
    return;
  }

  for (const w of [480, 800]) {
    const out = path.join(OUT, `${name}-cut-${w}.webp`);
    if (await fresh(out, file)) continue;
    const h = Math.round(w * 1.25);
    const person = await sharp(file).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    const { width: W0, height: H0 } = person.info;
    const scale = Math.max((h * 0.86) / H0, (w * 0.92) / W0);
    const pw = Math.round(W0 * scale), ph = Math.round(H0 * scale);
    const top = Math.max(Math.round(h * 0.06), h - ph);
    const cropW = Math.min(pw, w), cropH = Math.min(ph, h - top);
    const fig = await sharp(person.data)
      .resize(pw, ph)
      .extract({ left: Math.round((pw - cropW) / 2), top: 0, width: cropW, height: cropH })
      .toBuffer();

    await sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: fig, left: Math.round((w - cropW) / 2), top }])
      .webp({ quality: 84, alphaQuality: 90, effort: 5 })
      .toFile(out);
  }
}

async function cover([src, name, widths, ratio, opt = {}]) {
  const file = path.join(SRC, src);
  if (!(await exists(file))) {
    console.warn(`[skip] missing cover source: ${file}`);
    return;
  }
  for (const w of widths) {
    const out = path.join(OUT, `${name}-${w}.webp`);
    if (await fresh(out, file)) continue;
    const h = Math.round(w / ratio);
    let input = sharp(file, { limitInputPixels: false }).rotate();
    const meta = await input.clone().metadata();

    if (opt.extract && meta.width && meta.height) {
      const half = Math.floor(meta.width / 2);
      const buf = await input
        .extract({ left: opt.extract === 'right' ? half : 0, top: 0, width: half, height: meta.height })
        .toBuffer();
      input = sharp(buf);
    }

    if (opt.contain) {
      const cw = Math.max(1, Math.min(1, (meta.width ?? 3) - 2));
      const ch = Math.max(1, Math.min(1, (meta.height ?? 3) - 2));
      const { data } = await input.clone().extract({ left: Math.min(2, cw), top: Math.min(2, ch), width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
      const bg = { r: data[0], g: data[1], b: data[2] };
      const inner = await input.clone().resize(Math.round(w * opt.contain), Math.round(h * opt.contain), { fit: 'inside' }).toBuffer();
      await sharp({ create: { width: w, height: h, channels: 3, background: bg } })
        .composite([{ input: inner, gravity: 'centre' }])
        .webp({ quality: 80, effort: 5 })
        .toFile(out);
      continue;
    }

    await input
      .resize(w, h, { fit: 'cover', position: opt.centre ? 'centre' : sharp.strategy.attention })
      .webp({ quality: 80, effort: 5 })
      .toFile(out);
  }
}

async function framed({ src, name, position = 'centre' }) {
  const file = path.join(SRC, src);
  if (!(await exists(file))) {
    console.warn(`[skip] missing framed source: ${file}`);
    return;
  }
  for (const w of [1600, 960, 480]) {
    const out = path.join(OUT, `${name}-${w}.webp`);
    if (await fresh(out, file)) continue;
    await sharp(file, { limitInputPixels: false })
      .rotate()
      .resize(w, Math.round(w / 1.6), { fit: 'cover', position })
      .webp({ quality: 82, effort: 5 })
      .toFile(out);
  }
}

async function markMask(size) {
  const logoPath = path.join(SRC, 'logo.jpg');
  const base = sharp(logoPath);
  const meta = await base.metadata();
  let pipeline = base;
  if (meta.width && meta.height && meta.width >= 613 && meta.height >= 264) {
    pipeline = pipeline.extract({ left: 411, top: 62, width: 202, height: 202 });
  }
  return pipeline
    .resize(size, size, { fit: 'cover' })
    .grayscale()
    .linear(1.4, -40)
    .toColourspace('b-w')
    .raw()
    .toBuffer();
}

async function tinted(size, rgb, out, bg) {
  const alpha = await markMask(size);
  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    pixels[i * 4] = rgb.r;
    pixels[i * 4 + 1] = rgb.g;
    pixels[i * 4 + 2] = rgb.b;
    pixels[i * 4 + 3] = alpha[i];
  }
  let img = sharp(pixels, { raw: { width: size, height: size, channels: 4 } });
  if (bg) {
    const pad = Math.round(size * 0.18);
    const full = size + pad * 2;
    const r = Math.round(full * 0.22);
    const square = Buffer.from(
      `<svg width="${full}" height="${full}"><rect width="${full}" height="${full}" rx="${r}" fill="${bg}"/></svg>`,
    );
    img = sharp(square).composite([{ input: await img.png().toBuffer(), left: pad, top: pad }]);
  }
  await img.png({ compressionLevel: 9 }).toFile(out);
}

await mkdir(OUT, { recursive: true });
await runPool([
  ...FRAMED.map((item) => () => framed(item)),
  ...COVER.map((item) => () => cover(item)),
]);

if (process.env.RUN_CUTOUTS === '1') {
  await runPool(CUTOUTS.map((name) => () => cutout(name)));
  await runPool(CUTOUTS.map((name) => () => studio(name)));
}

if (await exists(path.join(SRC, 'logo.jpg'))) {
  await tinted(96, INK, path.join(OUT, 'mark.png'));
  await tinted(96, { r: 0xed, g: 0xf0, b: 0xe8 }, path.join(OUT, 'mark-light.png'));
  await tinted(48, { r: 0xc5, g: 0xf2, b: 0x5a }, 'public/favicon-48.png', '#0b0c0b');
  await tinted(132, { r: 0xc5, g: 0xf2, b: 0x5a }, 'public/apple-touch-icon.png', '#0b0c0b');
} else {
  console.warn('[skip] missing logo.jpg; skipping mark & favicons');
}

// Write marker after successful run so STYLE_VERSION bumps trigger redraws
const { writeFile } = await import('node:fs/promises');
await writeFile(path.join(OUT, `.style-v${STYLE_VERSION}`), String(Date.now()));

console.log(`images: ${FRAMED.length} framed + ${COVER.length} covers -> ${OUT}`);
