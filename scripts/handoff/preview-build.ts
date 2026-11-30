/* Review build: `bun run preview:build "<label>"` → dist-preview/.
   No backend and no Stripe link, so the site runs on browser-only demo
   data and can't place a real order; the label shows as a banner on every
   page. Stock photos are downloaded into dist-preview/stock/. Used by
   /send-for-review and /review-round. */
const label = process.argv[2];
if (!label) {
  console.error('usage: bun run preview:build "<banner label>"');
  process.exit(2);
}
const proc = Bun.spawn(["bunx", "vite", "build", "--outDir", "dist-preview", "--emptyOutDir"], {
  cwd: new URL("../..", import.meta.url).pathname,
  env: {
    ...process.env,
    VITE_BACKEND_URL: "",
    VITE_STRIPE_PAYMENT_LINK: "",
    VITE_BASE: "./",
    VITE_PREVIEW_LABEL: label,
  },
  stdout: "inherit",
  stderr: "inherit",
});
const code = await proc.exited;
if (code === 0) {
  /* the artifact takes its name from <title>, so each preview says what it is */
  const index = new URL("../../dist-preview/index.html", import.meta.url).pathname;
  const html = await Bun.file(index).text();
  const safe = label.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  /* The artifact publisher refuses a raw U+FFFD. pdf-lib's bundle has a few, all inside
     JS string literals, where the escaped form (backslash, u, FFFD) means the same character. */
  const titled = html.replace(/<title>[^<]*<\/title>/, `<title>Thunderbolt Ranch — ${safe}</title>`);
  const FFFD = String.fromCharCode(0xfffd), ESCAPED = String.fromCharCode(92) + "uFFFD";
  await Bun.write(index, titled.replaceAll(FFFD, ESCAPED));
  /* The stock photos named in src/data/config.ts (its u("photo-…", width) calls), copied
     in for the artifact viewer, which won't load images from other sites. */
  const config = await Bun.file(new URL("../../src/data/config.ts", import.meta.url)).text();
  const photos = new Set([...config.matchAll(/\bu\("(photo-[\w-]+)"(?:\s*,\s*(\d+))?\)/g)].map((m) => `${m[1]}-${m[2] ?? 900}`));
  const stock = new URL("../../dist-preview/stock/", import.meta.url).pathname;
  for (const name of photos) {
    const [, id, w] = /^(photo-[\w-]+)-(\d+)$/.exec(name)!;
    const res = await fetch(`https://images.unsplash.com/${id}?q=80&w=${w}&fit=crop&fm=jpg`);
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) {
      console.error(`couldn't download stock photo ${id} (${res.status}) — check the internet connection and try again`);
      process.exit(1);
    }
    await Bun.write(`${stock}${name}.jpg`, await res.arrayBuffer());
  }
  console.log(`bundled ${photos.size} stock photos`);
}
process.exit(code);
