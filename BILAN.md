# Bilan couture

## L’application est l’interface principale

Trois vues partagent la même connexion Google : **Mes tenues** (`#tenues`, accueil), **Scanner un ticket** (`#scanner`) et **Mon bilan** (`#bilan`). Sheets conserve les données. La collection et les graphiques se consultent en portrait sur téléphone ; le scanner conserve son aide au passage en paysage. Les icônes d’installation et d’interface restent les fichiers favicon pref et pref 2 existants.

Chaque tenue s’ouvre dans un accordéon. Les articles, références, mesures, tarifs, prix payés, notes, catégorie et date d’achat sont modifiables. **Enregistrer les modifications** met à jour la fiche existante dans Sheets après confirmation du serveur. La saisie seule reste un brouillon local. Les mesures modifiées avec une unité explicite sont converties en centimètres. Les références restent du texte pour conserver leurs zéros initiaux.

L’action privée `editOutfit` contrôle l’identité Google, la version des cellules et celle des métadonnées avant toute écriture. Les cellules contenant une formule sont protégées. Les cellules inchangées, notes natives et commentaires ne sont pas réécrits. Les nouveaux articles s’insèrent avant le total ; les lignes existantes ne sont ni supprimées ni réordonnées. Le premier envoi reste inchangé et la dernière modification est remplacée. Une requête rejouée garde le même identifiant et ne duplique pas les articles. Une écriture interrompue nécessite une actualisation avant une nouvelle tentative.

Les graphiques du site utilisent des légendes lisibles, une répartition interactive, des barres de comparaison et une courbe cumulée consultable par curseur. Cliquer une création ouvre son accordéon. Les dates manquantes ne sont pas inventées. La copie hors connexion et les brouillons sont effacés à la déconnexion ; le jeton Google reste uniquement en mémoire. Le service worker attend la fin d’un enregistrement et sauvegarde les brouillons avant de recharger l’application.

Tests supplémentaires : `tests/edit-outfit.cjs` et `tests/library.cjs`, avec tableur simulé. Aucun article fictif n’est envoyé au vrai classeur pour ces tests.

Le bilan lit les noms et les totaux calculés par la formule de l’onglet **Bilan couture**, à partir de A8:B. Il ne modifie ni cette formule ni les tableaux de **Feuille 1**.

## Corrections enregistrées dans Sheets

Les catégories, types de matériel et dates d’achat se modifient dans le tableau de l’application. Chaque ligne possède un bouton **Enregistrer dans Sheets** : modifier un champ crée d’abord un brouillon, sans envoi automatique. Une réponse confirmée du serveur est nécessaire pour annoncer le succès. La copie hors connexion est alors mise à jour.

Au premier enregistrement réel, le script crée un onglet **Infos bilan couture**, avec les colonnes Identifiant, Création, Catégorie, Type de matériel, Date d’achat, Modifié le et Version. Aucun projet fictif n’est ajouté au classeur pour tester cette fonction. Les essais d’écriture utilisent un classeur simulé.

Les lectures et corrections utilisent le même compte Google autorisé que l’historique. Aucun jeton n’est conservé dans le cache ou le stockage local. Les actions `bilan` et `bilanUpdate` restent séparées du traitement des articles. L’écriture vérifie l’identité, les champs, la création courante et sa version, puis prend un verrou. Un conflit entre appareils nécessite une actualisation. Réessayer la même correction ne crée pas une seconde ligne.

Les informations suivent le nom normalisé et son occurrence dans le bilan, plutôt que le numéro de ligne. Un renommage crée une nouvelle identité ; les anciennes informations restent dans l’onglet dédié et ne sont jamais supprimées automatiquement. Des créations portant exactement le même nom doivent conserver leur ordre relatif.

Une date s’applique au coût total d’une création. Pour plusieurs tickets de dates différentes dans une même création, ne pas affecter une date unique en prétendant obtenir une ventilation exacte. Le détail par ticket n’est pas encore stocké dans ce bilan. La courbe conserve pour l’instant l’ordre du bilan.

Le scanner propose désormais la date complète lue sur le ticket dans chaque ligne d’article. Elle reste corrigeable avant l’envoi et est conservée dans le brouillon. À l’enregistrement, la colonne Note de Feuille 1 reçoit « Date d’achat : JJ/MM/AAAA ». Une fusion conserve les notes et les différentes dates ; si une partie des achats n’est pas datée, ce manque est indiqué. Le bilan reprend automatiquement la date lorsque tous les articles de la création ont une seule date identique. Une date choisie explicitement dans le bilan reste prioritaire. Aucun ancien tableau n’est daté arbitrairement.

## Informations dans chaque tableau et horodatage

Les dates automatiques d’achat ne sont plus inscrites dans la colonne Note : elles sont conservées par article en colonne L masquée. Une fusion conserve les dates multiples et l’indication d’un achat partiellement non daté dans ce stockage, en gardant les notes personnelles inchangées. Les mentions plus anciennes de dates dans Note ci-dessous décrivent le format historique encore lisible pour migration. Les noms des articles utilisent désormais Arial 11 ; les titres décoratifs restent distincts.

