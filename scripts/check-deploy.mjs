#!/usr/bin/env node
/**
 * Post-deploy check for a live site: every JS/CSS chunk the current index.html can load must come
 * back as JS/CSS, and a missing /assets/ file must be a 404, not the SPA's index.html.
 *
 * Why: on 2026-12-11 a release left one chunk (the staff page) cached at the edge as HTML, so
 * /staff failed to load on ironforged.gg while every other page worked.
 *
 * Usage: node scripts/check-deploy.mjs [origin] [--wait-version X.Y.Z]
 *   origin defaults to https://ironforged.gg. --wait-version polls /version.json (up to 15 min)
 *   until the deploy has landed before checking.
 */

const args = process.argv.slice(2);
const waitIdx = args.indexOf('--wait-version');
const wantVersion = waitIdx >= 0 ? args.splice(waitIdx, 2)[1] : null;
const origin = (args[0] || 'https://ironforged.gg').replace(/\/$/, '');

// Browser-like request, so we hit the same edge cache entry a real visitor does.
const HEADERS = { 'Accept-Encoding': 'gzip, deflate, br', 'Sec-Fetch-Dest': 'script' };
// The lookarounds skip look-alikes such as "osrs-assets/manifest.json".
const ASSET_RE = /(?<![\w-])assets\/[A-Za-z0-9_.-]+\.(?:js|css)(?![\w.])/g;

async function head(path) {
  const res = await fetch(`${origin}/${path}`, { headers: HEADERS });
  await res.body?.cancel();
  return { status: res.status, type: res.headers.get('content-type') || '' };
}

async function waitForVersion() {
  const deadline = Date.now() + 15 * 60_000;
  for (;;) {
    const res = await fetch(`${origin}/version.json?t=${Date.now()}`).catch(() => null);
    const live = res?.ok ? (await res.json()).version : null;
    if (live === wantVersion) return console.log(`version ${live} is live`);
    if (Date.now() > deadline)
      throw new Error(`timed out waiting for ${wantVersion} (live: ${live})`);
    await new Promise((r) => setTimeout(r, 20_000));
  }
}

async function main() {
  if (wantVersion) await waitForVersion();

  const html = await (await fetch(`${origin}/?t=${Date.now()}`)).text();
  const queue = [...new Set(html.match(ASSET_RE) || [])];
  if (!queue.length) throw new Error('index.html references no assets');

  const seen = new Set();
  const bad = [];
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const { status, type } = await head(path);
    const ok =
      status === 200 && (path.endsWith('.css') ? /css/.test(type) : /javascript/.test(type));
    if (!ok) bad.push(`${status} ${type} ${path}`);
    // Lazy chunks are only named inside the JS that imports them.
    if (ok && path.endsWith('.js')) {
      const body = await (await fetch(`${origin}/${path}`)).text();
      for (const ref of body.match(ASSET_RE) || []) if (!seen.has(ref)) queue.push(ref);
    }
  }

  const missing = await head(`assets/deploy-check-missing-${Date.now()}.js`);
  if (missing.status !== 404)
    bad.push(`${missing.status} ${missing.type} missing asset (want 404)`);

  console.log(`${seen.size} assets checked on ${origin}`);
  if (bad.length) {
    console.error(`FAIL:\n  ${bad.join('\n  ')}`);
    process.exit(1);
  }
  console.log('OK');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
