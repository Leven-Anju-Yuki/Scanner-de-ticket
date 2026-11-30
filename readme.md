# Scanner de tickets couture

## Dernières modifications

### Photos des créations

Chaque accordéon propose une photo de couverture : choisir une photo sur le téléphone, la prévisualiser puis « Enregistrer la photo ». Le remplacement et le retrait sont explicites ; les articles et montants restent indépendants. L’enregistrement ou le retrait met à jour la date de modification, sans changer la date de création.

L’image est réduite sur l’appareil en JPEG (au maximum 1 200 pixels et environ 165 Ko), puis stockée en plusieurs cellules de moins de 40 000 caractères dans l’onglet masqué « Photos des créations » du classeur privé. Le fichier original et ses métadonnées ne sont pas envoyés. Aucun compte externe ni droit Google Drive supplémentaire n’est demandé. Les photos sont lues uniquement après vérification de l’identité Google, lors de l’ouverture de l’accordéon. Le jeton et les photos consultées ne sont pas enregistrés dans le cache public ou le stockage local.

Une sélection de photo non enregistrée reste en mémoire : l’application bloque son rechargement automatique et avertit avant la fermeture de la page. Il faut enregistrer ou annuler la sélection avant une mise à jour. Une déconnexion efface les photos en mémoire. Une version distincte par photo protège des remplacements concurrents sur plusieurs appareils. Rejouer le même enregistrement après une réponse perdue ne crée pas une seconde photo.

La catégorie « Rangement et organisation » accueille les pochettes de rangement, boîtes et organiseurs. Elle est proposée par défaut pour les nouveaux noms correspondants. Une catégorie déjà enregistrée n’est pas écrasée automatiquement : elle reste modifiable dans l’accordéon ou dans le détail du bilan, puis enregistrable dans Sheets. La catégorie possède sa propre couleur et son détail dans le graphique, sans modifier les montants.

Les quatre dernières descriptions de modifications avaient été rédigées en anglais. Voici leur résumé en français :

- `62e77d4` : ajout du bouton pour vider complètement le formulaire et remplacer son brouillon par un formulaire vide.
- `bff9005` : retrait des aperçus de démonstration ; l’application utilise les données du vrai Google Sheets après connexion.
- `b6fb86c` : affichage du premier nouvel article après le scan d’un ticket sur téléphone.
- `bb5fb00` : ajout des tenues dans des accordéons modifiables, amélioration des graphiques, du scan et des mises à jour sur téléphone.

Les commentaires explicatifs, la documentation et les prochaines descriptions de modifications sont rédigés en français.

Application statique HTML/CSS/JavaScript compatible GitHub Pages.
Ouvrir avec Live Server (port 5501), HTTPS ou localhost pour la PWA.

## Saisie et calcul

Ajouter, supprimer, dupliquer et modifier les articles.
La largeur n'intervient jamais dans le calcul.
Sous 50 : quantité × tarif ; à partir de 50 : cm / 100 × tarif.
Chaque ligne est arrondie au centime, puis les montants affichés sont additionnés.
Un prix manuel est conservé ; modifier la quantité ou le tarif relance son calcul.

## Envoi dans le Sheets existant

### Dates de création et de modification

Valider une nouvelle fiche enregistre automatiquement sa date de création côté serveur. Ajouter des articles à une fiche existante ou enregistrer ses modifications conserve sa date de création et remplace sa dernière date de modification. Aucun champ de date n’est obligatoire pour cette opération. La date d’achat du ticket reste distincte.

Pour une saisie en retard, les champs « Date de création » et « Dernière modification » sont corrigeables dans l’accordéon, puis enregistrés avec la fiche. Ces corrections sont également possibles dans le bandeau de Feuille 1 : création en E:F et modification en G. Le suivi conserve une correction volontaire ; le prochain ajout remet automatiquement la modification à l’heure du nouvel enregistrement. Une nouvelle fiche n’a pas encore de date de modification tant qu’elle n’est pas modifiée. Les anciennes fiches sans date de création connue ne sont pas datées arbitrairement.

Le bouton Enregistrer envoie les données à « robe », onglet « Feuille 1 ».
Aucun enregistrement à chaque frappe. Le style des nouveaux blocs est repris automatiquement
du premier tableau existant, sans modifier le CSS du site ni les anciens tableaux.

| Colonne Sheets | Donnée |
|---|---|
| A | Nom |
| B | Référence, conservée en texte avec ses zéros initiaux |
| C | Largeur |
| D | Hauteur / Quantité |
| E | Tarif au m² / unité (selon le modèle actuel) |
| F | Prix (selon le modèle actuel) |
| G | Note, laissée vide |

