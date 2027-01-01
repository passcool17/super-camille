# Super Camille · Réalisme

- **Lien jouable** : https://passcool17.github.io/super-camille/
- **Dépôt** : https://github.com/passcool17/super-camille
- **État** : Interface en français québécois (fr-CA) par défaut : écran titre, menus, HUD, Labo réalisme, pause, fin de zone, partie terminée, victoire, indices, boutons tactiles, messages d’erreur, balises `<title>`, description, Open Graph (`og:locale` fr_CA) et Twitter Card. Aperçu social `og-image.jpg` (1200×630) régénéré depuis l’écran titre en français. Camille affinée, icône de vies Camille dans le HUD, cheveux adoucis et voix québécoises Claudia inchangés. En attente du test QA mobile et d’un test réel sur Samsung Galaxy S20 FE.

## Tir verrouillé sans fleur de feu
- Au début de la partie, Camille est petite et **n’a pas le pouvoir de feu** : `F`, le clic/toucher sur le décor et le bouton `Tir` ne lancent aucun projectile (ni boule de feu, ni étincelle). Un essai affiche « Prends une fleur de feu pour tirer. » (au plus une fois toutes les 3,5 s) avec un petit clic. Le bouton `Tir` a alors l’étiquette d’accessibilité « Tir verrouillé : prends une fleur de feu ».
- Le mécanisme des fleurs est celui d’origine (`5d24228`) :
  - Règle « intelligente » d’origine rétablie : un bloc « ? » à champignon ou à fleur donne un champignon si Camille est petite, et une fleur si elle est déjà grande.
  - Les fleurs des caisses suspendues (palans) donnent le feu comme à l’origine.
  - Le feu se garde en passant à la zone suivante, comme à l’origine ; une mort fait revenir Camille petite, sans feu.
  - Zone 01 Aqueduc : bloc « ? » `l0_q4` (x 50, y 10) sur la terrasse haute. Zone 02 Viaduc : `l1_q2` (x 72, y 5,2). Zone 03 Fonderie : `l2_q3` (x 80, y 5,2).
- Roue ambrée / palan sans feu : à l’origine, sans feu, `F` ou un toucher sur le décor lançait une petite étincelle qui pouvait allumer la mèche du palan. Comme plus rien n’est lancé sans feu, **le palan prêt s’allume maintenant directement, sans projectile**, de trois façons :
  1. clic (ordinateur) ou toucher (mobile) sur la **roue ambrée** ;
  2. clic ou toucher directement sur la **caisse suspendue** ;
  3. touche `F` ou bouton `Tir` quand Camille est près du palan et tournée vers lui (même visée automatique que le tir d’origine, `City.select`, qui choisit la roue ambrée).
  Dans ces trois cas, aucun message de tir verrouillé. Partout ailleurs sans feu (loin d’un palan prêt, ou palan déjà allumé), `F`, `Tir` et un clic/toucher ailleurs sur le décor restent verrouillés : aucun projectile, message « Prends une fleur de feu pour tirer. ».
- En prenant le feu : `Tir` s’allume, le badge fleur du HUD passe en couleur, son de bonus, voix de Camille et message « Fleur de feu trouvée ! Le bouton Tir est débloqué. ».
- Un coup reçu avec le feu retire le feu (Camille reste grande) et reverrouille `Tir` et le badge ; le message de déblocage disparaît tout de suite.
- Le bouton tactile `Tir` est grisé avec un cadenas quand le tir est verrouillé, orange lumineux quand il est débloqué. Un petit badge fleur dans le HUD en haut indique l’état.

