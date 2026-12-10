export const FR_GROUP_TITLES: Record<string, string> = {
	Prompt: "Instruction",
	"Startup & Updates": "Démarrage et mises à jour",
	Git: "Git",
	Theme: "Thème",
	Composer: "Zone de rédaction",
	"Status Line": "Ligne d’état",
	Images: "Images",
	Display: "Affichage",
	Input: "Saisie",
	"Magic Keywords": "Mots-clés magiques",
	Notifications: "Notifications",
	Power: "Alimentation",
	Prewalk: "Prewalk",
	Services: "Services",
	Vision: "Vision",
	Thinking: "Raisonnement",
	Sampling: "Échantillonnage",
	"Retry & Fallback": "Nouvelles tentatives et solutions de repli",
	Fireworks: "Fireworks",
	"Tiny Model": "Petit modèle",
	Agent: "Agent",
	Protocol: "Protocole",
	Timeouts: "Délais d’attente",
	Privacy: "Confidentialité",
	Advisor: "Conseiller",
	General: "Général",
	Chat: "Discussion",
	Compaction: "Compression du contexte",
	Experimental: "Expérimental",
	Sharpshooter: "Sharpshooter",
	"Auto-Learn": "Apprentissage automatique",
	Mnemopi: "Mnemopi",
	Hindsight: "Hindsight",
	"Rules (TTSR)": "Règles (TTSR)",
	Editing: "Modification",
	"Output Limits": "Limites de sortie",
	Reading: "Lecture",
	"Read Summaries": "Résumés de lecture",
	Approvals: "Approbations",
	"Available Tools": "Outils disponibles",
	Todos: "Tâches à faire",
	"Grep & Browser": "Grep et navigateur",
	Computer: "Ordinateur",
	Execution: "Exécution",
	GitHub: "GitHub",
	"Discovery & MCP": "Découverte et MCP",
	"Binary Ninja": "Binary Ninja",
	Developer: "Développeur",
	LSP: "LSP",
	Bash: "Bash",
	"Eval & Runtimes": "Évaluation et environnements d’exécution",
	Isolation: "Isolation",
	Subagents: "Sous-agents",
	Modes: "Modes",
	Skills: "Compétences",
	"Commands & Skills": "Commandes et compétences",
	Extensions: "Extensions",
	"IDA Pro": "IDA Pro",
	Speech: "Voix",
	Collab: "Collaboration",
	Stream: "Diffusion en continu",
	"Power (macOS)": "Alimentation (macOS)",
	Disassembler: "Désassembleur",
	Find: "Rechercher",
	Ghidra: "Ghidra",
};

