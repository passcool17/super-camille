# Super Camille · Réalisme

- **Lien jouable** : https://passcool17.github.io/super-camille/
- **Dépôt** : https://github.com/passcool17/super-camille
- **État** : Interface en français québécois (fr-CA) par défaut : écran titre, menus, HUD, Labo réalisme, pause, fin de zone, partie terminée, victoire, indices, boutons tactiles, messages d’erreur, balises `<title>`, description, Open Graph (`og:locale` fr_CA) et Twitter Card. Aperçu social `og-image.jpg` (1200×630) régénéré depuis l’écran titre en français. Camille affinée, icône de vies Camille dans le HUD, cheveux adoucis et voix québécoises Claudia inchangés. En attente du test QA mobile et d’un test réel sur Samsung Galaxy S20 FE.

## Tir verrouillé sans fleur de feu
- Au début de chaque zone, après un redémarrage de zone et après une mort, Camille **ne peut pas tirer** : `F`, le clic/toucher sur le décor et le bouton `Tir` ne lancent aucun projectile. Un essai affiche « Trouve une fleur de feu cachée ! » (au plus une fois toutes les 3,5 s) avec un petit clic.
- Le décor est celui d’origine : aucun bloc invisible ajouté. Les fleurs de feu déjà présentes dans le jeu débloquent le tir :
  - Zone 01 Aqueduc : bloc « ? » `l0_q4` (x 50, y 10) sur la terrasse haute de l’aqueduc, qu’on atteint avec le champignon-ressort vers x 43,5.
  - Zone 02 Viaduc : bloc « ? » `l1_q2` (x 72, y 5,2), juste après la balise de contrôle (x 64,5).
  - Zone 03 Fonderie : bloc « ? » `l2_q3` (x 80, y 5,2), avant l’arène du boss.
  - Dans chaque zone, les caisses suspendues des plateformes arrière (palans) cachent aussi une fleur : zone 1 vers x 9,2 et 66,2 ; zone 2 vers x 12,5 et 71,2 ; zone 3 vers x 12,0 et 55,3. Pour les faire tomber, il faut allumer la mèche du palan, donc avoir déjà le feu (ou toucher la caisse, ce qui vise aussi un tir).
- Une fleur donne toujours le feu, même si Camille est petite. En la touchant : `Tir` s’allume, le badge fleur du HUD passe en couleur, son de bonus, voix de Camille (« Feu ! ») et message « Fleur de feu trouvée ! Le bouton Tir est débloqué. ».
- Un coup reçu avec le feu retire le feu (Camille reste grande) et reverrouille `Tir` et le badge ; le message de déblocage disparaît tout de suite.
- Le bouton tactile `Tir` est grisé avec un cadenas quand le tir est verrouillé, orange lumineux quand il est débloqué. Un petit badge fleur dans le HUD en haut indique l’état (grisé + cadenas / couleur).

## Contrôles
- **Clavier (ordinateur)** : `A` / `D` ou flèches gauche/droite (bouger), `W` / `S` (profondeur 2.5D), `Espace` (sauter), `Maj` (courir), `F` (tirer), `C` (caméra), `P` (pause), `F2` (Labo réalisme).
- **Tactile (mobile / Samsung Galaxy S20 FE)** : croix directionnelle à gauche (`←`, `→`, `Loin`, `Près`, `Baisse`), boutons `Cours`, `Tir`, `Saut` à droite. `Tir` ne fonctionne qu’après avoir trouvé une fleur de feu.

## Textes
- Les textes dynamiques de l’interface sont regroupés dans l’objet `I18N` (dans `index.html`) ; les textes fixes sont écrits directement en français dans les gabarits.
- Police : pile système (-apple-system, Segoe UI, Roboto…) et Arial Black pour le logo ; les accents (é, è, ê, à, É) s’affichent correctement sur les captures.

## Ressources, sources et licences
- **Moteur WebGL2 mono-fichier** : adapté de `super-mario-realism` (copie locale `/workspace/super-mario-realism`, jamais modifiée), avec personnage procédural 3D reconstruit pour Camille (cheveux blonds longs, lunettes rondes, hoodie brun chocolat, sac rose, jeans bleus, Converse noires/blanches).
- **Voix de Camille (français québécois)** : 10 extraits MP3 mono 44,1 kHz 96 kbps (-16,4 à -16,0 LUFS) dans `./assets/voices/` + `manifest.json`, générés par le bot Voix avec ElevenLabs. **Depuis le 27 déc. 2026 : Essai 1 « Camille Jeune QC »** (`voice_id` `45z95wv0Dv73XyT9A3RL`, `eleven_v4`, accent `fr-quebec`), voix naturelle **sans pitch-shift** et sans filtre robot (remplace le candidat B +3,5 demi-tons). Les fichiers sont chargés avec `?v=essai1` (manifeste et MP3) pour ne jamais resservir d’anciens extraits en cache ; aucun service worker dans ce jeu.
- **Mix des voix en jeu** (`CamilleVoices`) : avant, les voix jouaient dans un `AudioContext` séparé, gain 0,95, directement vers la sortie (hors du bus du jeu, d’où un rendu détaché et fort, « mégaphone »). Maintenant, elles passent par le contexte audio du jeu et son bus principal (`masterGain` 0,82 → compresseur → limiteur), comme les effets et l’ambiance, avec un gain de 0,8 (≈ 0,66 effectif) et seulement un passe-haut très doux à 90 Hz (pas d’égalisation mégaphone). Le mode muet coupe toujours les voix (vérification `audioMuted` + bus principal) ; déblocage au premier geste inchangé.
- **Aperçu social** : `og-image.jpg` (1200×630), balises Open Graph et Twitter Card (`summary_large_image`).

## Vérifications (27 déc. 2026)
- Local, Playwright Chromium headless : 412×915, 915×412 et 1280×720. Écran titre, zone 1 + HUD + pad tactile, pause, Labo réalisme (titre et en jeu), partie terminée, victoire, intro du boss : 0 erreur console, 0 erreur de page, 0 requête échouée, aucun débordement horizontal.
- Non vérifié visuellement : l’écran de fin de zone (`level_clear`), resté noir quand le mode est forcé par script (fondu au noir de la séquence) ; ses textes sont traduits dans le code.
- Captures locales (dossier `previews/`, non versionné) : `title-fr-portrait-412x915.png`, `title-fr-landscape-915x412.png`, `zone1-fr-portrait-412x915.png`, `zone1-fr-landscape-915x412.png`, `lab-fr-desktop.png`, `live-fr-portrait-412x915.png`, `live-fr-landscape-915x412.png`.

## Prochaines étapes
1. Validation mobile par `Testeur QA · jeux & apps` (412×915 portrait et 915×412 paysage, directions du pad, textes français, console et réseau).
2. Ajout sur le Portail PassCool par Chef de cabinet une fois QA validé.
3. Test sur vrai Samsung Galaxy S20 FE (vrais FPS et écoute humaine des voix québécoises).