L'écran présente le tarif avant le prix ; le POST garde son ordre historique,
et le serveur détecte les colonnes Prix et Tarif dans l'en-tête du premier tableau.
Il s'adapte si ces deux colonnes sont inversées dans le modèle.
Chaque tenue est ajoutée sous les tableaux précédents avec son nom, ses articles,
son total dans la colonne Prix et deux lignes de séparation. Les anciens tableaux et notes restent intacts.
Formatting.gs copie seulement les formats de l'en-tête, d'une ligne article et de la ligne TOTAL
du premier tableau. Les valeurs, formules et notes du modèle ne sont jamais copiées.
Les polices, couleurs, bordures et alignements restent donc ceux du classeur existant.
Les hauteurs des nouvelles lignes sont ajustées au contenu ; les largeurs des colonnes ne changent pas.
Un modèle absent ou non reconnu bloque l'écriture avec un message au lieu d'importer sans style.

Le POST contient rows, total, tenue et requestId ; JSON est transmis en text/plain.
Le serveur lit JSON.parse(e.postData.contents) et renvoie le texte « ok ».
Le client vérifie la version du serveur avant d'envoyer, puis attend une confirmation réelle.
Il suit les redirections sans cookies Google et n'utilise pas de mode no-cors opaque.

Un identifiant conservé avec la dernière saisie dans le stockage local évite de dupliquer
le même envoi après une réponse perdue. Une saisie modifiée reçoit un nouvel identifiant.
Un reçu serveur « pending » après panne demande une vérification manuelle ;
ne pas effacer le reçu pour forcer un renvoi sans vérifier les lignes déjà écrites.

## Apps Script

- Code.gs : réception, validation et écriture des données uniquement.
- Formatting.gs : mise en forme automatique par copie des formats du premier tableau existant.
- remote/ : copie du code Google récupérée par clasp.
- release/ : Code.js, Formatting.js et le manifeste réel, préparés avec npm.cmd run google:prepare.
- backups/ : versions locales sauvegardées, exclues de Git.
- Même projet et même URL de déploiement ; aucune modification des autorisations.

Connexion : google-apps-script/CONNEXION.md.
npm.cmd run google:pull sauvegarde remote/ avant récupération.
Ne jamais copier de jetons OAuth dans le code, le chat ou Git.

La version 1 précédemment utilisée attendait nom/prix au lieu de rows et renvoyait du JSON.
La réception minimale avait été publiée en version 33 le 31 octobre 2026.
La mise à jour du 11 novembre ajoute la mise en forme automatique au même déploiement.
GET et POST vide répondent en HTTP 200 avec Access-Control-Allow-Origin: *.
Le POST vide est rejeté avant toute écriture. Le premier enregistrement réel reste
à confirmer avec les données saisies par l'utilisateur.
Ne pas exécuter doPost à la main dans l'éditeur : il attend e.postData.

## Vérifications

npm.cmd test :
- calcul, seuil 50, prix manuel, total et ressources PWA ;
- serveur simulé : bonnes colonnes, références, notes, copie des formats sans copie des valeurs,
  deux lignes vides, doublons et validation avant écriture ;
- site relié au serveur simulé : corps POST, confirmation et erreurs réseau.

node tools/check-sheets-endpoint.cjs :
diagnostic HTTP réel de la version et des en-têtes CORS, puis POST volontairement vide.
Aucun article ne peut être écrit par ce diagnostic.

La copie de test du 31 octobre et son onglet Aperçu envoi du site montrent un prototype
de mise en forme désormais abandonné. Ils ne servent pas de modèle à la correction minimale.
Aucun article de test n'est envoyé à la feuille principale.

## OCR

Les dates d’achat des articles sont conservées dans la colonne technique L masquée de Feuille 1, indépendamment de la colonne Note. La note reste disponible pour le texte personnel. Les anciennes dates automatiques sont transférées avant d’être retirées des notes ; les dates du bandeau et du bilan restent distinctes et conservées. Les noms des articles sont affichés en Arial dans le classeur.

Sur téléphone comme sur PC, la préparation tente de lire les pixels du fichier avec leur orientation, de repérer la zone de papier et d’écarter le fond avec une marge. Si le papier n’est pas clairement détecté, l’image entière est conservée. Les longs tickets ne sont plus systématiquement ramenés à 3 200 pixels de haut : la limite est de 6 000 pixels et environ 8 millions de pixels au total. Plusieurs modes de lecture sont comparés selon les champs réellement reconnus ; un texte brouillé comportant beaucoup de faux articles n’est plus avantagé par leur seul nombre. Aucune valeur numérique n’est inventée pour compléter un champ manquant. La qualité sur un téléphone réel reste à vérifier avec le fichier exact concerné.

