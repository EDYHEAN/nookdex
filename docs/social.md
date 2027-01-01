# Instagram and TikTok posts: how the weekly routine works

A scheduled Claude routine prepares NookDex's social posts once a week, and **they go out by themselves** at their time
(Johan, 2027-01-01: he forgot most of them). **Buffer** (publish.buffer.com) is where he sees the week ahead, changes or deletes
a post, reads its numbers and answers the comments of both networks; nookdex.com/studio did that before and is gone. Change the
editorial line here, not in the routine's prompt.

**Nobody reads a post before it's out.** So:
- Nothing may wait for a check: no « vérifie » in a `note`, no number or order typed from memory. A claim that could be false
  by its day (« le premier vaut 5 fois le deuxième », « même pas top 5 », « 45e ») needs a wide margin, else leave it out.
- A top whose prices changed order is put back in order at each render (slides, video, the caption's `N. … {price:…}` lines);
  free text isn't: don't name ranks in it.
- A post that needs Johan (a sticker, a countdown, a doubt on a fact) gets `"auto": false`: Buffer
  reminds him on his phone at its time, with the `note` (what to add), and he finishes it in the app. Use it for the stories of « À la une » that need a sticker, hardly ever for a post.

## How they go out

- The Action « Publication des posts » (`social-post.yml` on main, `scripts/social/publish.mjs`) gives the coming week's posts
  to **Buffer** as soon as they're drawn, and Buffer publishes each at its `time` (18:30 by default). It runs each morning and
  after the day's prices: a post drawn again since (the day before and the day it comes out) is updated in Buffer.
- What Johan changes in Buffer stays: a caption he rewrote, another time, a post deleted (it never comes back).
- Buffer, because TikTok only lets an audited app post in public; it holds the authorizations (OAuth, no password), free plan
  (10 coming posts per account). Only accounts with "nookdex" in their name are used. `BUFFER_API_KEY` (or `BUFFER`): GitHub
  secret, every scope ticked. Without it nothing goes out.
- Supabase `social_auto`: one row per post and platform (`claimed`, `scheduled`, `sent`, `error`, `cancelled`): never twice. To
  send one again after an error, delete its row.
- A failure makes the run red (GitHub mails Johan). The usual one: an account to reconnect in Buffer.

## A price must be the card's

2027-01-01: a Reel gave Hidden Fates' Charizard-GX 9 at 399 €. It's a 10 € card: TCGdex had it on the shiny's Cardmarket page,
and a comment showed it. Since then:
- `scripts/cm-products.mjs` checks every card's product each day (attacks, English price).
- A render notes in `index.json` (`doubts`) each price that looks wrong: 4 times the English card's (or a quarter of it, since Sun
  & Moon), or 3 times off its own month. The publisher then **holds the post back** (taken out of Buffer if it was there), the
  run is red. The day the price is sound it goes again; to let it go as it is, once checked on Cardmarket: `"checked": true`.
- **Writing a post**: the same test first, `node scripts/social/check.mjs <card key> …`; take another card when it says ⚠.

## The music of the videos

