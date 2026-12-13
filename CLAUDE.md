@AGENTS.md

## Versione e build (regola del proprietario)

- In fondo a ogni pagina il sito mostra **versione** (`package.json` → `version`) e **build** (commit + data), via `next.config.ts` → `env` e `src/components/Footer.tsx`.
- A ogni rilascio: alza `version` in `package.json` e `package-lock.json` (patch per correzioni, minor per novità).
- In chat, a ogni aggiornamento, riporta sempre **versione e build** (commit corto) pubblicate.

## Interfaccia

- Caratteri (brand book): **Montserrat** per titoli e sottotitoli (`h1`–`h3`, classe `font-display`; ExtraBold per i titoli, SemiBold per i sottotitoli), **Open Sans** per i testi; Geist Mono solo per codici e versioni. Caricati con `next/font/google` in `src/app/layout.tsx`.
- Design system in `src/app/globals.css` (colori `bg/surface/line/fg/muted/faint`, stato `bad/warn/info/ok`) e componenti in `src/components/ui.tsx`. Lo stato si mostra sempre con `StatusIcon`/`StatusPill` (forma + colore + testo), mai solo col colore.
- Va bene su telefono, tablet e computer: sotto `md` la navigazione è la barra in basso.
