# PFE UHPC - version retravaillee

Cette version est une copie locale modernisee du projet statique initial. Le dossier original `C:\Users\proto\Desktop\pfe-uhcp` n'est pas modifie, et le fichier source historique est conserve dans `src/legacy/index-original.html`.

## Installation

```bash
npm install
npm run dev
npm run build
```

Le serveur de developpement Vite ouvre l'application sur une URL locale du type `http://127.0.0.1:5173/`.

## Organisation

- `src/data/baseDataset.ts` contient les donnees extraites automatiquement depuis l'ancien `index.html`.
- `src/data/materials.ts` definit la base de materiaux avancee et les familles de formulation.
- `src/models/predictionEngine.ts` conserve les modeles K-PPV, XGBoost et Foret aleatoire de reference.
- `src/models/adaptiveDataset.ts` fusionne la base initiale avec les essais utilisateur actifs.
- `src/models/inverseFormulationEngine.ts` genere les propositions de formulation inverse.
- `src/storage/` gere la persistance locale, l'export JSON, l'import JSON et les exports CSV.
- `src/ui/` contient les composants React de l'interface.

## Moteur adaptatif

Les modeles XGBoost et Foret aleatoire embarques ne sont pas reentraines dans le navigateur. Les nouvelles donnees utilisateur influencent surtout le moteur adaptatif local, base sur un KNN pondere et normalise par les plages observees dans le dataset.

Les points experimentaux ajoutes par l'utilisateur sont sauvegardes en `localStorage`. Les points actifs sont fusionnes avec les 237 formulations initiales et peuvent modifier les prochaines predictions adaptatives.

## Materiaux

La base de materiaux permet de creer des sous-types, par exemple plusieurs ciments, fibres ou additions. Les sous-types sont pris en compte dans les masses et volumes. Pour les modeles initiaux, ils sont agreges dans les grandes familles disponibles dans les variables historiques.

## Export / import

L'interface permet :

- export JSON de la base utilisateur ;
- import JSON d'une base utilisateur ;
- export CSV des formulations ;
- export CSV des materiaux ;
- reinitialisation locale avec confirmation forte.

## Limites scientifiques

L'outil aide a explorer des formulations, mais ne remplace pas un programme experimental. Toute formulation inverse doit etre verifiee en laboratoire. Les materiaux jamais testes localement ne peuvent pas etre connus scientifiquement par les modeles historiques.

## Securite du depot

Aucun `git push` n'est necessaire pour utiliser cette version. Le depot distant GitHub existant n'est pas modifie par cette transformation locale.
