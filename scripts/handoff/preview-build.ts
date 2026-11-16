/* Review build: `bun run preview:build "<label>"` → dist-preview/.
   No backend and no Stripe link, so the site runs on browser-only demo
   data and can't place a real order; the label shows as a banner on every
   page. Used by /send-for-review and /review-round. */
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
  await Bun.write(index, html.replace(/<title>[^<]*<\/title>/, `<title>Thunderbolt Ranch — ${safe}</title>`));
}
process.exit(code);
