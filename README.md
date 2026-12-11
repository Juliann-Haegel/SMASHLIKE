# Éclats — combat de plateformes

Jeu de combat de plateformes jouable dans un navigateur (pensé pour iPhone avec une manette), en un seul fichier `index.html` autonome.

- 24 combattants : Kael, Tonk, Vif, Nova, Braise, Plume, Garok, Bako, Mio, Tic, Rotin, Osgar, Morvane, Zig, Groïk, Sylve, Brom, Mirel, Aldric, Senn, Rivet, Yoru, Tibur, Ortie
- Des coups spéciaux qui ne se ressemblent pas : projectile qui s'arrête et reste suspendu (Yoru), fil qui tire jusqu'à la cible, camouflage, tromblon en cône avec recul, ancre qui plante dans le sol et frappe en vol les cibles en l'air, baril à mèche incassable qui saute aussi au contact d'un adversaire (Tibur), maléfice qui raccourcit les sauts, bulle qui enferme, vol libre sur le balai, chaudron qui crache à intervalles (Ortie), frappe qui fige, projection à travers le bouclier et sceau qui éclate deux secondes plus tard (Senn), rayon continu et scie qui roule au sol (Rivet), secousse qui court au sol et élan qui fait courir plus vite (Garok), fauche qui fait tomber et moulinet qu'on prolonge en tenant le bouton (Rotin), motte qui laisse une flaque de boue où l'adversaire s'englue (Groïk). Un seul vrai contre reste dans le jeu, celui de Kael
- Kael est entièrement joué par les animations de `models/epeiste-fantasy-rig-v22.glb` (61 animations : coups, volte en quatre coups avec variantes haut et bas, saisie pivot, quatre projections, neuf esquives aériennes, roulades, accroche et remontées de rebord) ; ses zones de frappe sont ajustées image par image sur la pointe de la lame
- Terrains « compétitifs », sans objets
- Au sol, les combattants ne se traversent pas : ils se poussent (le plus lourd pousse plus fort) ; roulades, esquives et coups qui déplacent passent à travers
- Un joueur contre l'ordinateur (niveaux 1 à 9) ou deux joueurs
- Poing de pierre (Senn, spécial neutre) : il s'ancre et encaisse les coups sans être éjecté — les dégâts comptent, une saisie le prend — puis frappe loin devant ; tenu, le coup grossit
- Stick droit réglable (écran des commandes, ligne « Stick droit (au sol) ») : coups puissants, qui se chargent en tenant le stick, ou coups normaux inclinés ; en l'air il donne toujours l'aérienne de la direction. En ligne, chaque joueur garde son réglage
- Tibur : texture peinte à la place des aplats (visage, bandeau sur l'œil, chemise rayée, boutons, pantalon, botte, bois du pilon, sabre), dans ses quatre tenues ; en l'air son ancre rabat en biais et moins fort, elle gêne un retour sans le condamner
- v81 — Groïk : le spécial bas en l'air plonge bien plus vite vers le sol (départ à la 7e image, 22 px par image au lieu de 15) et écarte l'adversaire sur le côté au lieu de l'enfoncer ; sous terre, il file plus vite (8,8 px par image au lieu de 6,2).
- v80 — Révision complète. Corrigé : un combat pouvait se figer quand Mio ou Rotin renvoyait le kunai à fil de Yoru ; le renvoi de projectile a désormais la priorité sur la simple annulation, et une erreur de calcul ne peut plus bloquer la partie. Vignettes de la grille recadrées sur les visages, fiche des combattants paginée au lieu d'être coupée, menu pause sur un panneau opaque. Mio : un peu plus lourde, sa flambée touche aussi qui est collé à elle ; Tic : scie et charge un peu plus rapides à récupérer.
- v79 — Spécial haut lancé du sol : pour Tonk, Bako, Rotin et Osgar, la toupie ou l'hélice tourne sur place sans décoller, touche des deux côtés et ne laisse pas sans défense ; le stick la fait glisser (beaucoup pour Bako). En l'air, rien ne change.
- v78 — Vif : une seule dague boomerang à la fois (à relancer une fois revenue), un peu plus forte, plus rapide et plus longue. Sylve : après son saut de l'archère, une esquive aérienne reste permise (courte, elle peut saisir le rebord et pose presque sans retard). Ortie : une seule bulle à la fois, jusqu'à ce qu'elle éclate.
- v77 — Rotin : le Moulinet (spécial bas) touche des deux côtés — mêmes dégâts devant et derrière, le coup sec éjecte du côté où se trouve la cible, et les projectiles venus de derrière sont renvoyés aussi.
- v76 — Rotin : tête un peu réduite (−12 %) et nouvel habillage — corps en rotin tressé, tête de toile aux yeux en boutons et sourire cousu, foulard, cible cousue sur la poitrine ; quatre tenues refaites (naturel, laqué rouge, brun, noir).
- v75 — Tailles à l'écran des humanoïdes resserrées : Aldric et Brom réduits, Zig un peu réduit ; Yoru, Senn, Ortie, Tibur, Vif, Sylve et Mirel agrandis ; Kael et Braise légèrement agrandis. Changement d'affichage seulement : zones de coup et de collision inchangées.
- v74 — Zig : la Gueule (spécial neutre) se tient ouverte tant que le bouton est enfoncé, et il avance à petits pas. Plume : spécial haut remplacé par le Cocorico (un cri qui sonne sur place les adversaires au sol, sans la faire monter), tourbillon (spécial bas) mobile au sol, coups normaux au bec. Senn : spécial côté remplacé par le Tourbillon (toupie qui avance, quatre coups). Aldric : le brise-garde ne brise plus un bouclier levé au dernier moment. Braise : crochet-fusée un peu moins expéditif, rafale un peu plus forte. Mirel : météore à portée réglable au stick, qui laisse un cratère de braises. Tibur : un seul baril à la fois ; les IA ne foncent plus dedans. Coups normaux vers le haut redessinés pour se distinguer des coups puissants (Tibur, Vif, Osgar, Brom, Senn, Morvane, Mirel, Rivet, Nova, Plume)
- Rotin : moulinet (spécial bas) plus vif, plus long et qui éjecte plus fort ; grande fauche (spécial côté) plus longue et plus vive. Ancre de Tibur un peu plus forte en l'air qu'en v72
- Grappin de rebord : hors du terrain, l'ancre de Tibur et le fil de Yoru (spécial côté, vers le terrain) se plantent dans le coin et ramènent au rebord ; la chute se suspend pendant le jet, on reste vulnérable pendant le trajet
- Une IA qui sort du terrain pour finir un adversaire qui remonte (dès le niveau 3), et qui ne s'y risque que si elle peut revenir
- Mode entraînement : mannequin (immobile, sauteur, en garde ou ordinateur), dégâts de départ réglables, vies infinies, compteur d'enchaînement
- Musique générée par le jeu (aucun fichier audio) : un thème pour les menus, cinq morceaux de combat tirés au sort
- Bruitages enregistrés (484 extraits tirés de bibliothèques de sons libres, voir les crédits) : impacts selon la matière du coup (tranchant, contondant, perçant, feu, glace, foudre, vent, roche) et sa force, sifflement des coups et des lames, pas selon le combattant, sauts, réceptions, bouclier, esquives, explosions des K.-O., une voix par combattant (effort, douleur, K.-O., provocation), annonceur du décompte et de la fin de combat, sons des menus. La musique, elle, reste jouée par le synthétiseur du jeu.

## Jouer

En ligne : https://juliann-haegel.github.io/SMASHLIKE/ (GitHub Pages, branche `main`). Sur iPhone : ouvrir l'adresse dans Safari, puis Partager → « Sur l'écran d'accueil » ; le jeu se lance alors en plein écran depuis son icône.

Ou ouvrir `index.html` dans un navigateur. Manette, clavier ou commandes tactiles.

**À deux sur deux téléphones** : sur l'écran de choix, régler « Adversaire » sur « Autre téléphone ». L'un crée une partie et donne son code à 4 chiffres, l'autre le saisit ; chacun choisit son combattant puis se déclare prêt (l'hôte décide du terrain, des vies et de la durée). Les deux téléphones doivent avoir la même version du jeu et un accès à Internet : la mise en relation passe par le serveur public de PeerJS, puis les téléphones se parlent directement (WebRTC). Sur certains réseaux (données mobiles, Wi-Fi d'entreprise) la liaison directe peut être impossible ; le même Wi-Fi est le cas le plus sûr.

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
| `src/pantin.js` | Rotin : mannequin et animations du pack `models/KayKit_Character_Animations_1.1.zip` (Kay Lousberg, CC0), bâton dessiné dans sa main, tenues obtenues en recolorant la palette de sa texture |
| `src/clipchars.js` | Sylve, Brom, Mirel et Aldric (aventuriers « KayKit Adventurers », sur le squelette et les animations de Rotin, tenues par recoloration de la palette), Osgar, Morvane, Vif et Mio (squelettes « KayKit Skeletons », sur le squelette et les animations de Rotin), Braise (grand mannequin « KayKit Character Animations », ses propres animations de combat, sauts et relevées empruntés au mannequin moyen), Nova (mannequin « Universal Animation Library 2 », animations de cette bibliothèque ; anneau, bougie et os de Mio sont des formes ajoutées au dessin), Zig et Groïk (diablotin et puglin « Bestiary - Dungeon Monsters », animés par « Universal Animation Library 2 » reportée sur leur squelette, course empruntée à « KayKit Character Animations »), Senn (moine « RPG Characters » : ses propres animations de frappe, de roulade, de marche et de course, le reste reporté depuis « KayKit Character Animations ») et Rivet (mécha « Animated Mech Pack » : ses propres animations de poing, de pied, de revers, de tir, de saut et de course, chutes, gardes et relevées reportées depuis « KayKit Character Animations »), Yoru, Tibur et Ortie (ninja, pirate et sorcière « Ultimate Animated Character Pack » : couleurs unies rangées en pastilles sous la texture, que les tenues repeignent ; armes « KayKit Adventurers » posées dans la main ; animations de combat reportées depuis « KayKit Character Animations ») : tables animation ↔ coup, tenues |
| `src/models.js` | Modèles 3D importés, compressés (généré par `tools/model.py`) |
| `tools/model.py` | Convertit un `.glb` riggé de `models/` : `python3 tools/model.py brute models/golem-pose-a-v2.glb`, `python3 tools/model.py kael models/epeiste-fantasy-rig-v22.glb anim fit x2=Danse_4_bas` (Kael : modèle et 61 animations ; `x2=` embarque une animation très rapide à 60 images/s au lieu de 30), `Nom=Os` pour une pièce rigide décrite à part (épée…), `python3 tools/model.py gorilla models/GORILLE.glb anim` (embarque les animations), `python3 tools/model.py robot models/sentinelle-du-desert-rig-v4.glb anim fit` (`fit` : ramené à 1,7 de haut, pieds au sol) puis `node build.js`. Pour un pack dont les animations sont dans d'autres fichiers du même squelette : `more=a.glb,b.glb` (os appariés par leur nom), `clips=Nom1,Nom2` (ne garder que ces animations), `texfile=image.png` (texture fournie à part). Pour un personnage qui partage le squelette d'un modèle déjà converti : `rig=genre` (mêmes os, mêmes animations, rien n'est dupliqué). Accessoires rigides : `prop=a.gltf@os[@tx/ty/tz[@rx/ry/rz[@échelle]]]`. Animations d'un autre squelette aux os de même nom : `retarget=a.glb`, avec `skip=regex` (os laissés au repos) et `grip=Animation:image` (pose de ces os). Animations d'un squelette aux os nommés autrement mais à la même pose de repos : `borrow=a.glb,b.glb bclips=Nom1,Nom2 bmap=os=os_source,…` (plusieurs fichiers possibles, chaque animation est prise dans celui qui la contient). Modèle sans texture (couleurs unies par matériau) : converti tel quel, ses couleurs deviennent des pastilles de palette. `weld` : fusionne les sommets en double (modèles exportés à facettes). Textures : `alt=a.png,b.png` (tenues de rechange), `emis=image.png` (émissif ajouté), `gamma=0.75` (éclaircit) |
| `tools/fbx2glb.mjs` | Convertit des `.fbx` en `.glb` lisibles par `tools/model.py`, en JavaScript pur (il faut `npm i three`) : squelette remis à l'échelle 1, pose de repos = pose de liaison, pieds de cinématique inverse rattachés aux tibias (leurs animations recalculées), couleurs lues dans le `.mtl` voisin — `node tools/fbx2glb.mjs <sortie> <a.fbx> …`. Senn : `python3 tools/model.py monk Monk.glb anim fit weld tex=512 texfile=Monk_Texture.png gamma=0.72 alt=… borrow=<Rig_Medium_*.glb> bclips=… bmap=Body=hips,Abdomen=spine,…` ; Rivet : pareil avec `mech Stan.glb`, `clips=…` pour ne garder que ses animations utiles |
| `tools/glbcol.py` | Change la couleur des matières unies d'un `.glb` (par leur nom) avant conversion : `python3 tools/glbcol.py entree.glb sortie.glb Main=#2a3160,Skin=#e3b48f` |
| `tools/senn70.py` | Textures de Senn retravaillées à partir de la texture d'origine du modèle (peau éclaircie, robe safran, ceinture grenat, barbe et bandages blanchis, chapelet foncé) : tenue de base et trois tenues de rechange, réécrites dans `src/models.js` — `python3 -I tools/senn70.py <Monk_Texture.png> [512] [dossier d'aperçus]` (remplace pour Senn les textures de `tools/tenues63.py`) |
| `tools/tibur72.py` | redéplie le modèle de Tibur (une case de texture par partie du corps) et peint ses quatre textures ; à lancer sur le `src/models.js` d'avant la v72 |
| `tools/tenues63.py` | Textures de rechange de Senn (tunique et écharpe recolorées, peau intacte) et de Rivet (teinte de la peinture changée, métal nu et rouille intacts) : `python3 tools/tenues63.py monk|mech <texture.png> <sortie>` |
| `tools/icone.js [perso]` | Dessine l'icône de l'écran d'accueil (`icon-180.png`, `icon-512.png`) avec le portrait d'un combattant |
| `src/main.js`, `src/template.html` | Menus, entrées, page. L'écran de choix réunit tout : grille de tous les combattants, curseur déplacé au stick (A : choisir, X : choisir pour l'adversaire, L / R : changer de joueur, Start : combattre), tenues, adversaire, niveau, terrain, vies, durée, graphismes, caméra, commandes |
| `src/thumbs.js` | Vignettes de la grille (généré par `tools/vignettes.js`) : la grille n'a ainsi aucun modèle 3D à charger |
| `src/music.js` | musique : partitions des morceaux (accords, mélodie, basse, batterie) et séquenceur qui les joue avec le synthétiseur du jeu |
| `src/sfx.js` | bruitages : banque d'enregistrements (décodage, tirage d'un extrait sans répétition, vitesse et volume variables), recettes de chaque son par superposition d'extraits (force et matière du coup, pas par matière, voix par combattant, annonceur), « metteur en son » qui suit les combattants ; l'ancienne synthèse reste en secours tant que la banque n'est pas décodée |
| `src/samples.js` | la banque de sons : 484 extraits MP3 en base64, fabriquée par `tools/sons.js` — ne pas modifier à la main |
| `src/net.js` | deux téléphones : instantané de l'état du combat (copie, empreinte), session « pas à pas verrouillé » (chaque téléphone calcule le même combat à partir des entrées des deux joueurs, appliquées avec quelques images de retard ; empreinte comparée toutes les 30 images, rattrapage par instantané en cas d'écart), mise en relation par code |
| `vendor/peerjs.min.js` | PeerJS 1.5.5 (mise en relation et canal de données WebRTC), inclus tel quel dans la page |
| `tools/vignettes.js` | Rend les vignettes : à relancer après un nouveau personnage ou un changement de modèle — `node build.js && node tools/vignettes.js && node build.js` (`test/choix.js` échoue s'il en manque une) |
| `tools/sons.js` | Fabrique `src/samples.js` à partir des packs de sons téléchargés (un dossier par pack, décompressé dans `<pack>/x/`) : choix des fichiers, découpe, mise à niveau, encodage MP3 (il faut `ffmpeg`) — `node tools/sons.js <dossier des packs>` |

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
| `test/overview.js <dossier> <perso> [filtre] [lacet]` | huit instants de chaque animation embarquée (`KIND=genre` pour essayer un modèle sur un autre combattant) |
| `test/staff.js <coup[:air]>` ou `@<animation> <début> <fin>` | Rotin : main, pointe et angle du bâton image par image |
| `test/tip.js <perso> <coup[:air]> [pas]` ou `<perso> @<animation> <début> <fin> [pas]` | n'importe quel combattant animé : bassin, main, bout de l'arme et encombrement, image par image (`OS=os1,os2` pour suivre d'autres os) |
| `test/strip.js <dossier> <perso> <coup[:air]>…` | huit instants de chaque coup |
| `test/hits.js <dossier> <perso>` | zones de frappe superposées au dessin |
| `test/states.js <dossier> <perso>` | états hors attaque (marche, saut, rebord, projections…) |
| `test/ledge.js <dossier> <perso>` | rebord, sol, relevé et enterré dessinés avec le coin du terrain |
| `test/tenues.js <dossier> <perso>` | toutes les tenues côte à côte |
| `test/duel.js <dossier> <p1> <p2> [secondes]` | vrai combat ordinateur contre ordinateur dans la page, avec captures |
| `test/apercu.js <fichier.png> <perso>` | planche de présentation d’un combattant (tenues et coups marquants) |
| `test/apercu35.js <fichier.png>` | planche de présentation d'Osgar, Morvane, Zig et Groïk |
| `test/neufs.js <dossier>` | leurs coups spéciaux en combat (projectiles, malédiction, terrier) |
| `test/vif.js <dossier>` | Vif en combat : piège à mâchoires, pas de l'ombre, dague boomerang, vrille |
| `test/kits38.js <dossier> <braise\|nova\|mio>` | planche de captures en combat des kits refaits en v38 (crochet-fusée, souffle, satellite, poigne spectrale, coup d'os…) |
| `test/apercu38.js <fichier.png>` | planche de présentation de Braise, Nova et Mio |
| `test/kits40.js <dossier> <mio\|groik>` | planche de captures en combat des coups revus en v40 (esprit, comète, flambée ; gourdin, caillou chargé) |
| `test/kits41.js <dossier> <zig\|osgar>` | captures en combat, image par image (le jeu de la page est figé, le script l'avance), des coups revus en v41 : gueule de Zig, grande hache d'Osgar |
| `test/kits42.js <dossier> <bord\|remontee> [perso]` | mêmes captures image par image pour le bord du terrain (équilibre, chute, accroche) et la remontée du rebord en attaque |
| `test/diag.js <perso> [adversaires] [matchs]` | diagnostic d'un personnage joué par l'ordinateur : victoires, dégâts infligés et subis, et pour chaque coup combien de fois il sert et ce qu'il rapporte |
| `test/plein.js [dossier]` | plein écran : demandé au premier appui, bouton de l'écran titre, touche F |
| `test/choix.js` | écran de choix : une vignette par combattant, curseur au stick et à la croix, A / X / L-R, case « aléatoire », chaque réglage atteignable d'un clic, accès aux commandes, à l'aide et au combat |
| `test/musique.js` | relit les partitions : longueurs, notes tenues qui frotteraient contre l'accord, tirage au sort des morceaux |
| `test/extras.js [dossier]` | dans un navigateur : niveau sonore de chaque morceau, mode entraînement, ralenti du coup fatal (captures si un dossier est donné) |
| `test/son.js [index.html]` | dans un navigateur : déblocage du son au toucher, avec les règles de l'iPhone simulées (le son ne démarre qu'à la fin d'un toucher, sur un clic ou une touche) |
| `test/sons.js [dossier]` | dans un navigateur : la banque est décodée en entier ; chaque son est rendu hors ligne et mesuré (niveau, durée, spectre : matières distinctes, voix distinctes, assez de médium pour un haut-parleur de téléphone) ; un combat scripté vérifie que le metteur en son déclenche les bons sons, et que ce sont des enregistrements |
| `test/deux.js [dossier]` | dans un navigateur, deux manettes simulées : un curseur par joueur sur l'écran de choix, échange des manettes, chaque manette commande son combattant |
| `test/reseau.js` | deux téléphones, sans navigateur : instantané fidèle pour toutes les paires de combattants, session complète sur une liaison simulée (latence, gigue, messages en retard), écart provoqué puis rattrapé |
| `test/duo.js [dossier]` | deux téléphones, pour de vrai : deux navigateurs se relient par le service de mise en relation (accès réseau nécessaire), salon, combat identique image par image des deux côtés, pause, écart rattrapé, combat complet, revanche, coupure en plein combat |
| `test/tactile.js` | tactile : hors commandes de combat le tap natif passe (nécessaire sur iPhone pour que la page reçoive la manette), sans compter deux fois |
| `test/portrait.js [dossier]` | téléphone en portrait : le jeu reste affiché en paysage (image tournée d'un quart de tour), l'image couvre tout l'écran même si la page annonce une taille trop courte ou en retard, et les touchers tombent au bon endroit |
| `test/jongle.js [autre ai.js] [tours] [niveau]` | l'IA face à un « jongleur » scripté qui enchaîne les coups vers le haut, puis face à un adversaire passif resté sous sa plateforme : coups encaissés d'en dessous, plus longue série, temps passé perchée |
| `test/iaduel.js <ancienne ai.js> [tours] [niveau]` | nouvelle IA contre une ancienne version, mêmes personnages des deux côtés |
| `test/morts.js [tours] [niveau]` | répartition des vies perdues entre IA : éjecté depuis le terrain, touché hors du terrain, retour manqué |
| `test/lineup.js`, `test/portraits.js`, `test/zoom.js` | tous les combattants à la même échelle, portraits des menus, très gros plan |

## Crédits des modèles, animations et bibliothèques

| Élément | Auteur | Licence |
|---|---|---|
| Kael — modèle, squelette et animations « épéiste fantasy » (`models/epeiste-fantasy-rig-v22.glb`) | auteur du jeu | — |
| Rotin, Braise, animations des squelettes, course de Zig et Groïk — « KayKit Character Animations » | Kay Lousberg | CC0 |
| Osgar, Morvane, Vif, Mio — « KayKit Skeletons » | Kay Lousberg | CC0 |
| Sylve, Brom, Mirel, Aldric et leurs accessoires (arc, flèche, hache, baguette, grimoire, espadon) — « KayKit Adventurers 2.0 » (`models/KayKit_Adventurers_2.0_FREE.zip`) | Kay Lousberg | CC0 |
| Nova, animations de Nova, Zig et Groïk — « Universal Animation Library 2 » | Quaternius | CC0 |
| Senn — « RPG Characters » (modèle « Monk », trouvé sur OpenGameArt : https://opengameart.org/content/lowpoly-rpg-characters) | Quaternius | CC0 |
| Yoru, Tibur, Ortie — « Ultimate Animated Character Pack » (modèles « Ninja_Male », « Pirate_Male », « Witch », recolorés ; trouvé sur OpenGameArt : https://opengameart.org/content/animated-characters-pack) | Quaternius | CC0 |
| Dague de Yoru, sabre de Tibur, bâton d'Ortie — « KayKit Adventurers 2.0 » | Kay Lousberg | CC0 |
| Rivet — « Animated Mech Pack » (modèle « Stan », trouvé sur OpenGameArt : https://opengameart.org/content/animated-mech-pack) | Quaternius | CC0 |
| Zig, Groïk — « Bestiary - Dungeon Monsters » | Quaternius | Licence Quaternius : usage libre dans un jeu, mais pas de redistribution des fichiers d'origine |
| Liaison entre deux téléphones — PeerJS 1.5.5 (`vendor/peerjs.min.js`, licence dans `vendor/peerjs.LICENSE`) | Michelle Bu, Eric Zhang et contributeurs | MIT |

## Crédits des sons

Tous les bruitages et les voix sont des enregistrements tirés de packs sous licence CC0 (domaine public) publiés sur OpenGameArt. Merci à leurs auteurs :

| Pack | Auteur | Licence |
|---|---|---|
| [10 Impact/Shield Blocks](https://opengameart.org/content/10-impactshield-blocks) | StarNinjas | CC0 |
| [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 |
| [15 vocal male strain/hurt/pain/jump sounds](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) | qubodup | CC0 |
| [150 Combat Sound Effects](https://opengameart.org/content/150-combat-sound-effects) | untamedpixels | CC0 |
| [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | StarNinjas | CC0 |
| [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Independent.nu | CC0 |
| [50 CC0 Sci-Fi SFX](https://opengameart.org/content/50-cc0-sci-fi-sfx) | rubberduck | CC0 |
| [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 |
| [63 Digital sound effects (lasers, phasers, space etc.)](https://opengameart.org/content/63-digital-sound-effects-lasers-phasers-space-etc) | Kenney | CC0 |
| [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | rubberduck | CC0 |
| [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) | rubberduck | CC0 |
| [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | CC0 |
| [Bones 2](https://opengameart.org/content/bones-2) | AntumDeluge | CC0 |
| [Bones rattle](https://opengameart.org/content/bones-rattle) | congusbongus | CC0 |
| [Electricity Game Sound Pack](https://opengameart.org/content/electricity-game-sound-pack) | faxcorp | CC0 |
| [Explosions](https://opengameart.org/content/explosions-4) | EZduzziteh | CC0 |
| [Fantasy Weapons and Apparel SFX Library](https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library) | Vehicle | CC0 |
| [Fantozzi's Footsteps (Grass/Sand & Stone)](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | Fantozzi | CC0 |
| [Female Hurt Grunts & Groans](https://opengameart.org/content/female-hurt-grunts-groans) | Nocturnal_Vanguard | CC0 |
| [Female RPG Voice Starter Pack](https://opengameart.org/content/female-rpg-voice-starter-pack) | cicifyre | CC0 |
| [Goblins Sound Pack](https://opengameart.org/content/goblins-sound-pack) | artisticdude | CC0 |
| [Gorilla Sounds](https://opengameart.org/content/gorilla-sounds) | AntumDeluge | CC0 |
| [Interface Sounds](https://opengameart.org/content/interface-sounds) | Kenney | CC0 |
| [Jump Landing Sound](https://opengameart.org/content/jump-landing-sound) | MentalSanityOff | CC0 |
| [Metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) | Thimras | CC0 |
| [Pain sounds by EmoPreben](https://opengameart.org/content/pain-sounds-by-emopreben) | EmoPreben | CC0 |
| [Playersounds 1 - By Emopreben](https://opengameart.org/content/playersounds-1-by-emopreben) | EmoPreben | CC0 |
| [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | artisticdude | CC0 |
| [Swish - bamboo stick weapon swhoshes](https://opengameart.org/content/swish-bamboo-stick-weapon-swhoshes) | qubodup | CC0 |
| [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| [Thwack Sounds](https://opengameart.org/content/thwack-sounds) | AntumDeluge | CC0 |
| [Tiny creatures sounds](https://opengameart.org/content/tiny-creatures-sounds) | fvcalderan | CC0 |
| [Voice Clip Pack - Male Adventurer RPG](https://opengameart.org/content/voice-clip-pack-male-adventurer-rpg) | wolfwoot | CC0 |
| [Voiceover Pack: Fighter (40+ taunts)](https://opengameart.org/content/voiceover-pack-fighter-40-taunts) | Kenney | CC0 |
| [Zombie / Skeleton / Monster Voice Effects](https://opengameart.org/content/zombie-skeleton-monster-voice-effects) | ArcadeParty | CC0 |
