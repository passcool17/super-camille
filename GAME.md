# Super Camille · Realism

- **Lien jouable** : https://passcool17.github.io/super-camille/
- **Dépôt** : https://github.com/passcool17/super-camille
- **État** : Publié sur GitHub Pages (v2 — Camille affinée, icône HUD Camille, voix québécoises Claudia, aperçu Open Graph 1200×630). En attente du test QA mobile et d'un test réel sur Samsung Galaxy S20 FE.

## Contrôles
- **Clavier (ordinateur)** : `A` / `D` ou flèches gauche/droite (déplacer), `W` / `S` (profondeur 2.5D), `Espace` (sauter), `Maj` (courir), `F` (tirer), `C` (caméra), `P` (pause), `F2` (Realism Lab).
- **Tactile (mobile / Samsung Galaxy S20 FE paysage)** : croix directionnelle à gauche (`←`, `→`, `Far`, `Near`, `Duck`), boutons `Run`, `Fire`, `Jump` à droite.

## Ressources, sources et licences
- **Moteur WebGL2 mono-fichier** : adapté de `super-mario-realism` (copie locale `/workspace/super-mario-realism`, jamais modifiée), avec personnage procédural 3D reconstruit pour Camille (cheveux blonds longs, lunettes rondes, hoodie brun chocolat, sac rose, jeans bleus, Converse noires/blanches).
- **Voix de Camille (français québécois)** : 10 extraits MP3 mono 44,1 kHz 96 kbps (~-16 LUFS) dans `./assets/voices/` + `manifest.json`, générés par le bot Voix avec ElevenLabs (*Claudia – Quebec French*, `WW0JfNPk5DgcQdM0d6X6`, `eleven_v4`, accent `fr-quebec`, sans filtre robot).
- **Aperçu social** : `og-image.jpg` (1200×630), balises Open Graph et Twitter Card (`summary_large_image`).

## Prochaines étapes
1. Validation mobile par `Testeur QA · jeux & apps` (412×915 portrait et 915×412 paysage, directions du pad, console et réseau).
2. Ajout sur le Portail PassCool par Chef de cabinet une fois QA validé.
3. Test sur vrai Samsung Galaxy S20 FE (vrais FPS et écoute humaine des voix québécoises).
