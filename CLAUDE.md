@AGENTS.md

# NookDex — project context

A Pokémon TCG collection tracker drawn as a cosy painted desk (nookdex.com). Owner: Johan (talks in French, prefers short
answers in French). Read this before touching the code: it holds the decisions and the outside setup the code alone
doesn't show.

## Working conventions

- Answer Johan in French, short and concrete. Code, comments and commit messages in English.
- Changes go on a branch, then a PR merged (squash) into `main`. Vercel deploys `main` only (nookdex.com): no
  previews (`vercel.json`). Merge in big batches, not after each small fix (Johan, 2026-11-04): every commit on `main`
  is a production build (Build CPU is the biggest usage line, three projects share the $20) and empties the CDN cache. The team is on the Pro plan since 2026-11-02 (Hobby is for non-commercial use only, and its quotas were
  passed): $20 of usage included a month, the spend cap in Vercel → Spend Management; Pro also gives a day of runtime logs and the
  Observability metrics (readable from the Vercel MCP), Hobby none.
- Before a PR: `npx tsc --noEmit`, `npx eslint src`, and for anything visual, look at it (Playwright + Chromium, desktop
  1400×900 and phone 390×800). Dev shortcuts: `?skip`, `?open=<setId>`, `?os`, `?demo`, `?game` (they also skip the sign-in).