## Musique (Suno)
- 6 pistes instrumentales générées avec Suno pour le compte `@passcool17` (PassCool_17), dans `assets/music/` : `menu_titre.mp3` (titre / menu, en boucle), `zone1_aqueduc.mp3`, `zone2_viaduc.mp3`, `zone3_fonderie.mp3` (en boucle), `reussite_victoire.mp3` (fin de zone / victoire, une fois), `echec_defaite.mp3` (partie terminée, une fois). MP3 stéréo 128 kb/s, environ -16 LUFS. Chargées avec `?v=suno1`.
- 7e piste : `zone_recif.mp3` (Récif des lucioles, en boucle), piste Suno créée pour Pascal : https://suno.com/song/d18d821c-14aa-4650-a71f-c1082586fa9b. 103,55 s, MP3 128 kb/s, 44,1 kHz stéréo, -16,2 LUFS ; la fin est déjà fondue dans le début.
- Licence : pistes créées sur Suno par/pour PassCool_17 ; usage selon les conditions Suno du compte.
- Contrôleur `CamilleMusic` (fin de `index.html`) : éléments `<audio>` en flux (pas de décodage complet en mémoire), volume 0,39, fondus d’environ 0,5 s entre pistes, démarrage au premier geste. Suit le mode muet du jeu, se met en pause pendant la pause et quand l’onglet passe en arrière-plan, et baisse à 0,18 quand une voix de Camille parle.
- L’ancien fond musical procédural (nappe harmonique « pad » de l’ambiance) est coupé pour ne jamais se superposer aux pistes Suno ; les effets sonores et les ambiances (brise, pluie, magma) restent.
- Vérification : `window.CamilleMusic.info()` donne la piste, l’état, le volume, le ducking et le mode muet.

## Contrôles
- **Clavier (ordinateur)** : `A` / `D` ou flèches gauche/droite (bouger), `W` / `S` (profondeur 2.5D), `Espace` (sauter), `Maj` (courir), `F` (tirer), `C` (caméra), `P` (pause), `F2` (Labo réalisme).
- **Tactile (mobile / Samsung Galaxy S20 FE)** : croix directionnelle à gauche (`←`, `→`, `Loin`, `Près`, `Baisse`), boutons `Cours`, `Tir`, `Saut` à droite. `Tir` ne fonctionne qu’après avoir trouvé une fleur de feu.

## Textes
- Les textes dynamiques de l’interface sont regroupés dans l’objet `I18N` (dans `index.html`) ; les textes fixes sont écrits directement en français dans les gabarits.
- Police : pile système (-apple-system, Segoe UI, Roboto…) et Arial Black pour le logo ; les accents (é, è, ê, à, É) s’affichent correctement sur les captures.

## Ressources, sources et licences
- **Moteur WebGL2 mono-fichier** : adapté de `super-mario-realism` (copie locale `/workspace/super-mario-realism`, jamais modifiée), avec personnage procédural 3D reconstruit pour Camille (cheveux blonds longs, lunettes rondes, hoodie brun chocolat, sac rose, jeans bleus, Converse noires/blanches).
- **Voix de Camille (français québécois)** : 10 extraits MP3 mono 44,1 kHz 96 kbps (-16,4 à -16,0 LUFS) dans `./assets/voices/` + `manifest.json`, générés par le bot Voix avec ElevenLabs. **Depuis le 27 déc. 2026 : Essai 1 « Camille Jeune QC »** (`voice_id` `45z95wv0Dv73XyT9A3RL`, `eleven_v4`, accent `fr-quebec`), voix naturelle **sans pitch-shift** et sans filtre robot (remplace le candidat B +3,5 demi-tons). Les fichiers sont chargés avec `?v=essai1c` (manifeste et MP3) pour ne jamais resservir d’anciens extraits en cache ; aucun service worker dans ce jeu. **Depuis le 27 déc. 2026 (go de Pascal « oui go ») : `jump3.mp3` remplacé** par `/workspace/voix/super-camille/jump3_trop_hot.mp3` — `jump3` dit maintenant « Wouah, trop hot ! » (2,22 s, 27 002 octets) au lieu de « Wouah, trop haut ! » ; même voix ElevenLabs Essai 1.
- **Mix des voix en jeu** (`CamilleVoices`) : avant, les voix jouaient dans un `AudioContext` séparé, gain 0,95, directement vers la sortie (hors du bus du jeu, d’où un rendu détaché et fort, « mégaphone »). Maintenant, elles passent par le contexte audio du jeu et son bus principal (`masterGain` 0,82 → compresseur → limiteur), comme les effets et l’ambiance, avec un gain de 0,8 (≈ 0,66 effectif) et seulement un passe-haut très doux à 90 Hz (pas d’égalisation mégaphone). Le mode muet coupe toujours les voix (vérification `audioMuted` + bus principal) ; déblocage au premier geste inchangé.
- **Aperçu social** : `og-image.jpg` (1200×630), balises Open Graph et Twitter Card (`summary_large_image`).

