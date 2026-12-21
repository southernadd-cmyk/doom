# Hell Descent

Turn-based switch-accessible retro 3D roguelike. Development scaffold only.

Node 22: `npm install`, `npm run dev`. Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run smoke`.

See [plan](plan.md) and [accessibility contract](accessibility.md). Core is independent of DOM and rendering. Future modules: world, combat, content, render, ui, accessibility, host and persistence. No commercial DOOM assets included. Lockfile generation and npm ci migration are outstanding before release.