- Each video (TikTok, and the same one as Instagram's Reel) carries **its own tune**, written for it by
  `scripts/social/music.mjs`: no API lets anyone name a track on TikTok. Two families (Johan, 2027-01-01, after a first version
  he found « de la merde »: fast, busy, its melodies drawn at random): **lofi** (Rhodes, piano, guitar; 68-88 bpm, a worn tape)
  and **Sinnoh** (the road, the village, the town at night, the snow, the lake; the spirit of Diamond and Pearl, never their themes).
- The melodies are **written by hand**: 18 themes of three phrases in `scripts/social/music/themes.mjs`. A post gets one in another
  key, tempo and set of instruments; a theme comes back after 14 videos at the earliest (about five weeks), dressed otherwise. They are ours: never
  quote a known song or a game's theme (the sound would be cut).
- The cuts fall on a beat (a scene waits for it, 0.95 s at most), the tune comes home on the closing scene with NookDex's four
  notes, a cut or a price landing is a soft chime in the chord, the drums stop during a 3-2-1. No whoosh, no hit, no tick.
- **Nobody listens before it's out: `music/judge.mjs` does.** Its rules: 64-122 bpm, 3 notes of the tune a second at most, no held
  note that grates on its chord, no scene that waits too long, -14 LUFS, nothing harsh, boomy, dull or hissy, no hole, no
  burst, the tune always over the rest. A tune that breaks one is drawn again, up to 8 times; the render's log says why.
- `renders/music.json` keeps each post's tune (a video drawn again with new prices keeps its own). Nothing to do in a post. To
  ask for something: `"music": { "style": "lofi" }` (or `"sinnoh"`, or one of `styles.mjs`), `{ "theme": "neige" }`, `{ "take": 2 }`
  (another one), `"music": false`. A new theme: write it in `themes.mjs`, then `node scripts/social/music.mjs --check`.
- Sampled instruments: `assets/GeneralUser-GS.sf2`, by S. Christian Collins, free for any music.
- **Photo carousels are silent**, on both networks: Instagram's and TikTok's APIs take a song on a Reel only. On TikTok, **prefer the
  video** (leave `"tiktok": "photos"` out).
- A trending song on a Reel: never by itself, Johan adds it in Buffer (« Add music », Instagram is connected **through Facebook**
  since 2027-01-01); our tune is then muted at the next run.

## Where things are

- Posts live on the **`social` branch** (never deployed by Vercel), not on `main`:
  - `posts/<YYYY-MM-DD>-<slug>/post.json`: one post (format below). **This is all the routine writes.**
  - `renders/<id>/`: its pictures (`slide-01.jpg`…) and TikTok video (`tiktok.mp4`), drawn by the Action « Rendu des
    posts » (`.github/workflows/rendu.yml` on that branch) with `scripts/social/render.mjs` from `main`, a minute or two
    after the push. `renders/index.json` is what the publisher reads.
  - `assets/`: app screenshots and photos a slide may show (`room.jpg`, `wishbinder.jpg`, `case.jpg`, `search.jpg`,
    `wishos.jpg`, `wishpick.jpg`, `toast.jpg`, `me05.jpg`, `carapuce-recto-verso.jpg`, `warwick.png`; the NookBoy game:
    `nookboy-play.jpg`, `nookboy-room.jpg`, `nookboy-boss.jpg`, `nookboy-levelup.jpg`).
- To work on it: `git fetch origin social && git worktree add ../social social`, write the post, commit, push the
  `social` branch. Read card data from `main` (`public/sets/…`, `src/data/catalog*.json`, `public/history/…`).
- Posts made by hand (Claude in a local session) are `"prerendered": true`: their files are in `renders/` already.
  Their carousel may mix pictures and videos (`slide-02.mp4`…, 4:5, a few seconds each: Instagram takes both in one
  post). Gameplay clips are filmed frame by frame from the game
  (`window.nookboy` driven by hand, Playwright screenshots, ffmpeg), as for the Nook Survivors post of 2026-10-18.

## The week

Run on Sunday morning. Two lines, prepared for the coming week (Johan, 2026-10-12):

- **Instagram: Monday, Wednesday and Friday** (3 posts), a carousel each (`"platforms": ["instagram"]`, a story too).
  No Reel made from a carousel any more: the animated carousel was "bof" (Johan, 2026-10-16).
- **TikTok: Tuesday, Thursday and Sunday** (3 posts), its own content: see "The TikTok line" below. **Each TikTok video
  is also Instagram's Reel**, the same video (`"platforms": ["tiktok", "reels"]`); a photo carousel
  (`"tiktok": "photos"`) is TikTok only (`["tiktok"]`). A game or a themed page may go on both lines
  (`["instagram", "tiktok", "reels"]`): then it counts for both and the TikTok day is skipped.

Skip a day that already has a post. The Instagram mix over the week, in this order of priority:

1. **news** (only when there is real news): a set revealed or dated, a product announced, a big tournament result. Check
   `src/data/releases.json` and the sources below. Confirmed by an official source or two reliable ones, else not a post.
   A set coming out within 21 days always earns one (the cards it shows, the date, "prépare ta wishlist").
   **Cards first** (Johan, 2026-11-06: a release-day post of paper slides with a list of facts was "pas zinzin"): a news
   carousel shows the set's cards (cover with 3 of them, a `grid` of its special illustrations, its dearest as `price`
   slides), at most one `paper` slide, no app screenshot.