## Vérifications (27 déc. 2026)
- Local, Playwright Chromium headless : 412×915, 915×412 et 1280×720. Écran titre, zone 1 + HUD + pad tactile, pause, Labo réalisme (titre et en jeu), partie terminée, victoire, intro du boss : 0 erreur console, 0 erreur de page, 0 requête échouée, aucun débordement horizontal.
- Non vérifié visuellement : l’écran de fin de zone (`level_clear`), resté noir quand le mode est forcé par script (fondu au noir de la séquence) ; ses textes sont traduits dans le code.
- Captures locales (dossier `previews/`, non versionné) : `title-fr-portrait-412x915.png`, `title-fr-landscape-915x412.png`, `zone1-fr-portrait-412x915.png`, `zone1-fr-landscape-915x412.png`, `lab-fr-desktop.png`, `live-fr-portrait-412x915.png`, `live-fr-landscape-915x412.png`.


## Sauvegarde et médailles (27 déc. 2026)
- Progression par zone dans `localStorage`, clé `super_camille_progress_v1`. Lecture et écriture dans `try/catch` : JSON corrompu, forme invalide ou stockage indisponible reviennent à une progression vide (zone 1 débloquée).
- Par zone : `unlocked`, `cleared`, `bestScore`, `bestTime` (secondes, `null` si jamais terminée), `bestCoins`, `bestCores`, `medals` `{ clear, collector, chrono }`.
- Records monotones : meilleur score / pièces / noyaux = maximum ; meilleur temps = minimum une fois la zone terminée. Les médailles sont fusionnées par OU : une partie plus lente ou partielle ne retire pas une médaille déjà gagnée.
- Déblocage : la zone 1 est toujours ouverte ; terminer la zone 1 ouvre la zone 2 ; terminer la zone 2 ouvre la zone 3. Les zones verrouillées restent visibles sur l’écran titre mais ne lancent pas la partie. Les pastilles « Aller à une scène » du Labo réalisme restent utilisables pour les 3 zones et l’arène du boss.
- Stats de la zone en cours : temps de jeu (`levelTime`, arrêté en pause et hors mode `playing`), pièces ramassées dans la zone, noyau de la zone réellement pris, score gagné dans la zone (score actuel moins le score à l’entrée).
- API de vérification : `window.CamilleProgress` (`KEY`, `load()`, `save(data)`, `getZoneTargets(zoneIndex)`, `evaluateMedals(zoneIndex, stats)`, `recordZoneClear(zoneIndex, stats)`, `reset()`).

### 3 médailles par zone
Il y a **1 noyau de conduit par zone** (pas 3 dans une même zone). Le noyau est accordé aussi au drapeau, donc la médaille Collectionneur compte seulement le noyau vraiment ramassé.

Pièces placées, comptées dans `index.html` après `City.prepare` :
- Zone 01 Aqueduc ensoleillé : 66 pièces (51 collectibles, dont 3 de la route haute désactivée tant que l’écluse est fermée, + 15 pièces de blocs). Drapeau x = 114, départ x = 3, soit environ 111 m.
- Zone 02 Viaduc de calcaire : 62 pièces (52 collectibles, dont 7 de route haute, + 10 de blocs). Drapeau x = 118, environ 115 m.
- Zone 03 Fonderie d’obsidienne : 55 pièces (47 collectibles, dont 8 de route haute, + 8 de blocs). Objectif x = 132, environ 129 m, plus le combat contre Brise-Fourneau.

