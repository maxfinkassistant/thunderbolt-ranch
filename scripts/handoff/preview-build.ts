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
process.exit(await proc.exited);