### Aide à la correction des noms

Les espaces oubliés ou ajoutés au milieu d’un mot et certaines lettres mal lues donnent lieu à une proposition séparée. Le bouton « Utiliser ce nom uniquement » modifie uniquement la cellule du nom, après validation. Une correction manuelle plus récente est conservée. Les références, dimensions, quantités, tarifs, prix payés et dates ne sont pas modifiés par cette aide. Le total n’est pas recalculé par ce bouton.

Le dictionnaire contient du vocabulaire couture, notamment des libellés consultés dans les rubriques [Burlington](https://www.tissusdesursules.fr/662-burlington) et [Polaire](https://www.tissusdesursules.fr/712-polaire) de Tissus des Ursules. Ce n’est pas une recherche en direct dans tout le catalogue ni une identification garantie par référence. Aucun prix du site n’est importé. Le texte du ticket reste disponible pour vérification et l’envoi vers Sheets reste explicite.

Pour les rubans, dentelles, guipures et dépassants, une largeur du libellé comme 10MM ou 38MM est convertie en 1 ou 3,8 cm. Les lectures HH et KK à cet emplacement sont acceptées uniquement dans ce contexte et signalées comme incertaines. La longueur coupée reste celle de la ligne de vente : 4,00m devient 400 cm, indépendamment d’une largeur de 38 mm. Le prix réellement payé n’est jamais ajusté pour faire correspondre une somme au total du ticket ; un écart est signalé avec les deux montants.

Après un import, le serveur force l’écriture et relit les données avant de confirmer leur présence. Un reçu « stored » distingue les articles enregistrés d’une finition (style ou suivi) non confirmée. Une nouvelle tentative avec le même identifiant retourne cette confirmation partielle sans dupliquer les articles. Une panne avant confirmation de l’écriture reste une erreur à vérifier. La présentation du bilan n’est plus réappliquée entièrement à chaque ticket.

Choisir une photo JPG/PNG du ticket, nette, droite et éclairée, de 20 Mo maximum.
Le moteur Tesseract français lit la photo dans le navigateur. Son moteur et son modèle
sont téléchargés ; la photo n'est pas envoyée à Google, Gemini ou un serveur OCR.
L'aperçu et la progression restent visibles. Le worker est fermé après chaque lecture.

Le parseur propose plusieurs articles : nom, référence explicite, laize/largeur,
longueur convertie en cm, quantité, tarif et prix payé quand ils sont identifiables.
Il reconnaît notamment les lignes « 1,50 m x 5,99 8,99 », « 5 x 2,00 10,00 »,
les libellés Article, Réf., Laize, Longueur, Qté et PU, et certains codes devant le nom.
Les lignes de total, TVA ou paiement ne deviennent pas des articles.
Une mesure sans libellé n'est pas arbitrairement affectée à la largeur ou à la longueur.
Les valeurs absentes ou contradictoires restent vides ; remises et écarts sont signalés.
Les formats de tickets non reconnus peuvent nécessiter une saisie manuelle.

Les propositions sont ajoutées sans écraser la saisie existante.
Le prix payé lu sur le ticket reste prioritaire ; s'il manque, sa cellule reste vide.
Modifier ensuite quantité ou tarif relance le calcul habituel du site.
Attention aux longueurs inférieures à 50 cm et aux quantités de 50 ou plus : la règle
historique du site ne peut pas les distinguer ; un avertissement le rappelle.

Corriger les cellules, consulter « Voir le texte lu et les points à vérifier », puis cocher
« J’ai vérifié les articles et les montants avec le ticket » avant Enregistrer.
Le scan n'envoie rien dans Sheets : le bouton reste l'unique déclencheur d'enregistrement.
Aucune clé Gemini n'est utilisée et aucun changement Apps Script n'est nécessaire pour ce scan.

Tests ajoutés : parser.cjs (formats, plusieurs articles, champs absents, remises),
ocr.cjs (import, prix conservés, correction, vérification obligatoire, erreurs et aucun envoi).
`npm.cmd run test:ocr-image` exécute le vrai moteur sur tests/fixtures/ticket-demo.png
(ticket fictif lisible, modèle français conservé dans .ocr-cache/, exclu de Git).
Ce test réussit avec les deux articles, leurs références et leurs prix ; il ne garantit
pas la lecture de toutes les photos ou de toutes les présentations de magasins.
Le test navigateur du sélecteur de fichiers reste limité par l'automatisation Chrome.

OCR et enregistrement nécessitent Internet.
Fermer toutes les fenêtres de la PWA puis rouvrir après une mise à jour (cache v5).
