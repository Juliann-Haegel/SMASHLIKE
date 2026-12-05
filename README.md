# Éclats — combat de plateformes

Jeu de combat de plateformes jouable dans un navigateur (pensé pour iPhone avec une manette), en un seul fichier `index.html` autonome.

- 9 combattants : Kael, Tonk, Vif, Nova, Braise, Plume, Bako, Mio, Tic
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
| `src/g3d.js` | Personnages en volume (WebGL) |
| `src/models.js` | Modèles 3D importés, compressés (généré par `tools/model.py`) |
| `tools/model.py` | Convertit un `.glb` riggé de `models/` : `python3 tools/model.py brute models/golem-pose-a-v2.glb`, `python3 tools/model.py blade models/epeiste-fantasy-rig.glb Epee=WeaponSocket.R` (pièce rigide = os) puis `node build.js` |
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

Les tests `browser.js`, `menus.js`, `live.js` et les scripts de captures demandent Playwright et prennent un dossier de sortie en argument.
