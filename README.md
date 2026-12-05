# Éclats — combat de plateformes

Jeu de combat de plateformes jouable dans un navigateur (pensé pour iPhone avec une manette), en un seul fichier `index.html` autonome.

- 10 combattants : Kael, Tonk, Vif, Nova, Braise, Plume, Garok, Bako, Mio, Tic
- Terrains « compétitifs », sans objets
- Un joueur contre l'ordinateur (niveaux 1 à 9) ou deux joueurs

## Jouer

Ouvrir `index.html` dans un navigateur. Manette, clavier ou commandes tactiles.

## Développer

Les sources sont dans `src/` et sont assemblées en un seul fichier :

```bash
node build.js
```

| Fichier | Rôle |
|---|---|
| `src/data.js` | Personnages, coups, terrains |
| `src/engine.js` | Moteur de jeu à 60 images/s, sans DOM |
| `src/ai.js` | Ordinateur |
| `src/render.js`, `src/fighter.js`, `src/skins.js` | Affichage 2D |
| `src/g3d.js`, `src/g3chars.js` | Personnages en volume (WebGL) : pose des modèles sur le squelette du jeu, lecture des animations embarquées |
| `src/gorilla.js` | Garok : chaque état et chaque coup lit un passage d'une animation du modèle `models/GORILLE.glb` |
| `src/models.js` | Modèles 3D importés, compressés (généré par `tools/model.py`) |
| `tools/model.py` | Convertit un `.glb` riggé de `models/` : `python3 tools/model.py brute models/golem-pose-a-v2.glb`, `python3 tools/model.py blade models/epeiste-fantasy-rig.glb Epee=WeaponSocket.R` (pièce rigide = os), `python3 tools/model.py gorilla models/GORILLE.glb anim` (embarque les animations), `python3 tools/model.py robot models/sentinelle-du-desert-rig-v4.glb anim fit` (`fit` : ramené à 1,7 de haut, pieds au sol) puis `node build.js` |
| `src/main.js`, `src/template.html` | Menus, entrées, page |

## Tests

Le moteur se teste dans Node, sans navigateur :

```bash
node test/mech.js
```

```bash
node test/sim.js
```

```bash
node test/balance.js 8
```

Les tests `browser.js`, `menus.js`, `live.js` et les scripts de captures demandent Playwright et prennent un dossier de sortie en argument. Pour régler un personnage animé par un modèle :

| Script | Sortie |
|---|---|
| `test/clips.js <dossier> <perso> <animation>` | pellicule d'une animation embarquée |
| `test/track.js <perso> <animation> <début> <fin>` | trajectoire des mains et des pieds, en unités du jeu |
| `test/strip.js <dossier> <perso> <coup[:air]>…` | huit instants de chaque coup |
| `test/hits.js <dossier> <perso>` | zones de frappe superposées au dessin |
| `test/states.js <dossier> <perso>` | états hors attaque (marche, saut, rebord, projections…) |
| `test/lineup.js`, `test/portraits.js`, `test/zoom.js` | tous les combattants à la même échelle, portraits des menus, très gros plan |
