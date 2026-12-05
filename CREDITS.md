# Créditos / Credits — Antártida (Tiny Worlds / Micro Mundos)
- **three.js** r180 (MIT) — https://threejs.org — licencia en LICENCIA-three.txt.
- Iceberg, océano, aurora austral, nieve, texturas de detalle y efectos: procedurales (código propio). / Procedural, project-original.

## Modelos 3D / 3D models
Simplificados (glTF-Transform, meshopt, texturas WebP) y recoloreados con materiales propios. Licencias verificadas en la API de Sketchfab el 22-oct-2026. / Simplified and re-shaded; licenses verified via the Sketchfab API on 2026-10-22.
- Pingüino emperador / Emperor penguin — "Пингвин императорский | Emperor penguin" — **darwinmuseum.ru** — https://sketchfab.com/3d-models/c698d3e3f4564103a7bbf1ce4b9fdf3e — CC BY 4.0
- Polluelo de emperador / Emperor chick — "Penguin Mesh" — **yukikoooo** — https://sketchfab.com/3d-models/0a89cf636aa7446f895cf367b190133c — CC BY 4.0 (sólo la malla del polluelo / chick mesh only)
- Pingüino de Adelia / Adélie penguin — "Black-footed Penguin" (repintado como Adelia / repainted as Adélie) — **Innovation Studio (cmp_innovation_studio)** — https://sketchfab.com/3d-models/b10454cd501d4d7187842f471de153b7 — CC BY 4.0
- Foca leopardo / Leopard seal — "Dotted White Seal - Free Giveaway" (recoloreada, alargada / recoloured, stretched) — **Kugatsu Tsukai 3D Model Hub** — https://sketchfab.com/3d-models/676115a924214e8289b9e03fb9b9a4ab — CC BY 4.0
- Elefante marino / Elephant seal — "Elephant Seal Model" — **jessiekb** — https://sketchfab.com/3d-models/214f1b2442974b92b95b5faf9de04c25 — CC BY 4.0
- Orca — "ORCA" — **Cenker Turhan** — https://sketchfab.com/3d-models/db32f6164828462eaf8d3fe87c0aad85 — CC BY 4.0
- Ballena jorobada / Humpback whale — "Game-ready Humpback Whale" — **Allie2k** — https://sketchfab.com/3d-models/da07e3ff73914ff28d2b8cf9da794036 — CC BY 4.0
- Kril / Krill — "Game asset - Planktomania - Krill" — **Yannoch** — https://sketchfab.com/3d-models/f8a4d1ba05bc46ccaf32ed6cd7e40ce9 — CC BY 4.0
- Págalo posado / Perched skua — "Storm petrel" (escaneo, recoloreado / scan, recoloured) — **Virtual Museums of Małopolska** — https://sketchfab.com/3d-models/8bb167b9a8144b97a011f50aabcdc270 — CC0 (dominio público)
- Foca de Weddell / Weddell seal — "Seal/Baikal/Непра" (recoloreada / recoloured) — **fedalina** — https://sketchfab.com/3d-models/fb79ae1e6021481f819f34ebc2dcaecd — CC BY 4.0
- Austromerluza / Toothfish — "Cod" (teñido / tinted) — **Amy Scott-Murray** — https://sketchfab.com/3d-models/c5b7542e148c40838d1519bf8a35c57e — CC BY 4.0
- Págalos en vuelo / Flying skuas — "seagull v1" (teñida / tinted) — **Julian Johnson-Mortimer (FreddyFoxFreddy)** — https://sketchfab.com/3d-models/f3fa166ff6bd4ffe8133f6f6eed74d64 — CC BY 4.0
- Petreles níveos / Snow petrels: procedurales / procedural.
Ningún recurso tiene licencia NC. / No NC-licensed assets.

## Texturas fotográficas / Photo textures
- Snow006 e Ice002 — ambientCG (Lennart Demes) — https://ambientcg.com — CC0 1.0. Relieve, oclusión y luminancia reducidos a 512 px. / Height, AO and luminance packed at 512 px.

## v1.6
- Humpback: mouth closed with natural slight-open rhythm; tour frames with `obj`+follow; camera collision so it never clips into hollow mesh; labels only when animal visible.
- Orca breach: body arc/bend, splash on exit/entry, control held until underwater (no mid-air freeze), softer water re-entry.
- Southern elephant seal: crawl/undulate on ice with flippers (not statue on rails).
- Antarctic skua: folded wings + look/walk on ice; flap only when flying.
- Weddell seal: head scrape/bite at ice-hole edge matching fact text.
- Krill: loose drifting/reforming cloud with individual swim (not rigid V/block).
- Icefish: independent motion + loose school (not rigid V); per-instance tail in shader.
- Snow petrel: bank + path/altitude variation (not laser-straight).

## v1.5
- Adélie dive/porpoise: waddle → lean → push → streamline entry → soft porpoising (~0.18 m) → exit toboggan; sized splash; no cartoon `pow(sin,8)` pops or rubber-band pitch.
- Krill feed: biological approach / short dive / beak scoop / surface swallow; krill scatter + brief catch (not slapstick pecking or orbit darts).
- Chase fle porpoise dampened; krillfeed camera closer/side.

## v1.4
- Realismo: sombras suaves + AO de contacto, noche polar oscura (hielo/animales), grano/bump ambientCG en hielo, huddle emperador sin clipping severo + turn-taking visible, aleteo más suave, niebla bajo el agua, aurora con flujo.
