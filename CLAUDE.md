# ironforged-pages

Clan-facing site for Iron Forged (`ironforged.gg` + `/staff`). React + Vite + TypeScript, on
Cloudflare Pages. The API is `ironforged-services`.

- Branch: **`dev`** → staging (`ironforged.dev`; `dev.ironforged.dev` until retired). `main` →
  production (`ironforged.gg`).
  Promotion `dev` → `main` is a release and happens only when the owner asks for it by name.
- A push deploys: Cloudflare Pages builds the pushed branch itself (Git integration). There is no
  deploy workflow and no deploy script.
- API host follows the site host (`src/lib/api-config.ts`): `<domain>` → `api.<domain>`,
  `dev.<domain>` → `dev-api.<domain>`, local and `*.pages.dev` → `api.ironforged.dev` (staging).
  Staging and production have separate databases.
- `CHANGELOG.pending.md` accumulates across `dev` bumps and is cut into `CHANGELOG.md` at release.
  Bump `version.json` + `package.json` in the same change as the work.
- UI changes need phone width (~375–430px) as well as desktop.
- Gate before pushing: `npm run lint`, `npm test`, `npm run format:check`, `npm run build`,
  `npm run test:e2e`.