- Match the style around: no reformatting (Prettier with default options reflows whole files: don't run it), comments
  that say why, lines up to ~150 chars.
- Mobile: text fields are ≥ 16 px and the viewport has `maximum-scale=1` (no zoom when typing).
- Hand-offs between sessions: `docs/sessions/<date>.md` (what was done, what's left for Johan). Read the latest one.

## How it's built

- Next.js (App Router, see AGENTS.md), React, zustand (`src/lib/store.ts`, persisted in localStorage under the old key
  `pokepocket:v1`), motion. The room is client-only (`src/components/App.tsx`).
- Loader and page speed (PageSpeed only ever sees the loader): its logo is plain HTML (`LoaderStill`, the dynamic
  import's fallback), preloaded from the desk layout, in 3 widths (`logo-paper-{720,1400,2816}.webp`, made by
  build-scene). The room's pictures load after the logo, and the room stays `visibility: hidden` under the loader:
  a picture hidden *behind* it still counts as the page's biggest paint (LCP). Measured 2026-10-02: desktop 61 → 97,
  mobile 44 → 76 (Lighthouse).
- `src/app/(desk)/` shares one layout for `/`, the notebook (`/a-propos`, opened over the room) and the shop pages' shell
  (WidePage shop, drawn without the room, `lib/roomless`): the sets, cards, calendar, market, blog, invitations and, since
  2026-11-01, the text pages (`/conditions`, `/mentions-legales`, `/confidentialite`, `/conditions-de-vente`, `/contact`:
  `ShellTextPage`, a title band and a reading column). The room stays mounted once a visitor has been on the desk; all are
  server-rendered (Google reads them).
- Server code reads the sets' files through `lib/setFiles` (async): from disk in dev and at build, else fetched from
  the site's own static files. They're kept out of the functions (next.config `outputFileTracingExcludes`): 30 MB in
  each one: 430 MB of traced files in all, 88 MB without.
- Card data is static JSON from TCGdex, built by `scripts/fetch-set.mjs` into `public/sets/` (one file per set +
  `index.json` for the free-binder search), `public/logos/`, `src/data/catalog.json`. Binder sets = recent series
  (`me`, `sv`, `swsh`) and the Wizards era (`base`, `gym`, `neo`, `lc`, `ecard`: one "Wizards" tab in BinderPicker);
  every other set is `extra` (search only).
- Prices: Cardmarket via TCGdex (`low`, `trend`, `-holo` variants, `avg7`/`avg30` for the ↗ ↘ arrow), then, for French
  and Japanese cards, Cardmarket's own nightly price guide (`price_guide_6.json`, the public download of their Data page,
  same fields) by the card's `cmId` (fetch-set `applyGuide`): TCGdex copies it a day or two late, and it also reaches
  the extra sets. TCGdex sometimes gives several cards one Cardmarket product (Mew and the Mewtwos of the XY promos):
  Cardmarket's product list sorts them out first (`fixSharedProducts`, `docs/cardmarket-shared-products.md`), a card
  left without its own product shows "—". Prints of one name in one expansion are told apart by their attacks and the English card's
  TCGplayer price (`scripts/cm-products.mjs`, 2027-01-01: Hidden Fates' Charizard-GX 9, 10 €, was on the shiny's 480 €, said in a
  Reel; ~200 cards put right); a social post with a doubtful price is held back (`doubtOf`, docs/social.md). A card TCGdex doesn't price shows "—", never "0,00 €", and stays out of gains. Cardmarket's guide is per product: it mixes every
  language. No API gives Cardmarket prices per card language (the official API is closed to new apps, confirmed by their
  support 2026-10-07, no date to reopen: their answer is in `docs/cardmarket-api.md`; their Data page's price guide files are per product too; the "FR prices"
  of resellers are the seller's country). English cards are priced on TCGplayer instead (see Languages).
  Cardmarket allows this use in writing (Tracy, Head of Marketing, 2026-10-11, `docs/cardmarket-api.md`): every
  place showing their prices says so, their logo only from their downloads kit; no affiliate program.
- A card TCGdex stops listing is never dropped: kept with its last prices, `unavailable: true`, shown as a painted card
  back stamped "Bientôt de retour" (`CardBack`).
- A card TCGdex lists with no scan in any language (the 30th's Classic Collection, `30th-c`) gets TCGplayer's picture,
  found on TCGCSV by set group and name (`scansFromTcgcsv`), made into `public/scans/<card id>/` (sharp: the Actions
  run `npm ci`) and served as `https://nookdex.com/scans/<id>`. TCGdex's own scan wins the day it has one.
- Sets with no scan at all on TCGdex, the trainer kits (`tk-*`, two half decks per TCGplayer group) and the Mega Evolution
  promos (`mep`): `TCGCSV_GROUPS` in fetch-set maps each to its TCGCSV group, cards matched by number and name, shown as
  `/scans/tp/<product>` (not downloaded). A new such set: find its group on tcgcsv.com/tcgplayer/3/groups and add it.
  MEP numbers TCGdex lists late (French) or dropped (English 089-110) come from that group too (`promosFromTcgcsv`,
  French names from PokéAPI, Pokémon only; Méga-Dracolosse-ex MEP 091, a player's mail 2026-10-21).
- A set out before TCGdex has it (`EARLY` in fetch-set; Delta Reign me06, 2026-11-06: TCGdex's PR held 33 of 141 cards):
  its catalog entry is made by hand (name, code, date, TCGCSV group), each number TCGdex lacks comes from TCGplayer's group
  (`earlyFromTcgcsv`: rarity, prints, $ price; French names from PokéAPI for Pokémon, trainers in English), the euro
  price from Cardmarket's expansion in number order (`CM_EXPANSIONS`), the picture once TCGplayer has one (a card back
  « Image à venir » before). The FR logo is Poképédia's, put in `public/logos/` by hand; the EN one in `public/logos/en/` (pokemontcg.io's API lists it: `images.scrydex.com/pokemon/<id>-logo/large`; Bulbapedia is behind a bot wall), with its `-sm`/`-md` webp. TCGdex's cards and entry win the
  day it lists them (same ids): then drop the set from `EARLY`. A new set: same again on its release day.

## Languages: the site, the cards, the money (three separate things)

- **Site language** (texts): French, or English when the browser isn't French. `lib/lang.ts`: `useLang()`, `useT()` →
  `t("Ranger", "Put away")` (both texts side by side in the component, no key dictionary). Every new UI text needs both.
  Can be forced in NookDex OS → Save (« Langue · Language »): zustand `lang`, mirrored in the `nookdex-lang` cookie,
  the page reloads. Server pages (layout metadata, `/` text, notebook pages) read `lib/serverLang.ts` (cookie, else
  Accept-Language; no header = French). Each notebook page has a French and an English version in the same file;
  `src/data/about.ts` holds the notebook text (`ABOUT`, `ABOUT_EN`). Supabase auth e-mails stay French only.
- **Card language** (FR, EN, JAP): chosen per set binder (stamps in the new binder sheet, default = site language), and
  per card in a free binder (same stamps in its search). It lives in the ids (`lib/cardLang.ts`): a French card keeps
  its TCGdex id (`sv08-001`, like every older save), an English one is `en:sv08-001`, a Japanese one `ja:SV8-033`;
  sets likewise (`sv08`, `en:sv08`, `ja:SV8`: that's a set binder's `setId`). `lib/catalog.ts` keys ids as it reads files, so the rest of the code just uses
  `collection[card.id]` and never mixes languages. Never cut a card id by hand: `setIdOfCard`, `langOfKey`, `bareId`.
  A binder not in the site's language wears a small "EN"/"FR" sticker (shelf, NookDex OS); shared lists tag such cards.
- Card data in English: `fetch-set --lang=en` writes `public/sets/en/`, `public/logos/en/`, `src/data/catalog-en.json`
  (same TCGdex ids).
- Japanese: `fetch-set --lang=ja` → `public/sets/ja/`, `src/data/catalog-ja.json`. Japanese sets are their own (ids
  `SV8`, `S12a`…; binder series `M`, `SV`, `S`, shown under the site's series names; promos, decks and the "CS"
  sets are search-only). TCGdex has no logos and few scans for them. A Japanese card TCGdex has no scan of (the MEGA
  block, Black Bolt, White Flare: 1,542 cards on 2026-10-07) shows TCGplayer's picture: found on TCGCSV's Pokémon Japan
  category (85) by set code and printed number, the plain print, not its Poké/Master Ball pattern (`scansFromTcgcsvJa`).
  Not downloaded (~150 MB): its `img` is `https://nookdex.com/scans/tp/<TCGplayer product id>`, which next.config
  `redirects` sends to TCGplayer's image server at our two sizes. TCGdex's own scan wins the day it has one. Names are Japanese: `aka` holds the Pokémon's French and English names
  (PokéAPI by dex number) so searches find "pikachu", "dracaufeu", and the card sheet shows them.
- **Prices follow the card's language**: French cards → Cardmarket (euros, all languages mixed), Japanese cards →
  Cardmarket (euros, and for once per language: Japanese prints are products of their own), English cards → TCGplayer (US market, English
  cards, dollars: `marketPrice` as the trend, `lowPrice` as the low, `tp` = product id for the link; the arrow keeps
  Cardmarket's averages). An English card TCGdex doesn't link to TCGplayer (Trainer Galleries, Shiny Vault, 30th…) is
  looked up on TCGCSV (tcgcsv.com, TCGplayer's catalog and prices, daily; matched by set name, number and name; their
  rules: a named User-Agent, ~100 ms between requests, one sync a day). Still nothing: Cardmarket's price converted at
  the ECB rate (`src/data/eur-usd.json`, refreshed by fetch-set), flagged `cm`. TCGCSV has no French cards.
- **The player's money** (`currency` in zustand and in the save, NookDex OS → Save « Devise »): purchase prices are typed
  in it; values, totals and gains are added up in it (`priceOf` converts). Only the card sheet's price table shows the
  card's own market price and currency (`marketPrice`). Switching the currency converts the purchase prices.
- Saves v3 and older (before card languages): on the English site their cards were English → migrated to `en:` keys,
  and their currency set to the site's (store `migrate` and `importBackup`, also for an older cloud save).

## Accounts and data (Supabase)

- Project `xwqhucccldraieyiycvt`. URL and publishable key are in `src/lib/cloud.ts` (public, fine). Table `saves`
  (one row per player, the export JSON) with RLS: `docs/supabase.sql` (safe to run again).
- Sign-in: magic link (e-mail) or Google. Google OAuth client in Google Cloud (brand verified), redirect URI
  `https://xwqhucccldraieyiycvt.supabase.co/auth/v1/callback`. Supabase redirect URLs: nookdex.com/**, localhost:3000/**.
- Sync (`src/lib/cloud.ts`): pull on sign-in and on tab focus, push 1.5 s after a change, three-way compare with the
  last agreed state (localStorage `nookdex:cloud-base:<userId>`) and a "keep which one?" choice on conflict.
- Players count: SQL function `player_count()` (docs/supabase.sql, security definer, returns the number only), read by
  `lib/players` for the loader's tagline (rounded down to tens, cached 1 h, hidden under 50) and by the welcome
  (`usePlayers`, exact). If the function is missing, nothing shows.
- Funnel (`lib/funnel.ts`, 2026-10-17: since the welcome asks no account, the players without one were invisible): a
  random id per device (localStorage `nookdex:device`, redrawn after 13 months), its first source (utm_source, else the
  referrer's site by one name: instagram, linkedin, google…, else "direct"; a player from before it: "existing"), its
  landing page, the days it came back and its steps (profile, binder, card1, cards5, cards10, account, game, share, tour_done,
  courrier; since 2026-11-15 also shop, checkout, market (a Cardmarket / TCGplayer link), desk (a roomless page sent the
  visitor to the desk); `funnel_steps(since)` counts them by landing kind). Amazon clicks carry the device's source too
  (`amazon_sources`). Short links for posts add the
  source: `/reddit`, `/en/reddit`, `/facebook`, `/en/facebook`, `/instagram`, `/en/instagram` (the story highlights) (next.config `redirects`; a new place: add one there). Supabase `funnel` behind
  `funnel_ping` (writes) and `funnel_stats(since)` (counts by source), docs/supabase.sql; production on nookdex.com only.
  Nothing personal, nothing tied to the account (/confidentialite says so). A visit counts at the device's first gesture
  (tap, click, key, wheel; 2026-10-26: robots in a plain Chrome were ~95 % of "direct"): "direct" drops from then on. Vercel Analytics' referrers (Johan's dashboard,
  no API) give the visits; this gives what they do.
- Weekly report (2026-10-17): Sundays 20:17 UTC (GitHub delays scheduled runs by hours: on Mondays at 02:17 it once ran after the routine) the Action « Chiffres de la semaine » (`scripts/analytics.mjs`: funnel_stats,
  growth_stats, activity_stats, Search Console with the `GSC_SERVICE_ACCOUNT` secret) writes `docs/reports/data/<date>.json`
  (robots posing as Google visitors on the card pages are taken out of the week, `robots` in the file: docs/reports/README.md, read it before writing the report); the
  Claude routine « Rapport de la semaine NookDex » writes `docs/reports/<date>.md` and its e-mail `<date>.html` (from
  `docs/reports/mail-template.html`); « Mail du rapport » sends that to contact@nookdex.com via Brevo (`BREVO_API_KEY` secret).
  That e-mail gets the shop's sales and the tips (Buy Me a Coffee's own Stripe account) only as it's sent
  (`scripts/report-money.mjs`, secrets `STRIPE_SHOP_KEY` / `STRIPE_TIPS_KEY`, read-only restricted keys): the repo is public,
  money never goes in it.
- Auth e-mails go through Brevo SMTP as `contact@nookdex.com`; their templates are `docs/emails/*.html` (pasted in
  Supabase → Authentication → Emails → Templates).

## Onboarding

- Welcome (`src/components/shelf/Welcome.tsx`): 1. nickname → 2. first binder, or "explore every card first" (NookDex OS
  → "Toutes les cartes"; their first binder from the shelf's + then starts the tour). No account asked first (Johan,
  2026-10-13: it held people back); "Déjà un compte ?" on the nickname card signs a returning player in.
- `?classeur=<set id>` (the Instagram bio's link in a release week, e.g. `nookdex.com/?classeur=me06`): a newcomer's
  welcome offers that set first (like a card page's `?carte=`), a player gets that binder open, or the new-binder sheet
  with « Ajouter <set> ▶ » on top. A set not in the catalog yet is ignored (the visitor lands on the desk as usual).
- The account comes later (`room/SavePrompt.tsx`): a player without one who owns 10 cards gets a short card in the calm
  room (after any trophy toast; Google or an e-mail link). "Plus tard" waits for 15 more cards and 3 days (localStorage
  `nookdex:save-ask`, per device); the cat's tip waits for another visit. NookDex OS → Save signs in at any time.
- NookDex OS → "Toutes les cartes" (`computer/AllCards.tsx`): every card of the indexes (FR/EN/JAP), filters (rarity
  tiers of `lib/rarity`, year, set, owned) and sorts (price in the player's money first). A card opens its sheet over
  the OS; "Je l'ai !" there asks which binder the copy goes in (`binder/AddTo.tsx`). Plan and next steps (wishlist of
  any card): `docs/search-plan.md`.
- Then the guided tour (`src/components/shelf/Tour.tsx`): a spotlight on elements tagged `data-tour="…"`, can't be
  skipped, waits for the player on the key gestures. Replayable from the shelf notebook. Renaming or removing a
  `data-tour` attribute breaks a step. It ends back in its binder, open, on « J'ai tout » (`fill-set`), the card it had
  ticked kept (Johan, 2026-10-20: it used to have it removed and end on the closed desk, with 0 cards).
- The 10-card quest (`room/Quest`, 2026-11-15, business review: 58 % of the players past 10 cards come back, 15 % of the
  others, and it's done in the first hour or never): from the tour's end to the 10th copy, bottom-left on a computer, the
  bottom strip on a phone (it shares it through lib/calm's `quest`), over the room and an open binder: ten boxes, « J'ai
  tout » (opens a set binder's tiles), « 📦 Importer » (French site). ✕ folds it to a pill; the 10th gets a cheer, then
  never again (localStorage `nookdex:quest10`). It replaced the Pokécardex strip (ImportBar).
- The Pokécardex import (`computer/ImportPokecardex`, in NookDex OS → Save) is offered to newcomers on the French site:
  a link at the welcome's step 2, and « 📦 Importer » on the 10-card quest. Both open
  the OS on Save, scrolled to the import (`focusImport`).

## Installing the app

- « 📲 Installer l'app » (2026-11-11, a player's friend never saw Chrome's banner): NookDex OS → Accueil's first row and the
  shelf notebook's links (`components/InstallApp`, `lib/install`). Chrome/Edge: their `beforeinstallprompt`, caught from the
  first render (ClientApp's Audience), opens their own window. iPhone and Android without it (Firefox, Samsung…): a card
  with the steps. On an iPhone each browser keeps Share elsewhere (`iosBrowser`): Chrome's « ··· » menu has no home screen
  entry, its Share icon in the address bar does (checked on Johan's iPhone, 2026-11-11). Hidden once installed (display-mode standalone) and on a computer that can't install. Chromium's
  installability check passes on nookdex.com with no service worker. An APK / Play Store app (TWA) only if this isn't enough.

## The poster

- The poster above the desk is the player's pick (Johan, 2026-10-19), clicked through like the lava lamp (`POSTER_*` in
  PaintedRoom, kept on the device: localStorage `nookdex:poster`); the first, a moonlit night, replaces the painted Poké
  Ball. Gemini paints only the artworks, on one sheet (`img/posters.jpg`, prompt in docs/prompts-gemini.md §5);
  `scripts/build-posters.mjs` cuts them, covers a painted brand, and pastes each into the poster of each plate (night,
  day): inside the artwork's own shape (its torn corner and the tape kept), projected onto its corners, lit like the paper
  around it -> `public/scene/posters/<id>-{night,day,thumb}.webp`, `src/data/posters.json`. A new sheet: same grid, ids in
  the script's `IDS`, the brand cover measured again if needed. Next ideas: your favourite card on the wall, posters won
  by trophies, seasonal ones in the shop.

## The box

- The purple box on the top shelf, by the Poké Ball (`BOX` in PaintedRoom, `room/Box.tsx`), holds the cards no binder
  holds: copies kept by their set (no `at`) whose set binder isn't on the shelf, extra sets' included (`boxOf` in
  lib/binders; nothing stored for it, a set binder put back takes its cards again). Its label shows how many. On narrow
  screens (phones, 1440×900) it's half out of frame: NookDex OS → Accueil has a « La boîte » row that opens it.
- Removing a binder that holds cards asks (`RemoveChoice`): into the box (a free binder's copies leave their pockets),
  or deleted. "Je l'ai !" offers the box when the card's set has no binder on the shelf. Planned use: the Pokécardex
  import's small sets.

## The trade mat

- NookDex OS → « Échange », or « ⇄ Échanger » on the sheet of a card owned (that card on the player's side): a playmat over
  nearly the whole screen (`trade/TradeMat`, `lib/trade`, opened through `openTrade`), Gemini's painting cut out by
  `scripts/build-trade-mat.mjs` (the zones are placed in % of it: measure again if the picture changes). « Je donne » /
  « Je reçois », one bar telling which way the trade leans (±5 %: fair). A card's value: its trend less an estimate for its
  condition (EX −15 % … PO −70 %: Cardmarket gives one price), or the price typed for a graded card (no source gives
  PSA prices). « Échange accepté » takes the given copies out and puts the received ones in (kept by their set). The mat
  is kept in localStorage `nookdex:trade` (a phone killing the tab at a fair). Past what a zone holds, its cards overlap like a hand
  (`useHand`: 2 rows on a computer, 1 on a phone, always inside the zone), the + slot a round button in its corner.

## Wishlists

- A wishlist is a free binder with `wish: true` (shelf label "★ name", the picker's "★ Wishlist" tab, not offered for the
  very first binder). Its `wants` (pocket -> card key, any language, in the save and the cloud with the binders) are
  ghosts: never owned, never in a value or a set's completion. "Je l'ai !" on a ghost (`obtainWish`) makes it a copy
  kept in that pocket like any free binder's; it never shows up in its set's binder (Johan, 2026-10-11: a wishlist is
  a way of filing cards, ticking Lugia there must not file it elsewhere). A card owned elsewhere stays wanted, tagged
  "déjà à toi".
- Any free binder can hold ghosts too (a player's mail 2026-11-11: a "birds" binder with the birds still to find): its card
  search has « ✓ Je l'ai » / « ◌ Elle me manque ». They're drawn greyed like a set binder's missing cards (no gold star), and
  counted « 3 / 6 » with a ring (summary, shelf, NookDex OS). They're not in NookDex OS → Wishlist nor the shared lists:
  those read `wishBinders`.
- ☆ Wishlist on every card sheet (`binder/WishButton`), NookDex OS → Wishlist lists every ghost (total cost, copy the
  list) and makes a wishlist of a set binder's missing cards. Wishlists share the 12 shelf slots (an idea for later: a
  Collection / Wishlist switch of the shelf).

## The shop and the Advent calendar

- Skins (docs/skins.md, `src/data/skins.json`, `lib/skins`, `lib/shop`, `room/Shop`): collections sold item by item and as a
  pack on Stripe (`scripts/stripe-skins.mjs`, run with a live restricted key, Products + Prices: `nookdex-produits`; Vercel's
  `nookdex-site` is never rotated without updating Vercel). Nothing Pokémon in a paid skin, nothing paid in Nook Survivors.
  A pack's `from` / `until` set its days in the shop; gone, it shows greyed under « Collections passées ». Soutien
  (permanent, 4.99 €, 2026-11-16): its pack alone gives Warwick's patron poster and the ★ on shared lists. Every pack has
  its lamp mood (`tint` + `vignette`), the slots: sky, decor, cat, lamp, radio, plaque, clock. A try-on ends when anything
  opens, and after 60 s.
- Skin art (Johan, 2026-11-16: white-sheet cut-outs looked pasted on): Gemini paints into a crop of the room
  (`img/<set>/spots/`), `scripts/build-skins.mjs` SPOTS keeps what changed in a hand-set zone, relit for the night; the
  shop's tiles are room snapshots and day / night loops (`node scripts/skin-icons.mjs <set>`, dev server running).
- Advent calendar 2026 (`lib/advent`, `room/Advent`, `room/AdventBar`): December 1-24, only the day's box (the server's
  date), the boxes kept among the trophies (`advent:<day>`). The first box opened, whatever its day, brings a fir in place
  of the monstera and the code NOEL20 (−20 % on the winter pack until December 31st); then a bauble a day and gifts
  (winter posters, three Warwicks, frost, Silent Night radio, season trophies, a greeting card `/share/voeux`). Dev:
  `?adventDay=5` (it's December 5th), `?advent=12` (the first 12 shown open). The winter pack sells December 1st → January 6th.

## Trophies

- `lib/trophies.ts` (the 100: 60 for the desk and the collection, 40 for Nook Survivors won in the game and not needed
  for "all"; `factsOf` worked out from the collection), won by `useTrophyWatch` (debounced, waits for the
  cloud) or by `unlock(id)` on a gesture (room easter eggs, OS, share, combo, tip links). Kept in their own store
  (`lib/trophyStore`, localStorage `nookdex:trophies`), ride in the save (`Backup.trophies`) and the cloud, merged and never
  in the conflict fingerprint. Toasts `room/TrophyToast` (4+ at once = one summary), case `room/TrophyCase` from the
  Poké Ball hotspot on the top shelf (`data-tour="trophies"`).
- Their pictures: painted trinkets drawn by Gemini on white sheets (`img/trophies.jpg` 10×6, `img/trophies-game.jpg` 4×4,
  `img/trophies-defi.jpg`, `img/trophies-beyond.jpg` and `img/trophies-plus.jpg` 4×2, in the order of `ORDER` / `ORDER_GAME` /
  `ORDER_GAME2` / `ORDER_GAME3` / `ORDER_GAME4` in `scripts/build-trophies.mjs`), cut out by that script into `public/trophies.webp` + `src/data/trophy-art.json`. A new
  trophy needs its trinket: a new sheet (same style prompt, docs/defi.md, with the last sheet attached as a reference) and the script run again.

## Versions and the road log

- `src/data/changelog.ts` (`CHANGELOG`, newest first, FR + EN): the version shown in the room's bottom-left corner
  (`APP_VERSION`) and the « Carnet de route » it opens (`room/RoadLog.tsx`, also linked from the shelf notebook).
- A returning player (a profile on that device) gets the notebook once per version, in the calm room; a newcomer
  starts on the current version (localStorage `nookdex:seen-version`, outside the save).
- A PR players would notice adds a line to the top version (written for the player, not how it's built). A new version
  number (0.8, …) only when the release is worth popping the notebook for: every bump shows it to everyone. Pure fixes
  don't bump.

## E-mails and forms (Brevo)

- Domain nookdex.com authenticated in Brevo. Vercel env: `BREVO_API_KEY`, optional `CONTACT_TO` (default Johan's
  Gmail), `CONTACT_FROM` (default `contact@nookdex.com`).
- Receiving: nookdex.com has its DNS at Vercel, which doesn't forward mail. **ImprovMX** (free, Johan's account) forwards
  `*@nookdex.com` to Johan's Gmail: MX `mx1.improvmx.com` (10) and `mx2.improvmx.com` (20), and SPF TXT
  `v=spf1 include:spf.improvmx.com include:spf.brevo.com ~all` in Vercel DNS. Don't remove them: before 2026-10-07 the
  domain had no MX and every mail to contact@ bounced. Johan sends as contact@ from Gmail through Brevo SMTP
  (`smtp-relay.brevo.com:587`, its own SMTP key "Gmail"; Supabase's auth e-mails use another key, leave it alone).
  His Gmail signature is `docs/emails/signature.html` (open in Chrome, copy, paste in Gmail's settings); Warwick's
  picture is `public/email/warwick.png`.
- `/api/contact`: contact form → e-mail to Johan (topics are sent in French whatever the visitor's language).
- The English waiting list (Brevo list 12, `BREVO_WAITLIST_LIST_ID`) is gone since the English version exists.

## Blog (SEO/GEO)

- `/blog` (index, the visitor's language) and `/blog/<slug>` (one post, its own language), in the shop pages' shell since
  2026-11-01 (WidePage shop, roomless: the latest post / the post's first card under the lamp, a reading column; a post's
  « FR | EN » switch leads to its `key` twin), opened from the cork board above the desk (`BOARD` hotspot in PaintedRoom),
  the shell's « Blog » tab and the notebook's.
- Posts are Markdown files: `content/blog/<fr|en>/<slug>.md`, frontmatter `title, description, date, key, tags`; the
  two languages of a post share `key` (hreflang). `::card[<id>]` on its own line draws a card sheet from `public/sets`
  with today's price and a link to its market; 2-4 such lines in a row make a gallery. A quote block is the "En bref"
  sticky note; a "Questions fréquentes" / "FAQ" section becomes FAQPage JSON-LD. `lib/blog.ts` reads posts at request
  time (next.config traces `content/blog`, `public/sets`, the fonts and the share picture).
  Also: `BlogPosting` + breadcrumb JSON-LD, a share image per post (`/blog/<slug>/og.png`, pixel fonts from
  `src/assets/fonts`), related posts, sitemap entries, RSS (`/blog/rss.xml`, `/blog/rss-en.xml`), `/llms.txt`.
- Written by a scheduled Claude routine (it runs twice a week, but writes two posts a month at most since 2026-12-28, tied to a
  release), straight to `main`, following `docs/blog.md` (subjects, data, format, tone). Change the editorial line there, not in the routine's prompt.

## Set pages and addresses with a language (SEO)

- One notebook page per set, from the same files as the binders (prices of the day): `/extensions/<slug>` (French
  cards, Cardmarket €) and `/en/sets/<slug>` (English cards, TCGplayer $), indexes `/extensions` and `/en/sets` (the
  notebook's "Extensions / Sets" tab). Slug = the set's name in that language (`lib/setPath.ts`); the two pages of a set
  share its TCGdex id (hreflang). Card list, rarities, most expensive cards, "one of each" value, generated FAQ
  (FAQPage), blog posts showing its cards (`lib/setPages.ts`, `components/SetPageView.tsx`). No pages for Japanese sets.
  Blog card sheets link to their set's page.
- **Card pages** (2026-10-17, for « <carte> <numéro> prix »): one per card under its set's page, `/extensions/<set>/<card>`
  and `/en/sets/<set>/<card>` (card slug = name + number, `lib/cardPages`, `CardPageView`): scan, today's price per version,
  the curve from `public/history`, the same Pokémon in the other sets, prev/next, FAQ (FAQPage), hreflang to the twin card.
  ~45 000 pages: drawn on each visit like the rest of the site (the root layout reads the visitor's language: a
  `revalidate` or `generateStaticParams` there asks for a static page and breaks in production, DYNAMIC_SERVER_USAGE), linked from the set page's card list, listed in
  `/cartes/sitemap/fr.xml` and `en.xml` (built with the deploy, named in robots.txt).
- Sitemap lastmod and discovery (2026-10-29): a card page's lastmod is the last day its price moved > 10 % and ≥ 0.10 €/$
  from the price before it in `public/history` (`lastMoveOf`), else its first priced day; a set page's, the latest of its 8
  dearest cards'; extra sets (no history) get none. It used to be the day of the prices (every URL "changed today", ignored).
  The card sitemaps are cut per language: `<lang>-top.xml`, `<lang>-recent.xml`, `<lang>.xml` the rest (`CARD_SITEMAPS`),
  served empty and out of robots.txt since 2026-11-15, out of Search Console since 2026-11-28.
- **Google's deindexing** (from 2026-11-08: every page but the home "crawled, not indexed", no manual action, Bing fine;
  not the November core update, which began on the 10th): read as ~45,000 templated, affiliate-heavy pages. 2026-11-28:
  only the card pages worth a search ask to be indexed (`cardSliceOf`: ≥ 50 €/$ "top", ≥ 5 €/$ in a set out less than 120
  days "recent", ~2,500 pages in the sitemaps), the others answer `noindex, follow` and stay on the site; a card page
  shows one sealed product, not three; the set pages show the month's moves from our own history (`setMoves`), the
  Amazon pages and the calendar the latest set's value (`shop/SetValue`); the blog posts only with our own figures
  (docs/blog.md). Recovery shows at a core update, not in days. The Search Console service account
  (`~/.config/gsc/nookdex-gsc.json`) has full access: it can inspect URLs and add or remove sitemaps through the API.
- **Google's short list** (2026-12-28, Johan: neither the November nor the December core update brought a page back): Google may
  only index the home, the calendar, the Amazon pages, the market, the gear, the gifts, the text pages and the sets of the last
  two years (`lib/googleIndex`, ~45 pages, `/google/sitemap.xml`, submitted in Search Console, not in robots.txt). Card pages, older
  sets and the blog answer `<meta name="googlebot" content="noindex, follow">`: Googlebot only, Bing and ChatGPT (the visitors) keep
  them. Why it's the content, not a fault: Googlebot only ever got 200s and redirects, no mail nor manual action, Johan's two other
  sites on the same host grew over the same weeks. The likely trigger: ~45,000 card pages online at once (2026-10-17) on a three-week-old
  domain; Googlebot's requests fell from ~1,300 a day to 75 on 10-27/28, the index followed on 11-08. Judge at the core updates
  (January 2027 is announced), by the short list's rate in Search Console; open more pages only once it's indexed.
- **Real 404s** (2026-11-28): under a `loading.tsx` a page streams a 200 before its own `notFound()` (a soft 404 for
  Google). The set, card and post pages check their address in a layout above their loading boundary
  (`lib/pageGuards`: a real 404, and a renamed card's old address a 308 to its new one, matched by its number); the index
  pages' `loading.tsx` sit in `(index)` route groups for that, a set's in `(set)`. A new dynamic page: same pattern.
  `app/not-found.tsx` is the 404 (« Carte égarée », Warwick asleep on the card: one quiet screen with two buttons, no bar nor
  footer, Johan 2027-01-01).
- `/extensions` and `/en/sets` end with 50 plain links to card pages (`topCards`, from the search index): the 25
  dearest (2 per set at most) and the 25 dearest of the two latest series, so Google finds them one click from the index.
- IndexNow (2026-11-02, once on Vercel Pro): the Action « IndexNow » (daily 14:30 UTC, `scripts/indexnow.mjs`) sends Bing the
  URLs whose sitemap lastmod is today or yesterday (a few hundred). Its key is `public/<key>.txt` (public by design): renaming
  or removing it makes every ping a 403. Bing Webmaster's stats: an API key on Johan's PC, not in the repo.
- `/` is the French home for search engines (they send no language), `/en` the English one (hreflang between them). The
  home text (`HomeText`) carries `WebApplication` JSON-LD; its title is written visibly on the loader's paper (hidden
  once the room is in: `html[data-room]`, set by App). Landing on `/en…` starts the room in English (`resolveLang`).
- Release calendar: `/calendrier-des-sorties` and `/en/release-calendar` (notebook tab "Sorties / Releases",
  `components/ReleaseCalendar.tsx`, `lib/releases.ts`). Coming up = `src/data/releases.json` (official announcements
  only, with their source, kept up to date by the blog routine, see docs/blog.md); the past year = the catalogs'
  binder sets, linked to their pages. An « En bref » answer on top (the next set, in how many days), the coming releases
  by month (« Sorties Pokémon de novembre 2026 »), a generated FAQ (next set, next releases, each month's, next year's, latest
  set, Japanese sets) for search and AI answers (2026-10-17, from the first weekly report). The English page speaks Bing's
  queries (2026-11-15: « Next Pokémon TCG Set & 2027 Release Schedule », « the next set after Delta Reign » answered even
  before it's announced, every date in one table). An entry's `post`
  (`{ fr, en }` slugs) links it to its blog post. The routine writes about releases on its own (docs/blog.md
  "Releases come first": the month's releases on the first run of a month, a set preview 21 days before, its first
  prices 7-30 days after).
- `src/proxy.ts` tags `/en…`, `/extensions…` and `/calendrier-des-sorties` with their language (`x-nookdex-lang`), which `serverLang` reads before
  the cookie: `<html lang>` and metadata follow the address there.

## Amazon affiliate

- Club Partenaires Amazon.fr (Johan, 2026-10-19), tag `nookdex-21` (`lib/amazon`): searches on amazon.fr for sealed products, on
  French pages only (the tag pays on amazon.fr): « Voir les précommandes » (a search isn't a pre-order) on the calendar's coming sets and products,
  a line on the set pages of sets out within two years, one link at most in a French blog post (docs/blog.md; the tag and
  `rel="sponsored"` added by `tagAmazonLinks`). By each group of Amazon links only a small grey « Lien affilié » /
  "Affiliate link" (`affiliateLabel`, Johan 2026-10-31: no "I earn…" by the buttons); the programs' sentences
  (`AMAZON_NOTICE`, `AMAZON_NOTICE_EN`) are on /conditions (its "Amazon" section) and /a-propos. The account closes without 3 sales in its first 180 days (2 by 2026-11-22: not validated yet). Never for single cards (Cardmarket).
- English pages (Johan, 2026-10-31: the /en pages get English traffic, the US most of it): Amazon Associates US, tag
  `nookdex-20` (`AMAZON_US_TAG`, `amazonOn(lang)`): « See pre-orders on Amazon » on the English calendar, a line on the English
  set pages of sets out within two years (amazon.com searches, no product cards: those are amazon.fr's), per-place US ids in
  `AMAZON_US_TAGS` (nookdex-cal-20, -set-20, -card-20, -blog-20, created 2026-11-01); an amazon.com link in an English post gets the tag. Same 3 sales
  in 180 days (from 2026-10-31). OneLink (UK, Canada… sent to their own Amazon) is set in that account; amazon.com product links opt out of it
  (`creatorsDisableRedirect`, 2026-12-14: from France the Flowing Fists box opened Phantasmal Flames', its "closest" product), searches keep it.
- The products (Johan, 2026-10-19: put them forward, a call to action wherever they show): `src/data/amazon-products.json`
  (a group per set, `setId` = its FR id; a product = `asin` -> amazon.fr/dp, else a search), `lib/amazonShop`, cards drawn by
  `ProductRail` / `ProductCard` (components/shop: official picture, kind, name, a big yellow button: « Demander l'invitation », Amazon sells sealed Pokémon
  by invitation; « Précommander » before the release on its own page, « Voir les précommandes » on a search: `goLabel`). On `/invitations-amazon` (a notebook tab, French only, FAQ), on a
  set's page (its 4 most looked-for) and under a coming set in the calendar. Once the newest set is out, /invitations-amazon's
  hero puts « Voir ce qui est dispo » first (a search of the set, main tag `nookdex-21`, place `invit-dispo`) and the
  invitation second (Amazon's report, 2026-11-15: `nookdex-invit-21` 134 clicks, 0 sales: the invited buy days later
  from Amazon's mail, out of the 24 h cookie; the US invites page sold 8 items). Pictures: the official ones from Poképédia
  (`scripts/fetch-amazon-pics.mjs` -> `public/amazon/`, `src/data/amazon-pics.json`; the daily prices Action fetches the
  missing ones; `lib/shop` is the skins shop, not this). The blog routine keeps the products up to date (docs/blog.md).
  Clicks counted by place (`watchAmazonClicks`, amazon.fr and amazon.com, "-us" for the latter; each link's
  `data-amazon-place`: invit, calendrier, extension, carte, blog, accessoires, `<place>-bar` for a sticky bar; Supabase
  `amazon_clicks`, the weekly report). A tracking id per place (`AMAZON_TAGS`: invit, extension, calendrier, blog, carte, accessoires; Amazon's reports split the sales by them). In a French blog post,
  `::amazon[<group id>]` draws the cards (« Où acheter … ? » section, docs/blog.md).
- amazon.com's products (Johan, 2026-11-08): `src/data/amazon-products-us.json` (same shape, English sets, `shopFor(setId, lang)`), shown on `/en/amazon-invites`
  (the twin of `/invitations-amazon`), the English set and card pages and the calendar. An ASIN is an official listing only (title « Pokémon TCG: … », The Pokémon
  Company as maker, never a reseller's « WAVE 2 … »), found by a web search limited to amazon.com: Amazon refuses scripts and its terms forbid scraping, so no
  crawler or headless browser there. No ASIN known: `q`, a search. Pictures: `tp:<TCGplayer product id>` (TCGCSV's sealed products), the English packaging, cut out
  of their white by fetch-amazon-pics. The buttons promise no invitation (not every amazon.com listing has one).
  The calendar's hero, while the next set has no ASIN (2026-11-28, US report: its searches 206 clicks, 0 sales; the Delta
  Reign ETB's product page 80 clicks, 6 orders): the latest set's box first, « Available now » (`nowBox` in ReleaseCalendar;
  on the French page only a `buy: "now"` box), the pre-orders second; the sticky bar follows it. On the English calendar and /en/amazon-invites a
  page online isn't enough (2026-12-14: the Flowing Fists box listed 8 weeks early, « currently unavailable »): the latest set stays first until the
  coming one's Elite Trainer Box has `buy: "now"` in amazon-products-us.json (`openUs`), set by hand once amazon.com really takes its pre-orders.
- **A product's page, not a search** (2026-12-28; US report, 30 days to 12-20: the Delta Reign box's page 94 clicks, 11 items, the searches 316 clicks, 7): the
  calendars' past sets open their box's page (`boxOfSet`), the English calendar shows the latest set's four products under « In short » while the next one isn't
  open, and nothing says « pre-order » of an amazon.com page that takes none (« Coming soon », `openUs`). `/llms.txt` lists the Amazon and gear pages (ChatGPT
  sends 9 visitors in 10 of /en/amazon-invites). A new set: look for its bundle's and blister's ASIN too, not only the box's.
- A box still without its official picture (Poképédia uploads an Elite Trainer Box weeks late, displays never; pokemon.com
  turns scripts away: never get round its bot wall) shows the English set's same box (`twinPic` in lib/amazonShop, TCGplayer's
  picture, the English logo on it: Johan 2026-11-10, « les EN plutôt qu'un placeholder »; the alert mails too), then
  TCGplayer's box of that kind for the set (`setBoxPic`, `src/data/set-boxes.json`: fetch-amazon-pics seeds it daily from
  TCGCSV for the calendar's sets and the English catalog's last two years, weeks before any ASIN, Flowing Fists 76 days out).
  Never a drawn box (Johan, 2026-11-22: « un ETB vecteur ça marche pas »): the French picture wins by itself the day
  Poképédia has it. A booster standing in as a tripack's or bundle's own `pic` comes after the real (English) box.
- **What a click leads to** (Johan, 2026-11-22; FR clicks per visitor equal the US's, but « Demander l'invitation » made 134
  clicks and 0 sales: the invited buy days later from Amazon's own mail, out of the 24 h cookie; FR links to what sells at
  once sold like the US's): each amazon.fr product's `buy` (`"now"` / `"invite"`, unknown: no promise). The hero still
  stands the most looked-for box under the lamp, its Elite Trainer Box (Johan, same day: « autant afficher l'item le plus
  populaire »); buttons say « Voir le prix sur Amazon » / « Demander l'invitation » / « Voir sur Amazon », in rails an
  invitation's is the quiet one (`alt`), and only « ✉ Sur invitation » is chipped on the picture (`BuyChip`: a box sold at
  once, its button says it). /invitations-amazon: product pages (never a search), the set's first box sold at once as the
  hero's second button (`firstNow`), « Sans invitation, tout de suite » (every set's `now`), « ✉ Invitation reçue ? » (the
  invited open the product from us, place `invit-recue`; practical words only, the program forbids pushing clicks). A
  `now` box there goes to `nookdex-achat-21` (place `invit-achat`). Only Johan's check on the product's page (or a sale of
  it in Amazon's orders report) sets `now`; the routines set `invite` for new ETB, display, bundle and never `now`.
- The collector's gear (2026-11-10): `/accessoires-pokemon` and `/en/card-accessories` (`AccessoriesPage`, a shop page in the
  footer's first row, not a tab): binders, sleeves, toploaders, magnetic holders, boxes (place `accessoires`), drawn by
  `lib/gearArt`, and each set's binder pages from the catalogs (the page's own content). On amazon.fr one pick's product page
  each (`fr` in `GEAR`, 2026-11-22) with its maker's photo, the search of every brand under the rail; amazon.com:
  searches, drawn. The card pages' « Protège-la » links to it (FR: the toploader pick). Makers' photos: `pic`
  `"shop:<Shopify store>/<handle>"` (Ultra PRO, Vault X: their public product JSON), cut out of their white by
  fetch-amazon-pics (Amazon's own pictures need its product API: none). A pick needs a photo of that very product.
- **Gift guide** `/cadeaux-pokemon` (2026-11-22, French only, a shop page): « Cadeaux Pokémon à moins de 20 € et 50 € »,
  `src/data/amazon-gifts.json` by budget, only `buy: "now"` and with a real picture (Johan: a drawing holds the sale back),
  the budgets as aisles (their products on a shelf, the price band big), place `cadeaux`. Its tab « 🎁 Cadeaux » (after « Sorties ») and a strip on the calendar and /invitations-amazon from
  November 20th to Christmas (`giftSeason`); in the footer always.
- **Release alert** (Johan, 2026-11-10: the Amazon pages' visitors read, then leave): « Préviens-moi à la prochaine sortie »
  (`shop/ReleaseAlert`) on /invitations-amazon, /en/amazon-invites and the calendars. `/api/alert` sends a confirmation mail
  (Brevo transactional, a link signed with an HMAC of the Brevo key, nothing stored), `/api/alert/confirm` adds the address to
  the Brevo list « NookDex · Alerte sorties FR » / « NookDex · Release alert EN » (made by name on the first sign-up, folder
  NookDex, `lib/releaseAlert`). The Action « Alerte sorties » (daily 06:30 UTC, `scripts/release-alert.mjs`) sends a Brevo
  campaign per set, kind and language, once (its name `alerte-<set>-<kind>-<lang>`): « preorder » once every product of
  a coming set has its ASIN in that language's file (Johan, 2026-12-14: one mail per set, so it waits for all;
  14 days before the release it goes with what's listed), « out » on release day.
  No `tag` on the campaign: the free plan refuses it. **Never an Amazon link in a mail** (the program forbids it): our pages.
  Brevo is on the free plan (300 mails a day, shared with the auth and contact mails).
- « Sous la lampe » (Johan, 2026-10-31): `/invitations-amazon`, the calendar, the set pages with their index, the card
  pages, the market (`/marche`, `/en/market`: the week's top riser under the lamp), the blog and the text pages (FR, EN) are shop
  pages, full width
  (`WidePage shop`: night bar, « Mon bureau », the tabs), a night hero (`components/shop`: `ShopHero`, `Stage`, `Countdown`,
  `ProductRail`, EN `KindTiles`, the phone's `StickyBuy`, styles in `Shop.module.css`), one yellow button per screen, the
  desk's own green. They're drawn **without the room** (`lib/roomless`: ClientApp mounts it once the visitor goes to the desk;
  one who came from it keeps it; the layout skips the loader's logo preload there, the proxy passes the path): before,
  the room's `day.webp` was their LCP and its h1 came first. The funnel's visit and the Amazon clicks live in ClientApp
  (`Audience`), not in the room. A product never shows another's picture: its own, else the set's booster for a bundle,
  tripack or blister, else its kind drawn (`lib/kindArt`); the English pages never show the French packaging (drawn kinds,
  the English logo). Set logos have `<logo>-sm.webp` (320 px) and `-md.webp` (640 px) beside them (fetch-set).
- A set's page (`SetPageView`): in the shops (out within two years), its hero sells (amazon.fr's top product, else a search;
  amazon.com on /en), then « le rayon » (its products, else its four kinds drawn, each a search), its dearest cards with our
  prices (linked to their pages), « Elles se cachent dans les boosters » (no odds, no « instead of N € »: teens read it),
  the desk's green block. Older: no Amazon at all, the hero's button is the desk (`/?classeur=<set>`: its binder offered or
  opened), the dearest card stands under the lamp. Every SEO block stays (facts as a `<dl>`, text, rarities, every card,
  FAQ, posts, hreflang). A phone shows three of the facts (cards, one of each, release), the rest from a tablet up.
- A card's page (`CardPageView`, roomless too: crawlers open ~45,000 of them, the room was 3 MB a visit): the desk's green
  « Ajouter à ma collection » first (`/?carte=`), then, while its set is in the shops, « Elle se cache dans les boosters
  <set> » (`shop/CardShop` `SealedBlock`: one product, the bundle when listed; FR products, else a search;
  place `carte`), and « Protège-la » for a card worth 20 €/$ or more, any set (sleeves and toploaders, place
  `accessoires`). Never the single card. Server drawn, no script added.

## Sharing a binder

- "Partager ↗" in a set binder's header (once it holds a card) opens `binder/ShareSheet.tsx`: a progress picture drawn by
  `app/share/progress/route.tsx` (1080×1350, next/og; set, count, value, nickname and the 3 best owned cards are all in
  the address and checked against the set's file; noindex), then the phone's share sheet (picture + a link to the set's
  page), or download / copy the link. The picture is fetched before the tap: Safari refuses a share after a wait. Its
  background is `src/assets/share-desk.jpg`, a portrait cut of `img/scene.jpg`.
- The trade list as pictures (2026-11-10: Facebook groups refuse posts with links): 📸 in the trade binder's bar
  (`share/ExportImages`) draws « Je cherche » or « J'échange » on canvases in the browser (`lib/listImages`, 20/30/42 cards a
  picture, all sets or the ones picked by logo (one: its logo in the header), prices on or off, Warwick + nookdex.com
  small in a corner), then the phone's share sheet or downloads. The scans
  go through our own address (`/cardimg/…`, next.config `rewrites`): TCGdex's CDN sometimes sends its CORS header twice,
  TCGplayer's none, and a canvas refuses both.

## Tips (support)

- `SUPPORT_URL` (`lib/site.ts`, buymeacoffee.com/nookdex since 2026-10-19, PayPal.me before). The cat asks once the player owns 10 cards, in the calm room
  (nothing open, no tour, on `/` or `/en`), 20 s into the visit at the earliest: a pop-in on a computer, a strip at the
  bottom on a phone (`room/SupportCat.tsx`). Then it waits 21 days (180 after a tip); per device, localStorage
  `nookdex:support-next`, outside the save. Also linked from the shelf notebook and `/a-propos`.

## NookBoy (the game in the Game Boy)

- The Game Boy painted by the mug (`GAMEBOY` in PaintedRoom) runs Nook Survivors, a survivors-like (a name of our own: no brand in the game's title): a starter (Bulbasaur,
  Charmander, Squirtle, Pikachu; they evolve mid-run) against waves of wild Pokémon. A wave holds a count of foes (`waveQuota`
  in lib/game/data, Johan 2026-10-20): all knocked out, the next one comes at once ("reste N" in the HUD, the last 12 rush in,
  a Rare Candy if cleared with a third of its time left from wave 25); its length (15 s up to 24, 20 s to 49, then 30 s:
  `waveLength`) is only the most it lasts. A boss's wave is a few guards then the boss alone, over when it falls (no
  clock: it enrages after `ENRAGE_AFTER` s). A boss every 5th,
  candies → levels → 3 cards (36 moves of 17 types, auto-cast or keys 1-4, 4 at most; 20 held items; once all is maxed,
  stacking bonuses). A move at level 5 + its item (`evo` in lib/game/data) offers its evolution first (22 of them).
  Statuses (wet, burnt, poisoned, asleep/frozen, slowed, charmed: Fairy, the foe goes for its neighbours; Dark makes them
  flinch) and `COMBOS` (22; the pause lists the run's own and its live stats, `statsOf`; the menu's « Guide » lists statuses, combos, evolutions and items, `STATUSES` in lib/game/data) are what the moves play on (Hex, Poltergeist hit the statused).
  A cooldown never gets under 30 % of its own (`HASTE_FLOOR`; no PP Up offered once there, « vitesse max » in the pause). A blow takes at most 30 % of the max HP (`HIT_CAP`, Johan 2026-10-18: no one-shot, running through the crowd wears down). Foes' HP and damage grow with the square of the wave up to 100, in a straight line past it, and the XP curve steepens
  past level 15 (Johan, 2026-10-12: wave 23 was too easy). Balance is tuned with a god-mode bot driving `window.nookboy`
  through Playwright (damage taken per second / max HP, a boss's time to fall, a move's damage per second alone). Score
  = the wave reached. The Game Boy on the desk names the classic ladder's number one now and then (`room/GbBubble`).
  Computers only: on a phone the Game Boy is out of frame (its tip says so).
- In the room it's a CSS loop (`public/game/attract.png`, 8 frames, no script). The game (`components/game/NookBoy`,
  `lib/game/*`: engine, gfx, audio, data, scores) is a lazy chunk, loaded on click with its sprite atlas
  (`public/game/sprites.png`, ~900 KB since the daily challenge's Pokémon). Fixed 60 Hz step on a 320×288 canvas, scaled by a whole number in a CSS
  Game Boy. Select (Tab) swaps palettes (colours, DMG green, Pocket, lofi violet: the atlas re-shaded once).
  `?game` opens it, `window.nookboy` is the engine in dev.
- **Shiny** (Johan, 2026-10-20): one classic or coop run in 40 (`SHINY_ODDS`) starts with its starter shiny: SpriteCollab's
  shiny sprite (atlas id 20000 + its id, `lookOf` in the engine) and `SHINY_BOOST` (damage and HP x1.5). Never in the daily.
- Sprites: PMD SpriteCollab (CC BY-NC 4.0: credits in the game's Crédits screen, non-commercial use only), downloaded,
  trimmed and packed by `npm run build-game` (`scripts/build-game.mjs`, cache `.cache/`; frames copied into a raw buffer,
  ~4 s: sharp's composite of the tiles stalled once the shinies came in), which also writes
  `src/data/game-sprites.json` and the room's loop. A new Pokémon: add its dex number to the script's ROSTER, run it.
- Ladder: Supabase `game_scores` behind `game_top2` / `game_submit2` (v4 at the end of docs/supabase.sql: plausibility
  checks, the waves' timing (v6: 2 s a wave at least, waves end once cleared), up to wave 300, one run per name every 20 s, best run per name), open to everyone, account
  or not. A board per mode
  (classic, daily then defi, coop) and period (the month's season, the daily's UTC day, all time); `game_top` / `game_submit` are
  the v1 the client falls back on. v7 (2026-10-31, the honours): a run at wave 300 ranks by its time (like the daily
  challenge), `game_records` (the best run with each starter: « Par Pokémon », a tile each) and `game_hall` (the Panthéon,
  everyone who reached wave 300 in classic, earliest first: a podium, a pixel crown before their names on every board, the
  room's Game Boy bubble names the first ones). The ladder is one view at a time (« ◀ SAISON ▶ » and dots); a view whose
  function isn't in Supabase yet stays hidden. At the game over a remembered name sends the score by itself, else A sends
  it before A plays again (A used to replay and lose the run); « NOUVEAU RECORD ! » past the best wave (or the starter's);
  a name new in the Panthéon gets the crowning (fanfare). After a boss, buttons wait 1.2 s.
  v8 (2026-10-31): mode `ligue` (waves 301-3000, start tier 300, ranked by wave then time, a « LIGUE » view before the ♛),
  the 20 s anti-spam per mode (a run's 300 and its Ligue are two submits).
- Economy: gold (Nuggets, ~10 % of foes, more from elites, bosses, Chansey) goes in a **purse** kept from run to run
  (`lib/pensionStore` `gold`, in the save and the cloud, the latest wins). A run starts with **no gold** (Johan,
  2026-10-17: a 47k purse bought Kecleon's whole stall and made wave 92 easy); all it picks up goes to the purse at the
  end (game over, or the console put away mid-run). The purse buys the **Pension** (15 permanent boosts in one scrolling
  grid, capped, dearer each level, merged by the higher level; **ranks** 2 to 5 open at best waves 100, 150, 200, 250:
  `RANK_WAVES`, `pensionMax`, a colour per rank on the pips) and **objects** bought once (`OBJECTS`: Shiny Charm = shinies
  x2, palettes Rubis/Saphir/Or; kept among the levels as `obj-<id>`) from the menu or the game over. The purse holds
  `PURSE_CAP` (360 000, Johan 2026-10-21: the Elite pact had made purses of 2.5 M and 347 M, brought down to it).
  Kecleon's prices (and the Elite pact's gold) follow `waveGold`, the gold a plain wave brings (a common card ≈ 3 waves of
  it; they used to rise 12 % a wave, out of reach past 40); a start tier brings 5 waves of it (`TIER_GOLD`), never added to
  the purse (`earned`). The best classic/coop wave is kept among the Pension's levels as `wave`
  (`bestWave`, merged the same way). A click beside the console mid-run only pauses it.
- **La Ligue** (2026-10-31, after two players reached 300): the 300th boss's fall (slow motion, flash) sends the classic or
  coop result first (the crown can't be lost), then phase `legend`: « ♛ Terminer » (the victory as before) or « ⚔ La Ligue »
  (`goLigue`: a break, then waves 301+ with no end, `Game.ligue`, RunStats mode `ligue`; its 300 not sent for want of a name
  goes with the Ligue's at the end). Past 300 (lib/game/data): foes' and bosses' HP x`LIGUE_HP` (1.10) a wave compounding
  on the classic curve, damage x`LIGUE_DMG` (1.02), `ligueHitCap` 0.3 → 0.6 by wave 375, no Pokémon Center (Kecleon stays).
  Tuned with the god-mode bot from the start tier (level 600, a full build): Dratini's bosses outlast their enrage from
  ~360-370 and it's walled at 380-390, Charmander 340 / 370, Squirtle 330 / 340 (x1.05 let Dratini clear 420). Every 10th
  wave the Conseil 4 in turn (`COUNCIL`: Olga 131, Aldo 68, Agatha 94, Peter 149: giga bosses, each resisting two types at
  `RESIST` 0.4, Peter Dragon), every 50th Le Maître (`MASTER`: Pidgeot, Alakazam, Arcanine or Rhydon at once, `rush`),
  each after a band (`intro`, the field frozen 2.5 s). The HUD's badge: a shield, « LIGUE 312 », the rank (`LIGUE_RANKS`:
  Bronze 325 … Maître 450, a pip each) and the Conseil's 4 pips. « Départ Ligue »: start tier 300 (`LIGUE_START`, level
  600), the gold chip at the end of the tier strip (▲ from V1); « ♛ 300 → Ligue » shows from wave 250. No new sprite: all
  those Pokémon were in the atlas (2048x8335, already over the 8192 px texture limit of some GPUs: split it before adding).
- **Beyond wave 100** (Johan, 2026-10-17): classic and coop runs go on to wave 300 (`MAX_WAVE`, 200 until 2026-10-20; the
  100th boss gives the "Centenaire" trophy, Mega Mewtwo Y at 200 the "Bicentenaire" and comes back as the 300th, the last),
  past 100 candies and gold come by themselves and XP x1.5 (`BEYOND_XP`),
  titans walk among the foes from wave 50 (`TITANS_FROM`, more often past 100: `BEYOND`), a 5th move and item slot once the 50th
  boss has fallen (`SLOT5_WAVE`, `moveSlots`), bosses up to x2.5 HP past wave 25 (`BOSS_LATE_HP`), the starter's type twice as likely in the
  draws and the types it combos with a bit more (`affinity`; Clément, 2026-10-18: the late game was only boosts), every 10th wave is a
  giga boss of the daily challenge's, Mega Mewtwo Y the 200th and 300th (won when the 300th falls). The late game's
  own rules (Johan, 2026-10-20, all in the guide's « Au-delà » tab): boss **affixes** (`AFFIXES`: shield, swift,
  regenerator, leader, blinker; one from wave 50, two from 150), **Paragon cards** (`PARAGONS`, from wave 75, one of each,
  among the level-up cards and at Kecleon's), **Kecleon's pacts** (`PACTS`, from wave 10: a curse until the next boss falls
  for a big gift at once), **allies** (a boss sometimes drops its Poké Ball: it follows and fires in its type, about one
  plain move's damage; 1, 2 from wave 100, 3 from 200; never a giga boss). **Start tiers**: a run may start at 25,
  50 … 275 once that wave was reached (`TIERS`, `tierLevel`, `tierPicks` in the engine): the level a played run has there
  (`TIER_LEVEL`, from the ladder: 42 at 25, 110 at 50; 80 at 50 was too weak, a friend 2026-10-18),
  evolved, a card per level (past a full build: stacking boosts), all of them as a build pack picked out of 3 (`PACKS` in lib/game/data: 15 builds of
  4 moves + 4 items, drawn by rarity, legendaries rare and broken, Johan 2026-10-18: luck, not a build menu; the moves raised and evolved first, then the items); a ramp then (`RAMP`: foes trickle in, the full crowd after 60 s, the tier's boss after 30 s, 3 s
  untouchable at first, Johan 2026-10-18: cornered at once otherwise); its clock starts there (the ladder's time check holds) and the ladder shows "↱50"
  (`start`, `game_submit2` v4). The start is a second step of the starter screen (« Choisis ton départ »: a wave tile with big ◀ ▶ chips, the
  Ligue's tile; a click on a starter only picks it once tiers exist: most players use the mouse in the menus, Johan 2026-10-31). The old
  daily (`dailyOf`, a wave to reach) ran until 2026-10-14; the **daily challenge** below replaced it. A moment after each boss falls, a **break**: the field is cleared, then the
  Pokémon Center's heal (no screen: forgetting moves was dropped, Johan 2026-10-13), the levels won, Kecleon's stall (cards, heal, reroll, swap: give a move or an item, take one of 3 drawn at its level; prices follow `waveGold`),
  a 3-2-1. Statuses and combos: `COMBOS` in lib/game/data.
- Rewards: Supabase `game_rewards` (docs/supabase.sql, given by hand with an insert, read by the player only), e.g.
  `skin-mewtwo`: **Mewtwo**, a fifth Pokémon on the starter screen (`MEWTWO` in lib/game/data, `roster` in the engine),
  godlike on purpose (Johan, 2026-10-13): Psycho Cut blades, Psystrike on the whole screen every few seconds (`stepSig`),
  more HP, damage growing 3 % a level, Mega Mewtwo Y at 16 (a form: dex 10150, `FORMS` in build-game). `skin-gengar`:
  **Gengar** (`GENGAR`, Johan 2026-10-14, as godlike): homing Shadow Balls, Phantom Force (sinks out of reach, bursts
  out and puts the survivors to sleep for the Ghost nightmare combo), Curse (each foe it knocks out sends a wisp at the
  next), Mega Gengar at 16 (dex 10094) and its Shadow Tag slow. Both in `REWARD_STARTERS`. Never in the daily. The
  ladder takes starters 150 and 94 (`game_submit2` in docs/supabase.sql).
- **Daily challenge** (mode `defi`, from `DEFI_FROM` = 2026-10-15, Johan 2026-10-14; all of it in `docs/defi.md`):
  10 waves, each over at its last KO (`stepDefi`, `DEFI_QUOTA`), a boss of its own at wave 5 and a giga boss at 10 (a
  Mega form drawn twice as big, three phases with a roar and its guards: `gigaAct`); beating it wins, the ladder is the
  time (a win is sent as wave 11; `game_top2` / `game_submit2` v3 at the end of docs/supabase.sql). One Pokémon per UTC
  weekday, never a starter, each with its basic attack and talent (`DEFI_DAYS` in `lib/game/defi.ts`), themed foes
  (`DEFI_WILD`), titans from wave 3; x1.5 damage, x1.8 XP, seeded cards, no purse nor Pension. Gold: 12 a wave cleared,
  250 on the day's first win.
- Local coop (two Game Boys side by side, WASD + mouse for P1, the arrows for P2, auto-aim): the engine's player state is
  a `Player` (`players`, `cur`); the Game's accessors reach the current one, switched to whoever acts (their move, a
  foe's nearest target, who picks up, the screen drawn: `draw(ctx, viewer)`). A downed player is got up by standing by
  them 3 s; both down = game over. Menus show on the screen of the player they're for.
- **Fields and weather** (Johan, 2026-10-19: variety without hurting readability): a new field every 10 waves, round and round
  (`BIOMES` in lib/game/data: meadow, beach, forest, cave, snow, volcano; the grass tiles redrawn in its colours, `Gfx.tilesFor`;
  its own wild Pokémon more often among the wave's), and a weather drawn per wave from the field's chances (`WEATHERS`: rain,
  sun, hail, sand, each a ±20-25 % on some types; light particles; named in the wave's banner, the pause and the guide). Never in
  the daily challenge. Night has no rain of its own any more: rain is a weather.
- **Starters to unlock** (Johan, 2026-10-19): `UNLOCK_STARTERS` in lib/game/data, the starter screen's second row (a silhouette
  and what opens it until then): Nidoran♂ (Poison, wave 30 with Bulbasaur), Geodude (Ground, wave 30 with Squirtle), Cleffa
  (Fairy, 3 daily challenges won), Dratini (Dragon, wave 75 with any). Progress rides in the Pension's levels: `w<dex>` the
  best wave with a starter (waves played, not a start tier's), `defis` the days a daily challenge was won (`unlockProgress`).
  The ladder takes their dex (`game_submit2`).
- Sounds: the room's synth (`synth` in lib/sound, muted with it); the room's radio pauses while the console is out.

## Social posts (Instagram, TikTok)

- On the `social` branch (never deployed): `posts/<date>-<slug>/post.json` (written by the weekly routine, rules and
  format in `docs/social.md`), `renders/` (pictures + TikTok video, drawn by its Action « Rendu des posts » with
  `scripts/social/render.mjs` from main; `social-prix.yml` on main redraws the price posts each day), `assets/`.
- The videos (TikTok, Instagram Reels) are animated from the slides by `scripts/social/motion.mjs`: one scene per
  slide type, frames drawn at exact times (Web Animations paused), ffmpeg. Platforms: Instagram gets the carousel
  (`instagram`) and the Reel (`reels`, the video) on Mon/Wed/Fri; TikTok (`tiktok`) is its own line on Tue/Thu/Sun:
  no features or news, only instant numbers, games and themed pages (Johan, 2026-10-12), as a video or a photo
  carousel (`"tiktok": "photos"`: each scene's last frame, 9:16).
- **They go out by themselves** (2027-01-01, Johan forgot them): the Action « Publication des posts » (`social-post.yml`,
  `scripts/social/publish.mjs`) gives Buffer the week ahead and updates it when prices are drawn again; Buffer publishes at 18:30
  (TikTok only lets an audited app post in public: no home-made server can). `BUFFER_API_KEY` (saved as `BUFFER`) in the GitHub
  secrets, Supabase `social_auto` (a row per post and platform: never twice). docs/social.md « How they go out ».
- **Buffer is the one interface** (calendar, comments, numbers): `/studio` was removed the same day (Johan: « on peut le trash »);
  `STUDIO_EMAIL_HASHES` stays (the shop's early access). Its « Zones » drew the zoom / find spots: 13 left in `social_spots`.
- **Each video has its own tune** (`scripts/social/music.mjs`, `music/`): lofi or Sinnoh-like, 18 themes written by hand, dressed, laid
  over the video and judged by rules (`judge.mjs`) since nobody listens first (docs/social.md « The music of the videos »), the log of them in `renders/music.json`, the sound bank in the `social` branch's `assets/`.

## Vercel quotas and bots

- The Hobby plan's limits (Active CPU 4 h, 1 M function invocations, 1 M CDN requests, 10 GB Fast Origin Transfer a month) were
  passed in October 2026 (1.33 M CDN requests and 9.8 GB FOT on 2026-11-02, hence Pro)
  by crawlers on the ~45,000 card pages, not by players (~40). #201 (2026-10-26): the pages whose address says their
  language are cached a day on Vercel's CDN (next.config `headers`), SEO pages don't prefetch, robots.txt turns away SEO
  tools and scrapers (search engines and AI answer engines stay). AI training crawlers (ClaudeBot, GPTBot,
  meta-externalagent, CCBot) are kept off the card pages only (2026-11-15: ~120k requests in 12 days, no visitor),
  and ShapBot (Parallel's search API, on Google Cloud IPs) since 2026-12-14 (~10k requests on 12-02 and again on 12-14, two Vercel « Function
  Invocations » alerts by mail). Query by `bot_name` first: a named bot gets a robots.txt line, a nameless script the firewall.
- Vercel Firewall (project → Firewall, readable and editable from the Vercel MCP: `get_firewall_config`,
  `update_firewall_config`), custom rules: « Challenge OVH scrapers » (AS16276, 2026-10-26), then the same scraper on
  Hetzner (2026-10-28: one IP, 46.4.94.214, made 46k of the day's 88k requests, HTTP/1.1, a script): « Deny Hetzner scraper
  IP » and « Challenge Hetzner scrapers » (AS24940), then « Challenge Oracle Cloud scrapers » (AS31898, 2026-11-13: 3 IPs,
  37k requests in a night, card pages and the `/?carte=` links they hold), and since 2026-12-04 « Challenge Alibaba Cloud
  scrapers » (AS45102) and China (country CN, headless browsers), denied since 2027-01-01 (they solved 66 of 148 challenges), as are
  Tencent and Huawei Cloud (AS132203, AS136907: the same browsers from Singapore, Hong Kong, the US, Mexico, counted as visitors by
  Analytics: Singapore was its first country); « Challenge BytePlus and Zenlayer scrapers » (AS150436, AS4229). A challenge stops a script and lets a person on
  a VPN through. Since then robots.txt disallows `/*?carte=` and `/*?classeur=`, and the desk buttons of card, set and
  calendar pages are `rel="nofollow"`. The observability query (`create_observability_query`, `vercel.request.count` grouped by `asn`,
  `client_ip`, `ja4_digest`, `route`, `request_path`) finds them without the dashboard.
- Before blocking: look at Firewall → Traffic (Top IPs, Top AS Names, Top JA4). A hosting provider's AS (OVH, Hetzner,
  DigitalOcean…) with no search engine in it: challenge it. Never Google (AS15169), Microsoft/Bing (AS8075), Apple, Amazon
  as a whole (AI and search crawlers live there): block one IP there instead. A scraper moved to another host: same again.

## GitHub Actions

- `prices.yml` (daily 11:00 UTC): `fetch-set --force` then `--force --lang=en` / `--lang=ja` refresh binder-set prices
  and cards (+ missing extra sets) and apply Cardmarket's guide; on Mondays (or "Run workflow" with « all ») `--all`
  downloads the extra sets again too (new cards, the `cmId` the guide needs, English TCGplayer prices), then `scripts/price-history.mjs` adds the day's column to
  `public/history/<lang>/<set>.json` (each card's trend, the card sheet's curve: `lib/history.ts`, `binder/PriceChart`),
  commit to `main`. The history started 2026-10-04 (no source keeps old prices: TCGCSV's archive is closed) and grows
  ~120 KB a day: thin old days to weekly if it gets heavy.
- `watch.yml` (Mondays): re-checks cards shown with an English scan or as a card back, re-downloads sets with news,
  watches TCGdex for new price fields (French Cardmarket prices would show up there); anything new opens or comments
  the issue labelled `veille`.
- The container Claude runs in on the web can't reach TCGdex: run the scripts through these Actions.
- TCGdex drops part of the runners' requests at times (2026-11-28/29: two daily runs failed, the reels came out without
  a card): fetch-set's `get` retries ~3 min, the social renderers download every scan first (`localize` in
  scripts/social/lib) and keep a post's last render when one can't be had.
- PokéAPI's names (Japanese cards' `aka`, French names of TCGCSV promos) come from `graphql.pokeapi.co/v1beta2` (the old
  beta.pokeapi.co died 2026-11-05 and stopped the whole daily run), cached in `src/data/pokemon-names.json`, read when it fails.