Les dates de création et de dernière modification sont automatiques à la validation. Elles sont aussi corrigeables volontairement dans les accordéons (champs de date et heure), dans le bandeau de Feuille 1 (E:F pour la création, G pour la modification) ou dans les informations (H et F). Une correction explicite de date prime sur l’horodatage de cette opération ; une modification suivante remet automatiquement la dernière modification à l’heure courante et conserve la création corrigée. La date d’achat du ticket demeure séparée. Les corrections depuis l’application vérifient la version des deux dates pour ne pas écraser une correction faite sur un autre appareil.

Dans **Feuille 1**, une seule ligne compacte de 28 pixels, juste sous le total, affiche la catégorie, la date d’achat, le premier envoi et la dernière modification. Elle reste dans les sept colonnes du tableau : A:B pour la catégorie, C:D pour l’achat, E:F pour le premier envoi et G pour la dernière modification. Un fond très légèrement rosé et une police de taille 10 rendent ces informations discrètes. La catégorie et l’achat se modifient sur ce bandeau. Les colonnes H à K sont masquées et gardent les valeurs techniques pour le suivi et les formules du bilan. Si la ligne sous le total est occupée, elle est décalée plutôt qu’écrasée. Les articles, totaux, notes et horodatages sont préservés.

Le titre, les articles, le total et ce bandeau sont réunis dans un même cadre rose. Le total et le bandeau partagent un fond lavande pour rendre leur appartenance explicite ; le bord inférieur ferme la fiche sous les dates. Une ligne blanche de 18 pixels sépare chaque fiche de la suivante. Les titres utilisent Lily Script One, les noms et notes Dancing Script, et les chiffres Segoe UI. Les lignes d’articles alternent blanc et lavande très clair. `Design.gs` conserve cette présentation lors des envois et modifications. Le bilan et les informations utilisent la même palette ; les clés et versions techniques sont masquées dans les informations, sans être supprimées.

Le premier envoi est fixé côté serveur pour une nouvelle fiche. Il est conservé lors des modifications. La dernière modification est remplacée à chaque changement ; elle ne constitue pas une liste d’historique. Un envoi rejoué avec le même requestId ne touche à aucune date. Une fusion où toutes les lignes sont ignorées ne change pas l’horodatage. Les anciennes fiches dont la date d’envoi n’avait pas été enregistrée gardent cette date vide. L’ajout des informations dans ces anciennes fiches est une modification réelle, datée lors de la migration.

La colonne H de **Infos bilan couture** conserve le premier envoi en ISO ; la colonne F conserve la dernière modification. Le bilan les affiche en E et F à partir des dates natives J/K de Feuille 1, dans le fuseau Europe/Paris.

Le projet Web est autonome. Un petit projet distinct, lié à ce classeur, contient le même `Tracking.gs` et un `onEdit(e)` simple pour synchroniser les modifications manuelles de Feuille 1 et des informations. Son seul droit est `spreadsheets.currentonly` : aucun appel externe, aucun déclencheur installé ni nouvelle permission du projet Web. `node tools/google-tracking-prepare.cjs` prépare ce projet depuis les mêmes sources ; sa configuration locale est ignorée par Git.

Cinq graphiques natifs sont présents dans **Bilan couture**, à partir de la ligne 30 : répartition des dépenses, cinq créations les plus coûteuses, comparaison avec moyenne, cumul dans l’ordre du bilan et matériel. Leurs sources sont des formules dans l’onglet masqué **Données graphiques couture**. Les titres du matériel et les catégories indéterminées restent explicites. Les graphiques sont déplacés automatiquement sous les créations quand de nouvelles fiches agrandissent le bilan. Seuls les graphiques de cette fonctionnalité, IDs 777300 à 777304, sont déplacés.

Les catégories déduites de mots explicites du nom sont des propositions. Les autres restent À classer. Les propositions ne sont écrites qu’après le clic d’enregistrement. Le type de matériel reste Inconnu tant qu’il n’est pas renseigné. Les prix et les totaux restent calculés par les formules sources : cette interface ne les remplace pas.

## Validation et déploiement

- `npm test` : scanner, calculs, enregistrements, OAuth, historique, PWA, bilan, export XLSX, corrections et conflits.
- `node tools/preview-bilan.cjs` : ancienne adresse locale redirigée vers le site publié. Aucune donnée de démonstration ni API simulée dans cette entrée. Les fiches réelles sont chargées depuis Sheets après connexion Google sur GitHub Pages. Les projets de test restent exclus de l’affichage et des indicateurs, sans option pour les afficher.
- `npm run google:pull` : comparer le code distant avant publication.
- `npm run google:prepare` : préparer Code, Formatting, History, HistoryCore, Bilan, BilanInfo et BilanCore en préservant le manifeste distant.
- Publier les fichiers préparés avec clasp puis actualiser le déploiement existant, en conservant son identifiant et ses permissions.
- Publier le site sur la branche main ; GitHub Pages assure sa diffusion.
- Vérifier le diagnostic public `bilan: metadata-v1`, puis ouvrir le bilan sur le site avec la connexion Google.

Les fichiers du bilan font partie du précache PWA. Les réponses Google et les POST ne passent jamais dans ce cache. Seule la dernière lecture confirmée est conservée localement pour consultation hors connexion ; la déconnexion efface cette copie et les brouillons locaux, sans supprimer les informations enregistrées dans Google Sheets.
