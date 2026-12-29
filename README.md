# Maisonnée

La vie de la maison sur un écran : ce qu'on mange ce soir, et qui fait quoi aujourd'hui.

## Lancer

Ouvrir `index.html` dans un navigateur. Il n'y a rien à installer.

Tout est enregistré dans le navigateur (`localStorage`). Rien n'est partagé entre appareils, et vider les données du site efface la maison.

## Règles

- **Tours** : quand une tâche est faite, elle passe à la personne suivante. Si quelqu'un d'autre dépanne, la personne prévue garde son tour pour la fois d'après.
- **Retards** : une tâche en retard reste affichée, puis reprend son jour habituel. Les fois manquées ne s'accumulent pas.
- **Repas** : l'app propose 8 plats, classés selon ce qu'il y a à la maison (2 points de moins par ingrédient indispensable manquant), les plats marqués « souvent », les repas des 60 derniers jours et les votes passés, avec un peu de hasard. Un plat mangé dans les 7 derniers jours n'est proposé que si le choix manque. Tout le monde vote sur les mêmes plats, sans voir les votes des autres. Le plus de oui gagne ; à égalité, c'est le plat le mieux classé.
- **Frigo** : la liste est gardée d'un soir à l'autre. Les viandes, poissons et légumes d'un repas passé en sont retirés, avec un message pour les remettre s'il en reste. Les quantités ne sont pas suivies.

## Fichiers

- `logic.js` : les dates, les tours et les votes, sans lien avec la page
- `dishes.js` : les plats et les tâches proposés au départ
- `app.js` : les écrans, les formulaires et la sauvegarde
- `vote.js` : le choix du repas
- `tests.html` : à ouvrir dans un navigateur pour lancer les tests

## Pas dans la V1

Le partage entre téléphones, les rappels et le carnet d'entretien.