2. **fact**: a number from our own data. **Price curves** (`curve` slides, Johan 2026-10-17, after PriceCharting's « one
   month later »): a new set **1 week and 1 month after its release** (« Règne Delta, 1 semaine après » : its 4-5 cards
   that moved the most), or « qui monte, qui chute » (the week's biggest moves). Only cards worth 15 € or more, with a
   smooth series (no day-to-day jump over ±35 %: one odd sale), 7+ days of history; `prices: true`; the caption names the
   market (Cardmarket / TCGplayer), never eBay. Also: a set's top 5 (`price` slides, from `scripts/social/top.mjs --set=<id>`:
  "Tops" below), what one of each costs (`total`), the card
   that rose the most this week (from `public/history/fr/<set>.json`, only moves on cards worth 10 € or more, and only
   once the history covers 14+ days), the most expensive card of a Pokémon across sets.
3. **fun**: a game or a themed page. Cards full screen, almost no text (Johan, 2026-10-11). Ideas below.
4. **feature**: something NookDex does (wishlists, trophies, the search by printed number, sharing a binder…), from
   the road log (`src/data/changelog.ts`) and the `assets/` screenshots. At most one a week; skip if nothing new.

Never two posts of the same kind in a row. At least one fun post a week.

## The TikTok line

No features, no news, no app screenshots, no set tops (Johan, 2026-10-12: "de l'instantané, du jeu, de
l'inspiration"). People scroll past anything that looks like an ad: NookDex only shows in the closing `end` scene.

- **Instant**: one number that surprises, from our data, in the first second. "Les 5 Dracaufeu les plus chers" (price
  scenes counting down #5 → #1, then a twist: "celui du Set de Base… même pas top 5"), the most expensive card of a
  Pokémon, a common worth more than an ultra rare, an old card vs its new version. See "Tops" below: never pick them
  by hand.
- **Game**: "quel X vaut le plus ?" (`duel` ×3 + `duelAnswers`, around one Pokémon or one theme), zoom / find (the
  spots below). Ask for the answer in the comments.
- **Inspiration**: a themed page (a family, a colour, an illustrator, a season), the most beautiful cards, as a photo
  carousel (`"tiktok": "photos"`) ending on one card's price ("et celle-ci vaut…") or a question ("tu prends
  laquelle ?").

Each TikTok post is either a **video** (the default) or a **photo carousel** (`"tiktok": "photos"`: each scene
caught at its last frame, 1080×1920, `photo-01.jpg`…; TikTok pushes photo carousels, use it once or twice a week).
A TikTok-only post has no Instagram pictures: only its scenes are drawn. Write `slides` in the order they play.

- Hook in the first second: the cover shows the cards and a short title (Press Start 2P: ~9 letters a line at size 90).
- 4-9 scenes, 15-30 s. A price scene's pill shows `name` instead of the card's name when the cards share one
  (`"name": "NEO DESTINY · 2002"`, capitals without accents).
- The caption: one or two lines, a question, **5 hashtags at most**. No link (TikTok doesn't click them); the profile has
  it. The Reel takes the same caption.

### Tops: run the script, copy its list

Every "les N plus chers", "le plus cher", a set's top or a twist that compares prices comes from
`node scripts/social/top.mjs <Pokémon>` (or `--set=<id>`, `--lang=en`): every card whose name holds the word (Méga-X,
"X et Y GX", "X obscur", promos, sub-sets), ranked by the price the slide shows. Copy its top 5 as it prints it, its
`price` slides included (shorten a long set name in `name`, ~20 characters). Don't drop a card from it, don't add one,
don't filter on `low` (Cardmarket's low mixes every language and condition: on 2026-11-29 that rule took the Ectoplasma
top's #1, 1,397 €, out of it, and two other cards; Celebi's lost two). The script already sets aside a one-day spike.
- Write the twist from that list (the year of each card is in it), never from memory.
- "~ next one within 5 %": the order may flip by the day it's posted; the renderer puts it back in order, so no text may rely on it.
- "NO SCAN": pick another subject.

## Sources for the news

Read them during the run (web fetch / search). Cite nothing on the picture; the caption may name the source.

- pokemon.com: https://www.pokemon.com/fr/actualites-pokemon and https://www.pokemon.com/us/pokemon-news
- PokeBeach (RSS): https://www.pokebeach.com/feed
- Pokécardex: https://www.pokecardex.com
- r/PokemonTCG, top of the week (RSS): https://www.reddit.com/r/PokemonTCG/top/.rss?t=week (for what people talk about;
  never a source of facts)
- NookDex's own blog (RSS): https://nookdex.com/blog/rss.xml, a post of the week can become a carousel.

Rumors and leaks: no.

## post.json

```json
{
  "date": "2026-11-02",
  "time": "18:30",
  "platforms": ["instagram"],
  "kind": "fact",
  "format": "post",
  "title": "Top 5 Règne Delta",
  "note": "Optional line for Johan (what to check, a sticker to add).",
  "prices": true,
  "auto": true,
  "caption": "Instagram caption (French).",
  "captionTiktok": "Optional shorter caption for TikTok.",
  "slides": [ { "type": "cover", "…": "…" } ]
}
```

- `platforms`: `instagram` (the carousel), `tiktok` (the video), `reels` (the same video as an Instagram Reel: with
  `tiktok` only, never alone). `tiktok`: `"photos"` for TikTok's photo mode (then no `reels`), else a video.
- `auto`: `false` keeps it for Johan to post by hand (default: it goes out by itself).
- `kind`: `news` | `fact` | `fun` | `feature`. `format`: `post` (1080×1350) or `story` (1080×1920, Instagram only).
- `prices: true` when a slide shows a price: the Action draws it again with the day's prices the day before and the day.
- Card ids are the site's keys: `sv08-238` (French), `en:sv08-238` (English), `ja:SV8-033` (Japanese). Check every id
  exists in `public/sets/…` (sub-sets like `swsh12tg-TG05` live in their main set's file). Use French cards, names as in
  the French files (Chochodile, not Fuecoco).
- A set out before any scan of it (no `img` in its file: on release day TCGplayer often has none) borrows another card's
  picture: `"me06-138@ja:M6-110"` is Delta Reign's card (name, French price) drawn with its Japanese twin's scan (the
  Japanese set came out months before, same artworks: match by Pokémon and rarity in `public/sets/ja/`). Say it in the
  caption (« visuels de la version japonaise »).
- Texts may hold `<br>`, `<b>`, `<em>`. Press Start 2P (titles, kickers, banners) has **no accented capitals**: write
  kickers and banners in capitals without accents (`TROPHEES`, `CHERES`), titles in mixed case (accents fine).

### Slide types

| type | fields | for |
| --- | --- | --- |
| `cover` | `kicker`, `title`, `size` (title px, ~100-130), `cards` (3 ids, the middle one in front) or `asset`, `ghosts` (indexes greyed with a ★), `banner` | the first slide of every carousel (what the feed shows) |
| `paper` | `kicker`, `title`, `em` (second line in red), `lead`, `list`, `cards` (1-3), `asset`, `ending` | an information slide |
| `price` | `kicker`, `card`, `rank`, `name` (video: the pill's text) | a card and its price (top 5) |
| `total` | `set`, `kicker`, `asset`, `ending` | what one card of each of a set costs |
| `grid` | `cards` (4, 6 or 9), `label` | a themed page, full screen |
| `duel` | `a`, `b`, `label`, `question` | "which one is worth more?" |
| `duelAnswers` | `rounds` (`[[a, b], …]`), `label` | the answers, and where the prices come from (always last) |
| `zoom` | `card`, `rect` `[x, y, w, h]` in the 600×825 scan (w:h = 4:5), `label` | a close-up |
| `find` | `card`, `blur` `[x, y, w, h]`, `label` | a Pokémon to find, blurred, name and texts covered |
| `reveal` | `items` (`[{ card, rect, name }]`), `label` | the answers of zooms / finds |
| `curve` | `card`, `from` (YYYY-MM-DD, optional: else all the history), `kicker` (default: the set's name) | a card's daily price curve (`public/history`), the price then, the % change, the price now; in the video the line draws itself day by day |
| `stats` | `kicker`, `title`, `items` (`[{ n, label }]`: the first one huge, then tiles; `n` a number counts up in the video), `ending` | a milestone, a recap in numbers |
| `end` | `kicker`, `title`, `lead` | the closing question and the address |

A carousel: `cover`, 2-6 slides, an ending (`end`, `total` or `duelAnswers`). A fun page: a single `grid`. Keep 3-7 slides.

## The video (TikTok, and the same as a Reel)

Made from the post's slides, 1080×1920, 20-35 s, no sound. Only TikTok-line posts
have one (an Instagram carousel gets no video). Each slide type is a
scene: `cover` (title letter by letter, cards flying in, banner slam), `paper` (the paper card rises, lines pop),
`price` (rank slam, card flip, price counting up), `total` (the sum counting), `grid` (cards popping one by one),
`duel` (cards sliding in, VS, a 3-2-1 bar), `duelAnswers` (one scene a round: loser greyed, winner glowing, then the
source of the prices), `zoom` (close-up, 3-2-1), `find` (blurred, a magnifier wandering), `reveal` (the camera pulls back
from the spot to the whole card), `end` (Warwick, the address, "abonne-toi"). A closing `end` scene is added if the
post has none. A progress bar on top tells how many scenes are left (people stay to the end).

- **A top 5 counts down** in the video: give the `price` slides from #5 to #1 (the carousel shows #1 first: write the
  carousel order in `slides` and the countdown in `"motion"`, a second list of slides used for the video only).
- TikTok and Instagram cover the top (their header) and the bottom (caption, buttons): every scene keeps its text in the
  middle band, y 280 to 1250 (Johan, 2026-10-13); only pictures go past it. Don't write long kickers or banners (a banner
  shrinks past ~26 characters), and keep paper slides short: their card is cut at y 1250.
- The first two seconds decide: the cover must show the cards and the hook at once.

## Fun posts

- **Themed page** (`grid`, 9 cards): one idea, the most beautiful cards of it (illustration rares and up): a colour,
  a season or holiday, a type, an illustrator, a region, cats, sleeping Pokémon, the sea… Pick by rarity and name from
  the set files; prefer recent sets (their scans are sharp).
- **Devine le prix** (`duel` ×3 + `duelAnswers`): pairs where the answer surprises (an old holo vs a new illustration,
  the same Pokémon in two sets). `prices: true`.
- **Zoom / find**: the routine can't look at the pictures, so it only uses spots checked by eye. Never the head (too easy).
  Johan drew some in October 2026 (Supabase `social_spots`), and `renders/spots.json` on the `social` branch
  lists them: `{ id, card, kind: "zoom" | "find", rect: [x, y, w, h], label, used: [post ids] }`. Use the ones whose
  `used` is empty: a `zoom` slide takes `card` and `rect` as they are, a `find` slide takes `card` and `blur` = `rect`;
  `label` is Johan's hint of what the spot shows (« la queue »), for the caption or the reveal's `name`, never the
  slide's label. A spot counts as used once a zoom or find post shows its card (the answer would repeat). No spot
  left: no zoom / find post that week.
  The older spots, written here by hand:
  - zoom `sv03.5-174` Nidoking, belly and claws `[270, 250, 128, 160]`
  - zoom `sv03.5-171` Carabaffe, tail `[350, 320, 128, 160]`
  - zoom `sv03.5-179` M. Mime, legs and shoes `[190, 276, 128, 160]`
  - find `sv04-195` Zébibron in the forest, blur `[350, 268, 115, 158]`
  Already used in October (`2026-10-28-zoom`): don't repeat them within two months.

## Captions

French, the NookDex voice (warm, a bit playful, tutoiement), 3-8 short lines, one question to the reader, then
`nookdex.com (lien en bio)`, then **5 hashtags at most** (Johan, 2026-10-16): `#pokemontcg #cartespokemon` + up to three
of the subject's. A price is always "prix tendance Cardmarket du <day>". TikTok caption (also the Reel's): one or two
lines + 5 hashtags at most. The publisher keeps the first five of any caption anyway.
In a `prices: true` post, never type a price or its day in the caption: write `{price:<card key>}`, `{total:<set key>}`
(one of each) and `{day:<set key>}` (`{price:me05-116}`, `{day:en:sv08}`), filled with the day's at each render like the
slides (the price posts are drawn again once `prices.yml` has run, the day before and the day they come out).

## Story highlights (« À la une »)

Since 2026-11-01 the profile has six highlights: NookDex, Sorties, Nouveau, Fonctions, Prix, Jeu (made by hand in a local
session, files in Johan's `Documents/NookDex/Instagram/a-la-une`). Four are evergreen. **Sorties** and **Nouveau** must
stay fresh: a set "coming soon" that came out months ago makes the account look abandoned. What they hold now is in
`highlights.json` on the `social` branch: read it every Sunday, and update it in the same commit as a replacement story.

- **Sorties** = one story for the next set + « Tout le calendrier » (evergreen, never replaced). When the set of the
  highlight comes out within the coming 7 days (or is out already), prepare the story of the next set that
  `src/data/releases.json` dates officially (a French or international release, not a Japanese one): a `format: "story"`
  post (`kind: "news"`, `platforms: ["instagram"]`), dated the release day of the outgoing set, one `cover` slide: kicker
  `SORTIES`, the set's name as title (no accents), its date as banner, 3 cards of its star Pokémon (its own cards aren't
  in `public/sets` before the release: earlier prints of that Pokémon). Leave the bottom fifth empty for the countdown
  sticker, `"auto": false` (the sticker is added by hand). `note`: « À la une Sorties : ajoute-la avec un compte à rebours "<set>" au <date>, et retire la story <old set> ».
  No set confirmed after it: no story; put « À la une Sorties : retire la story <old set> le <date> » in the `note` of
  that week's first post, and set `sorties` to `[]`.
- **Nouveau** = the last 3 versions of `src/data/changelog.ts`, one story each. When its top version is newer than the
  newest in `highlights.json`: a `format: "story"` post (`kind: "feature"`), dated the next Instagram day, one `cover`
  slide: kicker `NOUVEAU · <version>`, the version's title, an asset or cards that show it (the version's main item).
  `note`: « À la une Nouveau : ajoute-la, retire la story <oldest version> ». Only a new version number, never a line
  added to the current one.

These stories come on top of the week's posts (they don't count in the Monday/Wednesday/Friday mix).

## After writing

Commit on `social` (`Post <date>: <title>`), push. Check two minutes later that the Action « Rendu des posts » passed;
if it failed (an unknown card id, a typo in a type), fix the post.json and push again.