export const FR_SETTINGS: Record<string, { label?: string; description?: string }> = {
	"auth.broker.url": {
		label: "URL du courtier d’authentification",
	},
	"auth.broker.token": {
		label: "Jeton du courtier d’authentification",
	},
	"auth.accountPolicies": {
		label: "Politiques des comptes",
	},
	enabledModels: {
		label: "Modèles activés",
	},
	enabledProviders: {
		label: "Fournisseurs activés",
	},
	disabledProviders: {
		label: "Fournisseurs désactivés",
	},
	modelRoleStorage: {
		label: "Stockage des rôles de modèle",
		description: "Emplacement de stockage des attributions de rôles dans le sélecteur de modèles",
	},
	modelRoles: {
		label: "Rôles des modèles",
	},
	modelPresets: {
		label: "Préréglages des modèles",
	},
	modelTags: {
		label: "Étiquettes des modèles",
	},
	modelProviderOrder: {
		label: "Ordre des fournisseurs de modèles",
	},
	cycleOrder: {
		label: "Ordre de défilement",
	},
	setupVersion: {
		label: "Version de la configuration",
	},
	autoResume: {
		label: "Reprise automatique",
		description: "Reprendre automatiquement la session la plus récente dans le dossier actuel",
	},
	"git.enabled": {
		label: "Activer l’intégration Git",
		description:
			"Afficher la branche Git, l’état et les informations sur les demandes de fusion dans l’interface en mode texte, et suivre les métadonnées du dépôt.",
	},
	"theme.dark": {
		label: "Thème sombre",
		description: "Thème pour les terminaux à fond sombre",
	},
	"theme.light": {
		label: "Thème clair",
		description: "Thème pour les terminaux à fond clair",
	},
	symbolPreset: {
		label: "Jeu de symboles",
		description: "Jeu de glyphes pour les icônes et les symboles (Unicode, Nerd Font ou ASCII)",
	},
	colorBlindMode: {
		label: "Mode daltonien",
		description: "Utiliser le bleu plutôt que le vert pour les ajouts dans les différences",
	},
	"composer.providerIcon": {
		label: "Icône du fournisseur",
		description: "Affiche l’icône du fournisseur avant le nom du modèle dans la barre de saisie native.",
	},
	"composer.shape": {
		label: "Forme de la zone de rédaction",
		description: "Apparence de la zone de saisie et de la barre d’état",
	},
	"composer.tokenRate": {
		label: "Vitesse de génération des jetons",
		description:
			"Afficher la vitesse actuelle de génération des jetons (jetons/seconde) : sur la ligne d’exécution à côté du nom de la session ou dans la barre principale de la zone de rédaction, juste après le niveau de raisonnement ; la dernière valeur est conservée entre les tours. L’estimation repose sur les modifications reçues en continu et est ajustée selon le nombre de jetons de sortie facturés par le fournisseur à la fin de chaque message.",
	},
	"statusLine.preset": {
		label: "Préréglage de la barre d’état",
		description: "Configuration prédéfinie de la barre d’état",
	},
	"statusLine.separator": {
		label: "Séparateur de la barre d’état",
		description: "Style du séparateur entre les segments",
	},
	"statusLine.contextLine": {
		label: "Ligne d’affichage du contexte",
		description:
			"Façon dont la ligne entre les segments de gauche et de droite indique l’utilisation du contexte (uniquement pour la zone de rédaction avec cadre)",
	},
	"statusLine.sessionAccent": {
		label: "Couleur d’accentuation de la session",
		description:
			"Utiliser la couleur du nom de la session pour le cadre de la zone de rédaction et les espaces vides de la barre d’état",
	},
	"statusLine.transparent": {
		label: "Barre d’état transparente",
		description:
			"Utiliser le fond par défaut du terminal pour la barre d’état plutôt que le `statusLineBg` du thème. Les éléments Powerline aux extrémités sont masqués, car ils nécessitent un fond contrasté pour assurer la transition vers le fond du terminal.",
	},
	"statusLine.compactThinkingLevel": {
		label: "Niveau de raisonnement compact",
		description:
			"Afficher le niveau de raisonnement sous forme d’icône à côté du nom du modèle plutôt que sous forme de suffixe distinct ` - <level>` ; dans la zone de rédaction Tern, l’afficher sous forme d’icône sur l’étiquette du modèle plutôt que sur une étiquette distincte (cliquer sur l’icône pour changer de niveau).",
	},
	"statusLine.showHookStatus": {
		label: "Afficher l’état des hooks",
		description: "Afficher les messages d’état des hooks sous la barre d’état",
	},
	"statusLine.leftSegments": {
		label: "Segments gauches de la barre d’état",
	},
	"statusLine.rightSegments": {
		label: "Segments droits de la barre d’état",
	},
	"statusLine.segmentOptions": {
		label: "Options des segments de la barre d’état",
	},
	"terminal.showImages": {
		label: "Afficher les images intégrées",
		description: "Afficher les images directement dans le terminal",
	},
	"images.noAutoResize": {
		label: "Conserver la taille d’origine des images",
		description:
			"Ne pas réduire à 1568 px les images jointes ou référencées par @file. Le fournisseur peut refuser les grandes images. La limite s’applique toujours aux images de before_agent_start et des messages personnalisés. Les hooks de contexte ne réduisent pas les images ; les WebP incompatibles sont réencodées à leur taille d’origine.",
	},
	"images.blockImages": {
		label: "Bloquer les images",
		description: "Ne pas envoyer d’images aux fournisseurs de LLM",
	},
	"tui.maxInlineImageColumns": {
		label: "Largeur maximale des images intégrées (colonnes)",
	},
	"tui.maxInlineImageRows": {
		label: "Hauteur maximale des images intégrées (lignes)",
	},
	"tui.maxInlineImages": {
		label: "Nombre maximal d’images intégrées",
	},
	"tui.resizeScrollback": {
		label: "Actualisation du tampon de défilement",
		description:
			"Façon dont les lignes d’historique conservées dans le tampon de défilement sont actualisées après le redimensionnement du terminal",
	},
	"terminal.showProgress": {
		label: "Indicateur de progression du terminal",
		description:
			"Envoyer un indicateur de progression indéterminée OSC 9;4 lorsque l’agent travaille ou effectue la maintenance du contexte (toujours activé dans Tern)",
	},
	"terminal.programStatus": {
		label: "État du programme (OSC 7501)",
		description:
			"Envoyer l’état de l’agent via OSC 7501 : au travail, en attente de votre intervention, terminé ou terminé avec une erreur ; utilisé pour les indicateurs des onglets du terminal et les messages entrants destinés à l’agent",
	},
	"tui.codeFrame": {
		label: "Encadrer les blocs de code",
		description: "Délimite les blocs de code dans le terminal avec des lignes plutôt que des balises Markdown.",
	},
	"tui.textSizing": {
		label: "Grands titres (Kitty)",
		description:
			"Afficher les titres Markdown H1 à une échelle de 2x à l’aide du protocole de redimensionnement du texte OSC 66 de Kitty. Fonctionne uniquement dans le terminal Kitty ; ignoré ailleurs. Désactivé par défaut.",
	},
	"tui.renderMermaid": {
		label: "Afficher les diagrammes Mermaid",
		description: "Convertir les blocs de code Mermaid en diagrammes ASCII",
	},
	"tui.renderSvg": {
		label: "Afficher les images SVG",
		description:
			"Suggérer à l’agent de créer des diagrammes et des graphiques au format SVG, puis les afficher sous forme d’images dans les terminaux prenant en charge les graphismes",
	},
	"tui.autoGraph": {
		label: "Graphiques automatiques à partir des tableaux",
		description:
			"Tracer des graphiques aux couleurs de votre thème sous les tableaux numériques des réponses de l’agent (dans les terminaux prenant en charge les graphismes)",
	},
	"tui.reactions": {
		label: "Réactions de l’agent",
		description: "Permettre à l’agent de réagir à vos messages avec des émojis dans sa bulle",
	},
	"tui.codexResetFireworks": {
		label: "Feu d’artifice lors des réinitialisations Codex",
		description:
			"Signaler les réinitialisations hebdomadaires imprévues de l’utilisation de Codex et les nouvelles réinitialisations cumulées par un feu d’artifice dans le tiers supérieur de l’écran ; le feu d’artifice reste affiché jusqu’à ce que vous appuyiez sur ⎋",
	},
	"tui.titleState": {
		label: "État d’activité dans le titre du terminal",
		description:
			"Afficher l’état de l’agent dans le séparateur du titre du terminal : indicateur animé lorsqu’il travaille (':' fixe sous WSL), '>' lorsque c’est à votre tour, '!' lorsque l’agent attend votre intervention",
	},
	"tui.titleSpinner": {
		label: "Indicateur animé dans le titre du terminal",
		description:
			"Jeu de caractères pour l’indicateur d’activité dans le titre du terminal : animation en braille, lune croissante, cercle de points simple ou ligne en caractères ASCII",
	},
	"tui.hyperlinks": {
		label: "Liens hypertextes dans le terminal",
		description:
			"Présenter les chemins et les URL sous forme de liens hypertextes OSC 8 ouvrables d’un clic dans le terminal (auto : détecter automatiquement la prise en charge ; off : jamais ; always : toujours)",
	},
	"tui.mouse": {
		label: "Activation par clic",
		description:
			"Intercepter les clics de souris dans la session principale pour activer les cartes des sous-agents en cours d’exécution et les lignes de l’affichage tête haute au clic, et mettre les cibles en surbrillance au survol. Lorsque cette option est activée, sélectionner le texte avec ⇧+glisser et faire défiler avec ⇧+molette",
	},
	"tui.tight": {
		label: "Disposition compacte",
		description: "Supprimer la marge horizontale d’un caractère à gauche et à droite de la sortie du terminal",
	},
	"display.shimmer": {
		label: "Effet de scintillement",
		description: "Style d’animation des messages d’activité et de chargement",
	},
	"display.pinnedAgents": {
		label: "Cartes des sous-agents",
		description:
			"Afficher une carte à l’endroit où le sous-agent a démarré dans la conversation, même après sa fin. Désactivé : masquer la carte ; Réduit : afficher un résumé ; Complet : afficher aussi la progression.",
	},
	"display.subagentLivePreview": {
		label: "Aperçu des sous-agents",
		description: "Afficher l’appel d’outil en cours (ou le plus récent) de chaque sous-agent épinglé sous sa ligne",
	},
	"display.smoothStreaming": {
		label: "Diffusion fluide",
		description:
			"Afficher de manière fluide le texte de l’assistant et le flux d’entrée des outils dès l’arrivée des fragments de données",
	},
	"display.hideToolActivity": {
		label: "Masquer l’activité des outils",
		description: "Masquer dans l’historique les appels d’outils lancés par le modèle et leurs résultats",
	},
	"display.showTokenUsage": {
		label: "Afficher l’utilisation des jetons",
		description: "Afficher l’utilisation des jetons par tour dans les messages de l’assistant",
	},
	"display.showTurnTime": {
		label: "Afficher la durée du tour",
		description:
			"Afficher le temps total entre l’instruction et la restitution de la main (y compris les appels d’outils) sur la ligne d’utilisation du message de l’assistant",
	},
	"display.cacheMissMarker": {
		label: "Marqueur d’échec du cache",
		description:
			"Afficher un séparateur après un tour de l’assistant lorsque la requête n’a pas trouvé de correspondance dans le cache des instructions",
	},
	"display.collapseCompacted": {
		label: "Réduire l’historique du contexte compacté",
		description:
			"Réduire l’historique antérieur au compactage derrière le séparateur de résumé dans la transcription actuelle ; désactiver pour l’afficher intégralement avec un séparateur à chaque compactage du contexte",
	},
	showHardwareCursor: {
		label: "Afficher le curseur matériel",
		description: "Afficher le curseur du terminal pour prendre en charge l’IME",
	},
	"tui.imeSafeCursor": {
		label: "Disposition de la saisie compatible avec l’IME",
		description:
			"Placer la bordure inférieure de la zone de saisie sur une ligne distincte pour que le texte en cours de composition avec l’IME de macOS ne la décale pas",
	},
	steeringMode: {
		label: "Mode de pilotage de la file d’attente",
		description: "Traitement des messages en attente pendant que l’agent travaille",
	},
	followUpMode: {
		label: "Mode des messages de suivi",
		description: "Traitement des messages de suivi à la fin d’un tour",
	},
	interruptMode: {
		label: "Mode d’interruption",
		description: "Moment où les messages de pilotage interrompent l’exécution des outils",
	},
	"tui.vimMode": {
		label: "Mode d’édition Vim",
		description:
			"Édition modale de la saisie. ⎋ quitte le mode insertion ; le mode normal propose hjkl, 0, $, ^, w, b, e, gg, G, les compteurs, x/D/C, dd/yy, p et u ; les opérateurs acceptent des déplacements ou des objets textuels (diw, ca(, dap) ; v/V démarre une sélection visuelle, y copie, d supprime",
	},
	"tui.vimModeDisplay": {
		label: "Indicateur du mode Vim",
		description: "Affichage du mode Vim actuel dans la barre d’état",
	},
	"tui.vimShowCommand": {
		label: "Afficher la commande Vim en cours de saisie",
		description:
			"Afficher la commande en cours de saisie dans la barre d’état, même lorsque l’indicateur de mode est masqué",
	},
	"tui.vimYankToClipboard": {
		label: "Copier depuis Vim vers le presse-papiers système",
		description:
			'Chaque opération de copie Vim copie le texte dans le presse-papiers système. Si cette option est désactivée, seules "+y et "*y le font',
	},
	"tui.vimStartMode": {
		label: "Mode Vim initial",
		description:
			"Mode de saisie au démarrage, après l’envoi d’un message et dans les champs de texte des boîtes de dialogue",
	},
	"loop.mode": {
		label: "Mode de boucle",
		description: "Comportement entre les itérations de /loop avant de renvoyer l’invite",
	},
	"loop.conditionTimeoutMs": {
		label: "Délai d’attente de la condition de boucle (ms)",
		description:
			"Durée maximale d’attente de la commande conditionnelle `/loop --while` / `--until`, au-delà de laquelle une erreur est considérée comme survenue et la boucle s’arrête. Définir sur 0 pour attendre indéfiniment",
	},
	"composer.recallClearedDrafts": {
		label: "Rappeler les brouillons effacés",
		description:
			"Conserver les brouillons effacés avec Ctrl+C dans l’historique local ↑/↓ jusqu’à la fermeture ; la désactivation s’applique aux effacements ultérieurs",
	},
	doubleEscapeAction: {
		label: "Action après deux pressions sur Échap",
		description:
			"Action à effectuer après deux pressions sur ⎋ dans un éditeur vide : ouvrir le sélecteur de retour dans l’historique, l’arborescence des sessions ou ne rien faire",
	},
	"input.bareExitOnEmptySession": {
		label: "Commandes de sortie dans une session vide",
		description:
			"Si seul `exit`, `quit` ou `q` est envoyé avant le premier message (sans distinction de casse), quitter sans appeler le modèle",
	},
	"input.bareSlashCommands": {
		label: "Commandes sans barre oblique",
		description:
			"Envoyer un nom de commande sans `/` initial (par exemple `model`, `compact`) exécute la commande correspondante ; si la session contient déjà des messages, appuyer deux fois sur Entrée pour confirmer",
	},
	treeFilterMode: {
		label: "Filtre de l’arborescence des sessions",
		description: "Mode de filtrage par défaut à l’ouverture de l’arborescence des sessions",
	},
	autocompleteMaxVisible: {
		label: "Nombre de suggestions de saisie semi-automatique",
		description: "Nombre maximal d’éléments affichés dans la liste de saisie semi-automatique (3–20)",
	},
	"spelling.typoDetection": {
		label: "Détection des fautes de frappe (macOS)",
		description: "Signaler les mots mal orthographiés dans la saisie à l’aide du dictionnaire macOS actif",
	},
	"spelling.autocomplete": {
		label: "Complétion des mots",
		description:
			"Afficher les suggestions de complétion des mots directement dans la ligne : ⇥ insère la suggestion suivie d’une espace, → l’insère sans espace",
	},
	"composer.predictions": {
		label: "Prédictions de l’éditeur",
		description:
			"À la fin d’un tour, demander au modèle actif de prédire votre prochain message et l’afficher en texte grisé dans l’éditeur vide ; ⇥ ou → l’insère sans l’envoyer. Coût supplémentaire : après chaque tour terminé, une requête facturée supplémentaire portant sur l’ensemble de la conversation est envoyée (comptabilisée dans /stats)",
	},
	"spelling.autocorrect": {
		label: "Correction automatique (macOS)",
		description: "Appliquer les corrections orthographiques fiables de macOS après la saisie d’un mot",
	},
	emojiAutocomplete: {
		label: "Complétion des émojis",
		description:
			"Suggérer des émojis à partir de codes courts `:name:` et convertir les émoticônes textuelles comme `:D` ou `:-)`",
	},
	"paste.largeMenuThreshold": {
		label: "Menu pour les collages volumineux",
		description:
			"Lorsque le contenu collé atteint ce nombre de lignes, afficher un menu : formater en bloc de code, entourer de balises XML ou enregistrer dans un fichier. 0 désactive le menu (les collages volumineux restent réduits à un marqueur [Paste]).",
	},
	"startup.quiet": {
		label: "Démarrage silencieux",
		description: "Ignorer l’écran d’accueil et les notifications de démarrage",
	},
	"startup.showSplash": {
		label: "Afficher l’écran de lancement au démarrage",
		description:
			"Afficher l’écran de lancement animé complet lors d’un démarrage interactif normal, sans relancer la configuration. L’écran de lancement est masqué en mode silencieux.",
	},
	"startup.setupWizard": {
		label: "Assistant de configuration",
		description:
			"Afficher une seule fois les nouvelles étapes de configuration initiale pour chaque version de la configuration",
	},
	"startup.checkUpdate": {
		label: "Rechercher des mises à jour",
		description: "Rechercher des mises à jour de omp au démarrage",
	},
	"update.channel": {
		label: "Canal de mise à jour",
		description:
			"Canal de mise à jour utilisé par la commande omp update et la recherche de mises à jour au démarrage",
	},
	"marketplace.autoUpdate": {
		label: "Mise à jour automatique de la place de marché",
		description: "Rechercher des mises à jour des Packs d’agent au démarrage",
	},
	"startup.changelogMode": {
		label: "Journal des modifications au démarrage",
		description:
			"Choisir d’afficher les informations de mise à jour abrégées ou complètes au démarrage, ou de les masquer",
	},
	"magicKeywords.enabled": {
		label: "Mots-clés magiques",
		description:
			"Activer les messages masqués pour les mots-clés spéciaux ultrathink, orchestrate, workflowz et jevify",
	},
	"magicKeywords.ultrathink": {
		label: "Mot-clé Ultrathink",
		description:
			"Autoriser le mot-clé spécial ultrathink à demander automatiquement le niveau de raisonnement maximal et à ajouter un message masqué",
	},
	"magicKeywords.orchestrate": {
		label: "Mot-clé Orchestrate",
		description:
			"Autoriser le mot-clé spécial orchestrate à ajouter un message masqué sur l’orchestration de plusieurs agents",
	},
	"magicKeywords.workflow": {
		label: "Mot-clé Workflow",
		description: "Autoriser le mot-clé spécial workflowz à ajouter un message masqué sur le processus d’évaluation",
	},
	"magicKeywords.jevify": {
		label: "Mot-clé Jevify",
		description:
			"Autoriser le mot-clé spécial jevify à ajouter un message masqué sur la classification par lots à l’aide d’un évaluateur",
	},
	"completion.notify": {
		label: "Notification de fin",
		description: "Afficher une notification lorsque l’agent termine son tour",
	},
	"error.notify": {
		label: "Notification d’erreur",
		description: "Afficher une notification lorsque l’agent s’arrête à la suite d’une erreur",
	},
	"ask.timeout": {
		label: "Délai d’attente des demandes d’approbation",
		description:
			"Sélectionner automatiquement l’option recommandée après le nombre de secondes indiqué (0 pour désactiver). Limite également le délai d’attente des demandes d’approbation cfg:// ; en l’absence de réponse, l’entrée est refusée au lieu d’être sélectionnée automatiquement",
	},
	"ask.notify": {
		label: "Notification de demande",
		description: "Afficher une notification lorsque l’outil ask attend une saisie",
	},
	"recap.enabled": {
		label: "Résumé après une période d’inactivité",
		description: "Générer avec un LLM un bref résumé de l’état actuel après une période d’inactivité du terminal",
	},
	"recap.idleSeconds": {
		label: "Délai avant le résumé",
		description: "Nombre de secondes d’inactivité avant d’afficher le résumé",
	},
	"power.sleepPrevention": {
		label: "Empêcher la mise en veille",
		description:
			"Empêcher la mise en veille du système pendant les sessions actives. Les niveaux sont cumulatifs : chaque niveau inclut les options de tous les niveaux précédents.",
	},
	"prewalk.enabled": {
		label: "Activer Prewalk",
		description:
			"Commencer le travail avec le modèle actif, puis passer à un modèle rapide et économique (par défaut, le rôle 'smol') lors de la première modification ou écriture suivant l’apparition de la liste des tâches issue du rappel de planification. Le modèle puissant établit le plan, arrête la liste des tâches et commence la mise en œuvre avant de passer le relais. Ce réglage peut être remplacé pour chaque session avec les options --prewalk / --no-prewalk.",
	},
	"prewalk.auto": {
		label: "Prewalk automatique",
		description:
			"Utiliser l’évaluateur intégré sélectionné par le rôle 'judge' pour déterminer si la nouvelle tâche principale de l’utilisateur nécessite un raisonnement complexe dès le départ. Nécessite l’évaluateur intégré ; sans celui-ci, aucune classification n’est effectuée. Indépendant de l’option « Activer Prewalk ».",
	},
	"prewalk.autoTarget": {
		label: "Modèle cible de Prewalk automatique",
		description:
			"Modèle ou rôle (par défaut '@smol') auquel Prewalk automatique transmet le travail lors de la première modification ou écriture.",
	},
	"providers.maxInFlightRequests": {
		label: "Nombre maximal de requêtes simultanées",
		description:
			'Nombre maximal de requêtes LLM simultanées par identifiant de fournisseur (par exemple "openai" ou "anthropic"), partagé entre les processus OMP locaux utilisant cette même racine de configuration. Aucune limite ne s’applique aux fournisseurs non déclarés.',
	},
	"images.describeForTextModels": {
		label: "Décrire les images pour les modèles textuels",
		description:
			"Si une image est jointe à un modèle sans capacité de vision, l’enregistrer dans local:// et ajouter une description fournie par un modèle doté de capacités de vision au lieu de l’ignorer",
	},
	defaultThinkingLevel: {
		label: "Niveau de raisonnement",
		description: "Profondeur du raisonnement pour les modèles qui le prennent en charge",
	},
	hideThinkingBlock: {
		label: "Masquer les blocs de raisonnement",
		description: "Masquer les blocs de raisonnement dans les réponses de l’assistant",
	},
	expandThinkingBlocks: {
		label: "Développer les blocs de raisonnement",
		description: "Garder les blocs de raisonnement terminés développés, sans les réduire à la fin du tour",
	},
	proseOnlyThinking: {
		label: "Texte uniquement dans le raisonnement",
		description:
			"Supprimer les blocs de code des résumés de raisonnement et les remplacer par des points de suspension",
	},
	omitThinking: {
		label: "Exclure les résumés de raisonnement",
		description:
			"Demander aux fournisseurs en amont d’exclure entièrement les résumés de raisonnement des réponses (si cette option est prise en charge)",
	},
	externalThinking: {
		label: "Raisonnement externe",
		description:
			"Brouillon privé, invisible pour l’utilisateur. Désactive le raisonnement de GPT, Claude et Gemini lorsque cette option est prise en charge",
	},
	"model.loopGuard.enabled": {
		label: "Protection contre les boucles",
		description: "Détecter automatiquement les boucles dans le flux de raisonnement et le texte du modèle",
	},
	"model.loopGuard.checkAssistantContent": {
		label: "Détecter les répétitions dans le texte",
		description:
			"Appliquer la protection contre les boucles aux messages textuels de l’assistant, en plus des journaux de raisonnement",
	},
	"model.loopGuard.toolCallReminder": {
		label: "Rappeler d’appeler un outil en cas de boucle",
		description:
			"Si Gemini génère de nombreux titres de planification consécutifs sans appeler d’outil, couper le raisonnement et poursuivre la même requête en lui rappelant d’appeler un outil (nécessite la protection contre les boucles).",
	},
	"model.toolCallLoopGuard.enabled": {
		label: "Protection contre les boucles d’appels d’outils",
		description:
			"Détecter les appels d’outils identiques consécutifs d’un tour à l’autre et ajouter des consignes correctives",
	},
	"model.toolCallLoopGuard.threshold": {
		label: "Seuil de boucle d’appels d’outils",
		description: "Nombre d’appels consécutifs au même outil nécessaire pour ajouter des consignes correctives",
	},
	"model.toolCallLoopGuard.exemptTools": {
		label: "Outils exemptés de la protection contre les boucles d’appels",
		description:
			"Noms des outils pouvant être appelés plusieurs fois de suite sans déclencher la protection contre les boucles entre les tours",
	},
	inlineToolDescriptors: {
		label: "Intégrer les descriptions des outils",
		description:
			"Ajouter les descriptions complètes des outils à l’instruction système et supprimer les descriptions de premier niveau ainsi que les descriptions imbriquées du schéma d’outils du fournisseur, afin de ne les envoyer qu’une seule fois. En mode automatique, cette option est activée pour les modèles Gemini et désactivée pour les autres modèles",
	},
	includeModelInPrompt: {
		label: "Inclure le modèle dans l’instruction",
		description:
			"Ajouter l’identifiant du modèle actif à l’instruction système pour que l’agent sache quel modèle est utilisé",
	},
	includeWorkspaceTree: {
		label: "Inclure l’arborescence de l’espace de travail",
		description:
			"Ajouter l’arborescence des dossiers de l’espace de travail à l’instruction système. REMARQUE : les modifications de fichiers peuvent invalider le cache des instructions entre les sessions.",
	},
	skillful: {
		label: "Répertorier les compétences dans l’instruction",
		description:
			"Répertorier les compétences disponibles dans l’instruction système. Désactivez cette option pour économiser le contexte ; elle peut être modifiée pour chaque session avec la commande /skillful",
	},
	personality: {
		label: "Style de communication",
		description: "Style de communication ajouté au bloc de personnalité de l’instruction système",
	},
	temperature: {
		label: "Température",
		description:
			"Température d’échantillonnage (0 = déterministe, 1 = créatif, -1 = valeur par défaut du fournisseur)",
	},
	topP: {
		label: "Top P",
		description: "Seuil d’échantillonnage par noyau (0–1, -1 = valeur par défaut du fournisseur)",
	},
	topK: {
		label: "Top K",
		description: "Sélection parmi les K jetons les plus probables (-1 = valeur par défaut du fournisseur)",
	},
	minP: {
		label: "Min P",
		description: "Seuil de probabilité minimal (0–1, -1 = valeur par défaut du fournisseur)",
	},
	presencePenalty: {
		label: "Pénalité de présence",
		description:
			"Pénalité appliquée à la réutilisation de jetons déjà présents (-1 = valeur par défaut du fournisseur)",
	},
	repetitionPenalty: {
		label: "Pénalité de répétition",
		description: "Pénalité appliquée aux jetons répétés (-1 = valeur par défaut du fournisseur)",
	},
	textVerbosity: {
		label: "Niveau de détail du texte",
		description: "Niveau de détail des réponses OpenAI Responses et Codex (low, medium ou high)",
	},
	"tier.openai": {
		label: "Niveau de service : OpenAI",
		description:
			"Niveau de traitement des requêtes OpenAI / OpenAI-Codex et des modèles de la famille OpenAI acheminés via OpenRouter (none = ne pas envoyer). Envoyé sous la forme `service_tier`.",
	},
	"tier.anthropic": {
		label: "Niveau de service : Anthropic",
		description:
			'Niveau de traitement des requêtes Claude. `priority` active le mode rapide (`speed: "fast"`) sur les modèles Anthropic directs compatibles ; ignoré pour Claude sur Bedrock/Vertex et via OpenRouter.',
	},
	"tier.google": {
		label: "Niveau de service : Google",
		description:
			"Niveau de traitement des requêtes Gemini (Google AI Studio + Vertex) et des modèles de la famille Google acheminés via OpenRouter (none = ne pas envoyer). Envoyé dans le champ de premier niveau `serviceTier`.",
	},
	"tier.subagent": {
		label: "Niveau de service : sous-agent",
		description:
			"Niveau de service des sous-agents de tâche et d’évaluation. Hériter = utiliser le niveau actuel de l’agent principal pour chaque famille de modèles (selon /fast) ; la valeur choisie s’applique à la famille du modèle du sous-agent.",
	},
	"tier.advisor": {
		label: "Niveau de service : conseiller",
		description:
			"Niveau de service du modèle conseiller. Aucun = traitement standard ; Hériter = niveau actuel de l’agent principal pour chaque famille de modèles ; la valeur choisie s’applique à la famille du modèle conseiller.",
	},
	"retry.enabled": {
		label: "Activer les nouvelles tentatives",
	},
	"retry.maxRetries": {
		label: "Nombre de nouvelles tentatives",
		description: "Nombre maximal de nouvelles tentatives en cas d’erreur d’API",
	},
	"retry.baseDelayMs": {
		label: "Délai initial entre les tentatives (ms)",
	},
	"retry.maxDelayMs": {
		label: "Délai maximal entre les tentatives",
		description:
			"Délai d’attente maximal entre les nouvelles tentatives, en ms. Si le fournisseur exige un délai plus long et que le changement d’identifiants ou de modèle échoue, la requête échoue immédiatement (par exemple : limite de fréquence de 3 heures d’Anthropic). La valeur 0 supprime cette limite et permet à la session de reprendre automatiquement après la réinitialisation du quota par le fournisseur.",
	},
	"retry.waitForUsageReset": {
		label: "Attendre la réinitialisation du quota d’utilisation",
		description:
			"Si le fournisseur signale que le quota d’utilisation est épuisé et indique une date de réinitialisation (par exemple : quota de 5 heures ou hebdomadaire), attendre cette réinitialisation plutôt que d’échouer à l’expiration de retry.maxDelayMs. L’attente peut être interrompue avec (⎋), mais elle ralentit aussi les sous-agents ; il est recommandé de désactiver cette option pour les exécutions sans surveillance.",
	},
	"retry.modelFallback": {
		label: "Changer de modèle lors des nouvelles tentatives",
		description:
			"Autoriser le passage aux modèles de retry.fallbackChains lors de la récupération après une erreur du fournisseur. Indépendant de la promotion automatique du contexte",
	},
	"retry.fallbackOn": {
		label: "Conditions de basculement vers un modèle de secours",
		description: "Échecs de requêtes autorisant le basculement vers les modèles de secours configurés",
	},
	"retry.usageAwareFallback": {
		label: "Basculement selon l’utilisation",
		description:
			"Avant d’atteindre la limite stricte, s’appuyer sur les données fiables de quota des abonnements de programmation : privilégier un compte du même fournisseur, puis les modèles de secours configurés. Les clés API ordinaires définies par l’utilisateur ne sont pas prises en compte.",
	},
	"retry.usageReservePct": {
		label: "Réserve de quota",
		description:
			"Considérer qu’un modèle d’un abonnement de programmation approche de sa limite lorsque le quota restant est inférieur à ce pourcentage. Si les données sont incertaines ou ne correspondent pas, continuer à utiliser le modèle principal.",
	},
	"retry.usageReservePolicy": {
		label: "Politique de réserve",
		description:
			"Mesure à prendre lorsque le quota restant de tous les comptes du même fournisseur est inférieur à la réserve définie.",
	},
	"retry.fallbackChains": {
		label: "Chaînes de modèles de secours pour les nouvelles tentatives",
		description:
			'Objet JSON associant des rôles de modèle, des sélecteurs de modèle ("provider/model-id") ou des caractères génériques de fournisseur ("provider/*") à des sélecteurs de secours ordonnés, par exemple {"default":["openai/gpt-4o-mini"],"google-antigravity/*":["google/*","google-vertex/*"]}. Les clés propres à un modèle s’appliquent dès que ce modèle/fournisseur est actif, quel que soit son rôle ; une entrée "provider/*" conserve l’identifiant du modèle en échec et change de fournisseur. Un caractère générique avec préfixe d’identifiant ("openrouter/google/*") réapplique le préfixe à l’identifiant nu du modèle en échec (google-antigravity/gemini-x -> openrouter/google/gemini-x) et, lorsqu’il est utilisé comme clé, ne correspond qu’aux identifiants de ce fournisseur sous ce préfixe. Une entrée de secours peut comporter un suffixe de raisonnement explicite ("provider/model:low", ":high", ":max", ":off") ; une entrée sans suffixe hérite du niveau d’effort du tour en échec, tandis qu’une entrée "provider/*" en hérite toujours.',
	},
	"retry.fallbackRevertPolicy": {
		label: "Règle de retour depuis un modèle de secours",
		description: "Quand revenir au modèle principal après un basculement vers un modèle de secours",
	},
	"providers.anthropic.serverSideFallback": {
		label: "Basculement de secours côté serveur Anthropic (Fable 5)",
		description:
			"Si le classificateur de sécurité d’Anthropic bloque une requête Claude Fable 5 / Mythos 5, réessayer côté serveur avec Claude Opus 5 (version bêta Anthropic `server-side-fallback-2026-06-01`). Cette option nécessite une activation volontaire ; si elle reste désactivée, le comportement de toutes les requêtes reste inchangé.",
	},
	"providers.anthropic.slowMode": {
		label: "Mode lent d’Anthropic",
	},
	"providers.ollama-cloud.maxConcurrency": {
		label: "Nombre maximal de tâches simultanées Ollama Cloud",
		description:
			"Nombre maximal d’exécutions simultanées de sous-agents Ollama Cloud par processus ; 0 supprime la limite pour ce fournisseur",
	},
	"providers.webSearchTimeoutSeconds": {
		label: "Délai d’expiration de la recherche web",
		description:
			"Délai d’expiration strict de la couche de transport de recherche de chaque fournisseur avant que web_search ne passe au modèle de secours suivant, en secondes (maximum 300)",
	},
	"providers.antigravityEndpoint": {
		label: "Mode des points de terminaison Antigravity",
		description:
			"Stratégie d’acheminement des requêtes vers les points de terminaison du fournisseur google-antigravity (conversation, recherche, images, découverte)",
	},
	"providers.openaiExternalWebAccess": {
		label: "Recherche Web en direct avec OpenAI",
		description:
			"Autorise la recherche Web de l’API OpenAI à récupérer les pages en direct. Sinon, seul l’index en cache d’OpenAI est consulté ; les modèles de santé n’interrogent que leur index clinique.",
	},
	"providers.fireworksTier": {
		label: "Niveau Fireworks",
		description:
			'Circuit de traitement des requêtes Fireworks. Priority envoie `service_tier: "priority"` pour une fiabilité accrue aux heures de pointe, à un tarif plus élevé ; Standard omet ce champ. Les modèles Fast (`-fast`) ignorent ce réglage : ils disposent de leur propre circuit de traitement.',
	},
	"providers.tinyModelDevice": {
		label: "Périphérique des petits modèles",
		description:
			"Moteur d’inférence pour les petits modèles locaux (titres et mémoire) : fournisseur d’exécution ONNX ou `mlx` pour charger les poids MLX et les exécuter via mlx-lm sur Apple silicon. Par défaut, seul ONNX sur CPU est utilisé. La variable d’environnement PI_TINY_DEVICE prévaut sur ce réglage.",
	},
	"providers.tinyModelDtype": {
		label: "Précision des petits modèles",
		description:
			"Quantification et précision ONNX pour les petits modèles locaux. Par défaut, le type de données intégré au modèle (q4) est utilisé ; une précision plus faible accélère l’exécution, une précision plus élevée améliore l’exactitude. Le moteur MLX ignore ce paramètre (ses dépôts sont déjà quantifiés sur 4 bits). La variable d’environnement PI_TINY_DTYPE prévaut sur ce réglage.",
	},
	"providers.autoThinkingMaxEffort": {
		label: "Niveau maximal de raisonnement automatique",
		description:
			"Niveau maximal que le classificateur `auto` peut choisir. Avec `xhigh`, le classificateur reste un cran sous le maximum et seul un `ultrathink` explicite permet d’atteindre `max` ; la valeur `max` autorise le niveau maximal pour les modèles compatibles, si le classificateur juge le tour exceptionnel.",
	},
	"features.unexpectedStopDetection": {
		label: "Arrêt inattendu",
		description:
			"Reprend automatiquement si l’assistant s’arrête sans message visible. Le mode intelligent classe également les arrêts ne contenant que du texte à l’aide d’un petit modèle.",
	},
	"providers.kimiApiFormat": {
		label: "Format de l’API Kimi",
		description: "Format d’API du fournisseur Kimi Code (auto suit les métadonnées actuelles du modèle)",
	},
	"providers.openaiWebsockets": {
		label: "WebSockets OpenAI",
		description:
			"Politique WebSocket pour les modèles OpenAI Codex (auto utilise le réglage du modèle, on force l’activation, off désactive la fonctionnalité)",
	},
	"providers.openaiLiveSteering": {
		label: "Guidage en temps réel des réponses OpenAI",
		description:
			"Transmet les messages saisis pendant que GPT-6 génère une réponse en continu à la réponse en cours via Codex WebSocket, au lieu d’attendre le prochain appel d’outil.",
	},
	"providers.muse-code.storeResponses": {
		label: "Réponses enregistrées de Muse Code",
		description:
			"Enregistre les résultats de Muse Code sur les serveurs de Meta pour pouvoir reprendre l’exécution après une déconnexion au lieu de la recommencer. Les instructions et les résultats d’exécution sont stockés chez Meta.",
	},
	"providers.cacheRetention": {
		label: "Durée de conservation du cache des instructions",
		description:
			"Durée de conservation du cache des instructions transmise aux fournisseurs compatibles (Anthropic, Bedrock, OpenRouter, OpenAI)",
	},
	"providers.cacheWarming": {
		label: "Maintien du cache à chaud",
		description:
			"Renouvelle l’entrée du cache des instructions de la dernière requête juste avant son expiration (Anthropic utilise max_tokens à 0, les autres fournisseurs rejouent la requête avec un seul jeton)",
	},
	"providers.streamFirstEventTimeoutSeconds": {
		label: "Délai d’attente du premier événement du flux",
		description:
			"Nombre de secondes à attendre le premier événement du flux du modèle ; -1 utilise la valeur par défaut du fournisseur ou de l’environnement, 0 désactive le délai d’attente.",
	},
	"providers.streamIdleTimeoutSeconds": {
		label: "Délai d’inactivité du flux",
		description:
			"Nombre de secondes pendant lesquelles le flux du modèle peut rester silencieux entre deux événements ; -1 utilise la valeur par défaut du fournisseur ou de l’environnement, 0 désactive le délai d’attente.",
	},
	"providers.openrouterVariant": {
		label: "Routage OpenRouter",
		description:
			"Suffixe de variante de routage ajouté par défaut à l’identifiant du modèle OpenRouter (non utilisé si le sélecteur précise déjà une variante)",
	},
	"live.voice": {
		label: "Voix en direct",
		description: "Voix des sessions de communication vocale en temps réel reposant sur Codex",
	},
	"tts.localVoice": {
		label: "Voix TTS locale",
		description: "Voix Kokoro du moteur TTS local (américaine/britannique, féminine/masculine)",
	},
	"tts.localSpeed": {
		label: "Vitesse TTS locale",
		description: "Débit de parole du moteur TTS local (outil tts, omp say). 1 = normal ; limité à la plage 0.5–2.5.",
	},
	"speech.enabled": {
		label: "Lire les réponses à voix haute",
		description: "Lit à voix haute les réponses aux messages dictés sur cet appareil.",
	},
	"speech.mode": {
		label: "Mode de lecture à voix haute",
		description:
			"Tout : messages de l’assistant et résultats des outils. Assistant : uniquement les messages de l’assistant. Fin du tour : uniquement le dernier message de l’assistant.",
	},
	"speech.enhanced": {
		label: "Améliorer le texte pour la lecture à voix haute",
		description:
			"Reformule les réponses de l’assistant dans un langage oral naturel à l’aide du modèle tiny/smol avant la synthèse vocale (description du code, suppression des liens et du Markdown). En cas d’échec, utilise un nettoyage mécanique.",
	},
	"speech.voice": {
		label: "Voix de lecture en anglais",
		description: "Voix Phonon locale, réservée à l’anglais",
	},
	"speech.speed": {
		label: "Vitesse de lecture en anglais",
		description: "Vitesse de lecture de la voix Phonon : 1 = normale (0,8–1,3).",
	},
	"providers.fetch": {
		label: "Fournisseurs de récupération",
		description: "Ordre de priorité des moteurs de lecture pour les outils de récupération et de lecture d’URL",
	},
	"codexResets.autoRedeem": {
		label: "Utiliser automatiquement les réinitialisations Codex enregistrées",
		description:
			"Utilise automatiquement les réinitialisations de quota Codex enregistrées : rétablit les comptes bloqués après épuisement du quota de la fenêtre de 5 heures ou de la fenêtre hebdomadaire, si l’exécution est interrompue et qu’aucun autre compte ne peut prendre le relais, et utilise les réinitialisations proches de leur expiration. unset demande une autorisation avant la première utilisation (sans interface de confirmation, seules les réinitialisations expirant dans les 5 minutes sont utilisées), yes les utilise sans demander, no désactive les deux vérifications.",
	},
	"codexResets.minBlockedMinutes": {
		label: "Durée minimale de blocage pour la réinitialisation automatique de Codex",
		description:
			"N’utilise automatiquement une réinitialisation que s’il reste au moins le nombre de minutes indiqué avant le déblocage naturel, c’est-à-dire la réinitialisation la plus tardive parmi les fenêtres de 5 heures et hebdomadaires épuisées. Évite de dépenser une réinitialisation rare pour une courte attente. Augmentez cette valeur (par exemple à 360) pour ignorer les blocages ne durant que 5 heures.",
	},
	"codexResets.keepCredits": {
		label: "Réserve de réinitialisations automatiques Codex",
		description:
			"N’utilise pas automatiquement de réinitialisation si le nombre de réinitialisations enregistrées restantes est inférieur au nombre indiqué (0 = la dernière peut être utilisée automatiquement). Les réinitialisations proches de leur expiration ne sont pas comptabilisées : les conserver ne servirait à rien.",
	},
	"codexResets.salvageHorizonHours": {
		label: "Délai d’utilisation avant expiration des réinitialisations Codex",
		description:
			"Si la réinitialisation automatique est activée, utilise une réinitialisation Codex enregistrée dans le nombre d’heures indiqué avant son expiration, lorsqu’une fenêtre de discussion présente une utilisation significative. 0 désactive l’utilisation anticipée ; les réinitialisations expirant dans les 5 minutes sont toujours utilisées, quel que soit le niveau d’utilisation.",
	},
	"claudeResets.autoRedeem": {
		label: "Utiliser automatiquement les réinitialisations Claude",
		description:
			"Utilise automatiquement les réinitialisations Claude Cedar ou Juniper disponibles. Cedar ne s’applique qu’aux quotas couverts ; Juniper ne peut lever qu’un seul blocage de 5 heures. unset demande une autorisation avant la première utilisation (sans interface de confirmation, seules les réinitialisations expirant dans les 5 minutes sont utilisées), yes les utilise sans demander, no désactive le rétablissement après blocage et l’utilisation avant expiration.",
	},
	"claudeResets.minBlockedMinutes": {
		label: "Durée minimale de blocage pour la réinitialisation automatique de Claude",
		description:
			"N’utilise automatiquement une réinitialisation que s’il reste au moins le nombre de minutes indiqué avant le déblocage naturel, c’est-à-dire la réinitialisation la plus tardive parmi les fenêtres couvertes épuisées. Les réinitialisations limitées à 5 heures ne sont pas utilisées en cas de blocage hebdomadaire ou propre à un modèle.",
	},
	"claudeResets.keepCredits": {
		label: "Réserve de réinitialisations automatiques Claude",
		description:
			"Conserve au moins le nombre indiqué de réinitialisations Claude (0 autorise l’utilisation automatique de la dernière réinitialisation disponible). Cette réserve s’applique à l’utilisation anticipée, mais pas aux réinitialisations disponibles expirant dans les 5 minutes.",
	},
	"claudeResets.salvageHorizonHours": {
		label: "Délai d’utilisation avant expiration des réinitialisations Claude",
		description:
			"Si la réinitialisation automatique est activée, utilise la réinitialisation Cedar sélectionnée par le serveur dans le nombre d’heures indiqué avant son expiration, lorsque les fenêtres couvertes présentent une utilisation significative. 0 désactive l’utilisation anticipée ; les réinitialisations Cedar ou Juniper disponibles expirant dans les 5 minutes sont toujours utilisées, quels que soient le niveau d’utilisation et la réserve. Les conditions relatives aux limites du fournisseur restent applicables.",
	},
	"provider.appendOnlyContext": {
		label: "Contexte en ajout seul",
		description:
			"Met en cache les instructions système et les spécifications des outils, et conserve les messages dans un journal en ajout seul afin de solliciter le plus souvent possible le cache de préfixe des fournisseurs (DeepSeek, Xiaomi/SGLang, Anthropic). Le mode automatique est activé pour les fournisseurs connus pour disposer d’un cache de préfixe.",
	},
	"thinkingBudgets.minimal": {
		label: "Budget de réflexion minimal",
	},
	"thinkingBudgets.low": {
		label: "Budget de réflexion faible",
	},
	"thinkingBudgets.medium": {
		label: "Budget de réflexion moyen",
	},
	"thinkingBudgets.high": {
		label: "Budget de réflexion élevé",
	},
	"thinkingBudgets.xhigh": {
		label: "Budget de réflexion très élevé",
	},
	"thinkingBudgets.max": {
		label: "Budget de réflexion maximal",
	},
	"telemetry.otlpExportEnabled": {
		label: "Exportation de la télémétrie OTLP",
		description:
			"Autorise OMP à exporter des traces, des journaux et des métriques via les points de terminaison OTEL_*. Les modifications prendront effet au prochain démarrage.",
	},
	"advisor.enabled": {
		label: "Activer le conseiller",
		description:
			"Connecte un second modèle jouant le rôle de « conseiller » pour examiner passivement chaque tour et ajouter des notes.",
	},
	"advisor.syncBacklog": {
		label: "Seuil d’attente du conseiller",
		description:
			"Suspend l’agent principal jusqu’à ce que la file d’attente du conseiller passe sous le seuil. Une valeur numérique limite l’attente à 30 secondes ; strict attend toutes les vérifications planifiées sans limite de temps. Le mode désactivé supprime l’attente de rattrapage. Les interruptions, les erreurs et les suppressions mettent fin à l’attente.",
	},
	"advisor.immuneTurns": {
		label: "Nombre de tours protégés du conseiller",
		description:
			"Après une interruption due à une note ou à un problème bloquant signalé par Advisor, envoyez les notes suivantes sous forme de compléments non interruptifs pendant le nombre de tours de l’agent principal indiqué. Les problèmes bloquants ne sont pas soumis à ce délai.",
	},
	"advisor.reviewMode": {
		label: "Mode de vérification Advisor",
		description:
			"Fréquence de vérification Advisor par défaut en l’absence de liste WATCHDOG.yml. turn vérifie chaque tour de l’agent principal ; agent-end vérifie uniquement le résultat final.",
	},
	"advisor.reviewInterval": {
		label: "Intervalle de vérification Advisor",
		description:
			"Fréquence de vérification Advisor par défaut en l’absence de liste WATCHDOG.yml : vérifie toutes les N mises à jour admissibles de l’agent principal. 1 = chaque mise à jour. Les mises à jour ignorées seront envoyées lors de la prochaine vérification planifiée.",
	},
	"advisor.maxNotesPerUpdate": {
		label: "Nombre maximal de notes Advisor par mise à jour",
		description:
			"Nombre maximal de recommandations non bloquantes acceptées par mise à jour du prompt Advisor (1–32 ; l’interface propose des choix rapides de 1 à 5). Les problèmes bloquants ne sont pas comptabilisés.",
	},
	"advisor.evictStaleResults": {
		label: "Supprimer les anciens résultats Advisor",
		description:
			"Avant chaque vérification, remplace les résultats read/grep/glob des vérifications précédentes par un bref texte de remplacement. Le résultat final est conservé.",
	},
	"workspace.additionalDirectories": {
		label: "Dossiers supplémentaires de l’espace de travail",
		description:
			"Dossiers racines supplémentaires de l’espace de travail, ajoutés à chaque session (espace de travail multiracine). Ils peuvent être gérés sans redémarrage avec les commandes /add-dir et /remove-dir. Les chemins relatifs sont résolus à partir du répertoire de travail courant (cwd) ; les chemins absolus sont recommandés. L’agent est informé de la présence de ces racines et peut les lire et y effectuer des recherches avec grep/glob.",
	},
	"contextFiles.extra": {
		label: "Fichiers de contexte supplémentaires",
		description:
			'Noms des fichiers d’instructions supplémentaires chargés en plus de AGENTS.md. Utilisez une liste JSON de noms, et non de chemins, par exemple ["AGENTS.local.md"] ; [] désactive les fichiers supplémentaires. Démarrez une nouvelle session pour les charger.',
	},
	"contextPromotion.enabled": {
		label: "Extension automatique du contexte",
		description:
			"Lorsque le contexte déborde, passe au contextPromotionTarget du modèle au lieu de compacter le contexte. Le basculement vers un modèle de secours lors d’une nouvelle tentative se configure avec le paramètre de modèle de secours pour les nouvelles tentatives.",
	},
	extendedContext: {
		label: "Contexte étendu",
		description:
			"Utilise une fenêtre de contexte plus grande si elle est prise en charge ; le coût peut être plus élevé. Si cette option est désactivée, utilise la fenêtre standard ou celle au tarif standard.",
	},
	"chat.systemPrompt": {
		label: "Prompt système de discussion",
		description:
			"Prompt système par défaut pour les discussions (omp --chat, onglet Discussion de l’interface graphique) qui n’ont pas leur propre prompt ; remplace le prompt système intégré des discussions. Laissez ce champ vide pour utiliser le prompt intégré.",
	},
	"chat.history": {
		label: "Historique de discussion",
		description:
			"Contenu que le modèle reçoit avec chaque message dans les discussions sans réglage spécifique. Tous les tours restent visibles dans la conversation.",
	},
	"chat.historyTurns": {
		label: "Profondeur de l’historique de discussion",
		description:
			"Nombre de tours précédents envoyés avec chaque message dans une discussion continue sans réglage spécifique.",
	},
	"compaction.enabled": {
		label: "Compactage automatique du contexte",
		description: "Compacte automatiquement le contexte lorsqu’il devient trop volumineux.",
	},
	"compaction.experimentalContextManagement": {
		label: "Fenêtre de contexte avec notes (expérimental)",
		description:
			"Conserve les notes épinglées et l’historique consultable des messages sous leur forme d’origine entre les fenêtres de contexte.",
	},
	"compaction.midTurnEnabled": {
		label: "Compactage du contexte en cours de tour",
		description:
			"Vérifie les seuils aux points sûrs entre les cycles d’outils d’un tour, avant la requête suivante au fournisseur ; les sous-agents effectuent toujours cette vérification, car l’ensemble de leur tâche se déroule en un seul tour.",
	},
	"compaction.methodOrder": {
		label: "Ordre des méthodes de compactage du contexte",
		description:
			"Ordre de priorité des méthodes de repli pour la maintenance automatique du contexte ; si une méthode est indisponible ou échoue, la suivante est utilisée.",
	},
	"compaction.thresholdPercent": {
		label: "Seuil de compactage du contexte",
		description:
			"Seuil de compactage en pourcentage. Utilisez -2 pour l’adapter à la fenêtre du modèle ou -1 pour utiliser la réserve.",
	},
	"compaction.thresholdTokens": {
		label: "Limite de tokens pour le compactage du contexte",
		description:
			"Limite fixe de tokens pour la maintenance du contexte ; si elle est définie, elle remplace le seuil en pourcentage.",
	},
	"compaction.modelThresholds": {
		label: "Seuils de compactage par modèle",
	},
	"compaction.modelThresholdsEnabled": {
		label: "Activer les seuils de compactage par modèle",
	},
	"compaction.handoffSaveToDisk": {
		label: "Enregistrer les documents de transfert",
		description:
			"Enregistre les documents de transfert générés dans des fichiers Markdown pour le processus de transfert automatique.",
	},
	"compaction.remoteStreamingV2Enabled": {
		label: "Compactage du contexte à distance V2",
		description:
			"Utilise le compactage du contexte en flux continu via Responses pour les modèles compatibles avec le compactage du contexte à distance.",
	},
	"compaction.asyncEnabled": {
		label: "Compactage asynchrone du contexte",
		description:
			"Résume le contexte à l’avance en arrière-plan à l’approche du seuil de compactage, puis insère le résultat prêt lorsque le seuil est atteint.",
	},
	"compaction.reserveTokens": {
		label: "Jetons réservés au compactage",
	},
	"compaction.keepRecentTokens": {
		label: "Jetons récents à conserver lors du compactage",
	},
	"compaction.autoContinue": {
		label: "Reprise automatique après compactage",
	},
	"compaction.remoteEndpoint": {
		label: "Point d’accès distant du compactage",
	},
	"compaction.v2RetainedMessageBudget": {
		label: "Budget des messages conservés pour le compactage v2",
	},
	"compaction.idleEnabled": {
		label: "Compactage du contexte en période d’inactivité",
		description: "Compacte le contexte en période d’inactivité si le nombre de tokens dépasse le seuil.",
	},
	"compaction.idleThresholdTokens": {
		label: "Seuil de compactage du contexte en période d’inactivité",
		description: "Nombre de tokens au-delà duquel le compactage du contexte est déclenché en période d’inactivité.",
	},
	"compaction.idleTimeoutSeconds": {
		label: "Délai de compactage du contexte en période d’inactivité",
		description: "Nombre de secondes d’inactivité à attendre avant de compacter le contexte.",
	},
	"compaction.supersedeReads": {
		label: "Remplacer les anciens résultats de lecture",
		description:
			"Supprime les anciens résultats de lecture lorsqu’un même fichier est relu (tient compte du cache, s’exécute à chaque tour).",
	},
	"compaction.dropUseless": {
		label: "Supprimer les résultats sans information utile",
		description:
			"Après utilisation, supprime les résultats d’outils marqués comme inutiles pour le contexte (aucune correspondance, délai d’attente dépassé) ; tient compte du cache.",
	},
	"snapcompact.systemPrompt": {
		label: "Prompt système Snapcompact",
		description:
			"Expérimental : restitue le texte du prompt système sélectionné sous forme d’images PNG denses et les joint au premier message de l’utilisateur (uniquement pour les modèles prenant en charge la vision). Économise des tokens, mais désactive la mise en cache du prompt pour le texte présent dans les images.",
	},
	"snapcompact.toolResults": {
		label: "Résultats d’outils Snapcompact",
		description:
			"Expérimental : restitue les résultats d’outils volumineux, y compris les plus récents, sous forme d’images PNG denses plutôt que de texte (uniquement pour les modèles prenant en charge la vision). Économise des tokens lorsque les résultats de recherches et de commandes s’accumulent ; les résultats de lecture restent sous forme de texte, sauf si le modèle est connu pour modifier le contenu avec précision à partir d’images.",
	},
	"tools.format": {
		label: "Mode d’appel des outils",
		description:
			"Détermine comment les outils sont présentés au modèle. Le mode automatique utilise les appels d’outils natifs du fournisseur si le modèle sélectionné les prend en charge ; sinon, il utilise le dialecte GLM personnalisé. Le mode natif impose les outils natifs du fournisseur ; les autres valeurs imposent le dialecte personnalisé indiqué.",
	},
	"snapcompact.shape": {
		label: "Format Snapcompact",
		description:
			"Forme du cadre utilisé par Snapcompact pour afficher le texte (archives compressées et images intégrées). Le mode automatique choisit le format configuré pour le modèle actuel.",
	},
	"branchSummary.enabled": {
		label: "Résumé de branche",
		description: "Propose de créer un résumé en quittant une branche.",
	},
	"branchSummary.reserveTokens": {
		label: "Jetons réservés au résumé de branche",
	},
	"memory.backend": {
		label: "Sous-système de mémoire",
		description:
			"Désactivé, processus de synthèse local, Mnemopi SQLite, mémoire Hindsight à distance ou Sharpshooter.",
	},
	"memories.enabled": {
		label: "Activer la mémoire",
	},
	"memories.maxRolloutsPerStartup": {
		label: "Nombre maximal de sessions traitées au démarrage",
	},
	"memories.maxRolloutAgeDays": {
		label: "Âge maximal des sessions à mémoriser (jours)",
	},
	"memories.minRolloutIdleHours": {
		label: "Inactivité minimale avant mémorisation (heures)",
	},
	"memories.threadScanLimit": {
		label: "Nombre maximal de fils à analyser",
	},
	"memories.maxRawMemoriesForGlobal": {
		label: "Nombre maximal de souvenirs bruts pour la mémoire globale",
	},
	"memories.stage1Concurrency": {
		label: "Traitements simultanés de mémorisation à l’étape 1",
	},
	"memories.stage1LeaseSeconds": {
		label: "Durée du bail de mémorisation à l’étape 1 (s)",
	},
	"memories.stage1RetryDelaySeconds": {
		label: "Délai de nouvelle tentative de mémorisation à l’étape 1 (s)",
	},
	"memories.phase2LeaseSeconds": {
		label: "Durée du bail de mémorisation en phase 2 (s)",
	},
	"memories.phase2RetryDelaySeconds": {
		label: "Délai de nouvelle tentative de mémorisation en phase 2 (s)",
	},
	"memories.phase2HeartbeatSeconds": {
		label: "Intervalle du signal de présence en phase 2 (s)",
	},
	"memories.rolloutPayloadPercent": {
		label: "Part des données de session pour la mémorisation (%)",
	},
	"memories.phase1InputTokenLimit": {
		label: "Limite de jetons en entrée de la phase 1",
	},
	"memories.fallbackTokenLimit": {
		label: "Limite de jetons de secours pour la mémoire",
	},
	"memories.summaryInjectionTokenLimit": {
		label: "Limite de jetons pour l’injection des résumés",
	},
	"sharpshooter.model": {
		label: "Modèle Sharpshooter",
		description:
			"Choisissez le modèle utilisé pour l’extraction et la consolidation des données ; une valeur vide utilise le rôle smol.",
	},
	"sharpshooter.intervalMinutes": {
		label: "Intervalle de Sharpshooter (min)",
	},
	"sharpshooter.injectionTokenLimit": {
		label: "Limite de jetons injectés par Sharpshooter",
	},
	"autolearn.enabled": {
		label: "Apprentissage automatique (fonctionnalité expérimentale)",
		description:
			"Après l’arrêt de l’agent, propose d’enregistrer les conclusions en mémoire et de créer ou d’améliorer les compétences gérées de manière isolée.",
	},
	"autolearn.autoContinue": {
		label: "Lancer automatiquement la collecte à l’arrêt",
		description:
			"Si cette option est activée, lance un cycle de collecte privé à l’arrêt (consomme des tokens supplémentaires). Si elle est désactivée, les instructions permanentes d’apprentissage automatique sont conservées.",
	},
	"autolearn.minToolCalls": {
		label: "Nombre minimal d’appels d’outils pour l’apprentissage automatique",
	},
	"mnemopi.dbPath": {
		label: "Chemin de la base de données Mnemopi",
		description:
			"Chemin facultatif vers la base de données SQLite. Utilise par défaut le répertoire mémoire de l’agent.",
	},
	"mnemopi.bank": {
		label: "Banque Mnemopi",
		description:
			"Nom de base facultatif pour la banque partagée. Pour chaque projet, une banque locale est créée à partir de ce nom.",
	},
	"mnemopi.scoping": {
		label: "Portée Mnemopi",
		description:
			"global = une banque partagée ; per-project = une banque distincte pour chaque cwd ; per-project-tagged = écriture dans la banque locale du projet et recherche dans la mémoire partagée",
	},
	"mnemopi.embeddingVariant": {
		label: "Variante de plongement vectoriel",
		description:
			"Famille de modèles locaux de plongement vectoriel. en = modèle plus performant pour l’anglais ; multilingual = modèle multilingue. En cas de modification, les plongements vectoriels existants seront reconstruits à la prochaine exécution.",
	},
	"mnemopi.autoRecall": {
		label: "Rappel automatique des souvenirs Mnemopi",
		description: "Ajoute des souvenirs locaux au premier tour de chaque session",
	},
	"mnemopi.autoRetain": {
		label: "Enregistrement automatique des souvenirs Mnemopi",
		description: "Enregistre les tours de conversation terminés dans la mémoire locale Mnemopi",
	},
	"mnemopi.polyphonicRecall": {
		label: "Rappel multicanal des souvenirs Mnemopi",
		description:
			"Combine la recherche par graphe, faits, vecteurs et liens temporels pour trouver des souvenirs pertinents sans correspondance de mots-clés",
	},
	"mnemopi.enhancedRecall": {
		label: "Rappel avancé des souvenirs Mnemopi",
		description:
			"Met en cache les résultats de recherche pour les requêtes répétées et similaires utilisant les mêmes paramètres ; toute écriture en mémoire vide le cache",
	},
	"mnemopi.proactiveLinking": {
		label: "Liaison proactive des souvenirs Mnemopi",
		description:
			"Lors de l’enregistrement, ajoute les souvenirs au graphe de situations et les relie aux entités et aux enregistrements correspondants",
	},
	"mnemopi.noEmbeddings": {
		label: "Désactiver les plongements vectoriels Mnemopi",
		description: "Utilise uniquement la recherche FTS déterministe au lieu des plongements vectoriels",
	},
	"mnemopi.embeddingModel": {
		label: "Modèle de plongement vectoriel Mnemopi",
		description:
			"Facultatif : identifiant explicite du modèle de plongement vectoriel, qui remplace la variante. Laissez vide pour utiliser mnemopi.embeddingVariant.",
	},
	"mnemopi.embeddingApiUrl": {
		label: "URL de l’API de plongement vectoriel Mnemopi",
		description:
			"Point de terminaison facultatif de plongement vectoriel, compatible avec OpenAI ; transmis à Mnemopi",
	},
	"mnemopi.embeddingApiKey": {
		label: "Clé d’API de plongement vectoriel Mnemopi",
		description: "Clé d’API facultative de plongement vectoriel ; transmise à Mnemopi",
	},
	"mnemopi.llmMode": {
		label: "Mode LLM Mnemopi",
		description:
			"N’utilise aucun LLM, utilise un petit modèle en ligne (rôle TINY de /models, sinon @smol) ou un point de terminaison OpenAI distant",
	},
	"mnemopi.llmBaseUrl": {
		label: "URL de base du LLM Mnemopi",
		description: "Point de terminaison LLM facultatif pour le mode distant de Mnemopi, compatible avec OpenAI",
	},
	"mnemopi.llmApiKey": {
		label: "Clé d’API du LLM Mnemopi",
		description: "Clé d’API LLM facultative pour le mode distant de Mnemopi",
	},
	"mnemopi.llmModel": {
		label: "Modèle LLM Mnemopi",
		description: "Nom de modèle LLM facultatif pour le mode distant de Mnemopi",
	},
	"mnemopi.retainEveryNTurns": {
		label: "Fréquence de mémorisation de Mnemopi (tours)",
	},
	"mnemopi.recallLimit": {
		label: "Limite des souvenirs rappelés par Mnemopi",
	},
	"mnemopi.recallContextTurns": {
		label: "Tours de contexte pour le rappel de Mnemopi",
	},
	"mnemopi.recallMaxQueryChars": {
		label: "Longueur maximale des requêtes de rappel de Mnemopi (caractères)",
	},
	"mnemopi.injectionTokenLimit": {
		label: "Limite de jetons injectés par Mnemopi",
	},
	"mnemopi.debug": {
		label: "Débogage de Mnemopi",
	},
	"hindsight.apiUrl": {
		label: "URL de l’API Hindsight",
		description: "URL du serveur Hindsight (cloud ou auto-hébergé)",
	},
	"hindsight.apiToken": {
		label: "Jeton d’API Hindsight",
		description: "Jeton Bearer pour les serveurs Hindsight avec authentification",
	},
	"hindsight.bankId": {
		label: "Identifiant de la banque Hindsight",
		description: "Identifiant de la banque de souvenirs (par défaut : nom du projet)",
	},
	"hindsight.bankIdPrefix": {
		label: "Préfixe des identifiants de banques Hindsight",
	},
	"hindsight.scoping": {
		label: "Portée Hindsight",
		description:
			"global = une banque partagée ; per-project = une banque distincte pour chaque cwd ; per-project-tagged = une banque partagée avec des étiquettes de projet pour regrouper les souvenirs partagés et les enregistrements du projet lors des recherches",
	},
	"hindsight.bankMission": {
		label: "Mission de la banque Hindsight",
	},
	"hindsight.retainMission": {
		label: "Mission de mémorisation de Hindsight",
	},
	"hindsight.autoRecall": {
		label: "Rappel automatique des souvenirs Hindsight",
		description: "Recherche des souvenirs au premier tour de chaque session",
	},
	"hindsight.autoRetain": {
		label: "Enregistrement automatique des souvenirs Hindsight",
		description: "Enregistre les données tous les N tours et aux limites de session",
	},
	"hindsight.retainMode": {
		label: "Mode d’enregistrement Hindsight",
		description: "full-session = mise à jour d’un document par session ; last-turn = enregistrement par fragments",
	},
	"hindsight.retainEveryNTurns": {
		label: "Fréquence de mémorisation de Hindsight (tours)",
	},
	"hindsight.retainOverlapTurns": {
		label: "Chevauchement des tours mémorisés par Hindsight",
	},
	"hindsight.retainContext": {
		label: "Contexte de mémorisation de Hindsight",
	},
	"hindsight.recallBudget": {
		label: "Budget de rappel de Hindsight",
	},
	"hindsight.recallMaxTokens": {
		label: "Nombre maximal de jetons de rappel de Hindsight",
	},
	"hindsight.recallContextTurns": {
		label: "Tours de contexte pour le rappel de Hindsight",
	},
	"hindsight.recallMaxQueryChars": {
		label: "Longueur maximale des requêtes de rappel de Hindsight (caractères)",
	},
	"hindsight.recallTypes": {
		label: "Types de rappel de Hindsight",
	},
	"hindsight.debug": {
		label: "Débogage de Hindsight",
	},
	"hindsight.requestTimeoutMs": {
		label: "Délai d’expiration des requêtes Hindsight (ms)",
	},
	"hindsight.reflectTimeoutMs": {
		label: "Délai d’expiration de la réflexion Hindsight (ms)",
	},
	"hindsight.recallTimeoutMs": {
		label: "Délai d’expiration du rappel Hindsight (ms)",
	},
	"hindsight.retainTimeoutMs": {
		label: "Délai d’expiration de la mémorisation Hindsight (ms)",
	},
	"hindsight.mentalModelsEnabled": {
		label: "Modèles mentaux Hindsight",
		description:
			"Au démarrage, ajoute les résumés de réflexion sélectionnés (modèles mentaux) aux instructions destinées aux développeurs. Charge les modèles existants de la banque sans écrire de données. À utiliser avec hindsight.mentalModelAutoSeed pour créer également l’ensemble intégré de modèles initiaux.",
	},
	"hindsight.mentalModelAutoSeed": {
		label: "Création automatique des modèles mentaux Hindsight",
		description:
			"Au début de la session, crée dans la banque les modèles mentaux intégrés manquants (project-conventions, project-decisions, user-preferences).",
	},
	"hindsight.mentalModelMaxTokens": { label: "Limite de jetons des modèles mentaux" },
	"hindsight.mentalModelMaxRenderChars": {
		label: "Longueur maximale du rendu des modèles mentaux Hindsight (caractères)",
	},
	"ttsr.enabled": {
		label: "TTSR",
		description:
			"Interrompt l’agent pendant la diffusion en continu si la sortie correspond au motif d’une règle (règles de flux à remontée temporelle)",
	},
	"ttsr.judge": {
		label: "Règles avec vérification",
		description:
			"Pour chaque règle `question`, demande au rôle de modèle judge de vérifier les réponses terminées, le raisonnement et les appels d’outils ; si la réponse est « oui », ajoute la règle sous forme d’avertissement",
	},
	"ttsr.contextMode": {
		label: "Mode de contexte TTSR",
		description: "Traitement de la sortie partielle lorsque TTSR se déclenche",
	},
	"ttsr.interruptMode": {
		label: "Mode d’interruption TTSR",
		description:
			"Détermine quand interrompre la diffusion en continu et quand ajouter un avertissement après son achèvement",
	},
	"ttsr.repeatMode": {
		label: "Mode de répétition TTSR",
		description:
			"Détermine comment les règles peuvent se répéter : une fois par session ou après un intervalle entre les messages",
	},
	"ttsr.repeatGap": {
		label: "Intervalle de répétition TTSR",
		description: "Nombre de messages avant qu’une règle puisse se déclencher à nouveau",
	},
	"ttsr.builtinRules": {
		label: "Règles intégrées",
		description:
			"Charge les règles par défaut fournies avec l’agent (désactivation individuelle via ttsr.disabledRules)",
	},
	"ttsr.disabledRules": {
		label: "Règles désactivées",
		description: "Noms des règles à ignorer complètement (intégrées et personnalisées)",
	},
	"edit.mode": {
		label: "Mode de modification",
		description: "Choisit la variante de l’outil de modification (replace, patch, hashline ou apply_patch)",
	},
	"edit.modelVariants": {
		label: "Variantes de modèles pour l’édition",
	},
	"edit.fuzzyMatch": {
		label: "Correspondance approximative",
		description: "Accepte les correspondances à haut niveau de confiance en cas de différences d’espacement",
	},
	"edit.fuzzyThreshold": {
		label: "Seuil de correspondance approximative",
		description: "Seuil de similarité (0–1) pour accepter une correspondance approximative",
	},
	"edit.streamingAbort": {
		label: "Interruption en cas d’erreur d’aperçu",
		description: "Interrompt les appels de modification en cours de diffusion si l’aperçu du correctif échoue",
	},
	"edit.recoverInlineEdits": {
		label: "Récupérer les modifications intégrées au texte",
		description:
			"Exécuter les modifications produites par le modèle sous forme de texte brut en les convertissant en appels à l’outil de modification",
	},
	"edit.blockAutoGenerated": {
		label: "Bloquer les fichiers générés automatiquement",
		description:
			"Interdire la modification des fichiers qui semblent générés automatiquement (protoc, sqlc, swagger, etc.)",
	},
	"edit.enforceSeenLines": {
		label: "Exiger des lignes déjà consultées",
		description:
			"Refuser les modifications portant sur des lignes qui n’ont pas été entièrement affichées lors d’un précédent appel à read ou d’une recherche",
	},
	"edit.blackbox.enabled": {
		label: "Consigner les erreurs d’analyse syntaxique",
		description:
			"Ajouter l’intégralité du texte source avant et après la modification si celle-ci provoque une erreur d’analyse AST",
	},
	"edit.autoRepair.enabled": {
		label: "Réparer automatiquement les erreurs d’analyse syntaxique",
		description:
			"Si le fichier modifié échoue à l’analyse AST, demander au modèle smol de corriger la partie défectueuse (vérifier par une nouvelle analyse ; en cas d’échec, afficher un avertissement)",
	},
	"pty.notify": {
		label: "Notifications du terminal",
		description: "Signaler lorsqu’un terminal interactif (bash `pty`) attend votre intervention",
	},
	"edit.magic.model": {
		label: "Modèle Magic Edit",
		description:
			"Sélecteur de modèle ou alias de rôle (@slow) pour le modèle qui effectue les modifications en mode magic ; laisser vide pour utiliser le rôle smol",
	},
	"mcp.shared": {
		label: "Serveurs MCP partagés",
		description:
			"Exécuter les serveurs MCP via un démon afin que toutes les instances omp partagent un même processus par serveur ainsi que le catalogue d’outils mis en cache. Les serveurs nécessitant le maintien d’une session conservent un processus distinct par instance (retour automatique à un serveur privé si le partage est indisponible)",
	},
	"mcp.idleStopMinutes": {
		label: "Arrêter les serveurs MCP inactifs",
		description:
			"Arrêter les serveurs MCP partagés après ce nombre de minutes d’inactivité ; ils redémarrent à la requête suivante",
	},
	"binja.installDir": {
		label: "Dossier d’installation de Binary Ninja",
		description:
			"Dossier contenant la bibliothèque principale de Binary Ninja, ou le paquet .app sous macOS ; laisser vide pour utiliser, dans l’ordre, $BN_INSTALL_DIR, le fichier lastrun du dossier utilisateur de Binary Ninja, puis les emplacements d’installation par défaut",
	},
	"binja.python": {
		label: "Python de Binary Ninja",
		description:
			"Interpréteur Python 3 capable de charger l’API Binary Ninja depuis le dossier python de l’installation ; laisser vide pour une détection automatique",
	},
	"tools.artifactSpillThreshold": {
		label: "Seuil de transfert de la sortie des outils vers un artefact (Ko)",
		description:
			"Les sorties d’outils dépassant ce seuil sont enregistrées sous forme d’artefacts ; leur fin reste affichée directement.",
	},
	"tools.artifactTailBytes": {
		label: "Taille de la fin de l’artefact (Ko)",
		description:
			"Quantité de contenu de fin conservée dans l’affichage direct lorsque la sortie est transférée vers un artefact",
	},
	"tools.artifactHeadBytes": {
		label: "Taille du début de l’artefact (Ko)",
		description:
			"Quantité de contenu du début conservée dans l’affichage direct avec la fin lorsque la sortie est transférée vers un artefact (la partie centrale est omise). 0 conserve uniquement la fin.",
	},
	"tools.outputMaxColumns": {
		label: "Limite de largeur de la sortie",
		description:
			"Limiter le nombre d’octets par ligne pour les sorties d’outils diffusées en continu (bash, python, js eval) et `read`. Les lignes longues sont tronquées par des points de suspension ; les octets restants jusqu’au saut de ligne suivant sont ignorés. 0 désactive la limite.",
	},
	"tools.artifactTailLines": {
		label: "Nombre de lignes de fin de l’artefact",
		description:
			"Nombre maximal de lignes de fin conservées dans l’affichage direct lorsque la sortie est transférée vers un artefact",
	},
	"tools.artifactMaxBytes": {
		label: "Taille maximale des artefacts (Mo)",
		description:
			"Taille maximale d’un artefact pour les sorties d’outils diffusées en continu (bash, python, js eval). Pour les sorties longues, le début (jusqu’à 3 Mo) et le reste prélevé à la fin sont conservés ; un avis de troncature est inséré au milieu. 0 = aucune limite.",
	},
	readLineNumbers: {
		label: "Numéros de ligne",
		description: "Ajouter par défaut les numéros de ligne aux résultats de read",
	},
	"read.defaultLimit": {
		label: "Limite de lecture par défaut",
		description: "Nombre de lignes renvoyées par défaut lorsque l’agent appelle read sans définir de limite",
	},
	"read.renderMarkdown": {
		label: "Aperçu Markdown",
		description: "Afficher les résultats de read en Markdown mis en forme dans le terminal plutôt qu’en texte brut",
	},
	"read.summarize.enabled": {
		label: "Résumé à la lecture",
		description: "Renvoyer un résumé structuré du code lorsque read est appelé sans sélecteur explicite",
	},
	"read.summarize.prose": {
		label: "Résumer le texte",
		description: "Renvoyer un résumé structuré pour les fichiers Markdown et le texte brut",
	},
	"read.summarize.minBodyLines": {
		label: "Nombre minimal de lignes du corps à résumer",
		description:
			"Longueur minimale d’un corps ou d’un littéral multiligne à partir de laquelle le résumé de read le replie",
	},
	"read.summarize.minCommentLines": {
		label: "Nombre minimal de lignes de commentaire à résumer",
		description: "Longueur minimale d’un commentaire de bloc à partir de laquelle le résumé de read le replie",
	},
	"read.summarize.minTotalLines": {
		label: "Longueur minimale du fichier pour un résumé de read",
		description:
			"Les fichiers comportant moins de lignes sont lus intégralement plutôt que sous forme de résumé structuré",
	},
	"read.summarize.unfoldUntil": {
		label: "Taille cible du résumé de read après développement",
		description:
			"Développer les sections omises par parcours en largeur jusqu’à ce que le résumé comporte au moins ce nombre de lignes visibles. 0 conserve uniquement les omissions du niveau extérieur.",
	},
	"read.summarize.unfoldLimit": {
		label: "Limite supérieure du résumé de read après développement",
		description:
			"Limite stricte de la taille du résumé lors du parcours en largeur. Le développement est ignoré si le nombre de lignes dépliées dépasse la limite ; la section reste repliée et le traitement se poursuit avec les autres sections.",
	},
	"read.toolResultPreview": {
		label: "Aperçu intégré de read",
		description: "Afficher les résultats de read dans la transcription plutôt qu’une ligne de résumé",
	},
	"ssh.multiplexing": {
		label: "Multiplexage SSH",
		description:
			"Partager une connexion OpenSSH ControlMaster par hôte pour les opérations ssh://. Si désactivé, conserver la configuration OpenSSH sans remplacer les options de multiplexage.",
	},
	"toolInterceptor.enabled": {
		label: "Intercepter les appels d’outils",
		description: "Bloquer les appels d’outils selon des motifs ou des évaluations avant de demander une approbation.",
	},
	"toolInterceptor.rules": { label: "Règles d’interception des appels d’outils" },
	"tools.approval": {
		label: "Règles d’approbation des outils",
		description:
			"Règles d’approbation propres à chaque outil. Définir allow pour approuver automatiquement, prompt pour demander une approbation ou deny pour bloquer. Ces règles spécifiques s’appliquent dans tous les modes d’approbation.",
	},
	"tools.approvalMode": {
		label: "Approbation des appels d’outils",
		description:
			"Comportement par défaut pour l’approbation des appels d’outils. « Toujours demander » n’approuve automatiquement que les outils de lecture. « Demander et mémoriser » demande également une approbation avant la lecture et peut mémoriser les autorisations par fichier ou dossier. « Écriture » approuve automatiquement la lecture et l’écriture dans l’espace de travail. « Yolo » approuve automatiquement tous les niveaux ; les règles de l’utilisateur peuvent toujours exiger une approbation ou bloquer un appel.",
	},
	"todo.backend": {
		label: "Stockage de la liste des tâches",
		description:
			"Extension recevant une copie de la liste des tâches ; le mode natif conserve la liste uniquement dans la session",
	},
	"todo.enabled": {
		label: "Liste des tâches",
		description: "Activer l’outil todo pour suivre les tâches",
	},
	"todo.reminders": {
		label: "Rappels de tâches",
		description:
			"Rappelle à l’agent les tâches en attente en cours d’exécution et avant l’arrêt. Désactiver ce réglage coupe aussi les rappels en cours d’exécution.",
	},
	"todo.remindersMax": {
		label: "Limite des rappels de tâches",
		description: "Nombre maximal de rappels de tâches",
	},
	"todo.eager": {
		label: "Création automatique de listes de tâches",
		description:
			"Fréquence à laquelle suggérer la création automatique d’une liste de tâches après le premier message",
	},
	"tasks.todoClearDelay": {
		label: "Délai de nettoyage automatique des tâches",
		description: "Délai avant de supprimer les tâches terminées ou abandonnées du widget todo",
	},
	"glob.enabled": {
		label: "Glob",
		description: "Activer l’outil glob pour rechercher des fichiers à l’aide de motifs glob",
	},
	"grep.enabled": {
		label: "Grep",
		description: "Activer l’outil grep pour rechercher du contenu à l’aide d’expressions régulières",
	},
	"grep.contextBefore": {
		label: "Contexte grep avant la correspondance",
		description: "Nombre de lignes de contexte avant chaque correspondance grep",
	},
	"grep.contextAfter": {
		label: "Contexte grep après la correspondance",
		description: "Nombre de lignes de contexte après chaque correspondance grep",
	},
	"astGrep.enabled": {
		label: "Recherche AST",
		description: "Activer l’outil ast_grep pour effectuer des recherches structurelles fondées sur l’AST",
	},
	"astEdit.enabled": {
		label: "Modification AST",
		description: "Activer l’outil ast_edit pour transformer la structure AST",
	},
	"act.enabled": {
		label: "Act (actions guidées par le modèle d’évaluation)",
		description: "Permet au modèle d’évaluation de sélectionner un élément décrit ou de vérifier l’écran.",
	},
	"find.enabled": {
		label: "Recherche (grep sémantique)",
		description:
			"Rechercher des fichiers et des plages de lignes selon leur sens, plutôt que par simple correspondance textuelle comme avec grep. Le mode automatique active find lorsque le premier candidat disponible pour le rôle judge utilise un évaluateur natif, tel que TypeSafe Jev.",
	},
	"debug.enabled": {
		label: "Débogage",
		description: "Activer l’outil debug pour le débogage fondé sur DAP",
	},
	"launch.enabled": {
		label: "Services",
		description:
			"Activer les services bash nommés et la surveillance proc:// pour les processus persistants partagés du projet",
	},
	"speechgen.enabled": {
		label: "Synthèse vocale",
		description:
			"Activer l’outil tts pour synthétiser des fichiers audio sur l’appareil (Kokoro) ou avec xAI Grok Voice",
	},
	"generate_image.enabled": {
		label: "Génération d’images",
		description:
			"Activer l’outil generate_image pour créer et modifier des images à partir de descriptions textuelles. Cet outil est exposé sous forme de commande d’outil lorsque tools.commands est activé.",
	},
	"generate_video.enabled": {
		label: "Génération de vidéos",
		description: "Active l’outil generate_video pour créer des fichiers MP4 avec un modèle vidéo configuré.",
	},
	"computer.enabled": {
		label: "Ordinateur",
		description:
			"Activer le prélude eval pour contrôler le bureau de la machine hôte depuis des scripts (captures d’écran, saisie, accessibilité)",
	},
	"ratchet.enabled": {
		label: "Ratchet",
		description: "Activer le prélude eval ratchet/hillclimb ; la commande /ratchet l’active pour la session en cours",
	},
	"archive.enabled": {
		label: "Archives",
		description:
			"Activer le prélude eval des archives en lecture seule : historique des instructions, projets récents, sessions précédentes et résumés",
	},
	"computer.display": {
		label: "Écran de l’ordinateur",
		description: "Écran de la fenêtre active (active), tous les écrans (all) ou identifiant système de l’écran",
	},
	"computer.maxWidth": {
		label: "Largeur des captures d’écran de l’ordinateur",
		description: "Largeur maximale des captures d’écran en pixels",
	},
	"computer.maxHeight": {
		label: "Hauteur des captures d’écran de l’ordinateur",
		description: "Hauteur maximale des captures d’écran en pixels",
	},
	"images.questionTimeoutMs": {
		label: "Délai d’expiration des questions sur les images",
		description:
			"Délai d’expiration de chaque requête au modèle de vision par ordinateur pour les questions sur les images via read avec le paramètre ?q=, en millisecondes. Si le fournisseur ne répond plus, la requête se termine rapidement par une erreur d’expiration au lieu d’attendre un arrêt manuel. La valeur 0 désactive ce délai.",
	},
	"checkpoint.enabled": {
		label: "Points de contrôle et annulation",
		description: "Activer les outils de création de points de contrôle et d’annulation du contexte",
	},
	"fetch.enabled": {
		label: "Lecture d’URL",
		description: "Autoriser l’outil read à télécharger et à traiter des URL",
	},
	"vault.enabled": {
		label: "Coffre Obsidian",
		description:
			"Activer les URL internes vault:// pour lire et modifier le contenu du coffre Obsidian via Obsidian CLI. Lorsque cette option est désactivée, les accès à vault:// sont refusés et les instructions d’écriture via vault:// sont retirées de l’invite système.",
	},
	"github.enabled": {
		label: "GitHub CLI",
		description:
			"Activer l’outil github (opérations sur les dépôts, tickets, demandes de fusion, différences, recherche, checkout, push et suivi des workflows Actions)",
	},
	"github.cache.enabled": {
		label: "Cache des vues GitHub",
		description:
			"Mettre en cache l’affichage des tickets et demandes de fusion dans ~/.omp/cache/github-cache.db afin d’éviter une nouvelle requête lors des lectures suivantes",
	},
	"github.cache.softTtlSec": {
		label: "TTL souple du cache GitHub",
		description:
			"Pendant cette durée, les lignes d’affichage des tickets et demandes de fusion sont renvoyées directement depuis le cache (en secondes ; 5 minutes par défaut)",
	},
	"github.cache.hardTtlSec": {
		label: "TTL strict du cache GitHub",
		description:
			"Après le TTL souple, la ligne est renvoyée depuis le cache et actualisée en arrière-plan ; après le TTL strict, elle est supprimée (en secondes ; 7 jours par défaut)",
	},
	"web_search.enabled": {
		label: "Recherche sur le Web",
		description: "Activer l’outil web_search pour obtenir les résultats les plus récents sur Internet",
	},
	"security.enabled": {
		label: "Sécurité",
		description:
			"Activer la planification et l’exécution d’audits de sécurité avec OMP, ainsi que l’espace de ressources security:// en lecture seule",
	},
	"ask.enabled": {
		label: "Questions",
		description: "Activer l’outil ask pour poser des questions interactives à l’utilisateur",
	},
	"tools.intentTracing": {
		label: "Description des intentions",
		description: "Exiger que l’agent décrive l’objectif de chaque appel d’outil avant de l’exécuter",
	},
	"tools.abortOnFabricatedResult": {
		label: "Arrêt en cas de résultat d’outil inventé",
		description:
			"Pour les appels d’outils intégrés, arrêter immédiatement le modèle s’il commence à inventer des résultats d’outil au milieu de sa réponse. Si cette option est désactivée, le modèle termine la génération et la suite inventée est supprimée.",
	},
	"tools.speculativeExecution.enabled": {
		label: "Exécution spéculative expérimentale",
		description:
			"Activer une première phase sûre et annulable : lectures locales vérifiées via des appels directs à read et des appels eval imbriqués. Les requêtes réseau, les réponses des fournisseurs et les écritures de fichiers en temps réel sont exclues de ce mode.",
	},
	"tools.speculativeExecution.maxInFlight": {
		label: "Parallélisme de l’exécution spéculative",
		description:
			"Nombre maximal de lectures locales vérifiées pouvant être exécutées avant l’envoi de l’appel normal.",
	},
	"tools.maxTimeout": {
		label: "Délai d’expiration maximal des outils",
		description:
			"Délai d’expiration maximal, en secondes, que l’agent peut définir pour un outil (0 = aucune limite)",
	},
	"async.enabled": {
		label: "Exécution asynchrone",
		description: "Activer les commandes bash asynchrones et l’exécution de tâches en arrière-plan",
	},
	"async.widgets": {
		label: "Widgets de tâches en temps réel",
		description:
			"Afficher un widget en temps réel pour chaque tâche en arrière-plan (graphiques, barres et grilles d’état issus de sa sortie) dans la carte d’attente, l’indicateur de tâche et le panneau des tâches. Le rôle de modèle `widget` (`smol` par défaut) rédige une spécification pour chaque tâche ; les mises à jour suivantes ne nécessitent aucun appel au modèle",
	},
	"async.maxJobs": {
		label: "Nombre maximal de tâches asynchrones",
	},
	"tools.xdev": {
		label: "Outils xd://",
		description:
			"Exposer les outils détectables peu utilisés sous forme de périphériques via des URL xd://, pilotés par read/write, plutôt que d’envoyer leurs schémas à chaque requête. Dans les sessions dont la liste explicite d’outils autorise read mais pas write, les périphériques sont connectés via un transport autorisant l’écriture uniquement sur les périphériques (en dehors des périphériques, seule la zone local:// est accessible en écriture). Désactiver cette option pour exposer tous les outils activés au premier niveau.",
	},
	"tools.xdevDocs": {
		label: "Documentation xd:// dans l’invite",
		description:
			"Choisir les périphériques connectés dont la documentation et le schéma seront intégrés à l’invite système. En mode « Outils intégrés uniquement », les outils principaux restent intégrés, tandis que la documentation MCP et celle des extensions sont chargées à la demande.",
	},
	"tools.xdevInlineDevices": {
		label: "Périphériques xd:// intégrés",
		description:
			"Si la documentation xd:// dans l’invite est réglée sur « Intégrés uniquement », intégrer les périphériques dynamiques dont les noms correspondent à ces motifs glob (par exemple mcp__context_mode_*). Le mode « Catalogue uniquement » ignore ce réglage.",
	},
	"tools.commands": {
		label: "Commandes d’outils",
		description:
			"Exposer les outils peu utilisés et détectables sous forme de commandes bash avec une aide `--help` générée à partir de leur schéma, plutôt que d’envoyer leurs schémas à chaque requête. Nécessite l’outil bash : les sessions sans bash conservent tous les outils activés au premier niveau. Désactiver cette option pour exposer tous les outils activés au premier niveau.",
	},
	"tools.commandDocs": {
		label: "Documentation des commandes d’outils dans l’invite",
		description:
			"Choisir les commandes exposées dont l’aide `--help` sera intégrée à l’invite système. En mode « Outils intégrés uniquement », les outils principaux restent intégrés, tandis que MCP et les extensions sont chargés à la demande.",
	},
	"tools.commandInline": {
		label: "Aide intégrée des commandes d’outils",
		description:
			"Lorsque la documentation des commandes d’outils dans l’invite est réglée sur « Outils intégrés uniquement », intégrer également les commandes dynamiques dont les noms correspondent à ces motifs glob (par exemple mcp__context_mode_*). Le mode « Catalogue uniquement » ignore ce réglage.",
	},
	"dev.autoqa": {
		label: "Assurance qualité automatique",
		description:
			"Envoyer automatiquement des rapports d’incident liés aux outils (commande report_issue). Activé par défaut ; le premier envoi demande votre consentement. Un refus désactive l’envoi jusqu’à sa réactivation explicite.",
	},
	"dev.autoqaPush.endpoint": {
		label: "Adresse d’envoi de l’assurance qualité automatique",
		description:
			"URL complète de réception des rapports d’assurance qualité automatique au format JSON (https://qa.omp.sh/v1/grievances par défaut)",
	},
	"dev.autoqaPush.token": {
		label: "Jeton d’envoi du contrôle qualité automatique",
	},
	"dev.autoqaConsent": {
		label: "Consentement au contrôle qualité automatique",
	},
	"lsp.enabled": {
		label: "LSP",
		description: "Activer l’outil lsp pour analyser le code (définitions, références, diagnostics, renommage)",
	},
	"lsp.lazy": {
		label: "Démarrage différé de LSP",
		description:
			"Démarrer le serveur de langage à la première utilisation (outil lsp ou modification d’un fichier de type approprié), plutôt qu’au début de la session",
	},
	"lsp.shared": {
		label: "Serveurs de langage partagés",
		description:
			"Lancer les serveurs de langage via le démon de courtage du projet. Chaque connexion lance son propre serveur. Lorsqu’une autre instance omp est en cours d’exécution dans le projet, un serveur libéré reste actif et la connexion suivante le réutilise au lieu d’effectuer un démarrage à froid (si le courtier est indisponible, un serveur dédié est utilisé)",
	},
	"lsp.formatOnWrite": {
		label: "Formatage à l’écriture",
		description: "Formater automatiquement les fichiers de code avec LSP après leur écriture",
	},
	"lsp.diagnosticsOnWrite": {
		label: "Diagnostics à l’écriture",
		description: "Afficher les diagnostics LSP après l’écriture d’un fichier de code",
	},
	"lsp.diagnosticsOnEdit": {
		label: "Diagnostics à la modification",
		description: "Afficher les diagnostics LSP après la modification d’un fichier de code",
	},
	"lsp.diagnosticsDeduplicate": {
		label: "Déduplication des diagnostics",
		description:
			"Ne pas réafficher les diagnostics LSP déjà émis après la modification d’un fichier ; afficher uniquement les diagnostics nouveaux ou modifiés",
	},
	"lsp.requestTimeout": {
		label: "Délai d’expiration des requêtes",
		description:
			"Nombre de secondes d’attente pour les diagnostics, les informations au survol et les autres réponses du serveur de langage lorsque l’agent ne définit pas de délai d’expiration. Pour les diagnostics arrivant tardivement après une modification, le délai d’attente est au moins égal à cette valeur. Augmenter cette valeur pour les serveurs dont le démarrage à froid est lent. Le paramètre timeout de l’outil lsp permet de modifier ce délai pour chaque appel.",
	},
	shellPath: {
		label: "Chemin de l’interpréteur de commandes",
	},
	"bash.enabled": {
		label: "Bash",
		description: "Activer l’outil bash pour exécuter des commandes shell",
	},
	"bash.allowCompoundCommands": {
		label: "Autoriser les commandes composées",
		description:
			"Exécuter la chaîne && entière pour chaque commande ; les autres commandes restent soumises à la politique habituelle et au mode d’approbation bash",
	},
	"bash.autoBackground.enabled": {
		label: "Exécution automatique de Bash en arrière-plan",
		description:
			"Faire passer automatiquement les commandes bash longues en arrière-plan et transmettre leurs résultats ultérieurement",
	},
	"bash.reapBackground": {
		label: "Nettoyage des processus en arrière-plan",
		description:
			"Rappeler à l’agent les processus Bash encore actifs en arrière-plan (`cmd &`, `nohup`) et arrêter les processus lancés avec `&` à la fin de la session, sauf ceux enregistrés comme services. Désactivé en mode RPC.",
	},
	"bash.gitGuard": {
		label: "Protection Git",
		description:
			"Refuser les commandes git exécutées via l’outil bash qui suppriment ou déplacent le travail partagé : stash, reset --hard ou réinitialisation vers un autre commit, ainsi que checkout/switch/restore en dehors des conflits de fusion ou de rebasage",
	},
	"bash.patterns": {
		label: "Motifs d’approbation Bash",
		description:
			"Règles ordonnées d’approbation des commandes bash. Chaque entrée comporte les champs match et approval ; seul le caractère générique '*' est pris en charge.",
	},
	"bashInterceptor.enabled": {
		label: "Intercepteur Bash",
		description: "Intercepter les commandes shell disposant déjà d’un outil dédié",
	},
	"bashInterceptor.patterns": {
		label: "Motifs d’interception Bash",
	},
	"bash.direnv": {
		label: "Chargement automatique de direnv",
		description:
			"Charger automatiquement le fichier `.envrc` du dépôt direnv/devenv dans la session bash afin de rendre les outils devenv et les variables d’environnement disponibles sans exécuter manuellement `direnv exec`. La liste d’autorisation de direnv est respectée : un fichier `.envrc` non autorisé par `direnv allow` n’est jamais exécuté",
	},
	"bash.direnvLoadTimeoutMs": {
		label: "Délai d’expiration du chargement de direnv (ms)",
		description:
			"Délai d’attente maximal pour le premier `direnv export` (le démarrage à froid de devenv peut prendre du temps) ; à l’expiration du délai, la session continue sans l’environnement direnv",
	},
	"shellMinimizer.enabled": {
		label: "Réduire la sortie du shell",
		description: "Réduit les sorties détaillées du shell (git, npm, cargo, etc.) avant de les envoyer à l’agent",
	},
	"shellMinimizer.settingsPath": {
		label: "Chemin des paramètres de réduction des sorties de commandes",
	},
	"shellMinimizer.only": {
		label: "Commandes à inclure dans la réduction des sorties",
	},
	"shellMinimizer.except": {
		label: "Commandes à exclure de la réduction des sorties",
	},
	"shellMinimizer.maxCaptureBytes": {
		label: "Taille maximale des sorties capturées (octets)",
	},
	"shellMinimizer.sourceOutlineLevel": {
		label: "Niveau de synthèse du code source de Shell Minimizer",
		description: "Mode de synthèse du code source pour cat/read : default ou aggressive",
	},
	"shellMinimizer.legacyFilters": {
		label: "Anciens filtres de réduction des sorties",
	},
	"bash.autoBackground.thresholdMs": {
		label: "Délai de passage automatique de Bash en arrière-plan (ms)",
	},
	"eval.py": {
		label: "Environnement d’exécution Python pour eval",
		description: "Permet à l’outil eval de transmettre les cellules Python au noyau IPython",
	},
	"eval.js": {
		label: "Environnement d’exécution JavaScript pour eval",
		description: "Permet à l’outil eval de transmettre les cellules JavaScript à l’environnement d’exécution intégré",
	},
	"eval.autoProvision": {
		label: "Préparer l’environnement eval",
		description:
			"Crée automatiquement un environnement de paquets JavaScript géré pour eval lors de la première installation",
	},
	"eval.tools.enabled": {
		label: "Outils définis dans eval",
		description:
			"Permet aux cellules eval de définir des outils (@tool en Python, tool(fn) en JS) que les sous-agents task, agent() et workpool() peuvent appeler",
	},
	"eval.workpool.freshAgents": {
		label: "Nouveaux agents Workpool",
		description:
			"Crée un nouveau sous-agent pour chaque élément de workpool au lieu de réutiliser les agents de traitement ou de regrouper les éléments en attente",
	},
	"eval.autoBackground.enabled": {
		label: "Exécution automatique d’eval en arrière-plan",
		description:
			"Fait automatiquement passer les cellules eval longues à exécuter en arrière-plan et transmet leurs résultats ultérieurement",
	},
	"eval.autoBackground.thresholdMs": {
		label: "Délai de passage automatique des évaluations en arrière-plan (ms)",
	},
	"python.kernelMode": {
		label: "Mode du noyau Python",
		description: "Conserve le noyau IPython entre les appels eval ou en démarre un nouveau à chaque appel",
	},
	"python.interpreter": {
		label: "Interpréteur Python",
		description:
			"Chemin facultatif vers un exécutable Python spécifique. S’il est défini, la détection automatique de l’environnement d’exécution Python est ignorée.",
	},
	"task.isolation.enabled": {
		label: "Autoriser les sous-agents isolés",
		description:
			"Permet d’isoler chaque tâche avec `isolated: true` ; les autres tâches s’exécutent dans la copie de travail partagée",
	},
	"isolation.backend": {
		label: "Mécanisme d’isolation",
		description: "Mécanisme d’isolation des sous-agents et de clonage des worktrees",
	},
	"worktree.clone": {
		label: "Cloner la copie de travail dans un worktree",
		description:
			"Les nouveaux worktrees créés par les commandes `github pr_checkout` et `git worktree add` dans bash démarrent sous forme de clones par copie sur écriture de la copie de travail actuelle, ce qui conserve les artefacts ignorés (node_modules, target). Si le système de fichiers ne prend pas en charge le clonage, une copie de travail classique est utilisée.",
	},
	"worktree.cleanSource": {
		label: "Nettoyer la copie de travail source lors de /wt",
		description:
			"Lors de la création d’un worktree avec la commande `/wt`, déplace les modifications, puis réinitialise les modifications des fichiers suivis et supprime les fichiers non suivis de la copie de travail source",
	},
	"worktree.onStart": {
		label: "Worktree au démarrage",
		description: "Détermine si les nouvelles sessions interactives démarrent dans un nouveau worktree lié",
	},
	"worktree.onExit": {
		label: "Worktree à la fermeture",
		description:
			"Action à effectuer à la fermeture pour les worktrees créés après le démarrage d’omp (au démarrage ou avec la commande `/wt`)",
	},
	"task.isolation.apply": {
		label: "Appliquer les modifications isolées",
		description:
			"Applique automatiquement les modifications des tâches isolées réussies à la copie de travail parente ; désactivez cette option pour conserver les artefacts sous forme de correctifs ou de branches.",
	},
	"task.isolation.merge": {
		label: "Stratégie de fusion des tâches isolées",
		description:
			"Méthode d’intégration des modifications des tâches isolées (application de correctifs ou fusion de branches)",
	},
	"task.isolation.commits": {
		label: "Style de commit des tâches isolées",
		description:
			"Style des messages de commit pour les modifications dans les dépôts enfants (générique ou généré par l’IA)",
	},
	"worktree.base": {
		label: "Répertoire racine des worktrees",
		description:
			"Répertoire racine des worktrees gérés par l’agent : les clones isolés des tâches, les extractions de PR via `github` et le nettoyage via `omp worktree` utilisent tous ce répertoire. Si aucune valeur n’est définie, ~/.omp/wt est utilisé. Le chemin doit être absolu ou relatif à ~ ; les chemins relatifs sont ignorés. La variable d’environnement OMP_WORKTREE_DIR remplace cette valeur.",
	},
	"task.eager": {
		label: "Priorité à la délégation des tâches",
		description: "Degré de recours aux sous-agents pour déléguer le travail",
	},
	"task.batch": {
		label: "Appels de tâches par lots",
		description:
			"Fait passer l’outil task en mode par lots : un appel contient { context, tasks[] }, avec un sous-agent par élément, un agent facultatif pour chaque élément (par défaut, l’agent défini par la politique de lancement de la session), une isolation par élément et un contexte partagé obligatoire ajouté au début de chaque mission. Avec async.enabled=true, chaque lancement s’exécute comme un agent indépendant en arrière-plan, avec le cycle de vie habituel d’inactivité et de suspension ; sinon, l’appel est bloquant jusqu’à la réception des résultats consolidés. Désactivez cette option pour rétablir le schéma à plat à lancement unique.",
	},
	"task.structured": {
		label: "Résultats structurés des tâches",
		description:
			"Ajoute les paramètres outputSchema/schemaMode à l’outil task et renvoie les résultats des sous-agents via l’outil yield, avec validation selon le schéma de sortie de l’agent appelant ou du sous-agent. En mode désactivé, les sous-agents de task ne disposent pas de l’outil yield et renvoient leur message final en texte brut, à l’exception des agents ayant le paramètre structured: true. Les exécutions eval agent()/workpool renvoient toujours des résultats structurés.",
	},
	"task.speculativeLaunch": {
		label: "Lancement spéculatif des tâches",
		description:
			"Lance chaque sous-agent d’un lot dès que la transmission de son élément tasks[] est terminée, sans attendre l’appel task complet. Les agents déjà lancés sont arrêtés si l’appel complet échoue à la validation, est bloqué ou si ses arguments changent. Nécessite l’approbation automatique de task et l’absence de gestionnaires du cycle de vie des outils fournis par des extensions.",
	},
	"task.enableEffort": {
		label: "Niveau d’effort par tâche",
		description:
			"Ajoute le paramètre facultatif effort au lancement de task pour permettre à l’agent appelant de remplacer le niveau de raisonnement de chaque sous-agent",
	},
	"task.maxConcurrency": {
		label: "Nombre maximal de tâches simultanées",
		description: "Nombre maximal de sous-agents exécutés simultanément",
	},
	"task.enableLsp": {
		label: "LSP pour les sous-agents",
		description:
			"Permet aux sous-agents lancés par l’outil task d’utiliser l’outil lsp. Désactivé par défaut pour réduire le coût des sous-agents ; activez cette option si la délégation avec prise en charge LSP justifie les jetons supplémentaires.",
	},
	"task.maxRecursionDepth": {
		label: "Profondeur maximale de récursion des tâches",
		description: "Profondeur jusqu’à laquelle les sous-agents peuvent lancer leurs propres sous-agents",
	},
	"task.maxRuntimeMs": {
		label: "Durée d’exécution maximale des sous-agents",
		description:
			"Limite stricte du temps réel d’exécution de chaque sous-agent (ms). La valeur 0 désactive la limite. Protection supplémentaire contre les blocages de flux côté fournisseur non détectés par le dispositif de surveillance de la sortie ; entraîne l’arrêt normal du sous-agent avec le motif « délai dépassé ».",
	},
	"task.completionProbe": {
		label: "Sondage de progression des sous-agents",
		description:
			"Demande aux sous-agents en cours d’exécution d’estimer leur avancement via une requête auxiliaire pouvant être mise en cache, par exemple /btw : après 2, 5, 10 et 30 minutes, puis toutes les heures. L’estimation s’affiche à côté du sous-agent dans les vues wait et task. Seuls les sous-agents lancés par l’agent principal de la session interactive reçoivent ces demandes ; aucun sondage n’est effectué lors des exécutions print, RPC, ACP et SDK.",
	},
	"task.agentIdleTtlMs": {
		label: "Durée de conservation des agents inactifs",
		description:
			"Durée de conservation en mémoire des sous-agents inactifs avant leur suspension sur disque (ms). Les agents suspendus sont automatiquement restaurés lorsqu’ils reçoivent un message ou sont repris. La valeur 0 conserve les agents inactifs en mémoire jusqu’à la fermeture.",
	},
	"task.softRequestBudget": {
		label: "Limite souple de requêtes des sous-agents",
		description:
			"Limite souple du nombre de requêtes par sous-agent (nombre de requêtes de l’assistant par exécution). Lorsqu’elle est dépassée, le système ajoute une instruction demandant de terminer (voir task.softRequestBudgetNotice) ; à 1,5 fois la limite, l’exécution est arrêtée de force et l’agent doit transmettre ses résultats partiels. La valeur 0 désactive la limite. Les agents intégrés scout/sonic ont une limite spécifique inférieure ; une valeur inférieure à cette limite s’applique donc également à eux. Le paramètre task.agentSoftRequestBudget remplace cette limite pour l’agent indiqué.",
	},
	"task.agentSoftRequestBudget": {
		label: "Limite souple de requêtes par agent",
		description:
			"Remplace task.softRequestBudget selon le nom de l’agent ; la valeur 0 désactive cette protection pour l’agent concerné.",
	},
	"task.softRequestBudgetNotice": {
		label: "Notification de limite souple de requêtes",
		description:
			"Ajoute une instruction lorsqu’un sous-agent dépasse la limite souple de requêtes et lui demande de terminer avant l’arrêt forcé à 1,5 fois la limite.",
	},
	"task.maxEffort": {
		label: "Niveau d’effort maximal au lancement",
		description:
			"Niveau de raisonnement maximal autorisé pour le paramètre effort lors d’un lancement via task. Une valeur inférieure empêche l’agent appelant de dépasser cette limite pour les sous-agents ; la valeur par défaut conserve toute la plage du modèle.",
	},
	"task.disabledAgents": {
		label: "Agents de tâches désactivés",
	},
	"task.agentModelOverrides": {
		label: "Modèles personnalisés par agent",
	},
	"task.agentServiceTierOverrides": {
		label: "Niveaux de service personnalisés par agent",
	},
	"task.agentCompactionThresholdOverrides": {
		label: "Seuils de compactage personnalisés par agent",
	},
	"task.agentAccountPools": {
		label: "Groupes de comptes par agent",
	},
	"task.agentPrewalk": {
		label: "Exploration préalable par les agents",
	},
	"task.agentAdvisor": {
		label: "Conseiller des agents",
	},
	"task.prewalk": {
		label: "Exploration préalable pour les appels task ordinaires",
		description:
			"Activer Prewalk pour le sous-agent standard intégré à `task` : il démarre sur le modèle sélectionné, élabore un plan et commence l’implémentation, puis transfère le travail au rôle 'smol' lors de la première modification ou écriture. Les réglages propres à chaque agent (task.agentPrewalk, définis via le centre /agents) et le champ d’en-tête `prewalk` des agents personnalisés fonctionnent indépendamment de cette option.",
	},
	"task.showResolvedModelBadge": {
		label: "Afficher le modèle sélectionné",
		description:
			"Afficher l’identifiant du modèle réellement utilisé par chaque sous-agent dans la ligne d’état du widget task",
	},
	"plan.enabled": {
		label: "Mode planification",
		description: "Activer le mode planification pour explorer et planifier en lecture seule avant l’exécution",
	},
	"plan.defaultOnStartup": {
		label: "Démarrer en mode planification",
		description: "Passer automatiquement en mode planification au démarrage de chaque nouvelle session",
	},
	"plan.autosave": {
		label: "Enregistrer automatiquement les plans",
		description:
			"Enregistrer automatiquement sur disque les plans confirmés après avoir quitté le mode planification",
	},
	"plan.autosaveDir": {
		label: "Dossier d’enregistrement automatique",
		description:
			"Dossier des plans enregistrés automatiquement. Accepte les chemins avec ~, les chemins absolus et les chemins relatifs à cwd. Si ce champ est vide, utilise <project>/.omp/plans/.",
	},
	"goal.enabled": {
		label: "Mode objectif",
		description: "Activer le mode objectif pour chaque session et l’outil masqué goal",
	},
	"goal.statusInFooter": {
		label: "État de l’objectif en pied de page",
		description: "Afficher la limite de jetons à côté de l’indicateur d’objectif dans la ligne d’état",
	},
	"goal.continuationModes": {
		label: "Modes de poursuite de l’objectif",
		description:
			'Modes d’exécution dans lesquels un objectif actif peut se poursuivre automatiquement entre les tours ("interactive", "rpc")',
	},
	"title.icons": {
		label: "Icônes de titre",
		description:
			"Icônes et codes courts placés au début des nouveaux titres de session générés automatiquement ou définis via /rename",
	},
	"title.generator": {
		label: "Générateur de titres",
		description: "Méthode de génération des titres des sessions sans nom à partir des messages de l’utilisateur",
	},
	"title.refreshOnReplan": {
		label: "Actualiser le titre lors de la replanification",
		description:
			"Actualiser automatiquement le titre de session généré automatiquement après une replanification avec todo init, si l’utilisateur n’a pas défini le titre",
	},
	extensions: {
		label: "Extensions",
	},
	disabledExtensions: {
		label: "Extensions désactivées",
	},
	"skills.registryUrl": {
		label: "Registre de compétences",
		description:
			"Registre Skillshare utilisé par la commande `omp skill` pour installer, rechercher et publier des compétences (https://host[:port])",
	},
	"skills.enabled": {
		label: "Activer les compétences",
	},
	"skills.enableSkillCommands": {
		label: "Commandes de compétences",
		description: "Enregistrer les compétences en tant que commandes /skill:name",
	},
	"skills.enableCodexUser": {
		label: "Activer les compétences utilisateur de Codex",
	},
	"skills.enableClaudeUser": {
		label: "Activer les compétences utilisateur de Claude",
	},
	"skills.enableClaudeProject": {
		label: "Activer les compétences de projet de Claude",
	},
	"skills.enablePiUser": {
		label: "Activer les compétences utilisateur de Pi",
	},
	"skills.enablePiProject": {
		label: "Activer les compétences de projet de Pi",
	},
	"skills.enableAgentsUser": {
		label: "Activer les compétences utilisateur des agents",
	},
	"skills.enableAgentsProject": {
		label: "Activer les compétences de projet des agents",
	},
	"skills.customDirectories": {
		label: "Dossiers personnalisés des compétences",
	},
	"skills.ignoredSkills": {
		label: "Compétences ignorées",
	},
	"skills.includeSkills": {
		label: "Compétences à inclure",
	},
	"commands.enableClaudeUser": {
		label: "Commandes utilisateur Claude",
		description: "Charger les commandes depuis ~/.claude/commands/",
	},
	"commands.enableClaudeProject": {
		label: "Commandes de projet Claude",
		description: "Charger les commandes depuis .claude/commands/",
	},
	"commands.enableOpencodeUser": {
		label: "Commandes utilisateur OpenCode",
		description: "Charger les commandes depuis ~/.config/opencode/commands/",
	},
	"commands.enableOpencodeProject": {
		label: "Commandes de projet OpenCode",
		description: "Charger les commandes depuis .opencode/commands/",
	},
	"extensionHandlers.toolCallTimeoutMs": {
		label: "Délai d’expiration des gestionnaires d’appels d’outils (ms)",
		description:
			"Durée maximale d’exécution, positive et finie, des gestionnaires tool_call des extensions ; les valeurs non valides sont remplacées par 30000 ms, et le temps d’attente des boîtes de dialogue OMP n’est pas comptabilisé",
	},
	"exa.enabled": {
		label: "Exa",
		description: "Activer le fournisseur de recherche web Exa",
	},
	"exa.searchDelayMs": {
		label: "Délai entre les recherches Exa",
		description:
			"Délai minimal entre les requêtes de recherche web Exa, en millisecondes ; définir sur 0 pour désactiver ce délai",
	},
	"searxng.endpoint": {
		label: "Point de terminaison SearXNG",
		description: "URL de base de l’instance SearXNG auto-hébergée utilisée pour la recherche web",
	},
	"searxng.token": {
		label: "Jeton SearXNG",
	},
	"searxng.basicUsername": {
		label: "Nom d’utilisateur pour l’authentification de base SearXNG",
	},
	"searxng.basicPassword": {
		label: "Mot de passe pour l’authentification de base SearXNG",
	},
	"searxng.categories": {
		label: "Catégories SearXNG",
	},
	"searxng.engines": {
		label: "Moteurs de recherche SearXNG",
	},
	"searxng.language": {
		label: "Langue de SearXNG",
	},
	"searxng.safesearch": {
		label: "Filtrage des contenus sensibles de SearXNG",
	},
	"browser.enabled": {
		label: "Navigateur",
		description:
			"Activer le module de prélude browser eval pour automatiser Chromium à l’aide de scripts (Puppeteer)",
	},
	"browser.cdpUrl": {
		label: "URL CDP du navigateur",
		description:
			"Point de terminaison de découverte HTTP CDP par défaut (par exemple http://127.0.0.1:9222) auquel se connecter au lieu de lancer un navigateur. Les paramètres app.cdp_url ou app.path explicitement définis lors de l’appel de l’outil sont prioritaires.",
	},
	"browser.relay": {
		label: "Relais de navigateur",
		description:
			"Contrôler vos onglets Chrome via le relais de navigateur omp. Installer l’extension une seule fois (`omp browser-relay install`) ; le serveur relais démarre automatiquement lorsque le prélude browser en a besoin. Ce réglage est prioritaire sur l’URL CDP du navigateur ; définir PI_BROWSER_RELAY=0 ou PI_BROWSER_RELAY=1 pour le remplacer.",
	},
	"browser.relayUrl": {
		label: "URL du relais de navigateur",
		description: "Point de terminaison du relais de navigateur omp (par défaut http://127.0.0.1:9224).",
	},
	"browser.headless": {
		label: "Navigateur sans interface graphique",
		description: "Lancer le navigateur sans interface graphique (désactiver pour afficher l’interface du navigateur)",
	},
	"browser.cmux": {
		label: "Navigateur cmux",
		description:
			"Utiliser les surfaces cmux WKWebView pour automatiser le navigateur lorsqu’un socket cmux est disponible. Définir PI_BROWSER_CMUX=0 ou PI_BROWSER_CMUX=1 pour remplacer ce réglage.",
	},
	"browser.tern": {
		label: "Navigateur Tern",
		description:
			"Dans un volet Tern, ouvrir les onglets du navigateur sous forme de fenêtres en incrustation superposées au volet omp (vue web intégrée) plutôt que dans Chromium sans interface graphique ; si les fenêtres Tern ne sont pas disponibles, utiliser Chromium. Les paramètres app explicitement définis, le relais et l’URL CDP du navigateur sont prioritaires ; app.tern:false désactive ce mode pour une ouverture. Définir PI_BROWSER_TERN=0 ou PI_BROWSER_TERN=1 pour remplacer ce réglage.",
	},
	"browser.freezeOnTurnEnd": {
		label: "Suspendre les onglets du navigateur à la fin du tour de réponse",
		description:
			"Suspendre les onglets du navigateur en arrière-plan gérés par OMP à la fin du tour de réponse afin que les animations des pages ne consomment pas de ressources CPU/GPU pendant l’inactivité. Les onglets reprennent automatiquement à la prochaine utilisation ; spécifier persist:true lors de l’ouverture pour exclure un onglet de ce comportement.",
	},
	"browser.idleCloseSec": {
		label: "Délai de fermeture du navigateur en cas d’inactivité",
		description:
			"Fermer les onglets du navigateur en arrière-plan d’OMP et les fenêtres de navigateur en incrustation de Tern lorsqu’ils sont inactifs depuis plus longtemps que le nombre de secondes défini (0 = jamais ; ils sont tout de même fermés à la fin de la session). N’affecte pas les navigateurs utilisant le relais ou CDP, les navigateurs exécutés séparément, ni les onglets des autres sessions.",
	},
	"browser.screenshotDir": {
		label: "Dossier des captures d’écran",
		description:
			"Dossier d’enregistrement des captures d’écran. Si ce champ n’est pas défini, les images sont enregistrées dans des fichiers temporaires. Accepte ~. Exemples : ~/Downloads, ~/Desktop, /sdcard/Download (Android)",
	},
	"ida.enabled": {
		label: "IDA Pro",
		description:
			"Ouvrir dans IDA Pro (idalib) les fichiers exécutables lus avec la commande `read` et activer l’outil `ida` ; ce réglage est sans effet si IDA n’est pas installé",
	},
	"ida.python": {
		label: "Python pour IDA",
		description:
			"Interpréteur Python capable d’importer ida_domain et idapro ; laisser vide pour activer la détection automatique",
	},
	"ida.installDir": {
		label: "Dossier d’installation d’IDA",
		description:
			"Dossier contenant libidalib, exporté sous la variable IDADIR ; laisser vide pour activer la détection automatique ($IDADIR, ida-config.json, chemins d’installation standard)",
	},
	"ida.maxOpen": {
		label: "Nombre maximal de bases de données IDA ouvertes",
		description:
			"Nombre maximal de bases de données IDA ouvertes simultanément par projet (démons omp.ida.* dans omp ps) ; à l’ouverture d’une base supplémentaire, la base inactive dont le dernier accès est le plus ancien est enregistrée et fermée",
	},
	"ida.idleCloseSec": {
		label: "Délai de fermeture des bases de données IDA en cas d’inactivité",
		description:
			"Enregistrer et fermer les bases de données IDA inactives depuis plus longtemps que le nombre de secondes défini (0 = jamais) ; à la réouverture, l’espace de noms exec est réinitialisé",
	},
	"mcp.enableProjectConfig": {
		label: "Configuration de projet MCP",
		description: "Charger .mcp.json/mcp.json depuis la racine du projet",
	},
	"mcp.startupTimeoutMs": {
		label: "Délai de démarrage MCP",
		description:
			"Attendre le nombre de millisecondes défini lors de la découverte initiale des outils MCP ; avec la valeur 0, attendre que les connexions soient stabilisées",
	},
	"mcp.renderMarkdownResults": {
		label: "Résultats MCP en Markdown",
		description: "Afficher les résultats textuels MCP non JSON au format Markdown dans l’historique de conversation",
	},
	"mcp.notifications": {
		label: "Insérer les mises à jour MCP",
		description: "Insérer les mises à jour des ressources MCP dans la conversation avec l’agent",
	},
	"mcp.notificationDebounceMs": {
		label: "Délai de regroupement des notifications MCP",
		description:
			"Délai en millisecondes pendant lequel regrouper les mises à jour des ressources MCP avant de les insérer dans la conversation",
	},
	"images.urls.enabled": {
		label: "Envoyer les images sous forme d’URL",
		description:
			"Publier les images sortantes via la chaîne de serveurs configurée et envoyer des liens courts plutôt que des données base64 intégrées aux fournisseurs qui chargent les images par URL. Si tous les serveurs ou les téléversements vers le fournisseur échouent, envoyer automatiquement les images sous forme intégrée",
	},
	"images.urls.backends": {
		label: "Serveurs d’URL d’images",
		description: "Liste ordonnée des destinations où publier les images pour les rendre accessibles aux fournisseurs",
	},
	"images.urls.options": {
		label: "Options des URL d’images",
	},
	"images.urls.credentials": {
		label: "Identifiants d’accès aux URL d’images",
	},
	"images.urls.command": {
		label: "Commande de téléversement des images",
		description:
			"Modèle d’arguments de commande pour le serveur de téléversement ; {file} est le chemin de l’image, {mime}/{ext} sont des paramètres facultatifs. La dernière URL affichée sur stdout sera utilisée (exemple : pasta -b -f {file})",
	},
	"images.urls.publicBaseUrl": {
		label: "URL publique de base des images",
		description:
			"URL de base externe pointant vers le serveur de blobs (obligatoire avec ssh, facultative avec direct)",
	},
	"images.urls.ttlHours": {
		label: "Durée de validité des URL d’images (heures)",
		description:
			"La durée de disponibilité d’une URL d’image sur le serveur local est calculée à partir de son dernier envoi dans la conversation ; lorsque la conversation reprend, cette durée est réinitialisée pour le même lien. Avec la valeur 0, les liens restent disponibles tant que le courtier est en cours d’exécution",
	},
	"images.urls.bindHost": {
		label: "Adresse d’écoute des URL d’images",
		description:
			"Adresse sur laquelle le serveur de blobs écoute ; adresse de bouclage pour un tunnel, 0.0.0.0 pour une diffusion directe",
	},
	"images.urls.sshTarget": {
		label: "Cible SSH pour les URL d’images",
		description: "Cible user@host pour la redirection inverse ssh",
	},
	"images.urls.sshRemotePort": {
		label: "Port SSH distant pour les URL d’images",
		description:
			"Port distant sur lequel la redirection inverse ssh écoute et vers lequel le serveur web redirige les connexions",
	},
	"secrets.enabled": {
		label: "Masquer les secrets",
		description:
			"auto : masquer les secrets collés ou référencés via @s: ; on : analyser aussi les variables d’environnement, secrets.yml et les motifs d’identifiants intégrés ; off : désactiver la protection.",
	},
	"stt.enabled": {
		label: "Transcription vocale",
		description: "Activer la saisie vocale au microphone et sa transcription en texte",
	},
	"stt.language": {
		label: "Langue de reconnaissance vocale",
		description:
			"Utiliser vi pour le vietnamien ou laisser vide pour que le modèle détecte automatiquement la langue. Les modèles ne prenant en charge que l’anglais ignorent ce réglage.",
	},
	"stt.submitTrigger": {
		label: "Déclencheur d’envoi du texte reconnu",
		description:
			"Choisir quand envoyer automatiquement le texte dicté : Jamais, Au relâchement (au moins 2 mots), Au relâchement si la phrase est complète ou Quand je dis Envoyer.",
	},
	"collab.relayUrl": {
		label: "URL du relais",
		description: "Relais pour /collab (wss://host[:port])",
	},
	"collab.webUrl": {
		label: "URL de l’interface web",
		description:
			"Interface dans le navigateur pour les liens /collab ; si ce champ est vide, utiliser collab.relayUrl ; une URL explicitement en http:// ne fonctionne que sur localhost",
	},
	"collab.displayName": {
		label: "Nom d’affichage",
		description:
			"Nom visible par les autres collaborateurs (par défaut : nom d’utilisateur du système d’exploitation)",
	},
	"collab.autoStart": {
		label: "Démarrage automatique",
		description:
			"Au lancement de chaque session interactive, héberger cette session via collab.relayUrl et la publier dans le registre local (omp collab list) ; les salons changent lorsque vous changez de session",
	},
	"share.serverUrl": {
		label: "Serveur de publication",
		description:
			"Adresse de base pour la consultation et le téléversement via /share (téléversement et consultation de blobs chiffrés ; les liens sont au format <base>/<id>#<key>)",
	},
	"share.store": {
		label: "Stockage des publications",
		description: "Emplacement où /share téléverse les blobs de session chiffrés",
	},
	"share.redactSecrets": {
		label: "Supprimer les secrets lors de la publication",
		description:
			"Avant le téléversement, traiter l’instantané /share avec l’outil de masquage des secrets (selon la configuration secrets.*)",
	},
	"stream.serverUrl": {
		label: "Serveur de diffusion en direct",
		description:
			"Serveur de diffusion pour `omp stream` (https://host[:port]) ; les spectateurs accèdent à <base>/<votre nom d’utilisateur Stencil>",
	},
	"stream.redactPatterns": {
		label: "Motifs de suppression supplémentaires",
		description:
			"Expressions régulières supplémentaires à supprimer de chaque ligne du flux, en plus des valeurs de env/secrets.yml et des motifs d’identifiants intégrés",
	},
	"commit.mapReduceEnabled": {
		label: "Activer le traitement par lots et la synthèse des commits",
	},
	"commit.mapReduceThreshold": {
		label: "Seuil de traitement par lots des commits",
	},
	"commit.mapBatchTokenBudget": {
		label: "Budget de jetons par lot de commits",
	},
	"commit.cacheEnabled": {
		label: "Activer le cache des commits",
	},
	"commit.cacheTtlDays": {
		label: "Durée de validité du cache des commits (jours)",
	},
	"commit.changelogMaxDiffChars": {
		label: "Taille maximale des différences pour le journal des modifications (caractères)",
	},
	"gc.blobs": {
		label: "Nettoyage des objets binaires",
	},
	"gc.archive": {
		label: "Nettoyage des archives",
	},
	"gc.wal": {
		label: "Nettoyage du journal WAL",
	},
	"gc.coldArchiveAfterDays": {
		label: "Délai d’archivage à froid (jours)",
	},
	"gc.retainNewestGlobal": {
		label: "Nombre d’éléments récents à conserver au total",
	},
	"gc.retainNewestPerCwd": {
		label: "Nombre d’éléments récents à conserver par dossier de travail",
	},
	"gc.stale": {
		label: "Nettoyage des éléments obsolètes",
	},
	"gc.staleRetainNewest": {
		label: "Nombre d’éléments obsolètes récents à conserver",
	},
	"gc.staleRetainDays": {
		label: "Durée de conservation des éléments obsolètes (jours)",
	},
	"gc.compress": {
		label: "Compresser les sessions inactives",
		description:
			"Réécrire sur place les fichiers des sessions inactives à l’aide de la compression transparente du système de fichiers (APFS, NTFS) ; activation explicite requise.",
	},
	"gc.compressAfterDays": {
		label: "Compresser les sessions de plus de N jours",
		description:
			"Compresser les fichiers de session qui n’ont pas été utilisés depuis plus que ce nombre de jours (7 par défaut).",
	},
	"advisor.continueSeverity": {
		label: "Seuil de réveil par le conseiller",
		description:
			"Gravité minimale d’une note du conseiller pour réveiller l’agent après sa réponse finale. Les notes sous ce seuil restent sous forme de cartes à la fin de l’historique et sont transmises à l’agent dans le message suivant.",
	},
	"computer.takeover": {
		label: "Prise de contrôle de l’ordinateur",
		description:
			"Lors des interactions avec une fenêtre, prendre le contrôle du pointeur et du clavier réels (appuyez sur Escape pour arrêter) plutôt que d’agir en arrière-plan",
	},
	"sharpshooter.minPromptLength": {
		label: "Longueur minimale des messages pour Sharpshooter",
		description:
			"Les messages utilisateur plus courts que ce nombre de caractères ne font pas l’objet d’une extraction Sharpshooter (16 par défaut).",
	},
	"btw.inject": {
		label: "Envoyer la question secondaire au modèle principal",
		description:
			"Une fois la réponse prête, affiche un bouton pour envoyer la question d’origine ou l’instruction rédigée au modèle principal. Rien n’est envoyé automatiquement.",
	},
	"hindsight.globalScope": {
		label: "Portée globale de Hindsight",
		description:
			"Autoriser retain et learn à utiliser scope: global : les souvenirs enregistrés ne portent pas d’étiquette de projet et peuvent être rappelés dans tous les projets. Nécessite la portée global ou per-project-tagged.",
	},
	"judgment.attemptTimeoutMs": {
		label: "Délai d’attente par tentative du modèle juge (ms)",
		description:
			"Si une solution de repli est définie, un modèle juge qui ne répond pas dans ce délai (3 000 ms par défaut) est remplacé par cette solution, et la route lente est temporairement ignorée.",
	},
	"prewalk.from": {
		label: "Modèle de planification Prewalk",
		description: "Modèle ou rôle ('@default' par défaut) auquel /prewalk restart revient pour la planification.",
	},
	"prewalk.into": {
		label: "Cible Prewalk",
		description:
			"Modèle ou rôle ('@smol' par défaut) auquel Prewalk confie le travail lors de la première modification ou écriture : /prewalk, /prewalk restart, « Activer Prewalk » et --prewalk. Le mode Prewalk automatique utilise sa propre cible.",
	},
	"providers.openai-codex.daybreak": {
		label: "Codex Daybreak Blue",
		description:
			"Demander automatiquement l’accès au programme Daybreak Blue pour les comptes ChatGPT admissibles. OpenAI peut utiliser le contenu des sessions Daybreak Blue pour améliorer ses modèles. Ne s’applique pas aux modèles Daybreak Blue individuels (gpt-daybreak-blue-*), qui peuvent toujours fonctionner comme des sessions Daybreak.",
	},
	"task.judgeRouting": {
		label: "Routage des modèles par Judge",
		description:
			"Lorsque cette option est activée, un court extrait de la description de la tâche d’un sous-agent dont le modèle n’est pas fixé est envoyé au service Judge natif. Aucun historique de conversation ni contexte partagé n’est envoyé. Judge ne peut choisir que des routes de modèles de conversation autorisées par la configuration. Un choix fixé reste toujours prioritaire ; si Judge est indisponible ou ne fait aucun choix, Core assure le routage habituel. Les projets ne peuvent pas activer cette option à votre place.",
	},
	"task.perCallModel": {
		label: "Modèle par appel",
		description:
			"Détermine si un appel de sous-agent peut sélectionner un modèle avec un sélecteur exact provider/model-id[@upstream][:level]. La fixation de @upstream fait partie de l’identité du modèle et n’est prise en charge que par les agrégateurs. Seuls les modèles déjà référencés dans la configuration sont acceptés. Les paramètres du projet peuvent désactiver cette fonctionnalité, mais pas l’activer, et n’autorisent jamais de modèles.",
	},
	"task.perCallModelAllow": {
		label: "Modèles autorisés par appel",
		description:
			"Sélecteurs exacts : `provider/model-id`, avec `@upstream` uniquement pour les routes OpenRouter/Vercel fixées (exemple : `openrouter/x@y`). Si cette liste est définie, le modèle de l’appel doit y figurer. Liste vide : tous les modèles autorisés par la configuration. La liste du projet ne peut que restreindre cette liste.",
	},
	"title.refreshAfterPrompts": {
		label: "Actualiser le titre toutes les N instructions",
		description:
			"Le décompte repose sur le nombre de vos instructions, et non sur le temps ; 0 désactive cette fonctionnalité. Après chaque série de ce nombre d’instructions, le modèle juge vérifie si le titre généré de la session correspond à la conversation et en crée un nouveau si nécessaire. Les titres que vous avez définis ne sont pas remplacés.",
	},
	"magicKeywords.chillax": {
		label: "Mot-clé chillax",
		description:
			"Le mot chillax saisi seul réduit le Raisonnement au niveau d’effort minimal du modèle (pour les modèles dont l’effort est réglable par message, même au milieu d’un tour) et ajoute une notification masquée.",
	},
	"codexResets.autoRedeem5h": {
		label: "Utiliser automatiquement les réinitialisations Codex enregistrées (5 heures)",
		description:
			"Utiliser les réinitialisations Codex enregistrées pour les blocages limités à la fenêtre de 5 heures et pour les crédits proches de l’expiration dont la fenêtre de discussion entièrement couverte la plus longue est de 5 heures. Non défini : demander et ne jamais utiliser sans avoir demandé ; « Oui » : utiliser sans demander ; « Non » : ne jamais utiliser.",
	},
	"codexResets.autoRedeemWeekly": {
		label: "Utiliser automatiquement les réinitialisations Codex enregistrées (semaine)",
		description:
			"Utiliser les réinitialisations Codex enregistrées pour les blocages hebdomadaires et pour les crédits proches de l’expiration dont la fenêtre de discussion entièrement couverte la plus longue est d’une semaine. Un blocage identifié uniquement par un court délai d’attente 429 nécessite les deux fenêtres Codex. Non défini : demander et ne jamais utiliser sans avoir demandé ; « Oui » : utiliser sans demander ; « Non » : ne jamais utiliser.",
	},
	"claudeResets.autoRedeem5h": {
		label: "Utiliser automatiquement les réinitialisations Claude enregistrées (5 heures)",
		description:
			"Utiliser les réinitialisations Claude Cedar ou Juniper pour les blocages limités à la fenêtre de 5 heures et pour les allocations proches de l’expiration dont la période de quota entièrement couverte la plus longue est de 5 heures. Non défini : demander et ne jamais utiliser sans avoir demandé ; « Oui » : utiliser sans demander ; « Non » : ne jamais utiliser.",
	},
	"claudeResets.autoRedeemWeekly": {
		label: "Utiliser automatiquement les réinitialisations Claude enregistrées (semaine)",
		description:
			"Utiliser les réinitialisations Claude Cedar pour les blocages hebdomadaires ou propres à un modèle et pour les allocations proches de l’expiration dont la période de quota entièrement couverte la plus longue est d’une semaine. Non défini : demander et ne jamais utiliser sans avoir demandé ; « Oui » : utiliser sans demander ; « Non » : ne jamais utiliser.",
	},
	"claudeResets.autoRedeemFable": {
		label: "Utiliser automatiquement les réinitialisations Claude Fable",
		description:
			"Utiliser les réinitialisations d’origine de Claude Fable, qui restaurent le quota hebdomadaire de Fable et la fenêtre de 5 heures. Seul ce paramètre les gère. Non défini : demander et ne jamais utiliser sans avoir demandé ; « Oui » : utiliser sans demander ; « Non » : ne jamais utiliser.",
	},
	"task.autoParallel": {
		label: "Parallélisation automatique",
		description:
			"Demander au modèle juge natif du rôle « judge » quelles parties de chaque nouvelle instruction de premier niveau peuvent être exécutées en parallèle. Nécessite le modèle juge natif et l’outil task ; sinon, aucune évaluation n’est effectuée.",
	},
	"task.steps": {
		label: "Étapes séquentielles des tâches",
		description:
			"La tâche reçoit des `steps` ordonnées au lieu d’un seul `task` : le sous-agent reçoit la première étape, puis chaque étape suivante une fois la précédente terminée ; au-delà de 4 étapes, les premiers messages contiennent deux étapes ou plus. Le résultat de la dernière étape constitue le résultat de la tâche.",
	},
	"browser.webkit": {
		label: "Navigateur WebKit",
		description:
			'Ouvrir les onglets du navigateur dans le moteur WebKit sans interface propre à omp plutôt que dans Chromium géré lorsque le moteur est installé (si aucun navigateur n’est présent, omp le télécharge dans ~/.o2/lib/abkit avant Chrome for Testing ; voir Chemin du moteur WebKit du navigateur). Chromium ouvre toujours le navigateur visible lorsque le moteur ne dispose pas de fenêtre d’affichage et pour les onglets que le moteur ne parvient pas à lancer ; une application explicitement spécifiée, le relais, l’URL CDP du navigateur, Tern et cmux sont prioritaires ; l’application "chromium" exclut une ouverture de ce mécanisme. Définir PI_BROWSER_WEBKIT=0 ou PI_BROWSER_WEBKIT=1 pour remplacer ce réglage.',
	},
	"browser.webkitPath": {
		label: "Chemin du moteur WebKit du navigateur",
		description:
			"Moteur WebKit d’omp : son exécutable hôte ou le répertoire du moteur ABKit (dans lequel il s’appelle ABHost, ou ABHost.exe sous Windows). Si ce champ n’est pas défini, omp lance le moteur installé dans ~/.o2/lib/abkit/ABHost (ABHost.exe sous Windows). Prend en charge ~. PI_BROWSER_WEBKIT_PATH remplace cette valeur.",
	},
	"find.hitThreshold": {
		label: "Seuil de résultats de recherche",
	},
	"gc.autoCompress": {
		label: "Compression automatique lors du nettoyage",
	},
	"gc.stripAfterDays": {
		label: "Délai avant suppression des données superflues (jours)",
	},
	"models.noJudge": {
		label: "Modèles sans évaluation par juge",
	},
	"models.noSpotlight": {
		label: "Modèles sans Spotlight",
	},
	"session.maxCost": {
		label: "Coût maximal de la session",
	},
	"session.warnCost": {
		label: "Seuil d’alerte de coût de la session",
	},
	shellCommandPrefix: {
		label: "Préfixe des commandes de l’interpréteur",
	},
	"skills.manualSkills": {
		label: "Compétences manuelles",
	},
	"spotlight.experiment.scoreFree": {
		label: "Notation libre de l’expérience Spotlight",
	},
	"spotlight.timeoutMs": {
		label: "Délai d’expiration de Spotlight (ms)",
	},
	systemPromptTemplates: {
		label: "Modèles d’instructions système",
	},
	"task.agentPrewalkAuto": {
		label: "Exploration préalable automatique par les agents",
	},
	"async.printWake": {
		label: "Afficher les résultats des tâches dès leur réception",
		description:
			"En mode d’affichage (-p, --mode json), poursuivre l’exécution après la dernière instruction tant que des tâches en arrière-plan de cette exécution sont actives, et démarrer un nouveau tour dans la même session avec le résultat de chaque tâche ; quitter lorsqu’il ne reste plus aucune tâche ni aucun résultat en attente. Désactivé : le mode d’affichage se termine après ses instructions et annule les tâches en cours.",
	},
	"auth.unpausedProviders": {
		label: "Fournisseurs réactivés",
		description:
			"Réactiver les fournisseurs mis en pause : la connexion, le renouvellement des jetons et les identifiants enregistrés fonctionnent à nouveau. Chaque mise en pause précise le risque pour le compte que vous acceptez. Ce paramètre ne peut pas être défini dans les paramètres du projet.",
	},
	"bash.allowedEnvVars": {
		label: "Variables d’environnement Bash autorisées",
		description:
			"Noms exacts des variables d’environnement autorisées comme préfixes KEY=VALUE en début de commande lors de la vérification des règles d’autorisation de bash.patterns (sans caractères génériques). Toutes les valeurs sont acceptées : ne répertoriez donc que des variables de compilation ou de test sans danger ; les variables qui modifient l’exécution (PATH, LD_PRELOAD, BASH_ENV, *_RUNNER, *_WRAPPER) permettent d’exécuter des commandes arbitraires.",
	},
	"commit.enabled": {
		label: "Commit sélectif",
		description:
			"Activer le préambule de commit d’eval et /commit : ne valider que les lignes écrites par cet agent et ses sous-agents.",
	},
	"composer.predictionAlternatives": {
		label: "Prédictions alternatives",
		description:
			"Demander jusqu’à quatre prédictions distinctes au lieu d’une, en commençant par la plus probable. Le texte grisé affiche la première prédiction correspondant à votre brouillon ; après avoir inséré une prédiction, appuyez à nouveau sur ⇥ pour en sélectionner une autre. La même requête unique renvoie quelques jetons de sortie supplémentaires.",
	},
	"disassembler.backend": {
		label: "Désassembleur",
		description:
			"Moteur des sélecteurs d’analyse de read et de l’espace de noms dsm d’eval ; la lecture directe d’un fichier exécutable n’affiche que les métadonnées. Le mode automatique utilise IDA Pro s’il est installé, sinon Ghidra (téléchargé lors de la première analyse).",
	},
	"disassembler.idleCloseSec": {
		label: "Délai de fermeture après inactivité",
		description:
			"Enregistrer et fermer les bases de données qui ne sont plus référencées et qui sont inactives depuis plus de ce nombre de secondes (0 = jamais) ; les descripteurs dsm conservés restent ouverts. L’espace de noms exec est réinitialisé à la réouverture.",
	},
	"disassembler.maxOpen": {
		label: "Nombre maximal de bases de données ouvertes",
		description:
			"Nombre maximal de bases de données (démons omp.ida.* / omp.ghidra.* dans omp ps) ouvertes simultanément par projet ; l’ouverture d’une base supplémentaire entraîne la fermeture d’une base inactive non référencée. Fermez les descripteurs dsm conservés lorsque vous avez terminé.",
	},
	"display.advisorCollapsedLines": {
		label: "Nombre de lignes du conseiller replié",
		description:
			"Nombre maximal de lignes de notes affichées sous le titre dans la carte du conseiller repliée (0 conserve l’aperçu complet ; développez-le à l’aide du bouton de sortie de l’outil).",
	},
	"display.shellVisualization": {
		label: "Visualisation du shell",
		description:
			"Afficher les commandes bash sous forme de visualisation interactive de l’exécution plutôt que comme de simples commandes shell.",
	},
	encourageEdits: {
		label: "Imposer les modifications avec l’outil dédié",
		description:
			"Imposer l’utilisation de l’outil edit pour modifier les fichiers et interdire les modifications avec sed/perl/python.",
	},
	"extensionHandlers.modeControl": {
		label: "Contrôle des modes par les extensions",
		description:
			"Autoriser les extensions à activer et désactiver les modes plan, vibe, goal et loop via ctx.sessionModes.set() ; la lecture de l’état des modes reste disponible.",
	},
	"extensionRenderers.assistantText": {
		label: "Moteurs d’affichage des réponses des extensions",
		description:
			"Autoriser les extensions à modifier l’affichage des réponses de l’assistant, à les redessiner sur place et à recevoir les clics sur leurs propres liens ; la session, les exports et le contexte du modèle conservent les réponses telles qu’elles ont été rédigées.",
	},
	"extensionRenderers.transcriptPresenters": {
		label: "Présentateurs de transcription des extensions",
		description:
			"Autoriser les extensions à afficher les blocs de transcription, tels que les appels d’outils, en intégralité, sur une seule ligne compacte ou à les masquer ; la session, les exports et le contexte du modèle restent inchangés.",
	},
	"find.verifyModel": {
		label: "Modèle de vérification des recherches",
		description:
			"Sélecteur de modèle (par exemple openrouter/liquid/d1-ultra) essayé en priorité pour la vérification des passages par find, avant le rôle judge ; le classement par nom de fichier et par aperçu reste assuré par le rôle judge. Non défini : le rôle judge assure également la vérification.",
	},
	"ghidra.installDir": {
		label: "Répertoire d’installation de Ghidra",
		description:
			"Répertoire d’installation de Ghidra 12+ (contenant Ghidra/application.properties) ; si ce champ est vide, utiliser $GHIDRA_INSTALL_DIR, puis Homebrew, sinon la version téléchargée et gérée dans ~/.omp/ghidra.",
	},
	"ghidra.python": {
		label: "Python de Ghidra",
		description:
			"Interpréteur Python capable d’importer pyghidra ; si ce champ est vide, utiliser l’environnement virtuel géré créé à partir des paquets wheel fournis avec l’installation.",
	},
	"live.apiKey": {
		label: "Clé API du point de terminaison en direct",
		description:
			"Clé Bearer envoyée uniquement au point de terminaison en direct : une valeur littérale, un nom de variable d’environnement ou !command.",
	},
	"live.endpoint": {
		label: "Point de terminaison en direct",
		description:
			"URL de base du serveur compatible avec OpenAI Realtime WebRTC (par exemple http://127.0.0.1:8080/v1) utilisé pour la voix en direct à la place de Codex ; si ce champ est vide, utiliser Codex.",
	},
	"mnemopi.embeddingInputType": {
		label: "Type d’entrée des plongements Mnemopi",
		description:
			"Envoyer input_type (query pour le rappel, passage pour les souvenirs enregistrés) dans les requêtes à l’API de plongement ; les modèles de plongement asymétriques NVIDIA NIM l’exigent.",
	},
	"mnemopi.embeddingQueryPrefix": {
		label: "Préfixe des requêtes de plongement Mnemopi",
		description:
			"Texte ajouté au début des requêtes de rappel avant leur conversion en plongements, pour les modèles de plongement ajustés sur des instructions (Qwen3-Embedding, E5) ; les souvenirs enregistrés sont convertis sans modification.",
	},
	"mnemopi.recallRelevance": {
		label: "Pertinence du rappel Mnemopi",
		description:
			"Demander au modèle du rôle judge si chaque souvenir rappelé automatiquement est pertinent pour la tâche avant de l’insérer.",
	},
	"out.enabled": {
		label: "Sortie",
		description:
			"Permet à l’agent de répondre en cours de tâche en écrivant dans out://, avec un affichage sous forme de réponse sans terminer le tour. Si non défini : activé dans l’interface TUI interactive, désactivé en modes print, RPC et ACP",
	},
	"ovnfs.path": {
		label: "Binaire ovnfs",
		description:
			"Exécutable ovnfs ; si non défini, recherche `ovnfs` dans PATH. Lorsqu’il est trouvé, les extractions ovnfs (vues d’un dossier avec copie sur écriture, prêtes en une seconde environ quelle que soit leur taille) servent à toutes les copies distinctes : le message système demande à l’agent d’ouvrir une extraction plutôt qu’un worktree Git ou une copie, et les sous-agents isolés (lorsque cela est autorisé, avec `isolation.backend` sur auto) s’exécutent dans une extraction plutôt que dans un clone complet",
	},
	"providers.openaiResponsesWebsockets": {
		label: "WebSockets pour OpenAI Responses",
		description:
			"Activation facultative pour les modèles Responses standard pris en charge par le catalogue ; la valeur false au niveau du modèle ou dans la requête désactive cette fonctionnalité",
	},
	"providers.webKeyless": {
		label: "Services web sans clé",
		description:
			"Autorise la recherche web et la lecture d’URL via des services tiers ne nécessitant pas vos identifiants : Parallel, Exa, Firecrawl, Keenable et Perplexity sans clé, le lecteur Jina et les moteurs d’extraction de données (Startpage, DuckDuckGo, Ecosia, Google, Mojeek, Hacker News). Si désactivé, seuls les services que vous avez configurés sont utilisés.",
	},
	"retry.rateLimitWalksChain": {
		label: "Parcourir la chaîne en cas de limitation de débit",
		description:
			"En cas de limitation de débit, ne bloque pas le parcours de retry.fallbackChains pour un tour dont le raisonnement est signé par le modèle en échec. Si désactivé (par défaut) : ce tour continue de réessayer le modèle soumis à la limitation jusqu’à épuisement de retry.maxRetries avant de passer à la chaîne.",
	},
	"session.worktreeScope": {
		label: "Portée des worktrees à la reprise",
		description:
			"Détermine si le dossier actuel du sélecteur de reprise inclut les sessions d’autres worktrees du dépôt",
	},
	"spotlight.experiment.enabled": {
		label: "Expérimentation Spotlight",
		description:
			"Met en forme les sorties des outils et classe les résultats de find avec Stencil Spotlight, puis enregistre chaque résultat mis en forme dans la session",
	},
	"task.workerThreads": {
		label: "Threads de travail des sous-agents",
		description:
			"Nombre maximal de threads de travail pour les sous-agents. Jusqu’à 8 sous-agents simultanés s’exécutent sur le thread principal ; à partir de 9, un thread de travail intervient, puis un autre s’ajoute à chaque doublement (18, 36, 72). Un thread de travail s’arrête après une minute sans sous-agent actif ; 0 maintient tous les sous-agents sur le thread principal",
	},
	"todo.midRunNudges": {
		label: "Rappels de tâches en cours d’exécution",
		description:
			"Nécessite les rappels de tâches. Définit la fréquence des rappels de mise à jour de la liste pendant une exécution longue.",
	},
	"tools.restrictedFolders": {
		label: "Dossiers à accès restreint",
		description:
			'Dossiers pour lesquels toute opération de lecture, d’écriture, de modification, de recherche ou toute commande nécessite une approbation explicite, quels que soient le mode d’approbation et les autorisations mémorisées. Le dossier et tout son contenu sont à accès restreint ; les commandes sont évaluées selon le dossier dans lequel elles s’exécutent. Liste JSON de chemins, par exemple ["~/secrets"].',
	},
	"tools.xdevNotices": {
		label: "Notifications de montage xd://",
		description:
			"Affiche les notifications `xd://: mounted …` lorsque des outils MCP ou d’extension sont montés ou démontés. Le modèle est toujours informé de ce changement à la prochaine invite.",
	},
	"tools.commandNotices": {
		label: "Notifications de montage des commandes d’outils",
		description:
			"Affiche une notification lorsque des outils MCP ou d’extension sont montés ou démontés sous forme de commandes ; le modèle est toujours informé de ce changement à la prochaine invite.",
	},
	"tui.colorfulMarkdown": {
		label: "Markdown multicolore",
		description:
			"Colore les titres selon leur niveau, le texte en gras et en italique, le code en ligne et les en-têtes de tableaux à partir de la palette ANSI du thème. Si désactivé : utilise une seule couleur pour les titres et des styles gras et italique simples.",
	},
	"tui.completeScrollback": {
		label: "Historique de défilement complet",
		description:
			"Envoie directement dans l’historique de défilement les lignes de conversation repoussées hors de l’écran par l’agrandissement du panneau d’état ou d’une boîte de dialogue ; lorsque ceux-ci rétrécissent, des lignes vides restent entre la conversation et le champ de saisie jusqu’à ce que de nouvelles sorties les remplissent",
	},
	"tui.maxFps": {
		label: "Nombre maximal d’images par seconde",
		description:
			"Limite la fréquence de rafraîchissement de l’interface TUI, y compris pour le texte diffusé en continu. Les réactions aux frappes restent à 30 images/s pour que la zone de saisie reste réactive",
	},
	"tui.motion": {
		label: "Animations",
		description:
			"Interrupteur commun pour les indicateurs de chargement, les effets de scintillement et les clignotements ou fondus décoratifs. Le texte diffusé en continu n’est pas affecté (voir Nombre maximal d’images par seconde). L’intervalle que vous définissez pour les indicateurs de chargement reste prioritaire",
	},
	"tui.renderEmbeds": {
		label: "Afficher les images et les pages intégrées",
		description:
			"Invite l’agent à afficher des images avec <img> et des pages web avec <iframe>, puis les charge (y compris depuis des adresses distantes) pour les afficher directement dans les terminaux graphiques",
	},
	"tui.spinnerInterval": {
		label: "Intervalle des indicateurs de chargement (ms)",
		description:
			"Nombre de millisecondes entre les images de tous les indicateurs de chargement, y compris dans le titre du terminal ; 0 affiche un glyphe statique. Si non défini : suit le réglage Animations",
	},
	"update.auto": {
		label: "Mise à jour automatique",
		description:
			"Installe les mises à jour d’omp en arrière-plan au démarrage ; le lancement suivant utilisera la nouvelle version",
	},
	"gc.strip": {
		label: "Suppression des données superflues lors du nettoyage",
	},
	"launch.persist": {
		label: "Conserver les paramètres de lancement",
	},
	"models.offline": {
		label: "Modèles hors ligne",
	},
	"spotlight.experiment.holdout": {
		label: "Groupe témoin de l’expérience Spotlight",
	},
	"spotlight.experiment.tools": {
		label: "Outils de l’expérience Spotlight",
	},
	"spotlight.model": {
		label: "Modèle de Spotlight",
	},
	"spotlight.thinking": {
		label: "Réflexion de Spotlight",
	},
	"spotlight.url": {
		label: "URL de Spotlight",
	},
	"mcp.builtinTransforms": {
		label: "Remplacements MCP intégrés",
		description:
			"Ignore les serveurs MCP remplacés par des outils intégrés à omp (node_repl de Codex lorsque eval exécute du JavaScript)",
	},
	"mcp.evalNamespaces": {
		label: "Espaces de noms MCP dans eval",
		description:
			"Expose chaque serveur MCP sous forme d’objet global dans eval (github.create_issue(...)) plutôt que comme outil de premier niveau ou commande d’outil",
	},
	"providers.cacheWarmingStrategy": {
		label: "Stratégie de maintien du cache",
		description:
			"Détermine comment prolonger un appel d’outil long lorsque le renouvellement n’en vaut plus la peine : compacter l’historique avant l’expiration du cache, ou le laisser expirer",
	},
	"providers.cacheWarmingCompactPercent": {
		label: "Pourcentage de la fenêtre pour le compactage au renouvellement",
		description:
			"Pourcentage de la fenêtre de contexte au-delà duquel un appel d’outil long peut être renouvelé par compactage ; la plus petite valeur entre ce pourcentage et la limite de jetons s’applique",
	},
	"providers.cacheWarmingCompactTokens": {
		label: "Nombre de jetons pour le compactage au renouvellement",
		description:
			"Nombre de jetons d’invite au-delà duquel un appel d’outil long peut être renouvelé par compactage ; la plus petite valeur entre ce nombre et le pourcentage de la fenêtre s’applique",
	},
	"task.crossInstance": {
		label: "Messages d’agents entre instances",
		description:
			"Autorise les autres instances d’omp dans le même dossier à lire les sorties des agents et à leur envoyer des messages pouvant les réveiller",
	},
	"auth.encrypt": {
		label: "Chiffrer les identifiants",
	},
	"git.childRepoDiscovery": {
		label: "Détection des dépôts enfants",
		description:
			"En dehors d’un dépôt, analyse les sous-dossiers directs et utilise l’unique extraction enfant trouvée pour la barre d’état, les recherches Git/PR et le contexte de l’invite.",
	},
	"tui.screen": {
		label: "Écran",
		description:
			"Emplacement d’affichage de la session dans un terminal classique (Tern gère son propre affichage) : le mode intégré conserve l’historique de conversation dans le tampon de défilement du terminal ; le mode plein écran utilise l’écran alternatif, fixe la zone de rédaction en bas et fait défiler l’historique dans omp (PgUp/PgDn, Ctrl+Home/Ctrl+End, molette). À la fermeture, l’historique est écrit dans le terminal, sauf si l’option d’écriture de l’historique à la sortie du plein écran est désactivée. Faites glisser pour sélectionner du texte ; double-cliquez pour sélectionner un mot, triple-cliquez pour sélectionner une ligne. ⇧+glisser (Option+glisser dans iTerm2) contourne le mécanisme de sélection d’omp",
	},
	"tui.copyOnSelect": {
		label: "Copier à la sélection en plein écran",
		description:
			"Copie le texte sélectionné en mode plein écran lorsque vous relâchez le bouton de la souris (activé par défaut).",
	},
	"tui.wheelLines": {
		label: "Nombre de lignes de défilement en plein écran",
		description:
			"Nombre de lignes défilées par événement de molette en mode plein écran ; 0 adapte le défilement à la vitesse de manipulation de la molette.",
	},
	"tui.fullscreenMouse": {
		label: "Souris en plein écran",
		description:
			"Utilise la souris pour sélectionner du texte dans l’historique de conversation, manipuler la barre de défilement et faire défiler avec la molette. Si désactivé, le terminal gère la sélection du texte ; utilisez le clavier pour faire défiler.",
	},
	"tui.exitTranscript": {
		label: "Écrire l’historique à la sortie du plein écran",
		description:
			"Écrit l’historique de conversation sur l’écran normal à la fermeture. Si désactivé, restaure l’écran initial sans y ajouter l’historique.",
	},
	"tui.scrollbar": {
		label: "Barre de défilement en plein écran",
		description:
			"Affiche une barre de défilement en mode plein écran lorsque le contenu dépasse la zone visible (activé par défaut).",
	},
	"tui.showLinkUrl": {
		label: "URL des liens",
		description:
			"Affiche l’URL cible entre parenthèses après les liens Markdown libellés ; si désactivé, masque l’URL uniquement lorsque les hyperliens du terminal permettent de cliquer sur le libellé",
	},
	"display.toolActivity": {
		label: "Activité des outils",
		description:
			"Mode d’affichage des appels d’outils lancés par le modèle dans l’historique de conversation (le mode compact affiche une ligne d’état par appel ; le bouton d’affichage de la sortie des outils ouvre la fiche complète)",
	},
	"startup.modelScopeNotice": {
		label: "Notification de portée des modèles",
		description:
			"Au démarrage, énumère les modèles parcourus avec Ctrl+P lorsque --models ou enabledModels limite la portée. Le mode de démarrage silencieux masque toujours cette notification.",
	},
	"tier.devin": {
		label: "Niveau de service — Devin",
		description:
			"Niveau de traitement des requêtes Devin. `priority` utilise la voie rapide du modèle (identifiant de protocole avec le suffixe `-fast`, `-priority`, `-lightning`) lorsqu’elle est disponible ; équivaut à la commande `/fast` sur un modèle Devin.",
	},
	"speech.cloud": {
		label: "Lecture à voix haute via un service cloud",
		description:
			"Lit à voix haute à l’aide des modèles vocaux cloud configurés (openai-speech/xai-tts) dans modelRoles.speech et des modèles de secours, en envoyant chaque passage à lire à ce point de terminaison. Si désactivé, continue d’utiliser Phonon en local",
	},
	"codexResets.expirySalvage": {
		label: "Tirer parti des réinitialisations Codex sur le point d’expirer",
		description:
			"Utiliser les réinitialisations Codex enregistrées qui arrivent bientôt à expiration, même si le quota d’aucune fenêtre de conversation n’est encore épuisé (une réinitialisation complète abandonne le quota hebdomadaire restant et redémarre la fenêtre). Lorsque cette option est désactivée, l’utilisation automatique des réinitialisations rétablit uniquement les comptes bloqués pour cause de quota épuisé ; les réinitialisations proches de leur expiration expirent sans être utilisées, y compris dans les 5 dernières minutes.",
	},
	"compaction.handoffTimeoutSeconds": {
		label: "Délai maximal de création du document de passation",
		description:
			"Nombre maximal de secondes pour créer le document de passation avant de signaler une erreur et de passer à la méthode de compression automatique suivante ; 0 désactive la limite.",
	},
	"compaction.summaryMaxTokens": {
		label: "Nombre maximal de tokens du résumé de compression du contexte",
	},
	"find.timeoutMs": {
		label: "Délai maximal de recherche",
		description:
			"Limite de temps réel pour un appel de l’outil find, en millisecondes (de 1000 à 600000). Augmentez cette limite si l’évaluateur est lent ou si le traitement est séquentiel ; à l’expiration du délai, find renvoie les résultats déjà vérifiés.",
	},
	"images.questionRouting": {
		label: "Routage des questions sur les images",
		description:
			"Modèle chargé de répondre aux questions ?q= sur les images dans l’outil read. L’option Automatique essaie successivement le rôle de vision, le rôle par défaut, le modèle actif, puis tout modèle de vision disponible, éventuellement auprès d’un autre fournisseur. L’option Modèle actif uniquement utilise exclusivement le modèle actuel et signale une erreur si celui-ci ne peut pas lire les images.",
	},
	"gitlab.enabled": {
		label: "Interface en ligne de commande GitLab",
		description:
			"Activer l’outil gitlab (orchestration par opération des flux de travail liés aux projets, aux fichiers, aux tickets, aux demandes de fusion, aux discussions, à la recherche, aux opérations checkout et push et aux pipelines CI)",
	},
	"wait.idleTimeout": {
		label: "Délai d’attente sans mise à jour",
		description:
			"Durée pendant laquelle `wait` reste bloqué en attendant les tâches et services en arrière-plan de l’agent lui-même, en l’absence de nouvelles informations, avant de renvoyer un instantané de leur état toujours en cours d’exécution. Attente progressive : 5 secondes, puis 4 minutes pour les attentes consécutives. Durée fixe : utilise la même durée à chaque fois. Sans limite : l’attente ne se termine que lorsqu’une tâche ou un service se termine, qu’un message ou une nouvelle instruction arrive, ou qu’une interruption est déclenchée. L’attente d’une réponse utilise toujours le mécanisme d’attente progressive.",
	},
	"tui.titlePrefix": {
		label: "Préfixe du titre du terminal",
		description:
			"Texte placé devant le titre du terminal d’omp, par exemple un emoji par profil : « 🔵 π > project ». Laisser vide pour n’ajouter aucun préfixe. Les titres définis par des extensions sont affichés tels quels.",
	},
	"input.confirmExit": {
		label: "Confirmer avant de quitter",
		description:
			"Comportement de Ctrl+D lorsque l’éditeur est vide : quitter immédiatement, exiger un second appui rapide ou demander confirmation.",
	},
	"input.confirmClear": {
		label: "Confirmer avant d’effacer la saisie",
		description:
			"Comportement de Ctrl+C lorsque la zone de saisie contient du texte : effacer immédiatement, exiger un second appui rapide ou demander confirmation.",
	},
	"input.confirmInterrupt": {
		label: "Confirmer l’arrêt d’un tour",
		description:
			"Appuyer sur Échap pendant un tour de l’agent principal demande confirmation avant de l’arrêter. Le bouton d’arrêt agit toujours immédiatement.",
	},
	"prewalk.escalateTimeoutMs": {
		label: "Délai d’attente de l’évaluateur en mode Escalate",
		description:
			"Durée en millisecondes pendant laquelle le mode Escalate d’Auto Prewalk attend l’évaluateur avant la préparation (1000 par défaut). Si la réponse tarde, la tâche reste sur le modèle actif. Augmenter ce délai si l’évaluateur met régulièrement plus d’une seconde à répondre.",
	},
	thinkingProgressUpdates: {
		label: "Notes d’avancement à la place des résumés de raisonnement",
		description:
			"Affiche les brèves notes d’avancement écrites par le modèle entre les appels d’outils, à la place des résumés de raisonnement (Claude Fable 5, Mythos 5.1+, Opus 5.5, Sonnet 5.5).",
	},
	"providers.anthropic.cacheKeepalive": {
		label: "Renouvellement du cache Anthropic",
		description:
			"Renouvelle toutes les 30 secondes, tant que vous êtes actif, le cache des instructions de la session Claude avec abonnement, initialement valable une heure (bêta Anthropic `cache-keepalive-2026-09-03`, si votre compte y a accès). Le cache expire alors environ 5 minutes après le dernier renouvellement, au lieu d’une heure après la dernière requête.",
	},
	"live.sleepPrevention": {
		label: "Empêcher la mise en veille pendant un appel Live",
		description:
			"Empêche l’appareil de se mettre en veille tant que l’appel Live est connecté, y compris pendant l’écoute et entre les tours. Le verrouillage manuel reste possible.",
	},
	"tools.approvalKeys": {
		label: "Touches d’approbation",
		description:
			"Touches pour répondre à une demande d’approbation. En mode strict, Entrée ne fait rien et les flèches restent réservées à l’éditeur : un appui par habitude ne peut ni approuver ni refuser un appel, ni envoyer un brouillon inachevé. Cliquer ou appuyer sur Ctrl+Entrée pour approuver, Échap pour refuser.",
	},
	"launch.ownerNotifications": {
		label: "Notifications à la session propriétaire du service",
		description:
			"Informer cette session des services qu’elle lance ou prend en charge. Si cette option est désactivée, l’état et les journaux restent dans proc:// ; les services lancés avec un motif notify explicite envoient toujours des notifications.",
	},
	"lsp.projectConfig": {
		label: "Configuration LSP du projet",
		description:
			"Charge les définitions des serveurs de langage à partir du projet (lsp.json/.lsp.* dans le répertoire de travail, lsp.* dans .omp/, .claude/ et les autres répertoires de configuration du projet, ainsi que les extensions propres au projet). Désactivé : seule la configuration utilisateur s’applique. Le projet ne peut pas modifier ce réglage.",
	},
	"lsp.localBinaries": {
		label: "Exécutables LSP du projet",
		description:
			"Recherche les exécutables des serveurs de langage d’abord dans les répertoires du projet (node_modules/.bin, .venv/bin, venv/bin, vendor/bundle/bin, bin, etc.), puis dans PATH. Désactivé : recherche uniquement dans PATH. Le projet ne peut pas modifier ce réglage.",
	},
	"lsp.workspaceDiagnostics": {
		label: "Diagnostics de l’espace de travail",
		description:
			'Autorise les diagnostics LSP avec le nom de fichier "*" à lancer les vérificateurs du projet (cargo check, npx tsc --noEmit, go build, pyright), qui exécutent du code et utilisent une configuration contrôlés par le projet. Le projet ne peut pas modifier ce réglage.',
	},
	"eval.envPassthrough.names": { label: "Noms des variables d’environnement transmises à Python" },
	"eval.envPassthrough.prefixes": { label: "Préfixes des noms de variables d’environnement transmises à Python" },
	"task.peerMessaging": {
		label: "Messagerie entre sous-agents",
		description:
			"Permet aux sous-agents de s’envoyer des messages et d’en envoyer à l’agent principal. Si cette option est désactivée, ils ne reçoivent pas de liste de leurs pairs et ne peuvent rendre compte que par leur résultat final.",
	},
	"task.maxEffortByModel": { label: "Effort de raisonnement maximal des sous-agents par modèle" },
	"mcp.allowedServers": {
		label: "Serveurs MCP autorisés",
		description:
			"Charger uniquement les serveurs MCP configurés dont le nom figure dans la liste. Laisser la liste vide pour ne pas filtrer par nom.",
	},
	"mcp.acpServers": { label: "Serveurs MCP configurés localement pour ACP" },
	"usage.refreshInterval": {
		label: "Intervalle d’actualisation de l’utilisation",
		description:
			"Fréquence à laquelle omp interroge le fournisseur sur l’utilisation pour afficher les quotas dans la ligne d’état et classer les comptes. Si cette option est désactivée, aucune interrogation périodique n’a lieu en arrière-plan ; les données proviennent des en-têtes de réponse, de /usage et des réinitialisations. Le courtier d’authentification suit son propre calendrier.",
	},
	"display.stepSummaries": {
		label: "Résumés des étapes",
		description:
			"Ajoute à chaque étape d’utilisation d’un outil une légende en anglais clair au-dessus de la ligne d’utilisation. Les étapes de lecture regroupées sans ligne distincte n’ont pas de légende. Chaque légende envoie une petite requête au modèle du rôle tiny, qui peut appartenir à un autre fournisseur sauf si models.offline est activé. La requête contient le texte de l’étape, les appels d’outils et leurs résultats, mais ni votre demande ni le raisonnement du modèle.",
	},
	"input.continueShortcuts": {
		label: "Raccourcis de continuation",
		description:
			"L’envoi d’exactement un élément sélectionné ici fait continuer l’agent sans envoyer de message et interrompt le tour en cours. Les éléments non sélectionnés sont envoyés comme des messages ordinaires.",
	},
	"composer.predictionTimeoutMs": {
		label: "Délai d’attente des prédictions",
		description:
			"Délai d’attente du résultat d’une prédiction ; les résultats arrivant après cette limite ne sont plus affichés. Augmentez cette valeur si la lenteur du fournisseur provoque souvent des dépassements de délai.",
	},
	relocateForeignReasoning: {
		label: "Conserver le raisonnement des autres modèles lors du passage à Claude",
		description:
			"Après le passage à Claude, conserve les blocs de code et les notes techniques du raisonnement des autres modèles dans leurs résultats d’outils, au lieu de supprimer ce raisonnement.",
	},
	"compaction.idleMethodOrder": {
		label: "Ordre des méthodes de compression en période d’inactivité",
		description:
			"Ordre de priorité des méthodes de repli pour compresser le contexte pendant l’inactivité. Les méthodes qui ne préservent pas le préfixe (spotlight, shake, smolscan, snapcompact) sont reportées à la reprise de la session, lorsque le préfixe n’est plus en cache. Celles qui préservent le préfixe en cache (remote, handoff, soft) s’exécutent à l’expiration du délai d’inactivité.",
	},
	"compaction.spotlightTargetTokens": {
		label: "Budget cible de jetons pour Spotlight",
		description:
			"Budget cible de jetons pour la compression du contexte selon la requête et la réduction progressive avec Spotlight.",
	},
	"autolearn.maxTurns": { label: "Nombre maximal de tours pour Auto-Learn" },
	"hindsight.conversationTags": { label: "Étiquettes de conversation Hindsight" },
	"task.pendingJobs": {
		label: "Tâches d’arrière-plan inachevées des sous-agents",
		description:
			"Comportement lorsqu’un sous-agent se termine alors que les tâches d’arrière-plan qu’il a lancées sont encore en cours.",
	},
	"task.maxIdleAgents": {
		label: "Nombre maximal d’agents inactifs",
		description:
			"Nombre de sous-agents ayant terminé qui restent actifs en mémoire simultanément. Au-delà de cette limite, les agents inactifs depuis le plus longtemps sont immédiatement enregistrés sur disque, même avant l’expiration de leur durée de conservation. Ils sont automatiquement restaurés à la réception d’un message ou à leur reprise. La valeur 0 supprime la limite.",
	},
	"task.agentCacheRetentionOverrides": { label: "Durées de conservation du cache personnalisées par agent" },
	"task.agentMcp": { label: "Serveurs MCP par agent" },
	enabledExtensions: { label: "Extensions activées" },
	"exa.searchMode": {
		label: "Mode de recherche Exa",
		description: "Méthode de recherche d’Exa avec une clé API.",
	},
	"browser.relayBrowser": {
		label: "Navigateur utilisé par Browser Relay",
		description:
			"Navigateur dans lequel `omp browser-relay install` enregistre l’extension et que `omp browser-relay chill` redémarre. La sélection automatique choisit Google Chrome s’il est installé, sinon le premier navigateur compatible trouvé. Si un navigateur explicitement choisi n’est pas installé, une erreur est signalée au lieu d’en utiliser un autre.",
	},
	"dev.perfSampling": {
		label: "Échantillonnage du processeur en arrière-plan",
		description:
			"Pendant l’exécution de l’agent, recueille des profils processeur de tous les fils d’exécution pendant 5 à 20 secondes à intervalles aléatoires. Un processus d’arrière-plan rassemble les points chauds du processeur et les blocages de la boucle d’événements dans perf/perf.db, dans le répertoire de l’agent.",
	},
};