Vitesse : marche 7,4 m/s, course 10,6 m/s. Un trajet direct prend donc environ 15 s en marchant, mais les sauts, ennemis, détours et le boss allongent la partie. Les chronos sont volontairement larges.

| Zone | Terminer la zone | Collectionneur | Chrono |
|---|---|---|---|
| 01 Aqueduc ensoleillé | zone terminée | 1/1 noyau et 40 pièces (environ 61 % de 66) | moins de 150 s (2:30) |
| 02 Viaduc de calcaire | zone terminée | 1/1 noyau et 40 pièces (environ 65 % de 62) | moins de 160 s (2:40) |
| 03 Fonderie d’obsidienne | zone terminée | 1/1 noyau et 35 pièces (environ 64 % de 55) | moins de 240 s (4:00) |

Le chrono est strict : un temps égal à la cible ne donne pas la médaille.

### Interface
- Écran titre / choix de zone : 3 médailles SVG par zone (drapeau, diamant, chronomètre), dorées si obtenues, sombres sinon, avec `aria-label`. Total `X / 9 médailles`. Pour une zone terminée : meilleur temps et meilleur score (`1:12 · 4 200 pts`).
- Fin de zone et victoire : les 3 médailles, badge « Nouveau ! » sur une médaille obtenue pour la première fois, temps contre la cible chrono, noyaux et pièces contre la cible collectionneur, record.
- La fin de zone ne passe plus toute seule à la zone suivante après 4,2 s : elle reste affichée avant le fondu au noir, et le joueur continue avec « Suivant » ou « Rejouer la zone ». Cela évite que le résumé des médailles disparaisse, et corrige l’écran sombre noté plus haut quand la séquence allait jusqu’au fondu.

### Vérification
- `node tests/verify-progress.mjs` (local) et `node tests/verify-progress.mjs --url <url>`.
- `node tests/verify-progress.mjs --prove-fail` injecte des seuils de médailles toujours vrais et doit sortir en code non nul.
- Captures non versionnées : `previews/medals-title-412x915.png`, `previews/medals-title-915x412.png`, `previews/medals-title-1280x720.png`, `previews/medals-clear-412x915.png`, `previews/medals-victory-412x915.png`.


