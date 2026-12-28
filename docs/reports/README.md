# Rapports de la semaine

Chaque lundi, l'Action « Chiffres de la semaine » (.github/workflows/analytics.yml, scripts/analytics.mjs) relève
les chiffres dans data/<date>.json, puis la routine Claude du lundi écrit le rapport <date>.md (entonnoir par source,
comptes, Google, 2-3 actions).

Le mail (« Mail du rapport », scripts/report-mail.mjs) ajoute à l'envoi un bloc « Boutique et dons » lu sur Stripe
(scripts/report-money.mjs : ventes des skins, dons Buy Me a Coffee, la semaine et depuis le début). Ces montants ne sont
jamais écrits ici : le dépôt est public. Secrets GitHub : STRIPE_SHOP_KEY (compte de la boutique) et STRIPE_TIPS_KEY
(compte Stripe de Buy Me a Coffee), des clés restreintes en lecture seule sur « Balance » et « Checkout Sessions ».

`landings` (depuis le 2 novembre 2026, fonction funnel_landings) : pour chaque source, le type de page où ses nouveaux
appareils arrivent (accueil, carte, extension, blog, calendrier, invitations, marché…), l'adresse la plus fréquente en
exemple, et combien vont jusqu'au profil, aux 10 cartes, au compte. Dans le rapport : pour les sources qui comptent
(ChatGPT, Google, Bing), dire où les gens arrivent et quelle page d'arrivée retient mal, pour que l'action vise la bonne page.

`robots` (depuis le 14 décembre 2026) : les appareils « google » arrivés sur une fiche carte au-delà des clics que compte la
Search Console sont des robots (États-Unis, une page, jamais de profil). `robots.removed` : combien, déjà retirés de
`funnel.week` et de `landings`. Les semaines d'avant ne sont pas nettoyées : pour comparer, retirer leur ligne `landings`
google/carte (celles sans profil). Ne jamais en tirer une action (« les fiches cartes ne convertissent pas ») : le bouton « Ajouter
à ma collection » y est déjà. Dans le rapport, une courte mention suffit.

Le mail ajoute aussi, à l'envoi, un bloc « Amazon : ce qui manque aux sorties proches » (scripts/report-amazon.mjs) : les
produits des sorties proches qui mènent encore à une recherche Amazon ou attendent leur photo.

`amazon.places` (depuis le 10 novembre 2026) : les clics Amazon par emplacement (invit, calendrier, extension, carte, blog,
accessoires), amazon.fr et amazon.com à part, la semaine, la semaine d'avant et depuis le début ; les anciens noms d'octobre
(« invitations-amazon », « extensions ») y sont regroupés. `amazon.totals` : les mêmes par boutique. Dans le rapport, une
ligne par boutique (clics de la semaine, écart avec la précédente, l'emplacement qui en fait le plus). Les ventes et les
gains ne sont que dans les tableaux de bord Amazon : si Johan en colle les chiffres, les mettre en face des clics.

## Déjà fait ou déjà vérifié : ne pas le reproposer en action

- 2026-12-28 : calendrier anglais, liens vers les fiches produit plutôt que des recherches, rayon de la dernière extension, 10 ASIN US ajoutés, pages Amazon dans llms.txt. À juger sur les clics par arrivée (0,46 avant, places `calendrier-us`) et les ventes de `nookdex-cal-20` ; ne pas y retoucher avant deux semaines de chiffres.

- **Calendrier → bureau** (depuis le 7 décembre 2026) : le lien « <dernier set> ouvert ? Coche tes cartes » vers
  `/?classeur=` est en haut du calendrier (FR et EN), sous la date, en plus du bloc vert plus bas. Toujours 0 profil ou
  presque : ces visiteurs viennent lire une date. Donner le chiffre, sans demander un bloc de plus.
- **Google** : presque tout le site est sorti de l'index le 8 novembre 2026 (seul l'accueil y était au contrôle du 28 décembre,
  5 pages testées), sans action manuelle. Corrigé le 28 novembre ; le retour se jugera après une grosse mise à jour de
  Google (core update). Quelques clics sur « nookdex » en plus ou en moins ne sont pas une nouvelle panne : une ligne suffit,
  sauf si l'accueil sort de l'index ou si des requêtes hors marque reviennent. Depuis le 28 décembre 2026, Google n'a plus droit
  qu'à ~45 pages (`lib/googleIndex`, `/google/sitemap.xml`) : fiches cartes, vieux sets et blog lui répondent noindex, exprès. Ne pas
  proposer de les rouvrir ni d'écrire plus d'articles (deux par mois au plus, docs/blog.md).

Avant de reprendre une action du rapport précédent, vérifier dans le code et `git log` qu'elle n'est pas déjà faite.
