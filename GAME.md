# Super Camille · Réalisme

- **Lien jouable** : https://passcool17.github.io/super-camille/
- **Dépôt** : https://github.com/passcool17/super-camille
- **État** : Interface en français québécois (fr-CA) par défaut : écran titre, menus, HUD, Labo réalisme, pause, fin de zone, partie terminée, victoire, indices, boutons tactiles, messages d’erreur, balises `<title>`, description, Open Graph (`og:locale` fr_CA) et Twitter Card. Aperçu social `og-image.jpg` (1200×630) régénéré depuis l’écran titre en français. Camille affinée, icône de vies Camille dans le HUD, cheveux adoucis et voix québécoises Claudia inchangés. En attente du test QA mobile et d’un test réel sur Samsung Galaxy S20 FE.

## Contrôles
- **Clavier (ordinateur)** : `A` / `D` ou flèches gauche/droite (bouger), `W` / `S` (profondeur 2.5D), `Espace` (sauter), `Maj` (courir), `F` (tirer), `C` (caméra), `P` (pause), `F2` (Labo réalisme).
- **Tactile (mobile / Samsung Galaxy S20 FE)** : croix directionnelle à gauche (`←`, `→`, `Loin`, `Près`, `Baisse`), boutons `Cours`, `Tir`, `Saut` à droite.

## Textes
- Les textes dynamiques de l’interface sont regroupés dans l’objet `I18N` (dans `index.html`) ; les textes fixes sont écrits directement en français dans les gabarits.
- Police : pile système (-apple-system, Segoe UI, Roboto…) et Arial Black pour le logo ; les accents (é, è, ê, à, É) s’affichent correctement sur les captures.

## Ressources, sources et licences
- **Moteur WebGL2 mono-fichier** : adapté de `super-mario-realism` (copie locale `/workspace/super-mario-realism`, jamais modifiée), avec personnage procédural 3D reconstruit pour Camille (cheveux blonds longs, lunettes rondes, hoodie brun chocolat, sac rose, jeans bleus, Converse noires/blanches).
- **Voix de Camille (français québécois)** : 10 extraits MP3 mono 44,1 kHz 96 kbps (~-16 LUFS) dans `./assets/voices/` + `manifest.json`, générés par le bot Voix avec ElevenLabs (*Claudia – Quebec French*, `WW0JfNPk5DgcQdM0d6X6`, `eleven_v4`, accent `fr-quebec`, sans filtre robot).
- **Aperçu social** : `og-image.jpg` (1200×630), balises Open Graph et Twitter Card (`summary_large_image`).

## Vérifications (27 déc. 2026)
- Local, Playwright Chromium headless : 412×915, 915×412 et 1280×720. Écran titre, zone 1 + HUD + pad tactile, pause, Labo réalisme (titre et en jeu), partie terminée, victoire, intro du boss : 0 erreur console, 0 erreur de page, 0 requête échouée, aucun débordement horizontal.
- Non vérifié visuellement : l’écran de fin de zone (`level_clear`), resté noir quand le mode est forcé par script (fondu au noir de la séquence) ; ses textes sont traduits dans le code.
- Captures locales (dossier `previews/`, non versionné) : `title-fr-portrait-412x915.png`, `title-fr-landscape-915x412.png`, `zone1-fr-portrait-412x915.png`, `zone1-fr-landscape-915x412.png`, `lab-fr-desktop.png`, `live-fr-portrait-412x915.png`, `live-fr-landscape-915x412.png`.

## Prochaines étapes
1. Validation mobile par `Testeur QA · jeux & apps` (412×915 portrait et 915×412 paysage, directions du pad, textes français, console et réseau).
2. Ajout sur le Portail PassCool par Chef de cabinet une fois QA validé.
3. Test sur vrai Samsung Galaxy S20 FE (vrais FPS et écoute humaine des voix québécoises).
