# Antarctica (Antártida)

Educational 3D simulation of an ice island and the Southern Ocean around it — creatures, light, and the Antarctic environment, in Spanish and English.

**Live demo:** https://antartida-beryl.vercel.app/  
**Tiny Worlds hub:** https://simulaciones-hub.vercel.app

Part of Tiny Worlds by Magical Realism.

Credits for third-party assets are in `CREDITS.md`.

## Tech stack

JavaScript, three.js, esbuild (`build.mjs`). World and creature logic live in `src/world.js`, `src/creatures.js`, and `src/life.js`.

## Run

```bash
npm install
node build.mjs
```

Serve the build output, or open the live demo. Language: `?lang=es` or `?lang=en`.
