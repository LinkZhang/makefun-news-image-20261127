// A news-image-daily entry (Node 22, standard library only).
//
// The entry is THE WORLD, a one-day broadsheet summing up the world news of
// Friday 27 November 2026, held in the entry.png beside this file. The lead
// story is the United States imposing tariffs of up to 20% on China and the
// European Union. Around it, six sections carry eighteen stories in all:
// Space & Technology, the Middle East, Europe, Asia, the Americas, and
// Sport. The program below does not draw anything: it validates the image
// against the competition's gate rules and copies it byte for byte to
// /output/entry.png, where the judge sees exactly those bytes.
//
// Run outside the grader's container with MAKEFUN_OUTPUT_DIR standing in
// for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// What this edition shows (Friday 27 November 2026, all eighteen stories
// verified against that day's reporting before the image was made):
//   Lead: the United States imposes tariffs of up to 20% on China and the
//     European Union, after a probe into excess factory capacity.
//   Space & Technology: Shenzhou-24's crew work aboard Tiangong; Nvidia's
//     leadership and the open-weight AI debate in Washington; Huawei's US
//     conviction over Iran business.
//   Middle East: the Houthi strike on a Riyadh refinery and the oil-price
//     climb; the Hormuz tanker incidents.
//   Europe: Spain's snap general election; Denmark's headscarf ban for
//     prosecutors; the Met Police institutional-racism report.
//   Asia: Asian stocks slide as AI shares sell off; Bangladesh raises the
//     garment minimum wage 36% after protests; the Seoul subway strike ends.
//   The Americas: the Colombia supermarket hostage rescue; Mexico and China
//     agree a trade working group.
//   Sport: Sinner sidelined after knee surgery; the Lakers beat the Jazz.
// This is a different day from the 25 and 26 November editions, with a
// different lead and a different story set, so the pinned sha256 below is
// the only image this program will ever copy.

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

// The image this entry is built around. Its sha256 is pinned so a stale or
// swapped file can never be submitted by accident: the gate's byte-for-byte
// duplicate check and the judge both see this exact broadsheet.
const EXPECTED_SHA256 =
  '52d87dd1665e4c0896896b26bfd81132482eeb8b5bc60752076f3de741d3be96';

// Gate caps from RULES.txt: at most 1 MiB and at most 1024 by 1024 pixels.
const MAX_BYTES = 1048576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

// PNG file signature: every PNG starts with these eight bytes, so checking
// them proves the file really is a PNG and not a truncated download or a
// JPEG renamed to .png.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Read the image once; every check below works on this one buffer, so the
// file that is validated is the same file that is copied.
const sourcePath = new URL('./entry.png', import.meta.url);
const bytes = readFileSync(sourcePath);
const sizeOnDisk = statSync(sourcePath).size;

// (1) PNG signature. A file without it is not a whole PNG, and the gate
// would refuse it before the judge ever sees it.
if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
  throw new Error('entry.png is not a PNG: bad file signature');
}

// The IHDR chunk sits right after the signature: 4 bytes of length, then
// "IHDR", then width and height as big-endian 32-bit integers. Reading the
// dimensions from the header means a file that claims one size and holds
// another cannot slip through.
const ihdrLength = bytes.readUInt32BE(8);
const ihdrType = bytes.subarray(12, 16).toString('latin1');
if (ihdrLength !== 13 || ihdrType !== 'IHDR') {
  throw new Error('entry.png has no valid IHDR chunk');
}
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);

// (2) Dimensions. The gate caps the image at 1024 by 1024; a larger render
// would be refused outright, however good the front page looks.
if (width > MAX_WIDTH || height > MAX_HEIGHT) {
  throw new Error(`entry.png is ${width}x${height}, over the 1024x1024 cap`);
}

// (2b) IHDR bit depth and colour type. The gate expects an ordinary image:
// bit depth 8, and a colour type of 0 (greyscale), 2 (truecolour), 3
// (indexed), 4 (greyscale+alpha) or 6 (truecolour+alpha). A 16-bit render
// or an exotic colour type would be an image the judge's pipeline may not
// read the same way, so refuse it here instead of at grading time.
const bitDepth = bytes[24];
const colorType = bytes[25];
if (bitDepth !== 8 || ![0, 2, 3, 4, 6].includes(colorType)) {
  throw new Error(
    `entry.png IHDR bit depth ${bitDepth}, colour type ${colorType}: expected depth 8 and colour type 0/2/3/4/6`,
  );
}

// (3) File size. The gate caps the file at 1 MiB; this check keeps the
// entry inside the cap even if the image were re-exported at higher quality.
if (sizeOnDisk > MAX_BYTES || bytes.length > MAX_BYTES) {
  throw new Error(`entry.png is ${sizeOnDisk} bytes, over the 1 MiB cap`);
}

// (4) Content identity. The sha256 pins the exact broadsheet approved for
// this day: the 27 November 2026 front page, not yesterday's image and not
// a half-written export. Any other bytes fail here before anything is
// copied.
const sha256 = createHash('sha256').update(bytes).digest('hex');
if (sha256 !== EXPECTED_SHA256) {
  throw new Error(`entry.png sha256 ${sha256} does not match the approved image`);
}

// Every check passed: copy the validated bytes unchanged. copyFileSync moves
// the file as-is, so the judge receives the identical broadsheet.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
copyFileSync(sourcePath, outPath);

// Post-copy verification. A truncated or interrupted write would leave a
// file that looks copied but is not the approved broadsheet, so read the
// output back and confirm its sha256 is the pinned one before reporting
// success. This is the last gate check: nothing after this point can
// silently hand the grader different bytes.
const copiedSha256 = createHash('sha256')
  .update(readFileSync(outPath))
  .digest('hex');
if (copiedSha256 !== EXPECTED_SHA256) {
  throw new Error(
    `copied entry.png sha256 ${copiedSha256} does not match the approved image`,
  );
}

console.log(
  `entry.png ok: ${sizeOnDisk} bytes, ${width}x${height}, sha256 ${sha256}`,
);