## Boss, pancartes et nouvelles voix (27 déc. 2026)
- **Boss final** : le nom anglais Krag-Bowser est remplacé partout où le joueur le voit par **Brise-Fourneau** (barre de vie, intro, indices, histoire, écran titre, fiche du Labo, métadonnées). L’intro dessinait `KRAG-BOWSER` avec des glyphes SVG ; elle affiche maintenant `BRISE-FOURNEAU` en texte SVG, avec le même dégradé de feu. Le nom anglais ne reste que dans des commentaires de code.
- **Boules de feu contre le boss** : le boss a toujours 12 PV. Une boule de feu retire 0,5 PV au lieu de 1, donc il faut 24 boules de feu au lieu de 12. Le saut (2), la carapace (3) et la vapeur (1) ne changent pas. Les phases restent à 8 PV et 4 PV, soit la 8e et la 16e boule de feu. La barre de vie suit les PV (une boule : environ 95,8 %).
- **Pancartes** : deux pancartes en bois par zone, textes DOM projetés depuis la caméra (aucun appel de dessin WebGL ajouté). Zone 1 : « Aqueduc Camille », « Atelier Camille ». Zone 2 : « Viaduc PassCool », « PassCool ». Zone 3 : « Fonderie Camille », « Atelier PassCool ». Elles suivent la caméra et se cachent hors de l’écran, en pause titre et sur les écrans de fin.
- **Voix** : 3 nouveaux extraits Essai 1 dans `assets/voices/`, manifeste passé de 10 à 13 extraits, cache-bust `?v=essai1c`, `CamilleVoices.version = 'essai1c'`.
  - `core_found.mp3` (2,325 s, « Super, j'ai trouvé un noyau ! ») au ramassage d’un noyau de conduit.
  - `boss_intro.mp3` (2,116 s, « C'est parti, montre-moi ce que t'as ! ») à l’entrée du combat.
  - `boss_win.mp3` (1,802 s, « Ouais ! On l'a eu ! ») à la défaite du boss.
  - Un extrait absent du manifeste n’est pas téléchargé, donc pas de 404.
- Vérifications : `node tests/verify-boss-fireball.mjs`, `node tests/verify-camille-extras.mjs`, chacun avec `--prove-fail` et `--url`.
- Captures non versionnées : `previews/signs-z0-start-412x915.png`, `previews/signs-z0-later-412x915.png`, `previews/signs-z1-start-412x915.png`, `previews/signs-z1-later-412x915.png`, `previews/signs-z2-start-412x915.png`, `previews/signs-z2-later-412x915.png`.

## Narines de Camille (28 déc. 2026)
- Les deux paires de petites boules des narines flottaient devant le nez (centres à E ≈ 1,50 et E ≈ 1,85 de l’ellipsoïde du nez, centre (0, −0,028, 0,234), rayons (0,033, 0,038, 0,042)). Elles sont maintenant posées sur le dessous avant du nez : aile extérieure `(.014*i, −.055, .256)`, rayons (.0065, .0032, .0055), E ≈ 0,96 ; ombre intérieure `(.0115*i, −.0585, .2525)`, rayons (.0045, .0022, .0038), E ≈ 0,96. Mêmes 2 appels `ball(...)`, aucun appel de dessin ajouté.
- Vérification : `node tests/verify-camille-nostrils.mjs` (et `--url <url>` pour la version en ligne). `--prove-fail` vérifie que les anciennes coordonnées sont refusées.
- Captures non versionnées : `previews/nostrils-before-front.png`, `previews/nostrils-before-34.png`, `previews/nostrils-after-front.png`, `previews/nostrils-after-34.png`, `previews/nostrils-before-after.png`.

## Expressions du visage de Camille (28 déc. 2026)
- Clignements naturels à intervalles aléatoires (2,5 à 6 s, parfois doubles), sur l’écran titre, au repos et en marchant.
- **Joyeuse** : saut (court), champignon, fleur de feu, noyau, fin de zone et victoire. **Grimace** : coup reçu, mort, partie terminée. **Concentrée** : course et tir de boule de feu. Priorité : grimace > joyeuse > concentrée > neutre, avec des transitions douces.
- Anime les paupières, les sourcils et la déformation du visage déjà existants : aucun nouvel appel de dessin. Lunettes, cheveux et narines (db85c28) inchangés.
- Crochet de test : `window.CamilleFace` avec `state()`, `weights()`, `blinkCount()` et `force(nom, secondes)`. `force` sert seulement aux tests et aux captures du Labo.
- Vérification : `node tests/verify-camille-expressions.mjs` (aussi `--url <url>` et `--prove-fail`). Montage non versionné : `previews/camille-expressions.png`.

## Zone sous-marine « Récif des lucioles » (29 déc. 2026)
- Version gelée avant ce changement : https://passcool17.github.io/super-camille-v100/ (commit `a7ead9b`, copie de `33b50e8`, clé de sauvegarde isolée `super_camille_v100_progress_v1`).
- Ordre de jeu : Aqueduc → Récif des lucioles → Viaduc → Fonderie. Les index internes 0, 1, 2 ne bougent pas ; le récif est l’index interne 3 (`SMR.ZoneOrder`).
- Sauvegarde : même clé `super_camille_progress_v1`, `version: 2`, 4 emplacements par index interne. Une sauvegarde v1 garde ses médailles ; le récif s’ouvre si l’Aqueduc est terminé ; un Viaduc déjà ouvert reste ouvert. Total 12 médailles.
- Commandes de nage : Saut (tactile) / Espace (clavier) / bouton A (manette) = brasse vers le haut (impulsion 6,2 m/s, délai 0,32 s, enchaînée si on tient), gravité lente, descente max 3 m/s, élan horizontal avec traînée. Baisse en l’air fait plonger plus vite. Pose de nage (phase 2a) : corps penché vers l’avant, bras et jambes en cycle de brasse quand Camille ne touche pas le fond. La consigne de nage dit « Saut » au tactile, « Bouton A » à la manette, « Espace » au clavier.
- Parcours : fond de sable, piliers et plateaux de roche, un tunnel, 2 gouffres, 50 pièces, 1 noyau, balise x = 50,5, poteau x = 116. Blocs « ? » champignon et fleur avec le mécanisme d’origine.
- Créatures originales : poisson (va-et-vient), méduse (monte et descend), calmar (poursuit par à-coups). Contact = `_damagePlayer`. Une boule de feu les élimine.
- Le noyau du récif compte pour la médaille Collectionneur mais pas dans le compteur de 3 noyaux de la campagne.
- Médailles : Terminer la zone ; Collectionneur = noyau + 35 pièces sur 50 ; Chrono = moins de 80 s (traversée scriptée avec les créatures en 57,7 s, +40 %).
- Décor phase 2 : fond d’eau derrière le récif avec scintillement en haut, 4 rais de lumière, caustiques au sol, bulles (gerbes à chaque brasse). Créatures repoussées par les rochers, le fond et les plateformes.
- Musique : `assets/music/zone_recif.mp3` (`ZONES[3]`), piste Suno créée pour Pascal : https://suno.com/song/d18d821c-14aa-4650-a71f-c1082586fa9b. Boucle sur tout le fichier (103,55 s). Crochets phase 2 : `SMR.SeaFX.weather`, `SMR.SeaFX.draw`, événement `player:swim`.
- Vérification : `node tests/verify-sea.mjs` (aussi `--prove-fail`, qui inverse la brasse dans la page servie et doit faire échouer le test). Captures : `previews/sea-p1-412x915.png`, `previews/sea-p1-title-915x412.png`.

## Récif des lucioles v2 (30 déc. 2026)
- Demande de Pascal (30 déc., 08:16) : « faudrait l'améliorer : Le tableau marin de Super Camille ». Portée : le Récif seulement ; les autres zones, les fleurs d'origine, le pouvoir de feu et la version gelée `super-camille-v100` ne changent pas.
- **Appels de dessin** : la machinerie et les lots `orchard:*` de la ville tournaient dans le récif ; ils sont maintenant en pause sous l'eau. Le décor `setSea` n'est plus découpé en tranches (39 → 6 lots statiques). La passe d'ombre et la pré-passe de profondeur sont sautées sous l'eau (ombres désactivées dans le récif). Les fonds laiteux `back`/`shimmer`/`surface` de `SeaFX` sont retirés.
  - Portrait 412x915, avant → après : x=19 : 127 → 88 appels (438 800 → 262 328 triangles) ; x=60 : 148 → 87 (512 830 → 306 522) ; x=95 : 156 → 85 (636 336 → 270 453).
  - Paysage 915x412, avant → après : x=19 : 169 → 89 (640 586 → 267 855) ; x=60 : 158 → 89 (602 664 → 338 358) ; x=95 : 168 → 88 (801 434 → 310 452).
- **Eau plus claire** : dégradé sous-marin dans le shader de ciel (bleu-sarcelle en haut → bleu profond en bas, léger miroitement et faisceaux discrets), `fogDensity` 0,075 → 0,022, `fogColor` [0.03, 0.22, 0.38], particules de brume 0,6 → 0.
- **Passage bas x 32–38** : méduse déplacée à x=32,5 (y 8,2, amplitude 1,1), poisson à y 8,5, méduse suivante à x=43,2 (y 7,9, amplitude 1,3). Un bot qui suit l'arc de pièces bas de x 30 à 42 passe sans mourir, ennemis actifs, et ramasse les 4 pièces.
- **Vie marine** : 4 bancs de petits poissons d'ambiance (sans collision) dessinés dans les lots instanciés des créatures (0 appel en plus), rais de lumière adoucis (`cloud_soft`), bulles un peu plus visibles.
- **`?debug=1`** : panneau lil-gui 0.21.0 (`vendor/lil-gui.esm.min.js`, licence MIT dans `vendor/lil-gui.LICENSE.md`, Copyright (c) 2019 George Michael Brower), chargé par import dynamique seulement avec `?debug=1`, sans CDN. Curseurs : angle de la lumière, brouillard, couleur de l'eau, intensité des rais. Sans `?debug=1`, lil-gui n'est jamais demandé.
- **`?fx=bloom`** : essai gardé, éteint par défaut, Récif seulement. Il multiplie par 4 le bloom déjà présent dans `SMR.PostFX`, éclaircit méduses et bulles et ajoute quelques lucioles dans le lot d'yeux existant (0 appel en plus). Mesure 412x915, 30 images, SwiftShader (comparaison relative seulement) : x=19 : 90 appels, 1948 ms → 90 appels, 1711 ms ; x=60 : 89 appels, 1988 ms → 89 appels, 1236 ms. Sous 100 appels et pas plus lent. L'effet visible est discret. Non mesuré sur le S20 FE.
- Vérification : `node tests/verify-sea.mjs` (aussi `--url` et `--prove-fail`, qui vérifie les 6 mutations : nage, appels de dessin, eau, passage bas, lil-gui, vie marine).

## Récif des lucioles v2b (30 déc. 2026)
Corrections après la QA de 24f053e. Le jeu reste inchangé dans les autres zones ; fleurs d'origine, absence de pouvoir de feu au départ et version gelée v100 conservés.
- **Passage bas x 26–44** : rocher x 28 abaissé (hauteur 3,6 → 2,4) ; pièces x 27–31,2 à y 5,5–5,7 (avant, arc montant jusqu'à y 7,6) ; pièces au-dessus du trou x 36,2–39,8 à y 5,1–5,2. Poisson de x 24 déplacé entre x 21 et 24,6 ; méduses à x 33,4 (y 10,1, amplitude 0,7) et x 43,2 (y 10,0, amplitude 0,7) ; poisson de x 38 à y 9,0. Les créatures restent dangereuses sur la route haute.
- **Camille sous les plateformes** : lumière d'appoint limitée aux parties sombres de Camille, seulement dans le Récif, sans appel de dessin supplémentaire. Luminosité cheveux / chandail à x 60 : test automatique 93,7 / 23,3 → 179,6 / 86,4 (seuils 150 / 75). QA sur 24f053e avait mesuré 95 / 42 avec ses propres zones de mesure.
- **`?fps=1`** : compteur facultatif (HTML, aucun rendu supplémentaire) affichant fps, durée d'image en ms, appels de dessin et triangles ; le niveau GPU s'affiche s'il est connu. Ce jeu n'intègre pas detect-gpu. Absent sans le paramètre.
- Vérification : nouveaux contrôles dans `tests/verify-sea.mjs` ; `--prove-fail --only coins,light,fps,fpsAlways` rétablit l'ancien comportement pour démontrer leur échec. Le pilotage simple (droite + nage) survit mais manque plusieurs pièces ; le pilotage qui utilise aussi la plongée ramasse les 8 pièces.
- Captures : `previews/recif-v2b-live-412x915.png` (x 60), `previews/recif-v2b-live-915x412.png`, `previews/recif-v2b-live-passage-412x915.png`.

- Mesures locales 30 déc. (appels de dessin / triangles) : portrait x=19 : 88 / 283 096, x=60 : 89 / 295 098, x=95 : 86 / 269 750 ; paysage x=19 : 90 / 288 624, x=60 : 89 / 338 358, x=95 : 88 / 309 748.
- Tests locaux : verify-sea complet réussi (lil-gui, compteur FPS, 0 erreur console/404) ; échecs démontrés sans correctif pour pièces, lumière, FPS masqué, FPS toujours visible et passage ; pad identique à la version précédente (Récif et Aqueduc, portrait et paysage) ; progression, boss, expressions et narines réussis. Pas encore testé sur un vrai S20 FE.

## Plein écran et Mode S20 (31 déc. 2026)
- Demandes de Pascal depuis son S20 FE : « mode plein ecran svp » (19:11) et « pourrais avoir un mode pour mon S20 ? » (19:15).
- **Plein écran** : la version d1ba7d2 ne contenait aucun bouton ni code de plein écran, ni dans le menu ni dans le jeu. Un bouton de 44 × 44 px se trouve maintenant sur l’écran titre et dans le HUD, sous les boutons son, Labo et pause. Il demande le plein écran (avec repli WebKit), puis tente de verrouiller l’orientation en paysage ; un refus est ignoré. L’icône et le libellé suivent la sortie par le bouton, Échap ou Retour. Sans API de plein écran (iPhone), le bouton affiche « Ajoute à l’écran d’accueil pour le plein écran ».
- **Manifeste** : manifest.webmanifest, plein écran pour l’application installée avec repli standalone. Orientation any pour conserver le jeu en portrait.
- **Mode S20** : activé automatiquement sur mobile (pointeur tactile ou petit écran). Interrupteur en haut du Labo réalisme, mémorisé dans localStorage (super-camille-s20). ?q=low force le mode allégé, ?q=high force le rendu d’origine. Le mode allégé utilise pixelRatio 1 et une échelle de rendu de 0,7, désactive les ombres, le bloom et les effets de post-traitement (exposition et couleurs conservées), réduit la végétation et le décor lointain, simplifie les maillages et regroupe le décor statique et les objets mobiles par matériau. Le rendu d’origine reste disponible.
- Tests : node tests/verify-fullscreen.mjs et node tests/verify-s20.mjs ; --prove-fail vérifie que le test échoue sur d1ba7d2.
- Captures : previews/fullscreen-btn-412x915.png, previews/fullscreen-btn-915x412.png, previews/s20-before-after.png.
- Non testé : plein écran et verrouillage de l’orientation sur le vrai S20 FE, et vrais FPS sur ce téléphone.

- Mesures locales (appels de dessin / triangles), Chromium avec émulation mobile :

| Écran | Zone | d1ba7d2 | Mode S20 |
|---|---|---:|---:|
| 412x915 | Menu | 269 / 1110797 | 37 / 96746 |
| 412x915 | Aqueduc | 544 / 3671803 | 44 / 138492 |
| 412x915 | Viaduc | 339 / 1008877 | 58 / 94203 |
| 412x915 | Fonderie | 264 / 917371 | 45 / 132764 |
| 412x915 | Récif | 86 / 233558 | 18 / 50976 |
| 915x412 | Menu | 432 / 1635047 | 43 / 132633 |
| 915x412 | Aqueduc | 818 / 5022390 | 48 / 217070 |
| 915x412 | Viaduc | 554 / 1789202 | 64 / 162752 |
| 915x412 | Fonderie | 452 / 1901885 | 51 / 215431 |
| 915x412 | Récif | 85 / 259261 | 18 / 53908 |

## Prochaines étapes
1. Validation mobile par `Testeur QA · jeux & apps` (412×915 portrait et 915×412 paysage, directions du pad, textes français, console et réseau).
2. Ajout sur le Portail PassCool par Chef de cabinet une fois QA validé.
3. Test sur vrai Samsung Galaxy S20 FE (vrais FPS et écoute humaine des voix québécoises).
