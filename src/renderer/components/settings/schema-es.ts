export const ES_GROUP_TITLES: Record<string, string> = {
	Prompt: "Pedir confirmación",
	"Startup & Updates": "Inicio y actualizaciones",
	Git: "Git",
	Theme: "Tema",
	Composer: "Editor de mensajes",
	"Status Line": "Línea de estado",
	Images: "Imágenes",
	Display: "Visualización",
	Input: "Entrada",
	"Magic Keywords": "Palabras clave mágicas",
	Notifications: "Notificaciones",
	Power: "Energía",
	Prewalk: "Prewalk",
	Services: "Servicios",
	Vision: "Visión",
	Thinking: "Razonamiento",
	Sampling: "Muestreo",
	"Retry & Fallback": "Reintentos y alternativas",
	Fireworks: "Fireworks",
	"Tiny Model": "Modelo pequeño",
	Agent: "Agente",
	Protocol: "Protocolo",
	Timeouts: "Tiempos de espera",
	Privacy: "Privacidad",
	Advisor: "Asesor",
	General: "General",
	Chat: "Chat",
	Compaction: "Compactación",
	Experimental: "Experimental",
	Sharpshooter: "Sharpshooter",
	"Auto-Learn": "Aprendizaje automático",
	Mnemopi: "Mnemopi",
	Hindsight: "Hindsight",
	"Rules (TTSR)": "Reglas (TTSR)",
	Editing: "Edición",
	"Output Limits": "Límites de salida",
	Reading: "Lectura",
	"Read Summaries": "Resúmenes de lectura",
	Approvals: "Aprobaciones",
	"Available Tools": "Herramientas disponibles",
	Todos: "Tareas pendientes",
	"Grep & Browser": "Grep y navegador",
	Computer: "Computadora",
	Execution: "Ejecución",
	GitHub: "GitHub",
	"Discovery & MCP": "Descubrimiento y MCP",
	"Binary Ninja": "Binary Ninja",
	Developer: "Desarrollador",
	LSP: "LSP",
	Bash: "Bash",
	"Eval & Runtimes": "Evaluación y entornos de ejecución",
	Isolation: "Aislamiento",
	Subagents: "Subagentes",
	Modes: "Modos",
	Skills: "Habilidades",
	"Commands & Skills": "Comandos y habilidades",
	Extensions: "Extensiones",
	"IDA Pro": "IDA Pro",
	Speech: "Voz",
	Collab: "Colaboración",
	Stream: "Transmisión",
	"Power (macOS)": "Energía (macOS)",
	Disassembler: "Desensamblador",
	Find: "Buscar",
	Ghidra: "Ghidra",
};

export const ES_SETTINGS: Record<string, { label?: string; description?: string }> = {
	"auth.broker.url": {
		label: "URL del intermediario de autenticación",
	},
	"auth.broker.token": {
		label: "Token del intermediario de autenticación",
	},
	"auth.accountPolicies": {
		label: "Políticas de cuentas de autenticación",
	},
	enabledModels: {
		label: "Modelos habilitados",
	},
	enabledProviders: {
		label: "Proveedores habilitados",
	},
	disabledProviders: {
		label: "Proveedores deshabilitados",
	},
	modelRoleStorage: {
		label: "Almacenamiento de roles de modelos",
		description: "Dónde se guardan las asignaciones de roles del selector de modelos",
	},
	modelRoles: {
		label: "Roles de los modelos",
	},
	modelPresets: {
		label: "Preajustes de modelos",
	},
	modelTags: {
		label: "Etiquetas de modelos",
	},
	modelProviderOrder: {
		label: "Orden de proveedores de modelos",
	},
	cycleOrder: {
		label: "Orden de alternancia",
	},
	setupVersion: {
		label: "Versión de la configuración",
	},
	autoResume: {
		label: "Continuar automáticamente",
		description: "Continúa automáticamente la sesión más reciente en el directorio actual",
	},
	"git.enabled": {
		label: "Activar la integración con Git",
		description:
			"Muestra la rama de Git, el estado y la información de las PR en la TUI, y realiza un seguimiento de los metadatos del repositorio.",
	},
	"theme.dark": {
		label: "Tema oscuro",
		description: "Tema para terminales con fondo oscuro",
	},
	"theme.light": {
		label: "Tema claro",
		description: "Tema para terminales con fondo claro",
	},
	symbolPreset: {
		label: "Juego de símbolos",
		description: "Juego de glifos para iconos y símbolos (Unicode, Nerd Font o ASCII)",
	},
	colorBlindMode: {
		label: "Modo para daltonismo",
		description: "Usar azul en lugar de verde para las adiciones en las diferencias",
	},
	"composer.providerIcon": {
		label: "Icono del proveedor",
		description: "Muestra el icono del proveedor antes del nombre del modelo en la barra de entrada nativa.",
	},
	"composer.shape": {
		label: "Forma del editor",
		description: "Aspecto del campo de entrada y de la barra de estado",
	},
	"composer.tokenRate": {
		label: "Velocidad de generación de tokens",
		description:
			"Mostrar la velocidad actual de generación de tokens (tokens/segundo): en la línea de ejecución junto al nombre de la sesión o en la barra base del editor, justo después del nivel de razonamiento; el último valor se conserva entre turnos. La estimación se basa en los cambios transmitidos y se ajusta según los tokens de salida que factura el proveedor al finalizar cada mensaje.",
	},
	"statusLine.preset": {
		label: "Preajuste de la barra de estado",
		description: "Configuración predefinida de la barra de estado",
	},
	"statusLine.separator": {
		label: "Separador de la barra de estado",
		description: "Estilo del separador entre segmentos",
	},
	"statusLine.contextLine": {
		label: "Línea de uso del contexto",
		description:
			"Cómo muestra el uso del contexto la línea entre los segmentos izquierdo y derecho (solo para editores con marco)",
	},
	"statusLine.sessionAccent": {
		label: "Color de acento de la sesión",
		description:
			"Usar el color del nombre de la sesión para el marco del editor y el espacio vacío de la barra de estado",
	},
	"statusLine.transparent": {
		label: "Barra de estado transparente",
		description:
			"Usar el fondo predeterminado del terminal para la barra de estado en lugar del `statusLineBg` del tema. Los elementos Powerline de los extremos se ocultan porque necesitan un fondo de contraste para la transición al fondo del terminal.",
	},
	"statusLine.compactThinkingLevel": {
		label: "Nivel de razonamiento compacto",
		description:
			"Mostrar el nivel de razonamiento con un icono junto al nombre del modelo en lugar de un sufijo independiente ` - <level>`; en el editor Tern, con un icono en la etiqueta del modelo en lugar de una etiqueta independiente (pulsa el icono para cambiar de nivel).",
	},
	"statusLine.showHookStatus": {
		label: "Mostrar el estado de los hooks",
		description: "Mostrar mensajes de estado de los hooks debajo de la barra de estado",
	},
	"statusLine.leftSegments": {
		label: "Segmentos izquierdos de la barra de estado",
	},
	"statusLine.rightSegments": {
		label: "Segmentos derechos de la barra de estado",
	},
	"statusLine.segmentOptions": {
		label: "Opciones de segmentos de la barra de estado",
	},
	"terminal.showImages": {
		label: "Mostrar imágenes en línea",
		description: "Mostrar imágenes directamente en el terminal",
	},
	"images.noAutoResize": {
		label: "Conservar el tamaño original de las imágenes",
		description:
			"No reducir a 1568 px las imágenes adjuntas ni las de @file. El proveedor puede rechazar las imágenes grandes. Se mantiene el límite para imágenes de before_agent_start y de mensajes personalizados. Las imágenes de los hooks de contexto no se reducen; las WebP incompatibles se recodifican al tamaño original.",
	},
	"images.blockImages": {
		label: "Bloquear imágenes",
		description: "No enviar imágenes a los proveedores de LLM",
	},
	"tui.maxInlineImageColumns": {
		label: "Máximo de columnas por imagen integrada en TUI",
	},
	"tui.maxInlineImageRows": {
		label: "Máximo de filas por imagen integrada en TUI",
	},
	"tui.maxInlineImages": {
		label: "Máximo de imágenes integradas en TUI",
	},
	"tui.resizeScrollback": {
		label: "Actualizar el búfer de desplazamiento",
		description:
			"Cómo se actualizan las líneas del historial almacenadas en el búfer de desplazamiento tras cambiar el tamaño del terminal",
	},
	"terminal.showProgress": {
		label: "Indicador de progreso del terminal",
		description:
			"Enviar un indicador de progreso indeterminado OSC 9;4 cuando el agente esté trabajando o realizando el mantenimiento del contexto (siempre activado en Tern)",
	},
	"terminal.programStatus": {
		label: "Estado del programa (OSC 7501)",
		description:
			"Enviar el estado del agente mediante OSC 7501: trabajando, esperando tu respuesta, completado o finalizado con error; se usa para los indicadores de las pestañas del terminal y los mensajes entrantes para el agente",
	},
	"tui.codeFrame": {
		label: "Enmarcar bloques de código",
		description: "Muestra los bloques de código con líneas divisorias en la terminal, en vez de cercas de Markdown.",
	},
	"tui.textSizing": {
		label: "Encabezados grandes (Kitty)",
		description:
			"Mostrar los encabezados Markdown H1 al doble de tamaño mediante el protocolo de redimensionamiento de texto OSC 66 de Kitty. Solo funciona en el terminal Kitty; se ignora en los demás. Desactivado de forma predeterminada.",
	},
	"tui.renderMermaid": {
		label: "Mostrar diagramas Mermaid",
		description: "Convertir los bloques de código Mermaid en diagramas ASCII",
	},
	"tui.renderSvg": {
		label: "Mostrar imágenes SVG",
		description:
			"Sugerir al agente que cree diagramas y gráficos en SVG y mostrarlos como imágenes en los terminales compatibles con gráficos",
	},
	"tui.autoGraph": {
		label: "Generar gráficos de tablas automáticamente",
		description:
			"Dibujar gráficos con los colores de tu tema debajo de las tablas numéricas en las respuestas del agente (en terminales compatibles con gráficos)",
	},
	"tui.reactions": {
		label: "Reacciones del agente",
		description: "Permitir que el agente reaccione a tus mensajes con emojis en su burbuja",
	},
	"tui.codexResetFireworks": {
		label: "Fuegos artificiales al restablecer Codex",
		description:
			"Celebrar los restablecimientos semanales no programados del uso de Codex y los nuevos restablecimientos acumulados con fuegos artificiales en el tercio superior de la pantalla; se muestran hasta que pulses ⎋",
	},
	"tui.titleState": {
		label: "Estado de trabajo en el título del terminal",
		description:
			"Mostrar el estado del agente en el separador del título del terminal: un indicador animado mientras trabaja (':' estático en WSL), '>' cuando es tu turno y '!' cuando el agente espera tu respuesta",
	},
	"tui.titleSpinner": {
		label: "Indicador giratorio en el título del terminal",
		description:
			"Juego de caracteres del indicador de trabajo en el título del terminal: animación Braille, luna creciente, círculo de puntos o líneas con caracteres ASCII",
	},
	"tui.hyperlinks": {
		label: "Hipervínculos en el terminal",
		description:
			"Convertir las rutas y URL en hipervínculos OSC 8 que se abren al hacer clic en el terminal (auto: detectar la compatibilidad automáticamente; off: nunca; always: siempre)",
	},
	"tui.mouse": {
		label: "Enfocar al hacer clic",
		description:
			"Capturar los clics del ratón en la sesión principal para que las tarjetas de subagentes activos y las líneas del HUD reciban el foco al hacer clic y se resalten al pasar el cursor. Cuando está activado, selecciona texto con ⇧+arrastrar y desplázate con ⇧+rueda",
	},
	"tui.tight": {
		label: "Diseño compacto",
		description:
			"Eliminar el margen horizontal de un carácter a la izquierda y a la derecha de la salida del terminal",
	},
	"display.shimmer": {
		label: "Efecto de destellos",
		description: "Estilo de animación de los mensajes de trabajo y carga",
	},
	"display.pinnedAgents": {
		label: "Tarjetas de subagentes",
		description:
			"Mostrar tarjetas en el punto de la conversación donde se inician los subagentes, incluso después de que finalicen. Desactivado: ocultar las tarjetas; Contraído: mostrar información breve; Completo: mostrar también el progreso.",
	},
	"display.subagentLivePreview": {
		label: "Vista previa de subagentes",
		description:
			"Mostrar la llamada a herramienta actual (o la más reciente) de cada subagente, fijada debajo de su línea",
	},
	"display.smoothStreaming": {
		label: "Transmisión fluida",
		description:
			"Mostrar de forma fluida el texto del asistente y las entradas de las herramientas a medida que llegan los fragmentos de datos",
	},
	"display.hideToolActivity": {
		label: "Ocultar la actividad de las herramientas",
		description: "Ocultar del historial las llamadas a herramientas iniciadas por el modelo y sus resultados",
	},
	"display.showTokenUsage": {
		label: "Mostrar el uso de tokens",
		description: "Mostrar el uso de tokens de cada turno en los mensajes del asistente",
	},
	"display.showTurnTime": {
		label: "Mostrar la duración del turno",
		description:
			"Mostrar el tiempo total desde el envío de la instrucción hasta la devolución del control (incluidas las llamadas a herramientas) en la línea de uso del mensaje del asistente",
	},
	"display.cacheMissMarker": {
		label: "Marcador de fallo de caché",
		description:
			"Mostrar un separador después de un turno del asistente cuando la solicitud no encuentre una coincidencia en la caché de instrucciones",
	},
	"display.collapseCompacted": {
		label: "Contraer el historial compactado",
		description:
			"Contraer el historial anterior a la compactación detrás del separador de resumen en el registro actual; desactívalo para mostrarlo completo con un separador en cada compactación del contexto",
	},
	showHardwareCursor: {
		label: "Mostrar el cursor de hardware",
		description: "Mostrar el cursor del terminal para admitir IME",
	},
	"tui.imeSafeCursor": {
		label: "Diseño de instrucciones compatible con IME",
		description:
			"Colocar el borde inferior del campo de instrucciones en una línea independiente para que el texto en composición del IME de macOS no lo desplace",
	},
	steeringMode: {
		label: "Modo de control de la cola",
		description: "Cómo se gestionan los mensajes en cola mientras el agente trabaja",
	},
	followUpMode: {
		label: "Modo de mensajes de seguimiento",
		description: "Cómo se gestionan los mensajes de seguimiento después de que termine un turno",
	},
	interruptMode: {
		label: "Modo de interrupción",
		description: "Cuándo interrumpen los mensajes de control la ejecución de herramientas",
	},
	"tui.vimMode": {
		label: "Modo de edición Vim",
		description:
			"Edición modal de instrucciones. ⎋ sale del modo de inserción; el modo normal admite hjkl, 0, $, ^, w, b, e, gg, G, recuentos, x/D/C, dd/yy, p y u; los operadores aceptan movimientos u objetos de texto (diw, ca(, dap); v/V inicia la selección visual, y copia y d elimina",
	},
	"tui.vimModeDisplay": {
		label: "Indicador de modo Vim",
		description: "Cómo se muestra el modo Vim actual en la barra de estado",
	},
	"tui.vimShowCommand": {
		label: "Mostrar el comando Vim en curso",
		description:
			"Mostrar el comando que estás introduciendo en la barra de estado, incluso si el indicador de modo está oculto",
	},
	"tui.vimYankToClipboard": {
		label: "Copiar de Vim al portapapeles del sistema",
		description:
			'Cada operación de copia de Vim copia también al portapapeles del sistema. Si se desactiva, solo lo hacen "+y y "*y',
	},
	"tui.vimStartMode": {
		label: "Modo inicial de Vim",
		description:
			"Modo de entrada al iniciar, después de enviar un mensaje y en los campos de texto de los cuadros de diálogo",
	},
	"loop.mode": {
		label: "Modo de bucle",
		description: "Qué ocurre entre las iteraciones de /loop antes de volver a enviar la instrucción",
	},
	"loop.conditionTimeoutMs": {
		label: "Tiempo de espera de la condición del bucle (ms)",
		description:
			"Tiempo máximo de espera del comando de condición `/loop --while` / `--until`; al superarlo, se considera un error y se detiene el bucle. Usa 0 para esperar indefinidamente",
	},
	"composer.recallClearedDrafts": {
		label: "Recuperar borradores eliminados",
		description:
			"Conserva los borradores eliminados con Ctrl+C en el historial local ↑/↓ hasta salir; desactivar esta opción afectará a las eliminaciones posteriores",
	},
	doubleEscapeAction: {
		label: "Acción al pulsar Escape dos veces",
		description:
			"Qué hacer al pulsar ⎋ dos veces con el editor vacío: abrir el selector para retroceder en el historial, el árbol de sesiones o no hacer nada",
	},
	"input.bareExitOnEmptySession": {
		label: "Comando de salida en una sesión vacía",
		description:
			"Si antes del primer mensaje solo se envía `exit`, `quit` o `q` (sin distinguir mayúsculas y minúsculas), se sale sin llamar al modelo",
	},
	"input.bareSlashCommands": {
		label: "Comandos sin barra",
		description:
			"Al enviar un nombre de comando sin `/` al principio (por ejemplo, `model` o `compact`), se ejecuta el comando correspondiente; si la sesión ya tiene mensajes, pulsa Enter dos veces para confirmar",
	},
	treeFilterMode: {
		label: "Filtro del árbol de sesiones",
		description: "Modo de filtrado predeterminado al abrir el árbol de sesiones",
	},
	autocompleteMaxVisible: {
		label: "Elementos de autocompletado",
		description: "Número máximo de elementos que se muestran en la lista de autocompletado (3–20)",
	},
	"spelling.typoDetection": {
		label: "Detección de errores ortográficos (macOS)",
		description: "Resalta las palabras mal escritas en la instrucción mediante el diccionario activo de macOS",
	},
	"spelling.autocomplete": {
		label: "Autocompletado de palabras",
		description:
			"Muestra sugerencias para completar palabras en la misma línea: ⇥ inserta la sugerencia con un espacio y → la inserta sin espacio",
	},
	"composer.predictions": {
		label: "Predicciones del editor",
		description:
			"Al terminar un turno, solicita al modelo activo que prediga tu siguiente mensaje y lo muestra como texto tenue en el editor vacío; ⇥ o → lo insertan sin enviarlo. Supone un costo adicional: después de cada turno completado, se envía una solicitud de pago adicional con toda la conversación (se contabiliza en /stats)",
	},
	"spelling.autocorrect": {
		label: "Autocorrección (macOS)",
		description:
			"Aplica las correcciones ortográficas de alta confianza de macOS al terminar de escribir una palabra",
	},
	emojiAutocomplete: {
		label: "Autocompletado de emojis",
		description:
			"Sugiere emojis mediante códigos cortos como `:name:` y convierte emoticonos de texto como `:D` o `:-)`",
	},
	"paste.largeMenuThreshold": {
		label: "Menú para contenido pegado extenso",
		description:
			"Cuando el contenido pegado alcanza este número de líneas, muestra un menú: darle formato de bloque de código, envolverlo en etiquetas XML o guardarlo en un archivo. 0 desactiva el menú (el contenido pegado extenso se sigue contrayendo en el marcador [Paste]).",
	},
	"startup.quiet": {
		label: "Inicio silencioso",
		description: "Omite la pantalla de bienvenida y los avisos de inicio",
	},
	"startup.showSplash": {
		label: "Mostrar pantalla de espera al iniciar",
		description:
			"Muestra la pantalla de espera animada completa durante el inicio interactivo normal sin volver a ejecutar la configuración inicial. En el inicio silencioso, la pantalla de espera se oculta.",
	},
	"startup.setupWizard": {
		label: "Asistente de configuración",
		description: "Muestra los nuevos pasos de configuración inicial una vez por cada versión de la configuración",
	},
	"startup.checkUpdate": {
		label: "Buscar actualizaciones",
		description: "Busca actualizaciones de omp al iniciar",
	},
	"update.channel": {
		label: "Canal de actualizaciones",
		description:
			"Canal de actualizaciones que usan el comando omp update y la búsqueda de actualizaciones al iniciar",
	},
	"marketplace.autoUpdate": {
		label: "Actualizar Marketplace automáticamente",
		description: "Busca actualizaciones de los paquetes de agente al iniciar",
	},
	"startup.changelogMode": {
		label: "Registro de cambios al iniciar",
		description: "Elige si mostrar información breve o completa sobre las actualizaciones al iniciar, u ocultarla",
	},
	"magicKeywords.enabled": {
		label: "Palabras clave mágicas",
		description:
			"Activa avisos ocultos para las palabras clave especiales ultrathink, orchestrate, workflowz y jevify",
	},
	"magicKeywords.ultrathink": {
		label: "Palabra clave Ultrathink",
		description:
			"Permite que la palabra clave especial ultrathink solicite automáticamente el nivel máximo de razonamiento y añada un aviso oculto",
	},
	"magicKeywords.orchestrate": {
		label: "Palabra clave Orchestrate",
		description:
			"Permite que la palabra clave especial orchestrate añada un aviso oculto sobre la coordinación de varios agentes",
	},
	"magicKeywords.workflow": {
		label: "Palabra clave Workflow",
		description: "Permite que la palabra clave especial workflowz añada un aviso oculto sobre el flujo de evaluación",
	},
	"magicKeywords.jevify": {
		label: "Palabra clave Jevify",
		description:
			"Permite que la palabra clave especial jevify añada un aviso oculto sobre la clasificación por lotes mediante un evaluador",
	},
	"completion.notify": {
		label: "Notificación de finalización",
		description: "Notifica cuando el agente termina el turno",
	},
	"error.notify": {
		label: "Notificación de error",
		description: "Notifica cuando el agente se detiene debido a un error",
	},
	"ask.timeout": {
		label: "Tiempo de espera de las solicitudes de aprobación",
		description:
			"Selecciona automáticamente la opción recomendada tras el número de segundos indicado (0 desactiva esta función). También limita el tiempo de espera de las solicitudes de aprobación cfg://; si no respondes, se rechazará la entrada en lugar de seleccionar una opción automáticamente",
	},
	"ask.notify": {
		label: "Notificación de solicitud",
		description: "Notifica cuando la herramienta ask está esperando una respuesta",
	},
	"recap.enabled": {
		label: "Resumen tras inactividad",
		description:
			"Genera un breve resumen del estado actual mediante un LLM después de que la terminal permanezca inactiva",
	},
	"recap.idleSeconds": {
		label: "Espera antes del resumen",
		description: "Segundos de inactividad que deben transcurrir antes de mostrar el resumen",
	},
	"power.sleepPrevention": {
		label: "Impedir la suspensión",
		description:
			"Impide que el sistema entre en suspensión durante las sesiones activas. Los niveles son acumulativos: cada nivel añade las opciones de todos los niveles anteriores.",
	},
	"prewalk.enabled": {
		label: "Activar Prewalk",
		description:
			"Empieza a trabajar con el modelo activo y, en la primera edición o escritura después de que aparezca la lista de tareas generada por el recordatorio de planificación, cambia a un modelo rápido y económico (por defecto, el rol 'smol'). El modelo más potente planifica, define las tareas y empieza la implementación antes de delegar el trabajo. Puedes cambiar esta opción para cada sesión con los indicadores --prewalk / --no-prewalk.",
	},
	"prewalk.auto": {
		label: "Prewalk automático",
		description:
			"Usa el evaluador integrado seleccionado por el rol 'judge' para comprobar si la nueva tarea principal del usuario requiere razonamiento complejo desde el principio. Requiere el evaluador integrado; si no está disponible, no se realiza la clasificación. No depende de la opción «Activar Prewalk».",
	},
	"prewalk.autoTarget": {
		label: "Modelo de destino de Prewalk automático",
		description:
			"Modelo o rol (por defecto, '@smol') al que Prewalk automático delegará el trabajo en la primera edición o escritura.",
	},
	"providers.maxInFlightRequests": {
		label: "Máximo de solicitudes simultáneas",
		description:
			'Número máximo de solicitudes simultáneas al LLM por ID de proveedor (por ejemplo, "openai" o "anthropic"), compartido entre los procesos locales de OMP con la misma raíz de configuración. Los proveedores no especificados no tienen límite.',
	},
	"images.describeForTextModels": {
		label: "Descripciones de imágenes para modelos de texto",
		description:
			"Si se adjuntan imágenes a un modelo sin capacidad de visión, las guarda en local:// y añade una descripción de un modelo con capacidad de visión en lugar de omitirlas",
	},
	defaultThinkingLevel: {
		label: "Nivel de razonamiento",
		description: "Profundidad del razonamiento para los modelos que lo admiten",
	},
	hideThinkingBlock: {
		label: "Ocultar bloques de razonamiento",
		description: "Oculta los bloques de razonamiento en las respuestas del asistente",
	},
	expandThinkingBlocks: {
		label: "Expandir bloques de razonamiento",
		description: "Mantiene expandidos los bloques de razonamiento completados, sin contraerlos al terminar el turno",
	},
	proseOnlyThinking: {
		label: "Solo texto en el razonamiento",
		description:
			"Elimina los bloques de código de los resúmenes de razonamiento y los sustituye por puntos suspensivos",
	},
	omitThinking: {
		label: "Excluir resúmenes de razonamiento",
		description:
			"Solicita a los proveedores de origen que eliminen por completo los resúmenes de razonamiento de las respuestas (si lo admiten)",
	},
	externalThinking: {
		label: "Razonamiento externo",
		description:
			"Borrador privado, no visible para el usuario. Desactiva el razonamiento de GPT, Claude y Gemini donde sea compatible",
	},
	"model.loopGuard.enabled": {
		label: "Protección contra bucles",
		description: "Detecta automáticamente los bucles en el flujo de razonamiento y en el texto del modelo",
	},
	"model.loopGuard.checkAssistantContent": {
		label: "Comprobar repeticiones en el texto",
		description:
			"Usa la protección contra bucles para comprobar también los mensajes de texto del asistente, además de los registros de razonamiento",
	},
	"model.loopGuard.toolCallReminder": {
		label: "Recordatorio de uso de herramientas ante bucles",
		description:
			"Si Gemini genera muchos encabezados de planificación consecutivos sin llamar a ninguna herramienta, corta el razonamiento y continúa la misma solicitud con un recordatorio para llamar a una herramienta (requiere la protección contra bucles).",
	},
	"model.toolCallLoopGuard.enabled": {
		label: "Protección contra llamadas repetidas a herramientas",
		description:
			"Detecta llamadas idénticas consecutivas a herramientas en distintos turnos y añade instrucciones correctivas",
	},
	"model.toolCallLoopGuard.threshold": {
		label: "Umbral de bucle de llamadas a herramientas",
		description:
			"Número de llamadas consecutivas a la misma herramienta necesario para añadir instrucciones correctivas",
	},
	"model.toolCallLoopGuard.exemptTools": {
		label: "Excepciones a la protección contra bucles de llamadas a herramientas",
		description:
			"Nombres de las herramientas que pueden repetirse de forma consecutiva sin activar la protección contra bucles entre turnos",
	},
	inlineToolDescriptors: {
		label: "Integrar descripciones de herramientas",
		description:
			"Añade las descripciones completas de las herramientas a la instrucción del sistema y elimina las descripciones de nivel superior y las anidadas del esquema de herramientas del proveedor para enviarlas una sola vez. En el modo automático, esta opción está activada para los modelos Gemini y desactivada para los demás.",
	},
	includeModelInPrompt: {
		label: "Añadir modelo a la instrucción",
		description:
			"Añade el ID del modelo activo a la instrucción del sistema para que el agente sepa qué modelo se está ejecutando.",
	},
	includeWorkspaceTree: {
		label: "Añadir árbol del espacio de trabajo",
		description:
			"Añade el árbol de directorios del espacio de trabajo a la instrucción del sistema. NOTA: cuando cambian los archivos, esto puede invalidar la caché de instrucciones entre sesiones.",
	},
	skillful: {
		label: "Enumerar habilidades en la instrucción",
		description:
			"Enumera las habilidades disponibles en la instrucción del sistema. Desactívalo para ahorrar contexto; puedes cambiarlo en cada sesión con el comando /skillful.",
	},
	personality: {
		label: "Estilo de comunicación",
		description: "Estilo de comunicación que se añade al bloque de personalidad de la instrucción del sistema.",
	},
	temperature: {
		label: "Temperatura",
		description: "Temperatura de muestreo (0 = determinista, 1 = creativo, -1 = valor predeterminado del proveedor)",
	},
	topP: {
		label: "P superior",
		description: "Umbral de muestreo de núcleo (0–1, -1 = valor predeterminado del proveedor)",
	},
	topK: {
		label: "K superior",
		description: "Selecciona entre los K tokens con mayor probabilidad (-1 = valor predeterminado del proveedor)",
	},
	minP: {
		label: "P mínima",
		description: "Umbral de probabilidad mínima (0–1, -1 = valor predeterminado del proveedor)",
	},
	presencePenalty: {
		label: "Penalización por presencia",
		description:
			"Penalización por volver a añadir tokens que ya están presentes (-1 = valor predeterminado del proveedor)",
	},
	repetitionPenalty: {
		label: "Penalización por repetición",
		description: "Penalización por tokens repetidos (-1 = valor predeterminado del proveedor)",
	},
	textVerbosity: {
		label: "Nivel de detalle del texto",
		description: "Nivel de detalle de las respuestas de OpenAI Responses y Codex (low, medium o high)",
	},
	"tier.openai": {
		label: "Nivel de servicio: OpenAI",
		description:
			"Nivel de procesamiento para las solicitudes de OpenAI / OpenAI-Codex y los modelos de la familia OpenAI enrutados a través de OpenRouter (none = no se envía). Se envía como `service_tier`.",
	},
	"tier.anthropic": {
		label: "Nivel de servicio: Anthropic",
		description:
			'Nivel de procesamiento para las solicitudes de Claude. `priority` activa el modo rápido (`speed: "fast"`) en los modelos directos de Anthropic compatibles; se ignora para Claude en Bedrock/Vertex y a través de OpenRouter.',
	},
	"tier.google": {
		label: "Nivel de servicio: Google",
		description:
			"Nivel de procesamiento para las solicitudes de Gemini (Google AI Studio + Vertex) y los modelos de la familia Google enrutados a través de OpenRouter (none = no se envía). Se envía en el campo de nivel superior `serviceTier`.",
	},
	"tier.subagent": {
		label: "Nivel de servicio: subagentes",
		description:
			"Nivel de servicio para los subagentes de tareas y evaluaciones. Heredar = usa el nivel actual del agente principal para cada familia de modelos (según /fast); el valor seleccionado se aplica a la familia del modelo del subagente.",
	},
	"tier.advisor": {
		label: "Nivel de servicio: asesor",
		description:
			"Nivel de servicio del modelo asesor. Ninguno = procesamiento estándar; Heredar = nivel actual del agente principal para cada familia de modelos; el valor seleccionado se aplica a la familia del modelo asesor.",
	},
	"retry.enabled": {
		label: "Habilitar reintentos",
	},
	"retry.maxRetries": {
		label: "Número de reintentos",
		description: "Número máximo de reintentos cuando se producen errores de API.",
	},
	"retry.baseDelayMs": {
		label: "Espera inicial entre reintentos (ms)",
	},
	"retry.maxDelayMs": {
		label: "Espera máxima entre reintentos",
		description:
			"Tiempo máximo de espera entre reintentos, en ms. Si el proveedor exige una espera mayor y no se logra cambiar de credenciales o de modelo, la solicitud falla de inmediato (por ejemplo, el límite de frecuencia de 3 horas de Anthropic). El valor 0 elimina el límite y permite que la sesión continúe automáticamente cuando el proveedor restablezca la cuota.",
	},
	"retry.waitForUsageReset": {
		label: "Esperar al restablecimiento de la cuota de uso",
		description:
			"Si el proveedor indica que se ha agotado la cuota de uso y proporciona una hora de restablecimiento (por ejemplo, una cuota de 5 horas o semanal), espera hasta que se restablezca en lugar de fallar de inmediato al agotarse retry.maxDelayMs. Puedes interrumpir la espera con (⎋), pero esta también retrasa a los subagentes; se recomienda desactivarla en ejecuciones sin supervisión.",
	},
	"retry.modelFallback": {
		label: "Cambiar de modelo al reintentar",
		description:
			"Permite cambiar a los modelos de retry.fallbackChains al recuperarse de errores del proveedor. Es independiente de la promoción automática del contexto.",
	},
	"retry.fallbackOn": {
		label: "Condiciones para cambiar a un modelo alternativo",
		description: "Qué solicitudes fallidas permiten cambiar a un modelo alternativo configurado.",
	},
	"retry.usageAwareFallback": {
		label: "Cambio según el uso",
		description:
			"Antes de alcanzar el límite estricto, usa datos fiables de cuota de la suscripción de programación para priorizar las cuentas del mismo proveedor y, después, los modelos alternativos configurados. No se tienen en cuenta las claves de API normales configuradas por el usuario.",
	},
	"retry.usageReservePct": {
		label: "Reserva de cuota",
		description:
			"Considera que un modelo de una suscripción de programación está cerca de alcanzar su límite si la cuota restante está por debajo de este porcentaje. Si los datos no son claros o no coinciden, sigue usando el modelo principal.",
	},
	"retry.usageReservePolicy": {
		label: "Política de reserva",
		description:
			"Qué hacer cuando la cuota restante de todas las cuentas del mismo proveedor está por debajo de la reserva configurada.",
	},
	"retry.fallbackChains": {
		label: "Cadenas de modelos alternativos para reintentos",
		description:
			'Objeto JSON que asigna roles de modelo, selectores de modelo ("provider/model-id") o comodines de proveedor ("provider/*") a selectores alternativos ordenados, por ejemplo {"default":["openai/gpt-4o-mini"],"google-antigravity/*":["google/*","google-vertex/*"]}. Las claves de modelo se aplican siempre que ese modelo/proveedor esté activo, independientemente del rol; una entrada "provider/*" conserva el ID del modelo que falla y cambia el proveedor. Los comodines con prefijo de ID ("openrouter/google/*") añaden el prefijo al ID sin prefijo del modelo que falla (google-antigravity/gemini-x -> openrouter/google/gemini-x) y, cuando se usan como clave, solo coinciden con los ID de ese proveedor bajo ese prefijo. Una entrada alternativa puede incluir un sufijo de razonamiento explícito ("provider/model:low", ":high", ":max", ":off"); las entradas sin sufijo heredan el nivel de esfuerzo del turno que falla, mientras que las entradas "provider/*" siempre lo heredan.',
	},
	"retry.fallbackRevertPolicy": {
		label: "Reglas para volver del modelo alternativo",
		description: "Cuándo volver al modelo principal después de cambiar a un modelo alternativo.",
	},
	"providers.anthropic.serverSideFallback": {
		label: "Cambio a un modelo alternativo en el servidor de Anthropic (Fable 5)",
		description:
			"Si el clasificador de seguridad de Anthropic bloquea una solicitud de Claude Fable 5 / Mythos 5, vuelve a intentarlo en el servidor con Claude Opus 5 (beta de Anthropic `server-side-fallback-2026-06-01`). Esta opción es voluntaria; si se deja desactivada, el comportamiento de todas las solicitudes permanece sin cambios.",
	},
	"providers.anthropic.slowMode": {
		label: "Modo lento de Anthropic",
	},
	"providers.ollama-cloud.maxConcurrency": {
		label: "Máximo de tareas simultáneas de Ollama Cloud",
		description:
			"Número máximo de ejecuciones simultáneas de subagentes de Ollama Cloud por proceso; 0 elimina el límite para este proveedor.",
	},
	"providers.webSearchTimeoutSeconds": {
		label: "Tiempo de espera de búsqueda web",
		description:
			"Tiempo de espera máximo de la capa de transporte de búsqueda de cada proveedor antes de que web_search pase al siguiente modelo alternativo, en segundos (máximo 300).",
	},
	"providers.antigravityEndpoint": {
		label: "Modo de puntos de conexión de Antigravity",
		description:
			"Estrategia de enrutamiento de solicitudes a los puntos de conexión del proveedor google-antigravity (chat, búsqueda, imágenes, descubrimiento).",
	},
	"providers.openaiExternalWebAccess": {
		label: "Búsqueda web en vivo de OpenAI",
		description:
			"Permite que la búsqueda web de la API de OpenAI consulte páginas en vivo. Si se desactiva, solo consulta el índice en caché de OpenAI; los modelos de salud solo consultan su índice clínico.",
	},
	"providers.fireworksTier": {
		label: "Nivel de Fireworks",
		description:
			'Vía de procesamiento para las solicitudes de Fireworks. Prioritario envía `service_tier: "priority"` para ofrecer mayor fiabilidad en horas punta a un precio mayor; Estándar omite este campo. Los modelos Fast (`-fast`) ignoran esta opción: Fast tiene su propia vía de procesamiento.',
	},
	"providers.tinyModelDevice": {
		label: "Dispositivo para modelos ligeros",
		description:
			"Motor de inferencia para los modelos ligeros locales (títulos y memoria): un proveedor de ejecución de ONNX o `mlx` para cargar los pesos de MLX y ejecutarlos mediante mlx-lm en Apple silicon. De forma predeterminada, solo se usa ONNX en CPU. La variable de entorno PI_TINY_DEVICE tiene prioridad sobre este ajuste.",
	},
	"providers.tinyModelDtype": {
		label: "Precisión de los modelos ligeros",
		description:
			"Cuantización y precisión de ONNX para los modelos ligeros locales. De forma predeterminada, se usa el tipo de datos integrado en el modelo (q4); una precisión menor aumenta la velocidad y una mayor mejora la exactitud. El motor MLX ignora este parámetro (sus repositorios ya están cuantizados a 4 bits). La variable de entorno PI_TINY_DTYPE tiene prioridad sobre este ajuste.",
	},
	"providers.autoThinkingMaxEffort": {
		label: "Nivel máximo de razonamiento automático",
		description:
			"Nivel máximo que puede elegir el clasificador `auto`. Con `xhigh`, el clasificador se mantiene un nivel por debajo del máximo y solo un `ultrathink` explícito alcanza `max`; el valor `max` permite elegir el nivel máximo en los modelos compatibles si el clasificador considera que el turno es excepcional.",
	},
	"features.unexpectedStopDetection": {
		label: "Finalización inesperada",
		description:
			"Recupera automáticamente la ejecución si el asistente termina sin un mensaje visible. El modo inteligente también clasifica las finalizaciones que solo contienen texto mediante un modelo ligero.",
	},
	"providers.kimiApiFormat": {
		label: "Formato de la API de Kimi",
		description: "Formato de API para el proveedor Kimi Code (auto sigue los metadatos actuales del modelo).",
	},
	"providers.openaiWebsockets": {
		label: "WebSockets de OpenAI",
		description:
			"Política de WebSocket para los modelos OpenAI Codex (auto usa los ajustes del modelo, on fuerza su activación y off lo desactiva).",
	},
	"providers.openaiLiveSteering": {
		label: "Control de respuestas de OpenAI en tiempo real",
		description:
			"Envía los mensajes escritos mientras GPT-6 está generando una respuesta en streaming a la respuesta actual mediante Codex WebSocket, en lugar de esperar a la siguiente llamada a una herramienta.",
	},
	"providers.muse-code.storeResponses": {
		label: "Respuestas guardadas de Muse Code",
		description:
			"Guarda los resultados de Muse Code en los servidores de Meta para poder recuperar la ejecución tras una desconexión en lugar de volver a empezar desde cero. La instrucción y los resultados de la ejecución se almacenan en Meta.",
	},
	"providers.cacheRetention": {
		label: "Retención de la caché de instrucciones",
		description:
			"Periodo de retención de la caché de instrucciones que se transmite a los proveedores compatibles (Anthropic, Bedrock, OpenRouter, OpenAI).",
	},
	"providers.cacheWarming": {
		label: "Mantener activa la caché",
		description:
			"Renueva la entrada de caché de instrucciones de la última solicitud justo antes de que caduque (Anthropic la mantiene activa con max_tokens 0; los demás proveedores repiten la solicitud con un token).",
	},
	"providers.streamFirstEventTimeoutSeconds": {
		label: "Tiempo de espera del primer evento del flujo",
		description:
			"Segundos de espera hasta el primer evento del flujo del modelo; -1 usa el valor predeterminado del proveedor o del entorno, 0 desactiva el control del tiempo de espera.",
	},
	"providers.streamIdleTimeoutSeconds": {
		label: "Tiempo de espera por inactividad del flujo",
		description:
			"Segundos que el flujo del modelo puede permanecer inactivo entre eventos; -1 usa el valor predeterminado del proveedor o del entorno, 0 desactiva el control del tiempo de espera.",
	},
	"providers.openrouterVariant": {
		label: "Enrutamiento de OpenRouter",
		description:
			"Sufijo predeterminado de variante de enrutamiento que se añade a los ID de modelo de OpenRouter (no se usa si el selector ya especifica una variante).",
	},
	"live.voice": {
		label: "Voz en directo",
		description: "Voz para las sesiones de comunicación de voz en tiempo real basadas en Codex.",
	},
	"tts.localVoice": {
		label: "Voz de TTS local",
		description: "Voz de Kokoro para el motor de TTS local (estadounidense/británica, femenina/masculina).",
	},
	"tts.localSpeed": {
		label: "Velocidad de TTS local",
		description:
			"Velocidad de habla del motor de TTS local (herramienta tts, omp say). 1 = normal; limitada al intervalo 0.5–2.5.",
	},
	"speech.enabled": {
		label: "Leer respuestas en voz alta",
		description: "Lee en voz alta las respuestas a mensajes dictados en este dispositivo.",
	},
	"speech.mode": {
		label: "Modo de lectura en voz alta",
		description:
			"Todo: mensajes del asistente y resultados de herramientas. Asistente: solo mensajes del asistente. Final del turno: solo el último mensaje del asistente.",
	},
	"speech.enhanced": {
		label: "Mejorar el texto para leerlo en voz alta",
		description:
			"Convierte las respuestas del asistente en un discurso natural y coloquial mediante un modelo tiny/smol antes de sintetizar la voz (describe el código y elimina los enlaces y Markdown). Si falla, se aplica una limpieza mecánica.",
	},
	"speech.voice": {
		label: "Voz en inglés",
		description: "Voz local de Phonon, solo para inglés",
	},
	"speech.speed": {
		label: "Velocidad de lectura en inglés",
		description: "Velocidad de reproducción de la voz de Phonon: 1 = normal (0,8–1,3).",
	},
	"providers.fetch": {
		label: "Proveedor de Fetch",
		description:
			"Orden de prioridad de los controladores de lectura para la herramienta de obtención y lectura de URL",
	},
	"codexResets.autoRedeem": {
		label: "Usar automáticamente los restablecimientos de Codex guardados",
		description:
			"Consume automáticamente los restablecimientos de cuota de Codex guardados: recupera las cuentas bloqueadas por haber agotado la ventana de 5 horas o la semanal si la ejecución se detiene y ninguna otra cuenta puede continuar, y utiliza también los restablecimientos próximos a caducar. unset solicita aprobación antes del primer uso (si no hay una interfaz para solicitarla, solo se consumen los restablecimientos que caducan en los próximos 5 minutos); yes los consume sin preguntar; no desactiva ambas comprobaciones.",
	},
	"codexResets.minBlockedMinutes": {
		label: "Duración mínima del bloqueo para restablecer Codex automáticamente",
		description:
			"Solo utiliza automáticamente un restablecimiento si quedan al menos los minutos indicados para el desbloqueo natural, determinado por el restablecimiento más tardío entre las ventanas de 5 horas y semanales agotadas. No gastes un restablecimiento escaso para evitar una espera breve. Aumenta el valor (por ejemplo, a 360) para omitir los bloqueos que solo duran 5 horas.",
	},
	"codexResets.keepCredits": {
		label: "Reserva de restablecimientos automáticos de Codex",
		description:
			"No utiliza restablecimientos automáticamente si quedan menos restablecimientos guardados que la cantidad indicada (0 = permite utilizar automáticamente el último). Los restablecimientos próximos a caducar no cuentan: reservarlos tampoco serviría de nada.",
	},
	"codexResets.salvageHorizonHours": {
		label: "Plazo de aprovechamiento de restablecimientos de Codex",
		description:
			"Si el restablecimiento automático está activado, utiliza un restablecimiento de Codex guardado dentro del número de horas indicado antes de que caduque, cuando haya un uso significativo en cualquier ventana de chat. 0 desactiva el uso anticipado; los restablecimientos que caducan en los próximos 5 minutos se utilizan independientemente del uso.",
	},
	"claudeResets.autoRedeem": {
		label: "Usar automáticamente los restablecimientos de Claude",
		description:
			"Utiliza automáticamente los restablecimientos disponibles de Claude Cedar o Juniper. Cedar solo se utiliza para las cuotas cubiertas; Juniper solo puede eliminar un único bloqueo de 5 horas. unset solicita aprobación antes del primer uso (si no hay una interfaz para solicitarla, solo se consumen los restablecimientos que caducan en los próximos 5 minutos); yes los consume sin preguntar; no desactiva la recuperación tras un bloqueo y el uso antes de la caducidad.",
	},
	"claudeResets.minBlockedMinutes": {
		label: "Duración mínima del bloqueo para restablecer Claude automáticamente",
		description:
			"Solo utiliza automáticamente un restablecimiento si quedan al menos los minutos indicados para el desbloqueo natural, es decir, el restablecimiento más tardío entre las ventanas cubiertas que se hayan agotado. Los restablecimientos que solo cubren 5 horas no se utilizan si hay un bloqueo semanal o por modelo.",
	},
	"claudeResets.keepCredits": {
		label: "Reserva de restablecimientos automáticos de Claude",
		description:
			"Conserva al menos la cantidad indicada de restablecimientos de Claude (0 permite utilizar automáticamente el último restablecimiento disponible). La reserva se aplica al uso anticipado, pero no a los restablecimientos disponibles que caducan en los próximos 5 minutos.",
	},
	"claudeResets.salvageHorizonHours": {
		label: "Plazo de aprovechamiento de restablecimientos de Claude",
		description:
			"Si el restablecimiento automático está activado, utiliza el restablecimiento de Cedar seleccionado por el servidor dentro del número de horas indicado antes de que caduque, cuando las ventanas cubiertas tengan un uso significativo. 0 desactiva el uso anticipado; los restablecimientos disponibles de Cedar o Juniper que caducan en los próximos 5 minutos se utilizan independientemente del uso y de la reserva. Los requisitos sobre límites del proveedor siguen siendo aplicables.",
	},
	"provider.appendOnlyContext": {
		label: "Contexto de solo adición",
		description:
			"Almacena en caché la instrucción del sistema y las especificaciones de las herramientas, y guarda los mensajes en un registro de solo adición para que la caché de prefijos de los proveedores (DeepSeek, Xiaomi/SGLang, Anthropic) se active con la mayor frecuencia posible. El modo automático se activa para los proveedores conocidos que tienen caché de prefijos.",
	},
	"thinkingBudgets.minimal": {
		label: "Presupuesto de razonamiento mínimo",
	},
	"thinkingBudgets.low": {
		label: "Presupuesto de razonamiento bajo",
	},
	"thinkingBudgets.medium": {
		label: "Presupuesto de razonamiento medio",
	},
	"thinkingBudgets.high": {
		label: "Presupuesto de razonamiento alto",
	},
	"thinkingBudgets.xhigh": {
		label: "Presupuesto de razonamiento muy alto",
	},
	"thinkingBudgets.max": {
		label: "Presupuesto de razonamiento máximo",
	},
	"telemetry.otlpExportEnabled": {
		label: "Exportar telemetría OTLP",
		description:
			"Permite que OMP exporte trazas, registros y métricas mediante los puntos de conexión OTEL_*. Los cambios se aplicarán en el próximo inicio.",
	},
	"advisor.enabled": {
		label: "Activar Advisor",
		description:
			"Conecta un segundo modelo en el papel de «asesor» para revisar pasivamente cada turno y añadir notas.",
	},
	"advisor.syncBacklog": {
		label: "Umbral de espera de Advisor",
		description:
			"Pausa el agente principal hasta que la cola de Advisor quede por debajo del umbral. Un valor numérico limita la espera a 30 segundos; strict espera a que terminen todas las revisiones programadas sin límite de tiempo. Desactivado elimina la espera para ponerse al día. Las interrupciones, los errores y la eliminación cancelan la espera.",
	},
	"advisor.immuneTurns": {
		label: "Turnos protegidos de Advisor",
		description:
			"Después de una interrupción causada por una nota o un problema bloqueante de Advisor, envía las notas posteriores como añadidos que no interrumpen durante el número indicado de turnos del agente principal. Los problemas bloqueantes no están sujetos a este período de espera.",
	},
	"advisor.reviewMode": {
		label: "Modo de revisión de Advisor",
		description:
			"Frecuencia de revisión predeterminada de Advisor cuando no hay una lista WATCHDOG.yml. turn revisa cada turno del agente principal; agent-end, solo cuando hay un resultado final.",
	},
	"advisor.reviewInterval": {
		label: "Intervalo de revisión de Advisor",
		description:
			"Frecuencia de revisión predeterminada de Advisor cuando no hay una lista WATCHDOG.yml: revisa cada N actualizaciones pertinentes del agente principal. 1 = cada actualización. Las actualizaciones omitidas se envían en la siguiente revisión programada.",
	},
	"advisor.maxNotesPerUpdate": {
		label: "Máximo de notas de Advisor por actualización",
		description:
			"Número máximo de recomendaciones aceptadas, no relacionadas con problemas bloqueantes, por cada actualización de la instrucción de Advisor (1–32; la interfaz ofrece opciones rápidas de 1–5). Los problemas bloqueantes no cuentan.",
	},
	"advisor.evictStaleResults": {
		label: "Eliminar resultados antiguos de Advisor",
		description:
			"Antes de cada revisión, sustituye los resultados de read/grep/glob de revisiones anteriores por un marcador breve. Se conserva el resultado final.",
	},
	"workspace.additionalDirectories": {
		label: "Directorios adicionales del espacio de trabajo",
		description:
			"Directorios raíz adicionales del espacio de trabajo que se añaden a cada sesión (espacio de trabajo con varias raíces). Puedes gestionarlos sin reiniciar mediante los comandos /add-dir y /remove-dir. Las rutas relativas se resuelven desde cwd; se recomienda usar rutas absolutas. Se informa al agente de la presencia de estas raíces y puede leerlas y realizar búsquedas en ellas con grep/glob.",
	},
	"contextFiles.extra": {
		label: "Archivos de contexto adicionales",
		description:
			'Nombres de archivos de instrucciones adicionales que se cargan junto con AGENTS.md. Usa una lista JSON de nombres, no de rutas, por ejemplo ["AGENTS.local.md"]; [] desactiva los archivos adicionales. Inicia una nueva sesión para cargarlos.',
	},
	"contextPromotion.enabled": {
		label: "Ampliar el contexto automáticamente",
		description:
			"Cuando se desborda el contexto, lo amplía al contextPromotionTarget del modelo en lugar de compactarlo. El cambio a un modelo alternativo al reintentar se configura con el parámetro de modelo alternativo para reintentos.",
	},
	extendedContext: {
		label: "Contexto ampliado",
		description:
			"Usa una ventana de contexto más grande si es compatible; el coste puede ser mayor. Si se desactiva, se usa la ventana estándar o la de coste estándar.",
	},
	"chat.systemPrompt": {
		label: "Instrucción del sistema de Chat",
		description:
			"Instrucción del sistema predeterminada para las conversaciones de Chat (omp --chat, pestaña Chat de la interfaz gráfica) que no tienen una propia; sustituye la instrucción del sistema integrada de Chat. Déjala vacía para usar la instrucción integrada.",
	},
	"chat.history": {
		label: "Historial de Chat",
		description:
			"Lo que recibe el modelo con cada mensaje en las conversaciones de Chat que no tienen ajustes propios. Todos los turnos siguen siendo visibles en la conversación.",
	},
	"chat.historyTurns": {
		label: "Profundidad del historial de Chat",
		description: "Número de turnos anteriores que un Chat continuo sin ajustes propios envía con cada mensaje",
	},
	"compaction.enabled": {
		label: "Compactar el contexto automáticamente",
		description: "Compacta automáticamente el contexto cuando se vuelve demasiado grande",
	},
	"compaction.experimentalContextManagement": {
		label: "Ventana de contexto con notas (experimental)",
		description:
			"Conserva notas fijas y el historial de mensajes en su forma original, con capacidad de búsqueda, entre ventanas de contexto.",
	},
	"compaction.midTurnEnabled": {
		label: "Compactar el contexto durante el turno",
		description:
			"Comprueba los umbrales en un punto seguro entre ciclos de herramientas dentro del turno, antes de la siguiente solicitud al proveedor; los subagentes siempre los comprueban porque toda su tarea transcurre en un solo turno.",
	},
	"compaction.methodOrder": {
		label: "Orden de los métodos de compactación del contexto",
		description:
			"Orden de prioridad de los métodos alternativos para el mantenimiento automático del contexto; si un método no está disponible o termina con un error, se usa el siguiente.",
	},
	"compaction.thresholdPercent": {
		label: "Umbral de compactación del contexto",
		description:
			"Umbral porcentual de compactación. Usa -2 para adaptarlo a la ventana del modelo o -1 para basarlo en la reserva.",
	},
	"compaction.thresholdTokens": {
		label: "Límite de tokens para compactar el contexto",
		description:
			"Límite fijo de tokens para el mantenimiento del contexto; si se establece, sustituye el umbral porcentual.",
	},
	"compaction.modelThresholds": {
		label: "Umbrales de compactación por modelo",
	},
	"compaction.modelThresholdsEnabled": {
		label: "Habilitar umbrales de compactación por modelo",
	},
	"compaction.handoffSaveToDisk": {
		label: "Guardar documentos de traspaso",
		description:
			"Guarda los documentos de traspaso generados como archivos Markdown para el flujo de traspaso automático.",
	},
	"compaction.remoteStreamingV2Enabled": {
		label: "Compactación remota del contexto V2",
		description:
			"Usa la compactación del contexto en streaming de Responses para los modelos de compactación remota compatibles.",
	},
	"compaction.asyncEnabled": {
		label: "Compactación asíncrona del contexto",
		description:
			"Resume el contexto de antemano en segundo plano al acercarse al umbral de compactación y luego inserta el resultado ya preparado cuando se alcanza el umbral.",
	},
	"compaction.reserveTokens": {
		label: "Tokens de reserva para compactación",
	},
	"compaction.keepRecentTokens": {
		label: "Tokens recientes que conservar al compactar",
	},
	"compaction.autoContinue": {
		label: "Continuar automáticamente tras la compactación",
	},
	"compaction.remoteEndpoint": {
		label: "Punto de conexión remoto de compactación",
	},
	"compaction.v2RetainedMessageBudget": {
		label: "Presupuesto de mensajes conservados en compactación v2",
	},
	"compaction.idleEnabled": {
		label: "Compactar el contexto durante la inactividad",
		description: "Compacta el contexto durante la inactividad si el número de tokens supera el umbral.",
	},
	"compaction.idleThresholdTokens": {
		label: "Umbral de compactación del contexto durante la inactividad",
		description: "Número de tokens por encima del cual se activa la compactación del contexto durante la inactividad",
	},
	"compaction.idleTimeoutSeconds": {
		label: "Tiempo de espera para compactar el contexto durante la inactividad",
		description: "Segundos de inactividad que se esperan antes de compactar el contexto",
	},
	"compaction.supersedeReads": {
		label: "Sustituir resultados de lectura antiguos",
		description:
			"Elimina los resultados de lectura antiguos cuando se vuelve a leer el mismo archivo (tiene en cuenta la caché y se ejecuta en cada turno).",
	},
	"compaction.dropUseless": {
		label: "Eliminar resultados sin información",
		description:
			"Tras usarlos, elimina los resultados de herramientas marcados como no útiles para el contexto (sin coincidencias, tiempo de espera agotado); tiene en cuenta la caché.",
	},
	"snapcompact.systemPrompt": {
		label: "Instrucción del sistema de Snapcompact",
		description:
			"Experimental: renderiza el texto seleccionado de las instrucciones del sistema como imágenes PNG de alta densidad y las adjunta al primer mensaje del usuario (solo para modelos con capacidades de visión). Ahorra tokens, pero desactiva la caché de instrucciones para el texto de las imágenes.",
	},
	"snapcompact.toolResults": {
		label: "Resultados de herramientas de Snapcompact",
		description:
			"Experimental: renderiza los resultados extensos de las herramientas, incluido el más reciente, como imágenes PNG de alta densidad en lugar de texto (solo para modelos con capacidades de visión). Ahorra tokens al acumular resultados de búsquedas y comandos; los resultados de lectura siguen siendo texto, salvo que se sepa que el modelo edita el contenido con precisión a partir de imágenes.",
	},
	"tools.format": {
		label: "Modo de llamada a herramientas",
		description:
			"Determina cómo se proporcionan las herramientas al modelo. Auto usa las llamadas a herramientas nativas del proveedor si el modelo seleccionado las admite; de lo contrario, recurre al dialecto propio de GLM. Native fuerza el uso de las herramientas nativas del proveedor; los demás valores fuerzan el uso del dialecto propio especificado.",
	},
	"snapcompact.shape": {
		label: "Formato de Snapcompact",
		description:
			"Forma del marco que Snapcompact utiliza para renderizar texto (archivos comprimidos e imágenes incrustadas). Auto selecciona el formato configurado para el modelo actual.",
	},
	"branchSummary.enabled": {
		label: "Resumen de la rama",
		description: "Ofrecer la creación de un resumen al salir de la rama",
	},
	"branchSummary.reserveTokens": {
		label: "Tokens de reserva para el resumen de rama",
	},
	"memory.backend": {
		label: "Subsistema de memoria",
		description: "Desactivado, proceso de resumen local, Mnemopi SQLite, memoria remota de Hindsight o Sharpshooter",
	},
	"memories.enabled": {
		label: "Habilitar memorias",
	},
	"memories.maxRolloutsPerStartup": {
		label: "Máximo de sesiones procesadas por inicio para memorias",
	},
	"memories.maxRolloutAgeDays": {
		label: "Antigüedad máxima de sesiones para memorias (días)",
	},
	"memories.minRolloutIdleHours": {
		label: "Inactividad mínima de sesiones para memorias (horas)",
	},
	"memories.threadScanLimit": {
		label: "Límite de conversaciones examinadas para memorias",
	},
	"memories.maxRawMemoriesForGlobal": {
		label: "Máximo de memorias sin procesar para la memoria global",
	},
	"memories.stage1Concurrency": {
		label: "Concurrencia de la etapa 1 de memorias",
	},
	"memories.stage1LeaseSeconds": {
		label: "Duración del bloqueo de la etapa 1 de memorias (s)",
	},
	"memories.stage1RetryDelaySeconds": {
		label: "Espera entre reintentos de la etapa 1 de memorias (s)",
	},
	"memories.phase2LeaseSeconds": {
		label: "Duración del bloqueo de la fase 2 de memorias (s)",
	},
	"memories.phase2RetryDelaySeconds": {
		label: "Espera entre reintentos de la fase 2 de memorias (s)",
	},
	"memories.phase2HeartbeatSeconds": {
		label: "Intervalo de señales de actividad de la fase 2 de memorias (s)",
	},
	"memories.rolloutPayloadPercent": {
		label: "Porcentaje del contenido de sesión para memorias",
	},
	"memories.phase1InputTokenLimit": {
		label: "Límite de tokens de entrada de la fase 1 de memorias",
	},
	"memories.fallbackTokenLimit": {
		label: "Límite de tokens de respaldo para memorias",
	},
	"memories.summaryInjectionTokenLimit": {
		label: "Límite de tokens del resumen insertado de memorias",
	},
	"sharpshooter.model": {
		label: "Modelo de Sharpshooter",
		description: "Selecciona el modelo para extraer y consolidar datos; si se deja vacío, se usa el rol smol",
	},
	"sharpshooter.intervalMinutes": {
		label: "Intervalo de Sharpshooter (min)",
	},
	"sharpshooter.injectionTokenLimit": {
		label: "Límite de tokens insertados por Sharpshooter",
	},
	"autolearn.enabled": {
		label: "Auto-Learn (experimental)",
		description:
			"Cuando el agente se detiene, propone guardar las conclusiones en la memoria y crear o mejorar habilidades gestionadas de forma aislada",
	},
	"autolearn.autoContinue": {
		label: "Ejecutar la recopilación automáticamente al detenerse",
		description:
			"Si se activa, al detenerse se ejecuta una ronda privada de recopilación (consume tokens adicionales). Si se desactiva, las instrucciones permanentes de Auto-Learn se mantienen.",
	},
	"autolearn.minToolCalls": {
		label: "Mínimo de llamadas a herramientas para autoaprendizaje",
	},
	"mnemopi.dbPath": {
		label: "Ruta de la base de datos de Mnemopi",
		description:
			"Ruta opcional a la base de datos SQLite. De forma predeterminada, se usa la carpeta de memoria del agente.",
	},
	"mnemopi.bank": {
		label: "Banco de Mnemopi",
		description:
			"Nombre opcional del banco base compartido. Para cada proyecto, se crea un banco local a partir de este nombre.",
	},
	"mnemopi.scoping": {
		label: "Ámbito de Mnemopi",
		description:
			"global = un banco compartido; per-project = un banco independiente para cada cwd; per-project-tagged = escribe en el banco local del proyecto y busca en la memoria compartida",
	},
	"mnemopi.embeddingVariant": {
		label: "Variante de representaciones vectoriales",
		description:
			"Familia de modelos locales de representaciones vectoriales. en = modelo más potente para inglés; multilingual = modelo multilingüe. Al cambiarla, las representaciones vectoriales existentes se regenerarán en la próxima ejecución.",
	},
	"mnemopi.autoRecall": {
		label: "Recuperación automática de recuerdos de Mnemopi",
		description: "Añade recuerdos locales al primer turno de cada sesión",
	},
	"mnemopi.autoRetain": {
		label: "Guardado automático de recuerdos de Mnemopi",
		description: "Guarda los turnos de conversación completados en la memoria local de Mnemopi",
	},
	"mnemopi.polyphonicRecall": {
		label: "Recuperación multicanal de recuerdos de Mnemopi",
		description:
			"Combina búsquedas por grafos, eventos, vectores y vínculos temporales para encontrar recuerdos relevantes sin necesidad de coincidencias de palabras clave",
	},
	"mnemopi.enhancedRecall": {
		label: "Recuperación avanzada de recuerdos de Mnemopi",
		description:
			"Almacena en caché los resultados de búsqueda para consultas repetidas y similares con los mismos parámetros; cualquier escritura en la memoria borra la caché",
	},
	"mnemopi.proactiveLinking": {
		label: "Vinculación activa de recuerdos de Mnemopi",
		description:
			"Al guardar, añade los recuerdos al grafo de situaciones y los vincula con las entidades y los registros correspondientes",
	},
	"mnemopi.noEmbeddings": {
		label: "Desactivar las representaciones vectoriales de Mnemopi",
		description: "Usa únicamente la búsqueda FTS determinista en lugar de representaciones vectoriales",
	},
	"mnemopi.embeddingModel": {
		label: "Modelo de representaciones vectoriales de Mnemopi",
		description:
			"Opcional: ID explícito del modelo de representaciones vectoriales que sustituye a la variante. Déjalo vacío para usar mnemopi.embeddingVariant.",
	},
	"mnemopi.embeddingApiUrl": {
		label: "URL de la API de representaciones vectoriales de Mnemopi",
		description:
			"Punto de conexión opcional de representaciones vectoriales compatible con OpenAI; se transmite a Mnemopi",
	},
	"mnemopi.embeddingApiKey": {
		label: "Clave de la API de representaciones vectoriales de Mnemopi",
		description: "Clave opcional de la API de representaciones vectoriales; se transmite a Mnemopi",
	},
	"mnemopi.llmMode": {
		label: "Modo de LLM de Mnemopi",
		description:
			"Sin LLM, modelo tiny en línea (rol TINY de /models o, en su defecto, @smol) o punto de conexión remoto de OpenAI",
	},
	"mnemopi.llmBaseUrl": {
		label: "URL base del LLM de Mnemopi",
		description: "Punto de conexión opcional del LLM para el modo remoto de Mnemopi, compatible con OpenAI",
	},
	"mnemopi.llmApiKey": {
		label: "Clave de la API del LLM de Mnemopi",
		description: "Clave opcional de la API del LLM para el modo remoto de Mnemopi",
	},
	"mnemopi.llmModel": {
		label: "Modelo de LLM de Mnemopi",
		description: "Nombre opcional del modelo de LLM para el modo remoto de Mnemopi",
	},
	"mnemopi.retainEveryNTurns": {
		label: "Intervalo de conservación de Mnemopi (turnos)",
	},
	"mnemopi.recallLimit": {
		label: "Límite de recuerdos recuperados por Mnemopi",
	},
	"mnemopi.recallContextTurns": {
		label: "Turnos de contexto para recuperación de Mnemopi",
	},
	"mnemopi.recallMaxQueryChars": {
		label: "Longitud máxima de consulta de Mnemopi (caracteres)",
	},
	"mnemopi.injectionTokenLimit": {
		label: "Límite de tokens insertados por Mnemopi",
	},
	"mnemopi.debug": {
		label: "Depuración de Mnemopi",
	},
	"hindsight.apiUrl": {
		label: "URL de la API de Hindsight",
		description: "URL del servidor de Hindsight (en la nube o autoalojado)",
	},
	"hindsight.apiToken": {
		label: "Token de la API de Hindsight",
		description: "Token Bearer para servidores de Hindsight con autenticación",
	},
	"hindsight.bankId": {
		label: "ID del banco de Hindsight",
		description: "ID del banco de recuerdos (predeterminado: nombre del proyecto)",
	},
	"hindsight.bankIdPrefix": {
		label: "Prefijo del ID del banco de Hindsight",
	},
	"hindsight.scoping": {
		label: "Ámbito de Hindsight",
		description:
			"global = un banco compartido; per-project = un banco independiente para cada cwd; per-project-tagged = un banco compartido con etiquetas de proyecto para combinar los recuerdos compartidos y los registros del proyecto en las búsquedas",
	},
	"hindsight.bankMission": {
		label: "Misión del banco de Hindsight",
	},
	"hindsight.retainMission": {
		label: "Misión de conservación de Hindsight",
	},
	"hindsight.autoRecall": {
		label: "Búsqueda automática de recuerdos de Hindsight",
		description: "Busca recuerdos en el primer ciclo de cada sesión",
	},
	"hindsight.autoRetain": {
		label: "Guardado automático de recuerdos de Hindsight",
		description: "Guarda registros cada N ciclos y en los límites entre sesiones",
	},
	"hindsight.retainMode": {
		label: "Modo de guardado de Hindsight",
		description: "full-session = actualiza un documento por sesión; last-turn = guarda por partes",
	},
	"hindsight.retainEveryNTurns": {
		label: "Intervalo de conservación de Hindsight (turnos)",
	},
	"hindsight.retainOverlapTurns": {
		label: "Turnos superpuestos al conservar en Hindsight",
	},
	"hindsight.retainContext": {
		label: "Contexto de conservación de Hindsight",
	},
	"hindsight.recallBudget": {
		label: "Presupuesto de recuperación de Hindsight",
	},
	"hindsight.recallMaxTokens": {
		label: "Máximo de tokens de recuperación de Hindsight",
	},
	"hindsight.recallContextTurns": {
		label: "Turnos de contexto para recuperación de Hindsight",
	},
	"hindsight.recallMaxQueryChars": {
		label: "Longitud máxima de consulta de Hindsight (caracteres)",
	},
	"hindsight.recallTypes": {
		label: "Tipos de recuerdos recuperados por Hindsight",
	},
	"hindsight.debug": {
		label: "Depuración de Hindsight",
	},
	"hindsight.requestTimeoutMs": {
		label: "Tiempo de espera de solicitudes de Hindsight (ms)",
	},
	"hindsight.reflectTimeoutMs": {
		label: "Tiempo de espera de reflexión de Hindsight (ms)",
	},
	"hindsight.recallTimeoutMs": {
		label: "Tiempo de espera de recuperación de Hindsight (ms)",
	},
	"hindsight.retainTimeoutMs": {
		label: "Tiempo de espera de conservación de Hindsight (ms)",
	},
	"hindsight.mentalModelsEnabled": {
		label: "Modelos mentales de Hindsight",
		description:
			"Al iniciar, añade los resúmenes de reflexión seleccionados (modelos mentales) a las instrucciones del desarrollador. Carga los modelos existentes del banco sin escribir datos. Úsalo con hindsight.mentalModelAutoSeed para crear también el conjunto integrado de modelos iniciales.",
	},
	"hindsight.mentalModelAutoSeed": {
		label: "Creación automática de modelos mentales de Hindsight",
		description:
			"Al iniciar una sesión, crea en el banco los modelos mentales integrados que falten (project-conventions, project-decisions, user-preferences).",
	},
	"hindsight.mentalModelMaxTokens": { label: "Límite de tokens para modelos mentales" },
	"hindsight.mentalModelMaxRenderChars": {
		label: "Máximo de caracteres mostrados del modelo mental de Hindsight",
	},
	"ttsr.enabled": {
		label: "TTSR",
		description:
			"Interrumpe al agente durante la transmisión si la salida coincide con el patrón de una regla (reglas de transmisión con viaje en el tiempo).",
	},
	"ttsr.judge": {
		label: "Reglas con verificación",
		description:
			"Para cada regla `question`, solicita al rol de modelo judge que compruebe las respuestas completadas, el razonamiento y las llamadas a herramientas; si responde «sí», añade la regla como advertencia.",
	},
	"ttsr.contextMode": {
		label: "Modo de contexto de TTSR",
		description: "Cómo gestionar la salida parcial cuando se activa TTSR",
	},
	"ttsr.interruptMode": {
		label: "Modo de interrupción de TTSR",
		description: "Cuándo interrumpir la transmisión y cuándo añadir una advertencia tras completarla",
	},
	"ttsr.repeatMode": {
		label: "Modo de repetición de TTSR",
		description: "Cómo pueden repetirse las reglas: una vez por sesión o tras un intervalo entre mensajes",
	},
	"ttsr.repeatGap": {
		label: "Intervalo de repetición de TTSR",
		description: "Número de mensajes antes de que una regla pueda volver a activarse",
	},
	"ttsr.builtinRules": {
		label: "Reglas integradas",
		description:
			"Carga las reglas predeterminadas incluidas con el agente (anúlalas individualmente con ttsr.disabledRules).",
	},
	"ttsr.disabledRules": {
		label: "Reglas desactivadas",
		description: "Nombres de las reglas que se deben ignorar por completo (integradas y personalizadas)",
	},
	"edit.mode": {
		label: "Modo de edición",
		description: "Elige la variante de la herramienta de edición (replace, patch, hashline o apply_patch).",
	},
	"edit.modelVariants": {
		label: "Variantes de modelos para edición",
	},
	"edit.fuzzyMatch": {
		label: "Coincidencia aproximada",
		description: "Acepta coincidencias de alta confianza cuando haya diferencias en los espacios en blanco.",
	},
	"edit.fuzzyThreshold": {
		label: "Umbral de coincidencia aproximada",
		description: "Umbral de similitud (0–1) para aceptar una coincidencia aproximada",
	},
	"edit.streamingAbort": {
		label: "Interrumpir si falla la vista previa",
		description: "Interrumpe las llamadas de edición en transmisión si falla la vista previa del parche.",
	},
	"edit.recoverInlineEdits": {
		label: "Recuperar datos de edición en línea",
		description:
			"Ejecuta los datos de edición que el modelo emita como texto sin formato, convirtiéndolos en llamadas a herramientas de edición.",
	},
	"edit.blockAutoGenerated": {
		label: "Bloquear archivos generados automáticamente",
		description: "Prohíbe editar archivos que parezcan generados automáticamente (protoc, sqlc, swagger, etc.).",
	},
	"edit.enforceSeenLines": {
		label: "Exigir líneas vistas",
		description:
			"Rechaza los cambios vinculados a líneas que una llamada anterior a read o una búsqueda anterior no hayan mostrado por completo.",
	},
	"edit.blackbox.enabled": {
		label: "Registrar errores de análisis sintáctico",
		description:
			"Incluye todo el texto fuente anterior y posterior al cambio si este provoca un error de análisis del AST.",
	},
	"edit.autoRepair.enabled": {
		label: "Corregir automáticamente los errores de análisis sintáctico",
		description:
			"Si el archivo editado no supera el análisis del AST, solicita al modelo smol que corrija el fragmento defectuoso (comprueba el resultado volviendo a analizarlo; si falla, muestra una advertencia).",
	},
	"pty.notify": {
		label: "Notificaciones del terminal",
		description: "Notifica cuando un terminal interactivo (bash `pty`) esté esperando tu intervención.",
	},
	"edit.magic.model": {
		label: "Modelo de Magic Edit",
		description:
			"Selector de modelo o alias de rol (@slow) del modelo que realiza los cambios en modo mágico; déjalo vacío para usar el rol smol.",
	},
	"mcp.shared": {
		label: "Servidores MCP compartidos",
		description:
			"Ejecuta los servidores MCP mediante un demonio para que todas las instancias de omp compartan un proceso por servidor y el catálogo de herramientas en caché. Los servidores que necesitan mantener una sesión siguen teniendo un proceso independiente por instancia (se recurre automáticamente a un servidor privado si el compartido no está disponible).",
	},
	"mcp.idleStopMinutes": {
		label: "Detener MCP por inactividad",
		description:
			"Detiene los servidores MCP compartidos tras el número indicado de minutos de inactividad; se reinician con la siguiente solicitud.",
	},
	"binja.installDir": {
		label: "Directorio de instalación de Binary Ninja",
		description:
			"Directorio que contiene la biblioteca principal de Binary Ninja, o el paquete .app en macOS; déjalo vacío para usar $BN_INSTALL_DIR, después el archivo lastrun del directorio de usuario de Binary Ninja y, por último, las ubicaciones de instalación predeterminadas.",
	},
	"binja.python": {
		label: "Python de Binary Ninja",
		description:
			"Intérprete de Python 3 que pueda cargar la API de Binary Ninja desde el directorio python de la instalación; déjalo vacío para detectarlo automáticamente.",
	},
	"tools.artifactSpillThreshold": {
		label: "Umbral para guardar la salida de herramientas como artefacto (KB)",
		description:
			"La salida de las herramientas que supere este tamaño se guarda como artefacto; la parte final sigue mostrándose en línea.",
	},
	"tools.artifactTailBytes": {
		label: "Tamaño de la parte final del artefacto (KB)",
		description: "Cantidad de contenido final que se conserva en línea al guardar la salida como artefacto",
	},
	"tools.artifactHeadBytes": {
		label: "Tamaño de la parte inicial del artefacto (KB)",
		description:
			"Cantidad de contenido inicial que se conserva en línea junto con la parte final al guardar la salida como artefacto (se omite la parte intermedia). 0 conserva solo la parte final.",
	},
	"tools.outputMaxColumns": {
		label: "Límite de ancho de la salida",
		description:
			"Límite de bytes por línea para la salida en transmisión de las herramientas (bash, python, js eval) y `read`. Las líneas largas se truncan con puntos suspensivos; se descartan los bytes restantes hasta el siguiente salto de línea. 0 desactiva el límite.",
	},
	"tools.artifactTailLines": {
		label: "Líneas finales del artefacto",
		description: "Número máximo de líneas finales que se conservan en línea al guardar la salida como artefacto",
	},
	"tools.artifactMaxBytes": {
		label: "Límite de tamaño del artefacto (MB)",
		description:
			"Tamaño máximo del artefacto para la salida en transmisión de las herramientas (bash, python, js eval). En las salidas largas, se conservan la parte inicial (hasta 3 MB) y el resto desde el final; se añade un aviso de truncamiento en medio. 0 = sin límite.",
	},
	readLineNumbers: {
		label: "Números de línea",
		description: "Añade números de línea de forma predeterminada a los resultados de read.",
	},
	"read.defaultLimit": {
		label: "Límite de lectura predeterminado",
		description:
			"Número de líneas que se devuelven de forma predeterminada cuando el agente llama a read sin establecer un límite",
	},
	"read.renderMarkdown": {
		label: "Vista previa de Markdown",
		description:
			"Muestra los resultados de read como Markdown con formato en el terminal en lugar de texto sin formato.",
	},
	"read.summarize.enabled": {
		label: "Resumen al leer",
		description: "Devuelve un resumen estructurado del código cuando se llama a read sin un selector explícito.",
	},
	"read.summarize.prose": {
		label: "Resumen de texto",
		description: "Devuelve un resumen estructurado de Markdown y texto sin formato.",
	},
	"read.summarize.minBodyLines": {
		label: "Mínimo de líneas del cuerpo para resumir",
		description:
			"Longitud mínima del cuerpo o del literal multilínea a partir de la cual el resumen de read lo contrae",
	},
	"read.summarize.minCommentLines": {
		label: "Mínimo de líneas de comentario para resumir",
		description: "Longitud mínima de un comentario de bloque para que el resumen de read lo contraiga",
	},
	"read.summarize.minTotalLines": {
		label: "Longitud mínima del archivo para el resumen de read",
		description:
			"Los archivos con menos líneas se leen por completo en lugar de mostrarse como un resumen estructurado.",
	},
	"read.summarize.unfoldUntil": {
		label: "Tamaño objetivo del resumen ampliado de read",
		description:
			"Expande los fragmentos omitidos mediante un recorrido en anchura hasta que el resumen tenga al menos este número de líneas visibles. 0 conserva únicamente las omisiones del nivel exterior.",
	},
	"read.summarize.unfoldLimit": {
		label: "Límite superior del resumen ampliado de read",
		description:
			"Límite estricto del tamaño del resumen durante el recorrido en anchura. Se omite la expansión si el número de líneas resultante supera el límite; ese fragmento permanece contraído y el procesamiento continúa con los demás.",
	},
	"read.toolResultPreview": {
		label: "Vista previa en línea de read",
		description: "Muestra los resultados de read en el historial en lugar de una línea de resumen.",
	},
	"ssh.multiplexing": {
		label: "Multiplexación SSH",
		description:
			"Compartir una conexión OpenSSH ControlMaster por host para las operaciones ssh://. Al desactivar esta opción, se conserva la configuración de OpenSSH sin modificar las opciones de multiplexación.",
	},
	"toolInterceptor.enabled": {
		label: "Interceptar llamadas de herramientas",
		description: "Bloquear llamadas de herramientas según patrones o evaluaciones antes de solicitar aprobación.",
	},
	"toolInterceptor.rules": { label: "Reglas de interceptación de herramientas" },
	"tools.approval": {
		label: "Reglas de aprobación de herramientas",
		description:
			"Reglas de aprobación para cada herramienta. Usa allow para aprobar automáticamente, prompt para solicitar aprobación o deny para bloquear. Estas excepciones se aplican en todos los modos de aprobación.",
	},
	"tools.approvalMode": {
		label: "Aprobación de llamadas a herramientas",
		description:
			"Comportamiento predeterminado para aprobar llamadas a herramientas. «Preguntar siempre» solo aprueba automáticamente las herramientas de lectura. «Preguntar y recordar» también pregunta antes de leer y puede recordar los permisos por archivo o directorio. «Escritura» aprueba automáticamente la lectura y la escritura en el espacio de trabajo. «Yolo» aprueba automáticamente todos los niveles; las políticas del usuario aún pueden exigir aprobación o bloquear llamadas.",
	},
	"todo.backend": {
		label: "Destino de la lista de tareas",
		description: "Extensión que recibe una copia de la lista de tareas; Nativo solo guarda la lista en la sesión.",
	},
	"todo.enabled": {
		label: "Lista de tareas",
		description: "Activar la herramienta todo para hacer un seguimiento de las tareas",
	},
	"todo.reminders": {
		label: "Recordatorios de tareas",
		description:
			"Recuerda al agente las tareas pendientes durante la ejecución y antes de detenerse. Al desactivarlo, también se desactivan los avisos durante la ejecución.",
	},
	"todo.remindersMax": {
		label: "Límite de recordatorios de tareas",
		description: "Número máximo de recordatorios de tareas",
	},
	"todo.eager": {
		label: "Crear listas de tareas automáticamente",
		description:
			"Nivel de insistencia de las sugerencias para crear una lista de tareas automáticamente después del primer mensaje",
	},
	"tasks.todoClearDelay": {
		label: "Retraso de la limpieza automática de tareas",
		description: "Tiempo de espera antes de eliminar las tareas completadas o abandonadas del widget de tareas",
	},
	"glob.enabled": {
		label: "Glob",
		description: "Activar la herramienta glob para buscar archivos por patrones glob",
	},
	"grep.enabled": {
		label: "Grep",
		description: "Activar la herramienta grep para buscar contenido mediante expresiones regulares",
	},
	"grep.contextBefore": {
		label: "Contexto de Grep antes de la coincidencia",
		description: "Número de líneas de contexto antes de cada coincidencia de grep",
	},
	"grep.contextAfter": {
		label: "Contexto de Grep después de la coincidencia",
		description: "Número de líneas de contexto después de cada coincidencia de grep",
	},
	"astGrep.enabled": {
		label: "Búsqueda por AST",
		description: "Activar la herramienta ast_grep para realizar búsquedas estructurales por AST",
	},
	"astEdit.enabled": {
		label: "Edición de AST",
		description: "Activar la herramienta ast_edit para transformar la estructura del AST",
	},
	"act.enabled": {
		label: "Act (acciones guiadas por el evaluador)",
		description: "Permite que el modelo evaluador seleccione un elemento descrito o compruebe la pantalla.",
	},
	"find.enabled": {
		label: "Búsqueda (grep semántico)",
		description:
			"Buscar archivos e intervalos de líneas por su significado, en lugar de buscar solo coincidencias de texto como grep. El modo Automático activa find cuando el primer candidato disponible del rol judge utiliza un evaluador nativo, como TypeSafe Jev.",
	},
	"debug.enabled": {
		label: "Depuración",
		description: "Activar la herramienta debug para depurar mediante DAP",
	},
	"launch.enabled": {
		label: "Servicios",
		description:
			"Activar servicios bash con nombre y la supervisión mediante proc:// para los procesos de larga duración compartidos del proyecto",
	},
	"speechgen.enabled": {
		label: "Síntesis de voz",
		description:
			"Activar la herramienta tts para sintetizar archivos de audio en el dispositivo (Kokoro) o mediante xAI Grok Voice",
	},
	"generate_image.enabled": {
		label: "Generación de imágenes",
		description:
			"Activar la herramienta generate_image para crear y editar imágenes a partir de descripciones de texto. Esta herramienta se incorpora como comando de herramienta cuando tools.commands está activado.",
	},
	"generate_video.enabled": {
		label: "Generación de video",
		description: "Activa la herramienta generate_video para crear archivos MP4 con un modelo de video configurado.",
	},
	"computer.enabled": {
		label: "Computadora",
		description:
			"Activar el preludio de eval para controlar el escritorio del equipo anfitrión mediante scripts (capturas de pantalla, entrada de datos, accesibilidad)",
	},
	"ratchet.enabled": {
		label: "Ratchet",
		description: "Activar el preludio de eval ratchet/hillclimb; el comando /ratchet lo activa para la sesión actual",
	},
	"archive.enabled": {
		label: "Archivo",
		description:
			"Activar el preludio de eval del archivo de solo lectura: historial de instrucciones, proyectos recientes, sesiones anteriores y resúmenes",
	},
	"computer.display": {
		label: "Pantalla de la computadora",
		description:
			"Pantalla de la ventana activa (active), todas las pantallas (all) o identificador de pantalla del sistema",
	},
	"computer.maxWidth": {
		label: "Ancho de las capturas de pantalla de la computadora",
		description: "Ancho máximo de las capturas de pantalla en píxeles",
	},
	"computer.maxHeight": {
		label: "Alto de las capturas de pantalla de la computadora",
		description: "Alto máximo de las capturas de pantalla en píxeles",
	},
	"images.questionTimeoutMs": {
		label: "Tiempo de espera de las preguntas sobre imágenes",
		description:
			"Tiempo de espera de cada solicitud al modelo de visión para las preguntas sobre imágenes de read con el parámetro ?q=, en milisegundos. Si el proveedor se bloquea, la solicitud terminará rápidamente con un error de tiempo de espera agotado en lugar de esperar a que se detenga manualmente. El valor 0 desactiva el tiempo de espera.",
	},
	"checkpoint.enabled": {
		label: "Puntos de control y reversión",
		description: "Activar las herramientas para crear puntos de control y revertir el contexto",
	},
	"fetch.enabled": {
		label: "Lectura de URL",
		description: "Permitir que la herramienta read descargue y procese URL",
	},
	"vault.enabled": {
		label: "Bóveda de Obsidian",
		description:
			"Activar las URL internas vault:// para leer y editar el contenido de las bóvedas de Obsidian mediante Obsidian CLI. Si se desactiva, se deniega el acceso a vault:// y se eliminan de las instrucciones del sistema las indicaciones para escribir en vault://.",
	},
	"github.enabled": {
		label: "GitHub CLI",
		description:
			"Activar la herramienta github (operaciones de repositorios, incidencias, solicitudes de incorporación de cambios, diferencias, búsquedas, cambios de rama, envíos y seguimiento de flujos de trabajo de Actions)",
	},
	"github.cache.enabled": {
		label: "Caché de vistas de GitHub",
		description:
			"Guardar en caché las vistas de incidencias y solicitudes de incorporación de cambios en ~/.omp/cache/github-cache.db para evitar consultas en las lecturas posteriores",
	},
	"github.cache.softTtlSec": {
		label: "TTL flexible de la caché de GitHub",
		description:
			"Durante este período, las entradas de las vistas de incidencias y solicitudes de incorporación de cambios se devuelven directamente desde la caché (en segundos; 5 minutos de forma predeterminada)",
	},
	"github.cache.hardTtlSec": {
		label: "TTL estricto de la caché de GitHub",
		description:
			"Tras el TTL flexible, la entrada se devuelve desde la caché y se actualiza en segundo plano; tras el TTL estricto, se elimina (en segundos; 7 días de forma predeterminada)",
	},
	"web_search.enabled": {
		label: "Búsqueda web",
		description: "Activar la herramienta web_search para obtener los resultados más recientes de Internet",
	},
	"security.enabled": {
		label: "Seguridad",
		description:
			"Activar la planificación y ejecución de auditorías de seguridad con OMP, junto con el espacio de recursos security:// de solo lectura",
	},
	"ask.enabled": {
		label: "Preguntas",
		description: "Activar la herramienta ask para hacer preguntas interactivas al usuario",
	},
	"tools.intentTracing": {
		label: "Descripción de la intención",
		description: "Exigir que el agente describa el propósito de cada llamada a una herramienta antes de ejecutarla",
	},
	"tools.abortOnFabricatedResult": {
		label: "Detener al inventar resultados de herramientas",
		description:
			"En las llamadas a herramientas integradas, detener el modelo de inmediato si empieza a inventar resultados de herramientas en medio de la respuesta. Si se desactiva, el modelo terminará la generación y se descartará la continuación inventada.",
	},
	"tools.speculativeExecution.enabled": {
		label: "Ejecución especulativa experimental",
		description:
			"Activar una fase inicial segura y cancelable: lecturas locales verificadas mediante llamadas directas a read y llamadas anidadas a eval. Las solicitudes de red, las respuestas de los proveedores y las escrituras de archivos en tiempo real quedan fuera de este modo.",
	},
	"tools.speculativeExecution.maxInFlight": {
		label: "Paralelismo de la ejecución especulativa",
		description:
			"Número máximo de lecturas locales verificadas que pueden ejecutarse antes de enviar la llamada normal.",
	},
	"tools.maxTimeout": {
		label: "Tiempo de espera máximo de las herramientas",
		description:
			"Tiempo de espera máximo, en segundos, que el agente puede establecer para cualquier herramienta (0 = sin límite)",
	},
	"async.enabled": {
		label: "Ejecución asíncrona",
		description: "Activar los comandos bash asíncronos y la ejecución de tareas en segundo plano",
	},
	"async.widgets": {
		label: "Widgets de tareas en tiempo real",
		description:
			"Mostrar un widget en tiempo real para cada tarea en segundo plano (gráficos, barras o cuadrículas de estado a partir de su salida) en la tarjeta de espera, el indicador de tareas y el panel de tareas. El rol de modelo `widget` (`smol` de forma predeterminada) escribe una especificación por tarea; las actualizaciones posteriores no requieren llamadas al modelo",
	},
	"async.maxJobs": {
		label: "Máximo de tareas asíncronas",
	},
	"tools.xdev": {
		label: "Herramientas xd://",
		description:
			"Conectar las herramientas detectables de uso poco frecuente como dispositivos mediante URL xd://, controlados con read/write, en lugar de enviar sus esquemas en cada solicitud. En las sesiones cuya lista explícita de herramientas permite read pero no write, los dispositivos se conectan mediante un transporte que permite escribir únicamente en los dispositivos (fuera de ellos, solo se puede escribir en el espacio local://). Desactiva esta opción para mostrar todas las herramientas activadas en el nivel superior.",
	},
	"tools.xdevDocs": {
		label: "Documentación de xd:// en las instrucciones",
		description:
			"Elegir qué documentación y esquemas de los dispositivos conectados se incluyen en las instrucciones del sistema. En el modo Solo integradas, las herramientas principales siguen incluidas, mientras que la documentación de MCP y las extensiones se carga bajo demanda.",
	},
	"tools.xdevInlineDevices": {
		label: "Dispositivos incluidos de xd://",
		description:
			"Si la documentación de xd:// en las instrucciones está configurada como «Solo incluidos», incluir los dispositivos dinámicos cuyos nombres coincidan con estos patrones glob (por ejemplo, mcp__context_mode_*). El modo «Solo catálogo» ignora este ajuste.",
	},
	"tools.commands": {
		label: "Comandos de herramientas",
		description:
			"Incorporar las herramientas detectables de uso poco frecuente como comandos bash con `--help` generado a partir del esquema, en lugar de enviar sus esquemas en cada solicitud. Requiere la herramienta bash: las sesiones sin bash mantienen todas las herramientas activadas en el nivel superior. Desactiva esta opción para mostrar todas las herramientas activadas en el nivel superior.",
	},
	"tools.commandDocs": {
		label: "Documentación de comandos de herramientas en las instrucciones",
		description:
			"Elegir qué comandos incorporados incluyen su contenido de `--help` en las instrucciones del sistema. En el modo Solo integradas, las herramientas principales siguen incluidas, mientras que MCP y las extensiones se cargan bajo demanda.",
	},
	"tools.commandInline": {
		label: "Ayuda incluida de los comandos de herramientas",
		description:
			"Cuando la documentación de comandos de herramientas en las instrucciones está configurada como Solo integradas, incluir también los comandos dinámicos cuyos nombres coincidan con estos patrones glob (por ejemplo, mcp__context_mode_*). El modo Solo catálogo ignora este ajuste.",
	},
	"dev.autoqa": {
		label: "Control de calidad automático",
		description:
			"Enviar automáticamente informes de problemas con las herramientas (comando report_issue). Está activado de forma predeterminada; se solicitará tu consentimiento antes del primer envío. Si lo rechazas, los envíos se desactivarán hasta que se vuelvan a activar explícitamente.",
	},
	"dev.autoqaPush.endpoint": {
		label: "Dirección de envío del control de calidad automático",
		description:
			"URL completa para recibir informes de control de calidad automático en formato JSON (de forma predeterminada, https://qa.omp.sh/v1/grievances)",
	},
	"dev.autoqaPush.token": {
		label: "Token de envío a AutoQA para desarrollo",
	},
	"dev.autoqaConsent": {
		label: "Consentimiento para QA automático en desarrollo",
	},
	"lsp.enabled": {
		label: "LSP",
		description:
			"Activar la herramienta lsp para analizar código (definiciones, referencias, diagnósticos y cambios de nombre)",
	},
	"lsp.lazy": {
		label: "Inicio diferido de LSP",
		description:
			"Iniciar el servidor de lenguaje la primera vez que se use (con la herramienta lsp o al editar un archivo de un tipo compatible), en lugar de al iniciar la sesión",
	},
	"lsp.shared": {
		label: "Servidor de lenguaje compartido",
		description:
			"Iniciar el servidor de lenguaje a través del demonio intermediario del proyecto. Cada conexión inicia su propio servidor. Si hay otra instancia de omp en ejecución en el proyecto, el servidor liberado sigue activo y la siguiente conexión lo reutiliza en lugar de iniciarlo desde cero (si el intermediario no está disponible, se usa un servidor propio)",
	},
	"lsp.formatOnWrite": {
		label: "Formatear al escribir",
		description: "Formatear automáticamente los archivos de código con LSP después de escribirlos",
	},
	"lsp.diagnosticsOnWrite": {
		label: "Diagnósticos al escribir",
		description: "Mostrar los diagnósticos de LSP después de escribir un archivo de código",
	},
	"lsp.diagnosticsOnEdit": {
		label: "Diagnósticos al editar",
		description: "Mostrar los diagnósticos de LSP después de editar un archivo de código",
	},
	"lsp.diagnosticsDeduplicate": {
		label: "Omitir diagnósticos duplicados",
		description:
			"No volver a mostrar los diagnósticos de LSP ya emitidos después de editar un archivo; mostrar solo los nuevos o los que hayan cambiado",
	},
	"lsp.requestTimeout": {
		label: "Tiempo de espera de las solicitudes",
		description:
			"Segundos de espera para los diagnósticos, la información al pasar el cursor y otras respuestas del servidor de lenguaje cuando el agente no establece un tiempo de espera. Para los diagnósticos que llegan con retraso después de una edición, el tiempo de espera es como mínimo este valor. Aumenta el valor para los servidores que tardan en iniciarse desde cero. El parámetro timeout de la herramienta lsp permite modificarlo en cada llamada.",
	},
	shellPath: {
		label: "Ruta del intérprete de comandos",
	},
	"bash.enabled": {
		label: "Bash",
		description: "Habilitar la herramienta bash para ejecutar comandos de shell",
	},
	"bash.allowCompoundCommands": {
		label: "Permitir comandos compuestos",
		description:
			"Ejecutar la cadena && completa para cada comando; los demás comandos usan la política habitual y el modo de aprobación de bash",
	},
	"bash.autoBackground.enabled": {
		label: "Bash en segundo plano automático",
		description:
			"Pasar automáticamente los comandos bash de larga duración a segundo plano y entregar los resultados más tarde",
	},
	"bash.reapBackground": {
		label: "Limpieza de procesos en segundo plano",
		description:
			"Recordar al agente los procesos Bash que siguen en segundo plano (`cmd &`, `nohup`) y detener los procesos ejecutados con `&` al finalizar la sesión, salvo los registrados como servicios. Desactivado en el modo RPC.",
	},
	"bash.gitGuard": {
		label: "Protección de Git",
		description:
			"Rechazar los comandos git en la herramienta bash que descarten o desplacen el trabajo compartido: stash, reset --hard o restablecimientos a otro commit, así como checkout/switch/restore fuera de los conflictos de fusión o rebase",
	},
	"bash.patterns": {
		label: "Patrones de aprobación de Bash",
		description:
			"Reglas ordenadas de aprobación de comandos bash. Cada entrada tiene los campos match y approval; solo se admite el comodín '*'.",
	},
	"bashInterceptor.enabled": {
		label: "Interceptor de Bash",
		description: "Bloquear los comandos de shell que ya tienen una herramienta específica",
	},
	"bashInterceptor.patterns": {
		label: "Patrones del interceptor de Bash",
	},
	"bash.direnv": {
		label: "Cargar direnv automáticamente",
		description:
			"Cargar automáticamente el archivo `.envrc` del repositorio direnv/devenv en la sesión de bash para que las herramientas de devenv y las variables de entorno estén disponibles sin ejecutar manualmente `direnv exec`. Se respeta la lista de permitidos de direnv: nunca se ejecutará un archivo `.envrc` que no se haya autorizado mediante `direnv allow`",
	},
	"bash.direnvLoadTimeoutMs": {
		label: "Tiempo de espera de carga de direnv (ms)",
		description:
			"Tiempo máximo de espera para el primer `direnv export` (el inicio desde cero de devenv puede tardar); si se agota, la sesión continúa sin el entorno de direnv",
	},
	"shellMinimizer.enabled": {
		label: "Reducir la salida de shell",
		description: "Reducir la salida extensa de shell (git, npm, cargo, etc.) antes de enviársela al agente",
	},
	"shellMinimizer.settingsPath": {
		label: "Ruta de configuración del minimizador de salida",
	},
	"shellMinimizer.only": {
		label: "Comandos incluidos en la minimización de salida",
	},
	"shellMinimizer.except": {
		label: "Comandos excluidos de la minimización de salida",
	},
	"shellMinimizer.maxCaptureBytes": {
		label: "Máximo de bytes capturados por el minimizador de salida",
	},
	"shellMinimizer.sourceOutlineLevel": {
		label: "Nivel de esquema del código fuente de Shell Minimizer",
		description: "Modo de esquema del código fuente para cat/read: default o aggressive",
	},
	"shellMinimizer.legacyFilters": {
		label: "Filtros heredados del minimizador de salida",
	},
	"bash.autoBackground.thresholdMs": {
		label: "Umbral para pasar Bash a segundo plano (ms)",
	},
	"eval.py": {
		label: "Entorno de ejecución de Python para eval",
		description: "Permitir que la herramienta eval envíe celdas de Python al núcleo de IPython",
	},
	"eval.js": {
		label: "Entorno de ejecución de JavaScript para eval",
		description: "Permitir que la herramienta eval envíe celdas de JavaScript al entorno de ejecución integrado",
	},
	"eval.autoProvision": {
		label: "Preparar el entorno de eval",
		description:
			"Crear automáticamente un entorno de paquetes de JavaScript administrado para eval durante la primera instalación",
	},
	"eval.tools.enabled": {
		label: "Herramientas definidas en eval",
		description:
			"Permitir que las celdas de eval definan herramientas (@tool en Python, tool(fn) en JS) que puedan invocar los subagentes de task, agent() y workpool()",
	},
	"eval.workpool.freshAgents": {
		label: "Agentes nuevos de Workpool",
		description:
			"Crear un subagente nuevo para cada elemento de workpool en lugar de reutilizar trabajadores o agrupar elementos de la cola",
	},
	"eval.autoBackground.enabled": {
		label: "Eval en segundo plano automático",
		description:
			"Pasar automáticamente las celdas de eval de larga duración a segundo plano y entregar los resultados más tarde",
	},
	"eval.autoBackground.thresholdMs": {
		label: "Umbral para pasar la evaluación a segundo plano (ms)",
	},
	"python.kernelMode": {
		label: "Modo del núcleo de Python",
		description: "Mantener el núcleo de IPython entre llamadas a eval o iniciar uno nuevo en cada llamada",
	},
	"python.interpreter": {
		label: "Intérprete de Python",
		description:
			"Ruta opcional a un ejecutable de Python específico. Si se establece, se omite la detección automática del entorno de ejecución de Python.",
	},
	"task.isolation.enabled": {
		label: "Permitir subagentes aislados",
		description:
			"Permitir el aislamiento de tareas individuales con `isolated: true`; las demás tareas se ejecutan en la copia de trabajo compartida",
	},
	"isolation.backend": {
		label: "Mecanismo de aislamiento",
		description: "Mecanismo de aislamiento de subagentes y clonación de worktrees",
	},
	"worktree.clone": {
		label: "Clonar la copia de trabajo en worktrees",
		description:
			"Los nuevos worktrees creados mediante `github pr_checkout` y `git worktree add` en bash comienzan como un clon con copia en escritura de la copia de trabajo actual, de modo que se conservan los artefactos ignorados (node_modules, target). Si el sistema de archivos no admite la clonación, se usa una copia de trabajo normal.",
	},
	"worktree.cleanSource": {
		label: "Limpiar la copia de trabajo de origen al usar /wt",
		description:
			"Al crear un worktree con el comando `/wt`, mover los cambios y, después, restablecer los cambios de los archivos rastreados y eliminar los archivos no rastreados de la copia de trabajo de origen",
	},
	"worktree.onStart": {
		label: "Worktree al iniciar",
		description: "Indica si las nuevas sesiones interactivas se inician en un nuevo worktree vinculado",
	},
	"worktree.onExit": {
		label: "Worktree al salir",
		description:
			"Qué hacer al salir con los worktrees creados después de iniciar omp (durante el inicio o mediante el comando `/wt`)",
	},
	"task.isolation.apply": {
		label: "Aplicar cambios aislados",
		description:
			"Aplicar automáticamente los cambios de las tareas aisladas completadas correctamente a la copia de trabajo principal; desactívalo para conservar los artefactos de parche o rama.",
	},
	"task.isolation.merge": {
		label: "Estrategia de fusión del aislamiento",
		description: "Cómo integrar los cambios de las tareas aisladas (aplicar un parche o fusionar una rama)",
	},
	"task.isolation.commits": {
		label: "Estilo de commit del aislamiento",
		description:
			"Estilo de los mensajes de commit para los cambios en los repositorios secundarios (genéricos o generados por IA)",
	},
	"worktree.base": {
		label: "Directorio raíz de worktrees",
		description:
			"Directorio raíz de los worktrees administrados por el agente: aquí se ubican las copias aisladas de tareas, las copias de PR obtenidas con `github` y los worktrees que limpia `omp worktree`. Si no se establece, se usa ~/.omp/wt. Debe ser una ruta absoluta o relativa a ~; las rutas relativas se ignoran. La variable de entorno OMP_WORKTREE_DIR tiene prioridad sobre este valor.",
	},
	"task.eager": {
		label: "Preferencia de delegación de tareas",
		description: "Con qué intensidad se delega trabajo a los subagentes",
	},
	"task.batch": {
		label: "Llamadas de tareas por lotes",
		description:
			"Cambiar la herramienta task al formato por lotes: una llamada contiene { context, tasks[] }, con un subagente por elemento, un agente opcional para cada elemento (por defecto, el agente definido por la política de creación de la sesión), aislamiento por elemento y un contexto compartido obligatorio que se antepone a cada tarea. Con async.enabled=true, cada instancia se ejecuta como un agente en segundo plano independiente con el ciclo de vida habitual de inactividad y pausa; de lo contrario, la llamada bloquea la ejecución hasta recibir los resultados combinados. Desactívalo para restaurar el esquema plano de una sola instancia.",
	},
	"task.structured": {
		label: "Resultados de tareas estructurados",
		description:
			"Añadir los parámetros outputSchema/schemaMode a la herramienta task y devolver los resultados de los subagentes mediante la herramienta yield, validándolos según el esquema de salida del agente que realiza la llamada o del subagente. En el modo Desactivado, los subagentes de task no tienen la herramienta yield y devuelven el mensaje final como texto sin formato, salvo los agentes con el parámetro structured: true. Las ejecuciones de eval agent()/workpool siempre devuelven resultados estructurados.",
	},
	"task.speculativeLaunch": {
		label: "Inicio especulativo de tareas",
		description:
			"Iniciar cada subagente del lote en cuanto termine de transmitirse su elemento tasks[], sin esperar a que se complete la llamada a task. Los agentes ya iniciados se detendrán si la llamada completa no supera la validación, se bloquea o cambian sus argumentos. Requiere aprobación automática para task y que no haya controladores de extensiones para el ciclo de vida de las herramientas.",
	},
	"task.enableEffort": {
		label: "Nivel de esfuerzo por tarea",
		description:
			"Añadir el parámetro opcional effort al iniciar task para que el agente que realiza la llamada pueda modificar el nivel de razonamiento de cada subagente",
	},
	"task.maxConcurrency": {
		label: "Máximo de tareas simultáneas",
		description: "Número máximo de subagentes en ejecución simultánea",
	},
	"task.enableLsp": {
		label: "LSP para subagentes",
		description:
			"Permitir que los subagentes iniciados por la herramienta task usen la herramienta lsp. Desactivado por defecto para reducir el coste de los subagentes; actívalo si la delegación con LSP compensa el consumo adicional de tokens.",
	},
	"task.maxRecursionDepth": {
		label: "Profundidad máxima de recursión de tareas",
		description: "Hasta qué profundidad pueden los subagentes iniciar sus propios subagentes",
	},
	"task.maxRuntimeMs": {
		label: "Tiempo máximo de ejecución de subagentes",
		description:
			"Límite estricto de tiempo real de ejecución de cada subagente (ms). El valor 0 desactiva el límite. Es una protección adicional contra los bloqueos de transmisión del proveedor que no detecta el supervisor de salida; provoca la detención normal del subagente con el motivo 'timed out'.",
	},
	"task.completionProbe": {
		label: "Sondeo de finalización de subagentes",
		description:
			"Pedir a los subagentes en ejecución que estimen su grado de avance mediante una solicitud auxiliar que se puede almacenar en caché, como /btw: a los 2, 5, 10 y 30 minutos, y después cada hora. La estimación se muestra junto al subagente en las vistas wait y task. Solo reciben la solicitud los subagentes iniciados por el agente principal de la sesión interactiva; no se realizan comprobaciones en las ejecuciones print, RPC, ACP y SDK.",
	},
	"task.agentIdleTtlMs": {
		label: "TTL de inactividad del agente",
		description:
			"Tiempo que un subagente inactivo permanece en memoria antes de suspenderse en disco (ms). Al recibir un mensaje o reanudarse, los agentes suspendidos se restauran automáticamente. El valor 0 mantiene los agentes inactivos en memoria hasta la salida.",
	},
	"task.softRequestBudget": {
		label: "Límite flexible de solicitudes de subagentes",
		description:
			"Límite flexible de solicitudes por subagente (número de solicitudes del asistente por ejecución). Al superarlo, el sistema añade una instrucción para que finalice (consulta task.softRequestBudgetNotice); al alcanzar 1,5 veces el límite, la ejecución se detiene de forma forzosa y el agente debe entregar los resultados parciales. El valor 0 desactiva el límite. Para los agentes integrados scout/sonic se aplica un límite propio más bajo, por lo que cualquier valor inferior a ese límite también se les aplica. task.agentSoftRequestBudget sustituye este límite para el agente especificado.",
	},
	"task.agentSoftRequestBudget": {
		label: "Límite flexible de solicitudes por agente",
		description:
			"Sustituye task.softRequestBudget por nombre de agente; el valor 0 desactiva esta protección para ese agente.",
	},
	"task.softRequestBudgetNotice": {
		label: "Aviso de límite flexible de solicitudes",
		description:
			"Añade una instrucción cuando el subagente supera el límite flexible de solicitudes y le pide que finalice antes de que se detenga de forma forzosa al alcanzar 1,5 veces el límite.",
	},
	"task.maxEffort": {
		label: "Esfuerzo máximo al iniciar",
		description:
			"Nivel máximo de razonamiento permitido para el parámetro effort al iniciar mediante task. Un valor inferior impide que el agente que realiza la llamada supere este límite para los subagentes; el valor predeterminado conserva todo el rango del modelo.",
	},
	"task.disabledAgents": {
		label: "Agentes de tareas desactivados",
	},
	"task.agentModelOverrides": {
		label: "Modelos personalizados por agente de tareas",
	},
	"task.agentServiceTierOverrides": {
		label: "Niveles de servicio personalizados por agente de tareas",
	},
	"task.agentCompactionThresholdOverrides": {
		label: "Umbrales de compactación personalizados por agente de tareas",
	},
	"task.agentAccountPools": {
		label: "Grupos de cuentas por agente de tareas",
	},
	"task.agentPrewalk": {
		label: "Exploración previa del agente de tareas",
	},
	"task.agentAdvisor": {
		label: "Asesor del agente de tareas",
	},
	"task.prewalk": {
		label: "Prewalk para task normales",
		description:
			"Activa Prewalk para los subagentes normales integrados de `task`: se inician con el modelo seleccionado, planifican y comienzan la implementación, y luego transfieren el trabajo al rol 'smol' en la primera edición o escritura. Las opciones por agente (task.agentPrewalk, configuradas desde el centro /agents) y el campo `prewalk` de los metadatos de cabecera de los agentes personalizados funcionan independientemente de este interruptor.",
	},
	"task.showResolvedModelBadge": {
		label: "Mostrar el modelo seleccionado",
		description: "Muestra el ID del modelo real de cada subagente en la línea de estado del widget de task",
	},
	"plan.enabled": {
		label: "Modo de planificación",
		description:
			"Activa el modo de planificación para explorar y planificar en modo de solo lectura antes de ejecutar",
	},
	"plan.defaultOnStartup": {
		label: "Iniciar en modo de planificación",
		description: "Activa automáticamente el modo de planificación al iniciar cada sesión nueva",
	},
	"plan.autosave": {
		label: "Guardar planes automáticamente",
		description: "Guarda automáticamente en disco los planes confirmados al salir del modo de planificación",
	},
	"plan.autosaveDir": {
		label: "Carpeta de guardado automático",
		description:
			"Carpeta para los planes guardados automáticamente. Admite rutas con ~, rutas absolutas y rutas relativas a cwd. Si se deja en blanco, se usa <project>/.omp/plans/.",
	},
	"goal.enabled": {
		label: "Modo de objetivos",
		description: "Activa el modo de objetivos por sesión y la herramienta oculta goal",
	},
	"goal.statusInFooter": {
		label: "Estado del objetivo en el pie de página",
		description: "Muestra el límite de tokens junto al indicador de objetivo en la línea de estado",
	},
	"goal.continuationModes": {
		label: "Modos de continuación del objetivo",
		description:
			'Modos de ejecución en los que un objetivo activo puede continuar automáticamente entre turnos ("interactive", "rpc")',
	},
	"title.icons": {
		label: "Icono del título",
		description:
			"Icono y código corto al principio del título de las sesiones nuevas generado automáticamente o del título establecido mediante /rename",
	},
	"title.generator": {
		label: "Generador de títulos",
		description: "Cómo generar el título de las sesiones sin nombre a partir de los mensajes del usuario",
	},
	"title.refreshOnReplan": {
		label: "Actualizar el título al volver a planificar",
		description:
			"Actualiza automáticamente el título de sesión generado automáticamente tras volver a planificar con todo init, si el usuario no lo ha establecido",
	},
	extensions: {
		label: "Extensiones",
	},
	disabledExtensions: {
		label: "Extensiones desactivadas",
	},
	"skills.registryUrl": {
		label: "Registro de habilidades",
		description:
			"Registro de Skillshare que usa el comando `omp skill` para instalar, buscar y publicar habilidades (https://host[:port])",
	},
	"skills.enabled": {
		label: "Habilidades activadas",
	},
	"skills.enableSkillCommands": {
		label: "Comandos de habilidades",
		description: "Registra las habilidades como comandos /skill:name",
	},
	"skills.enableCodexUser": {
		label: "Habilidades de usuario de Codex",
	},
	"skills.enableClaudeUser": {
		label: "Habilidades de usuario de Claude",
	},
	"skills.enableClaudeProject": {
		label: "Habilidades de proyecto de Claude",
	},
	"skills.enablePiUser": {
		label: "Habilidades de usuario de Pi",
	},
	"skills.enablePiProject": {
		label: "Habilidades de proyecto de Pi",
	},
	"skills.enableAgentsUser": {
		label: "Habilidades de usuario de agentes",
	},
	"skills.enableAgentsProject": {
		label: "Habilidades de proyecto de agentes",
	},
	"skills.customDirectories": {
		label: "Directorios personalizados de habilidades",
	},
	"skills.ignoredSkills": {
		label: "Habilidades ignoradas",
	},
	"skills.includeSkills": {
		label: "Habilidades incluidas",
	},
	"commands.enableClaudeUser": {
		label: "Comandos de usuario de Claude",
		description: "Carga comandos desde ~/.claude/commands/",
	},
	"commands.enableClaudeProject": {
		label: "Comandos de proyecto de Claude",
		description: "Carga comandos desde .claude/commands/",
	},
	"commands.enableOpencodeUser": {
		label: "Comandos de usuario de OpenCode",
		description: "Carga comandos desde ~/.config/opencode/commands/",
	},
	"commands.enableOpencodeProject": {
		label: "Comandos de proyecto de OpenCode",
		description: "Carga comandos desde .opencode/commands/",
	},
	"extensionHandlers.toolCallTimeoutMs": {
		label: "Tiempo de espera de los controladores de llamadas a herramientas (ms)",
		description:
			"Tiempo de espera positivo y finito para la ejecución de los controladores tool_call de las extensiones; los valores no válidos se sustituyen por 30000 ms y no se cuenta el tiempo de espera de los cuadros de diálogo de OMP",
	},
	"exa.enabled": {
		label: "Exa",
		description: "Activa el proveedor de búsqueda web Exa",
	},
	"exa.searchDelayMs": {
		label: "Intervalo entre búsquedas de Exa",
		description:
			"Intervalo mínimo entre solicitudes de búsqueda web de Exa en milisegundos; establece 0 para desactivarlo",
	},
	"searxng.endpoint": {
		label: "Punto de conexión de SearXNG",
		description: "URL base de la instancia de SearXNG autoalojada que se usa para la búsqueda web",
	},
	"searxng.token": {
		label: "Token de SearXNG",
	},
	"searxng.basicUsername": {
		label: "Usuario de autenticación básica de SearXNG",
	},
	"searxng.basicPassword": {
		label: "Contraseña de autenticación básica de SearXNG",
	},
	"searxng.categories": {
		label: "Categorías de SearXNG",
	},
	"searxng.engines": {
		label: "Motores de búsqueda de SearXNG",
	},
	"searxng.language": {
		label: "Idioma de SearXNG",
	},
	"searxng.safesearch": {
		label: "Búsqueda segura de SearXNG",
	},
	"browser.enabled": {
		label: "Navegador",
		description: "Activa el módulo prelude browser eval para automatizar Chromium mediante scripts (Puppeteer)",
	},
	"browser.cdpUrl": {
		label: "URL de CDP del navegador",
		description:
			"Punto de conexión de descubrimiento HTTP de CDP predeterminado (por ejemplo, http://127.0.0.1:9222) al que conectarse en lugar de iniciar un navegador. Los parámetros app.cdp_url o app.path establecidos explícitamente al llamar a la herramienta tienen prioridad.",
	},
	"browser.relay": {
		label: "Relay del navegador",
		description:
			"Controla tus pestañas de Chrome mediante el relay del navegador de omp. Instala la extensión una sola vez (`omp browser-relay install`); el servidor de relay se inicia automáticamente cuando lo necesita el prelude del navegador. Tiene prioridad sobre la URL de CDP del navegador; establece PI_BROWSER_RELAY=0 o PI_BROWSER_RELAY=1 para sustituir este ajuste.",
	},
	"browser.relayUrl": {
		label: "URL del relay del navegador",
		description: "Punto de conexión del relay del navegador de omp (predeterminado: http://127.0.0.1:9224).",
	},
	"browser.headless": {
		label: "Navegador sin interfaz",
		description: "Inicia el navegador sin interfaz gráfica (desactívalo para mostrar la interfaz del navegador)",
	},
	"browser.cmux": {
		label: "Navegador cmux",
		description:
			"Usa las superficies WKWebView de cmux para automatizar el navegador cuando hay un socket de cmux disponible. Establece PI_BROWSER_CMUX=0 o PI_BROWSER_CMUX=1 para sustituir este ajuste.",
	},
	"browser.tern": {
		label: "Navegador Tern",
		description:
			"En un panel de Tern, abre las pestañas del navegador como ventanas de imagen en imagen superpuestas al panel de omp (vista web integrada) en lugar de usar Chromium sin interfaz; si no hay una ventana de Tern disponible, usa Chromium. Los parámetros app establecidos explícitamente, el relay y la URL de CDP del navegador tienen prioridad; app.tern:false desactiva este modo para una apertura. Establece PI_BROWSER_TERN=0 o PI_BROWSER_TERN=1 para sustituir este ajuste.",
	},
	"browser.freezeOnTurnEnd": {
		label: "Suspender las pestañas del navegador al terminar el turno de respuesta",
		description:
			"Suspende las pestañas del navegador sin interfaz gestionadas por OMP al terminar el turno de respuesta para que las animaciones de las páginas no consuman CPU/GPU durante la inactividad. Las pestañas se reanudan automáticamente la próxima vez que se usan; especifica persist:true al abrir una pestaña para excluirla de este modo.",
	},
	"browser.idleCloseSec": {
		label: "Tiempo de espera para cerrar el navegador por inactividad",
		description:
			"Cierra las pestañas del navegador sin interfaz de OMP y las ventanas de imagen en imagen del navegador de Tern si permanecen inactivas más tiempo que el número de segundos establecido (0 = nunca; aun así, se cierran al finalizar la sesión). No afecta a los navegadores de relay, CDP o independientes, ni a las pestañas de otras sesiones.",
	},
	"browser.screenshotDir": {
		label: "Carpeta de capturas de pantalla",
		description:
			"Carpeta donde se guardan las capturas de pantalla. Si no se especifica, las imágenes se guardan en archivos temporales. Admite ~. Ejemplos: ~/Downloads, ~/Desktop, /sdcard/Download (Android)",
	},
	"ida.enabled": {
		label: "IDA Pro",
		description:
			"Abrir en IDA Pro (idalib) los archivos ejecutables leídos con el comando `read` y activar la herramienta `ida`; este ajuste no tiene efecto si IDA no está instalado",
	},
	"ida.python": {
		label: "Python para IDA",
		description:
			"Intérprete de Python que pueda importar ida_domain e idapro; déjalo en blanco para activar la detección automática",
	},
	"ida.installDir": {
		label: "Carpeta de instalación de IDA",
		description:
			"Carpeta que contiene libidalib, exportada como IDADIR; déjala en blanco para activar la detección automática ($IDADIR, ida-config.json y las rutas de instalación estándar)",
	},
	"ida.maxOpen": {
		label: "Máximo de bases de datos de IDA abiertas",
		description:
			"Número máximo de bases de datos de IDA abiertas simultáneamente por proyecto (los demonios omp.ida.* en omp ps); al abrir otra base de datos, se guarda y se cierra la base de datos inactiva a la que no se haya accedido durante más tiempo",
	},
	"ida.idleCloseSec": {
		label: "Tiempo de espera para cerrar bases de datos de IDA inactivas",
		description:
			"Guardar y cerrar las bases de datos de IDA que lleven inactivas más segundos de los indicados (0 = nunca); al volver a abrirlas, se restablece el espacio de nombres exec",
	},
	"mcp.enableProjectConfig": {
		label: "Configuración MCP del proyecto",
		description: "Cargar .mcp.json/mcp.json desde la carpeta raíz del proyecto",
	},
	"mcp.startupTimeoutMs": {
		label: "Intervalo de inicio de MCP",
		description:
			"Esperar el número de milisegundos indicado durante la detección inicial de herramientas MCP; con el valor 0, se espera hasta que las conexiones se estabilicen",
	},
	"mcp.renderMarkdownResults": {
		label: "Resultados MCP en Markdown",
		description:
			"Mostrar los resultados de texto MCP que no sean JSON como Markdown en el registro de la conversación",
	},
	"mcp.notifications": {
		label: "Insertar actualizaciones MCP",
		description: "Insertar actualizaciones de recursos MCP en la conversación con el agente",
	},
	"mcp.notificationDebounceMs": {
		label: "Intervalo de agrupación de notificaciones MCP",
		description:
			"Intervalo en milisegundos para agrupar las actualizaciones de recursos MCP antes de insertarlas en la conversación",
	},
	"images.urls.enabled": {
		label: "Enviar imágenes como URL",
		description:
			"Publicar las imágenes salientes mediante la cadena de servidores configurada y enviar enlaces cortos, en lugar de datos base64 incrustados, a los proveedores que cargan imágenes mediante URL. Si fallan todos los servidores o la carga del proveedor, las imágenes se envían automáticamente de forma incrustada",
	},
	"images.urls.backends": {
		label: "Servidores de URL de imágenes",
		description: "Lista ordenada de destinos para publicar imágenes a las que los proveedores puedan acceder",
	},
	"images.urls.options": {
		label: "Opciones de URL de imágenes",
	},
	"images.urls.credentials": {
		label: "Credenciales para URL de imágenes",
	},
	"images.urls.command": {
		label: "Comando para subir imágenes",
		description:
			"Plantilla de argumentos del comando para el servidor de carga; {file} es la ruta de la imagen y {mime}/{ext} son parámetros opcionales. Se usa la última URL impresa en stdout (por ejemplo: pasta -b -f {file})",
	},
	"images.urls.publicBaseUrl": {
		label: "URL pública base de las imágenes",
		description: "URL base externa que apunta al servidor de blobs (obligatoria para ssh, opcional para direct)",
	},
	"images.urls.ttlHours": {
		label: "Vigencia de las URL de imágenes (horas)",
		description:
			"La vigencia de las URL de imágenes en el servidor local se cuenta desde el último envío en la conversación; al reanudarla, se reinicia la vigencia de los mismos enlaces. Con el valor 0, los enlaces siguen disponibles mientras el broker esté en ejecución",
	},
	"images.urls.bindHost": {
		label: "Dirección de enlace de las URL de imágenes",
		description:
			"Dirección a la que se vincula el servidor de blobs; para túneles se usa la dirección de bucle local y para la distribución directa, 0.0.0.0",
	},
	"images.urls.sshTarget": {
		label: "Destino SSH de las URL de imágenes",
		description: "Destino user@host para el reenvío inverso ssh",
	},
	"images.urls.sshRemotePort": {
		label: "Puerto SSH remoto de las URL de imágenes",
		description: "Puerto remoto en el que escucha el reenvío inverso ssh y al que redirige el servidor web",
	},
	"secrets.enabled": {
		label: "Ocultar secretos",
		description:
			"auto: ocultar los secretos pegados o referenciados con @s:; on: analizar también las variables de entorno, secrets.yml y los patrones de credenciales integrados; off: desactivar la protección.",
	},
	"stt.enabled": {
		label: "Voz a texto",
		description: "Activar la entrada de voz desde el micrófono y su transcripción a texto",
	},
	"stt.language": {
		label: "Idioma del reconocimiento de voz",
		description:
			"Usa vi para vietnamita o déjalo en blanco para que el modelo detecte el idioma automáticamente. Los modelos que solo admiten inglés ignoran este ajuste.",
	},
	"stt.submitTrigger": {
		label: "Condición de envío de la voz reconocida",
		description:
			"Elige cuándo enviar automáticamente el texto dictado: Nunca, Al soltar (2 o más palabras), Al soltar con una oración completa o Cuando diga «Enviar».",
	},
	"collab.relayUrl": {
		label: "URL del servidor de retransmisión",
		description: "Servidor de retransmisión para /collab (wss://host[:port])",
	},
	"collab.webUrl": {
		label: "URL de la interfaz web",
		description:
			"Interfaz del navegador para los enlaces /collab; si se deja en blanco, se usa collab.relayUrl; especificar http:// explícitamente solo funciona en localhost",
	},
	"collab.displayName": {
		label: "Nombre para mostrar",
		description: "Nombre que ven los demás colaboradores (por defecto: el nombre de usuario del sistema operativo)",
	},
	"collab.autoStart": {
		label: "Inicio automático",
		description:
			"Al iniciar cada sesión interactiva, alojarla a través de collab.relayUrl y publicarla en el registro local (omp collab list); al cambiar de sesión, cambian las salas",
	},
	"share.serverUrl": {
		label: "Servidor de publicación",
		description:
			"Dirección base para ver y subir contenido mediante /share (sube blobs cifrados y permite verlos; los enlaces tienen el formato <base>/<id>#<key>)",
	},
	"share.store": {
		label: "Almacenamiento de publicaciones",
		description: "Destino al que /share sube los blobs cifrados de las sesiones",
	},
	"share.redactSecrets": {
		label: "Eliminar secretos al publicar",
		description:
			"Antes de subirla, procesar la instantánea de /share con la herramienta de ocultación de secretos (usa la configuración secrets.*)",
	},
	"stream.serverUrl": {
		label: "Servidor de transmisión",
		description:
			"Servidor de transmisión para `omp stream` (https://host[:port]); los espectadores acceden en <base>/<tu nombre de usuario de Stencil>",
	},
	"stream.redactPatterns": {
		label: "Patrones de eliminación adicionales",
		description:
			"Expresiones regulares adicionales para eliminar contenido de cada línea de la transmisión, además de los valores de env/secrets.yml y los patrones de credenciales integrados",
	},
	"commit.mapReduceEnabled": {
		label: "MapReduce para commits",
	},
	"commit.mapReduceThreshold": {
		label: "Umbral de MapReduce para commits",
	},
	"commit.mapBatchTokenBudget": {
		label: "Presupuesto de tokens por lote de MapReduce para commits",
	},
	"commit.cacheEnabled": {
		label: "Caché de commits",
	},
	"commit.cacheTtlDays": {
		label: "Duración de la caché de commits (días)",
	},
	"commit.changelogMaxDiffChars": {
		label: "Máximo de caracteres del diff para el registro de cambios",
	},
	"gc.blobs": {
		label: "Limpieza de blobs",
	},
	"gc.archive": {
		label: "Limpieza de archivos históricos",
	},
	"gc.wal": {
		label: "Limpieza del WAL",
	},
	"gc.coldArchiveAfterDays": {
		label: "Días hasta el archivado en frío",
	},
	"gc.retainNewestGlobal": {
		label: "Elementos recientes que conservar globalmente",
	},
	"gc.retainNewestPerCwd": {
		label: "Elementos recientes que conservar por directorio de trabajo",
	},
	"gc.stale": {
		label: "Limpieza de elementos obsoletos",
	},
	"gc.staleRetainNewest": {
		label: "Elementos obsoletos recientes que conservar",
	},
	"gc.staleRetainDays": {
		label: "Días de conservación de elementos obsoletos",
	},
	"gc.compress": {
		label: "Comprimir sesiones en frío",
		description:
			"Sobrescribir los archivos de sesiones en frío en su ubicación original mediante la compresión transparente del sistema de archivos (APFS, NTFS); debe activarse explícitamente.",
	},
	"gc.compressAfterDays": {
		label: "Comprimir sesiones de más de N días",
		description:
			"Comprimir los archivos de sesión que no se hayan modificado durante más de este número de días (7 por defecto).",
	},
	"advisor.continueSeverity": {
		label: "Umbral de activación del asesor",
		description:
			"Gravedad mínima de las notas del asesor para que el agente se active después de la respuesta final. Las notas por debajo del umbral permanecen como tarjetas al final del historial y llegan al agente en el siguiente mensaje.",
	},
	"computer.takeover": {
		label: "Tomar el control del equipo",
		description:
			"Al interactuar con una ventana, tomar el control del cursor y el teclado reales (pulsa Escape para detenerlo) en lugar de operar en segundo plano",
	},
	"sharpshooter.minPromptLength": {
		label: "Longitud mínima de los mensajes para Sharpshooter",
		description:
			"Los mensajes del usuario con menos de este número de caracteres omiten la extracción de Sharpshooter (16 por defecto).",
	},
	"btw.inject": {
		label: "Enviar la pregunta secundaria al modelo principal",
		description:
			"Una vez lista la respuesta, muestra un botón para enviar la pregunta original o la instrucción redactada al modelo principal. No se envía nada automáticamente.",
	},
	"hindsight.globalScope": {
		label: "Ámbito global de Hindsight",
		description:
			"Permitir que retain y learn usen scope: global: la memoria se guarda sin etiqueta de proyecto y se recupera en todos los proyectos. Requiere el ámbito global o per-project-tagged.",
	},
	"judgment.attemptTimeoutMs": {
		label: "Tiempo de espera por intento del modelo evaluador (ms)",
		description:
			"Si se ha configurado una alternativa, el modelo evaluador que no responda dentro de este plazo (3000 ms por defecto) se sustituye por ella, y la ruta lenta se omite temporalmente.",
	},
	"prewalk.from": {
		label: "Modelo de planificación de Prewalk",
		description: "Modelo o rol (por defecto, '@default') al que vuelve /prewalk restart para planificar.",
	},
	"prewalk.into": {
		label: "Destino de Prewalk",
		description:
			"Modelo o rol (por defecto, '@smol') al que Prewalk delega el trabajo en la primera edición o escritura: /prewalk, /prewalk restart, «Activar Prewalk» y --prewalk. Prewalk automático usa su propio destino.",
	},
	"providers.openai-codex.daybreak": {
		label: "Codex Daybreak Blue",
		description:
			"Solicitar automáticamente acceso al programa Daybreak Blue en las cuentas de ChatGPT que cumplan los requisitos. OpenAI puede usar el contenido de las sesiones de Daybreak Blue para mejorar los modelos. No se aplica a los modelos individuales de Daybreak Blue (gpt-daybreak-blue-*), que pueden seguir funcionando como sesiones de Daybreak.",
	},
	"task.judgeRouting": {
		label: "Selección de ruta del modelo con Judge",
		description:
			"Al activarlo, se envía un breve fragmento de la descripción de la tarea de los subagentes sin modelo fijado al servicio Judge nativo. No se envían el historial de conversación ni el contexto compartido. Judge solo puede elegir rutas de modelos de chat permitidas por la configuración. Las selecciones fijadas siempre tienen prioridad; si Judge no está disponible o no elige ninguna, Core realiza el enrutamiento habitual. Los proyectos no pueden activar esta opción por ti.",
	},
	"task.perCallModel": {
		label: "Modelo por llamada",
		description:
			"Determina si una llamada a un subagente puede elegir un modelo mediante un selector exacto provider/model-id[@upstream][:level]. La fijación de @upstream forma parte de la identidad del modelo y solo es compatible con agregadores. Solo se aceptan modelos a los que ya apunte la configuración. Los ajustes del proyecto pueden desactivar esta función, pero no activarla, y nunca autorizan modelos.",
	},
	"task.perCallModelAllow": {
		label: "Modelos permitidos por llamada",
		description:
			"Selectores exactos: `provider/model-id`, con `@upstream` solo para rutas fijadas de OpenRouter/Vercel (por ejemplo: `openrouter/x@y`). Si se define la lista, el modelo de la llamada debe estar incluido en ella. Lista vacía: cualquier modelo permitido por la configuración. La lista del proyecto solo puede restringir esta lista.",
	},
	"title.refreshAfterPrompts": {
		label: "Actualizar el título cada N indicaciones",
		description:
			"Se cuenta por tus indicaciones, no por tiempo; 0 lo desactiva. Cada cierto número de indicaciones, el modelo evaluador comprueba si el título generado de la sesión se ajusta a la conversación y genera uno nuevo si no es así. Los títulos que hayas definido no se sustituyen.",
	},
	"magicKeywords.chillax": {
		label: "Palabra clave chillax",
		description:
			"Introducir chillax como palabra aislada reduce el razonamiento al nivel de esfuerzo mínimo del modelo (en modelos con esfuerzo configurable por mensaje, incluso a mitad de un turno) y añade un aviso oculto.",
	},
	"codexResets.autoRedeem5h": {
		label: "Usar automáticamente los restablecimientos guardados de Codex (5 horas)",
		description:
			"Usa los restablecimientos guardados de Codex para bloqueos limitados a la ventana de 5 horas y para créditos próximos a caducar cuya ventana de Chat cubierta de mayor duración sea de 5 horas. Sin definir: pregunta y nunca los usa sin preguntar; «Sí»: los usa sin preguntar; «No»: nunca los usa.",
	},
	"codexResets.autoRedeemWeekly": {
		label: "Usar automáticamente los restablecimientos guardados de Codex (semanales)",
		description:
			"Usa los restablecimientos guardados de Codex para bloqueos semanales y para créditos próximos a caducar cuya ventana de Chat cubierta de mayor duración sea de una semana. Un bloqueo identificado únicamente por una espera breve de un error 429 requiere ambas ventanas de Codex. Sin definir: pregunta y nunca los usa sin preguntar; «Sí»: los usa sin preguntar; «No»: nunca los usa.",
	},
	"claudeResets.autoRedeem5h": {
		label: "Usar automáticamente los restablecimientos guardados de Claude (5 horas)",
		description:
			"Usa los restablecimientos de Claude Cedar o Juniper para bloqueos limitados a la ventana de 5 horas y para asignaciones próximas a caducar cuyo límite cubierto de mayor duración sea de 5 horas. Sin definir: pregunta y nunca los usa sin preguntar; «Sí»: los usa sin preguntar; «No»: nunca los usa.",
	},
	"claudeResets.autoRedeemWeekly": {
		label: "Usar automáticamente los restablecimientos guardados de Claude (semanales)",
		description:
			"Usa los restablecimientos de Claude Cedar para bloqueos semanales o de modelos individuales y para asignaciones próximas a caducar cuyo límite cubierto de mayor duración sea de una semana. Sin definir: pregunta y nunca los usa sin preguntar; «Sí»: los usa sin preguntar; «No»: nunca los usa.",
	},
	"claudeResets.autoRedeemFable": {
		label: "Usar automáticamente los restablecimientos de Claude Fable",
		description:
			"Usa los restablecimientos originales de Claude Fable, que restauran el límite semanal de Fable y la ventana de 5 horas. Solo este ajuste los controla. Sin definir: pregunta y nunca los usa sin preguntar; «Sí»: los usa sin preguntar; «No»: nunca los usa.",
	},
	"task.autoParallel": {
		label: "Paralelismo automático",
		description:
			"Pregunta al modelo evaluador nativo del rol «judge» qué partes de cada nueva indicación de nivel superior pueden ejecutarse en paralelo. Requiere el modelo evaluador nativo y la herramienta task; si no están disponibles, no se evalúa nada.",
	},
	"task.steps": {
		label: "Pasos secuenciales de tareas",
		description:
			"Las tareas reciben `steps` ordenados en lugar de un `task`: el subagente recibe el primer paso y cada paso siguiente tras completar el anterior; si hay más de 4 pasos, los primeros mensajes incluyen dos o más. El resultado del último paso es el resultado de la tarea.",
	},
	"browser.webkit": {
		label: "Navegador WebKit",
		description:
			'Abre las pestañas del navegador en el motor WebKit sin interfaz propio de omp en lugar del Chromium administrado cuando el motor está instalado (si no hay ningún navegador, omp lo descarga en ~/.o2/lib/abkit antes que Chrome for Testing; consulta Ruta de WebKit del navegador). Chromium sigue abriendo el navegador con interfaz donde el motor no ofrece una vista y para las pestañas que el motor no puede iniciar; tienen prioridad la aplicación indicada explícitamente, el relé, Browser CDP URL, Tern y cmux; la aplicación "chromium" excluye una apertura de este mecanismo. Define PI_BROWSER_WEBKIT=0 o PI_BROWSER_WEBKIT=1 para anular este ajuste.',
	},
	"browser.webkitPath": {
		label: "Ruta de WebKit del navegador",
		description:
			"Motor WebKit de omp: su ejecutable anfitrión o el directorio del motor ABKit (donde se llama ABHost, o ABHost.exe en Windows). Si no se define, omp inicia el motor instalado en ~/.o2/lib/abkit/ABHost (ABHost.exe en Windows). Admite ~. PI_BROWSER_WEBKIT_PATH anula este valor.",
	},
	"find.hitThreshold": {
		label: "Umbral de coincidencias de búsqueda",
	},
	"gc.autoCompress": {
		label: "Compresión automática durante la limpieza",
	},
	"gc.stripAfterDays": {
		label: "Días hasta la eliminación de datos prescindibles",
	},
	"models.noJudge": {
		label: "Modelos excluidos de la evaluación",
	},
	"models.noSpotlight": {
		label: "Modelos excluidos de Spotlight",
	},
	"session.maxCost": {
		label: "Coste máximo de la sesión",
	},
	"session.warnCost": {
		label: "Umbral de aviso de coste de la sesión",
	},
	shellCommandPrefix: {
		label: "Prefijo de comandos del intérprete",
	},
	"skills.manualSkills": {
		label: "Habilidades de activación manual",
	},
	"spotlight.experiment.scoreFree": {
		label: "Puntuación sin coste en el experimento de Spotlight",
	},
	"spotlight.timeoutMs": {
		label: "Tiempo de espera de Spotlight (ms)",
	},
	systemPromptTemplates: {
		label: "Plantillas de instrucciones del sistema",
	},
	"task.agentPrewalkAuto": {
		label: "Exploración previa automática del agente de tareas",
	},
	"async.printWake": {
		label: "Imprimir al recibir resultados de tareas",
		description:
			"En el modo de impresión (-p, --mode json), continúa la ejecución tras la última indicación mientras sigan activas las tareas en segundo plano de esta ejecución e inicia un nuevo turno en la misma sesión con el resultado de cada tarea; finaliza cuando no quedan tareas ni resultados pendientes. Desactivado: el modo de impresión finaliza tras sus indicaciones y cancela las tareas en ejecución.",
	},
	"auth.unpausedProviders": {
		label: "Proveedores reactivados",
		description:
			"Reactiva los proveedores suspendidos: vuelven a funcionar el inicio de sesión, la renovación de tokens y las credenciales guardadas. Cada suspensión indica expresamente el riesgo para la cuenta que aceptas. Los ajustes del proyecto no pueden definir esta opción.",
	},
	"bash.allowedEnvVars": {
		label: "Variables de entorno de Bash permitidas",
		description:
			"Nombres exactos de las variables de entorno permitidas como prefijos KEY=VALUE al principio al comprobar las reglas de autorización de bash.patterns (sin comodines). Se acepta cualquier valor, así que incluye solo variables inofensivas de compilación o pruebas; las variables que cambian la ejecución (PATH, LD_PRELOAD, BASH_ENV, *_RUNNER, *_WRAPPER) permiten ejecutar comandos arbitrarios.",
	},
	"commit.enabled": {
		label: "Commits selectivos",
		description:
			"Activa el preámbulo de commit de eval y /commit: incluye en los commits solo las líneas escritas por este agente y sus subagentes.",
	},
	"composer.predictionAlternatives": {
		label: "Predicciones alternativas",
		description:
			"Solicita hasta cuatro predicciones distintas en lugar de una, empezando por la más probable. El texto atenuado muestra la primera predicción que coincide con tu borrador; tras insertar una predicción, pulsa ⇥ de nuevo para elegir otra. La misma solicitud devuelve unos pocos tokens de salida adicionales.",
	},
	"disassembler.backend": {
		label: "Descompilador",
		description:
			"Motor para los selectores de análisis de read y el espacio de nombres dsm de eval; la lectura de un ejecutable sin selectores solo muestra metadatos. Automático usa IDA Pro si está instalado; de lo contrario, usa Ghidra (se descarga en el primer análisis).",
	},
	"disassembler.idleCloseSec": {
		label: "Tiempo de espera para cerrar por inactividad",
		description:
			"Guarda y cierra las bases de datos sin referencias que lleven inactivas más de este número de segundos (0 = nunca); los identificadores dsm retenidos permanecen abiertos. El espacio de nombres exec se restablece al volver a abrirlas.",
	},
	"disassembler.maxOpen": {
		label: "Máximo de bases de datos abiertas",
		description:
			"Número máximo de bases de datos (los demonios omp.ida.* / omp.ghidra.* en omp ps) abiertas simultáneamente por proyecto; abrir otra expulsa una inactiva sin referencias. Cierra los identificadores dsm retenidos cuando termines.",
	},
	"display.advisorCollapsedLines": {
		label: "Líneas del asesor contraído",
		description:
			"Número máximo de líneas de notas que muestra la tarjeta contraída del asesor debajo del título (0 conserva la vista previa completa; se amplía con el control de salida de la herramienta).",
	},
	"display.shellVisualization": {
		label: "Visualización del shell",
		description:
			"Muestra los comandos bash como una visualización interactiva de la ejecución en lugar de comandos de shell sin formato.",
	},
	encourageEdits: {
		label: "Fomentar la edición",
		description:
			"Obliga a usar la herramienta edit para modificar archivos y prohíbe modificarlos con sed/perl/python.",
	},
	"extensionHandlers.modeControl": {
		label: "Control de modos por extensiones",
		description:
			"Permite que las extensiones entren y salgan de los modos plan, vibe, goal y loop mediante ctx.sessionModes.set(); la lectura del estado de los modos sigue disponible.",
	},
	"extensionRenderers.assistantText": {
		label: "Renderizador de respuestas de extensiones",
		description:
			"Permite que las extensiones cambien cómo se dibujan las respuestas del asistente, las redibujen en el mismo lugar y reciban clics en sus propios enlaces; la sesión, las exportaciones y el contexto del modelo conservan las respuestas tal como se escribieron.",
	},
	"extensionRenderers.transcriptPresenters": {
		label: "Presentador de transcripciones de extensiones",
		description:
			"Permite que las extensiones dibujen bloques de la transcripción, como llamadas a herramientas, completos, en una fila compacta u ocultos; la sesión, las exportaciones y el contexto del modelo no cambian.",
	},
	"find.verifyModel": {
		label: "Modelo de verificación de búsqueda",
		description:
			"Selector de modelo (por ejemplo, openrouter/liquid/d1-ultra) que se prueba primero para verificar pasajes de find, antes del rol judge; la clasificación por nombre de archivo y esquema sigue a cargo del rol judge. Sin definir: el rol judge también realiza la verificación.",
	},
	"ghidra.installDir": {
		label: "Directorio de instalación de Ghidra",
		description:
			"Directorio de instalación de Ghidra 12+ (contiene Ghidra/application.properties); si se deja vacío, se usa $GHIDRA_INSTALL_DIR, Homebrew o, en su defecto, la descarga administrada en ~/.omp/ghidra.",
	},
	"ghidra.python": {
		label: "Python de Ghidra",
		description:
			"Intérprete de Python que puede importar pyghidra; si se deja vacío, se usa el entorno virtual administrado creado a partir de los paquetes wheel incluidos en la instalación.",
	},
	"live.apiKey": {
		label: "Clave de API del endpoint en vivo",
		description:
			"Clave Bearer que solo se envía al endpoint en vivo: un valor literal, un nombre de variable de entorno o !command.",
	},
	"live.endpoint": {
		label: "Endpoint en vivo",
		description:
			"URL base del servidor compatible con OpenAI Realtime WebRTC (por ejemplo, http://127.0.0.1:8080/v1) que se usa para la voz en directo en lugar de Codex; si se deja vacía, se usa Codex.",
	},
	"mnemopi.embeddingInputType": {
		label: "Tipo de entrada de embeddings de Mnemopi",
		description:
			"Envía input_type (query para recuperar recuerdos, passage para recuerdos guardados) en las solicitudes a la API de embeddings; los modelos de embeddings asimétricos de NVIDIA NIM lo requieren.",
	},
	"mnemopi.embeddingQueryPrefix": {
		label: "Prefijo de consultas de embeddings de Mnemopi",
		description:
			"Texto que se antepone a las consultas de recuperación antes de generar sus embeddings, para modelos de embeddings ajustados con instrucciones (Qwen3-Embedding, E5); los embeddings de los recuerdos guardados se generan sin modificar su texto.",
	},
	"mnemopi.recallRelevance": {
		label: "Relevancia de recuerdos recuperados de Mnemopi",
		description:
			"Pregunta al modelo del rol judge si cada recuerdo recuperado automáticamente es relevante para la tarea antes de insertarlo.",
	},
	"out.enabled": {
		label: "Salida",
		description:
			"Permite que el agente responda durante una tarea escribiendo en out://; se muestra como una respuesta sin finalizar el turno. Sin definir: activado en la TUI interactiva, desactivado en los modos de impresión, RPC y ACP.",
	},
	"ovnfs.path": {
		label: "Binario de ovnfs",
		description:
			"Ejecutable de ovnfs; si no se define, busca `ovnfs` en PATH. Si se encuentra, los checkout de ovnfs (vistas de un directorio con copia en escritura, listas en aproximadamente un segundo con cualquier tamaño) se usan para todas las copias independientes: la instrucción del sistema indica al agente que abra un checkout en lugar de un git worktree o una copia, y los subagentes aislados (cuando se permite, con `isolation.backend` en auto) se ejecutan en un checkout en lugar de un clon completo.",
	},
	"providers.openaiResponsesWebsockets": {
		label: "WebSockets para OpenAI Responses",
		description:
			"Activación opcional para los modelos estándar de Responses compatibles según el catálogo; false en el modelo o en la solicitud desactiva esta función.",
	},
	"providers.webKeyless": {
		label: "Servicios web sin clave",
		description:
			"Permite que la búsqueda web y la lectura de URL usen servicios de terceros que no requieren tus credenciales: Parallel, Exa, Firecrawl, Keenable y Perplexity sin clave, el lector de Jina y los motores de extracción de datos (Startpage, DuckDuckGo, Ecosia, Google, Mojeek, Hacker News). Desactivado: solo se ejecutan los servicios que hayas configurado.",
	},
	"retry.rateLimitWalksChain": {
		label: "Recorrer la cadena al alcanzar el límite de solicitudes",
		description:
			"Al alcanzar el límite de solicitudes, no retrasa el recorrido de retry.fallbackChains para un turno cuyo razonamiento está firmado por el modelo que falla. Desactivado (predeterminado): ese turno sigue reintentando con el modelo limitado hasta agotar retry.maxRetries antes de recurrir a la cadena.",
	},
	"session.worktreeScope": {
		label: "Alcance de worktrees al reanudar",
		description:
			"Elige si el directorio actual del selector de reanudación incluye sesiones de otros worktrees del repositorio.",
	},
	"spotlight.experiment.enabled": {
		label: "Experimento Spotlight",
		description:
			"Da formato a la salida de las herramientas y clasifica los resultados de find con Stencil Spotlight, y registra cada resultado formateado en la sesión.",
	},
	"task.workerThreads": {
		label: "Hilos de trabajo de subagentes",
		description:
			"Número máximo de hilos de trabajo para subagentes. Hasta 8 subagentes se ejecutan simultáneamente en el hilo principal; al llegar a 9, se incorpora un hilo de trabajo, y se añade otro cada vez que la cantidad se duplica (18, 36, 72). Los hilos de trabajo se detienen tras un minuto sin subagentes activos; 0 mantiene todos los subagentes en el hilo principal",
	},
	"todo.midRunNudges": {
		label: "Recordatorios de tareas durante la ejecución",
		description:
			"Requiere Recordatorios de tareas. Controla la frecuencia con la que se recuerda al agente actualizar la lista durante un turno largo.",
	},
	"tools.restrictedFolders": {
		label: "Carpetas restringidas",
		description:
			'Carpetas en las que toda operación de lectura, escritura, edición, búsqueda o ejecución de comandos requiere aprobación explícita, independientemente del modo de aprobación o de los permisos recordados. La restricción se aplica a la carpeta y a todo su contenido; los comandos se evalúan según la carpeta en la que se ejecutan. Una lista JSON de rutas, por ejemplo ["~/secrets"].',
	},
	"tools.xdevNotices": {
		label: "Avisos de montaje xd://",
		description:
			"Muestra avisos `xd://: mounted …` cuando se montan o desmontan herramientas MCP o extensiones. El modelo seguirá recibiendo información sobre el cambio en la siguiente instrucción.",
	},
	"tools.commandNotices": {
		label: "Avisos de montaje de comandos de herramientas",
		description:
			"Muestra avisos cuando se montan o desmontan herramientas MCP o extensiones como comandos; el modelo seguirá recibiendo información sobre el cambio en la siguiente instrucción.",
	},
	"tui.colorfulMarkdown": {
		label: "Markdown multicolor",
		description:
			"Colorea los encabezados según su nivel, la negrita y la cursiva, el código en línea y los encabezados de tabla con la paleta ANSI del tema. Si se desactiva, usa un solo color para los encabezados y negrita y cursiva sencillas.",
	},
	"tui.completeScrollback": {
		label: "Historial de desplazamiento completo",
		description:
			"Envía directamente al historial de desplazamiento las filas de la transcripción que el HUD o un diálogo en expansión desplazan fuera de la pantalla; cuando se reduce, quedan filas vacías entre la transcripción y el campo de entrada hasta que una nueva salida las llena",
	},
	"tui.maxFps": {
		label: "Máximo de fotogramas por segundo",
		description:
			"Límite de frecuencia de redibujado de la TUI, incluido el texto transmitido progresivamente. La respuesta al teclado se mantiene a 30 fps para que el campo en el que escribes siga respondiendo con rapidez",
	},
	"tui.motion": {
		label: "Movimiento",
		description:
			"Un interruptor para los indicadores de carga, los efectos de brillo y los parpadeos y desvanecimientos decorativos. No afecta al texto transmitido progresivamente (consulta Máximo de fotogramas por segundo). El intervalo de los indicadores de carga que hayas establecido sigue teniendo prioridad",
	},
	"tui.renderEmbeds": {
		label: "Mostrar imágenes y páginas incrustadas",
		description:
			"Invita al agente a mostrar imágenes con <img> y páginas web con <iframe>, y las carga (incluso desde direcciones remotas) para representarlas directamente en terminales con capacidad gráfica",
	},
	"tui.spinnerInterval": {
		label: "Intervalo de los indicadores de carga (ms)",
		description:
			"Milisegundos entre fotogramas de todos los indicadores de carga, incluido el del título del terminal; 0 muestra un símbolo estático. Si no se establece, sigue el ajuste Movimiento",
	},
	"update.auto": {
		label: "Actualizaciones automáticas",
		description:
			"Instala actualizaciones de omp en segundo plano al iniciar; el siguiente inicio ejecutará la nueva versión",
	},
	"gc.strip": {
		label: "Eliminación de datos prescindibles durante la limpieza",
	},
	"launch.persist": {
		label: "Persistencia del inicio",
	},
	"models.offline": {
		label: "Modelos sin conexión",
	},
	"spotlight.experiment.holdout": {
		label: "Grupo de control del experimento de Spotlight",
	},
	"spotlight.experiment.tools": {
		label: "Herramientas del experimento de Spotlight",
	},
	"spotlight.model": {
		label: "Modelo de Spotlight",
	},
	"spotlight.thinking": {
		label: "Razonamiento de Spotlight",
	},
	"spotlight.url": {
		label: "URL de Spotlight",
	},
	"mcp.builtinTransforms": {
		label: "Sustitución de MCP integrados",
		description:
			"Omite los servidores MCP que ya se han sustituido por herramientas nativas de omp (node_repl de Codex cuando eval ejecuta JavaScript)",
	},
	"mcp.evalNamespaces": {
		label: "Espacios de nombres MCP en eval",
		description:
			"Expone cada servidor MCP como un objeto global de eval (github.create_issue(...)) en lugar de como herramientas de nivel superior o comandos de herramientas",
	},
	"providers.cacheWarmingStrategy": {
		label: "Estrategia para mantener activa la caché",
		description:
			"Cómo gestionar una llamada larga a una herramienta cuando ya no compensa renovar la caché: comprimir el historial antes de que caduque la caché o dejar que caduque",
	},
	"providers.cacheWarmingCompactPercent": {
		label: "Proporción de la ventana para comprimir al renovar",
		description:
			"Proporción de la ventana de contexto a partir de la cual se puede renovar una llamada larga a una herramienta mediante compresión; se aplica el menor valor entre esta proporción y el límite de tokens",
	},
	"providers.cacheWarmingCompactTokens": {
		label: "Tokens para comprimir al renovar",
		description:
			"Número de tokens de la instrucción a partir del cual se puede renovar una llamada larga a una herramienta mediante compresión; se aplica el menor valor entre este número y la proporción de la ventana",
	},
	"task.crossInstance": {
		label: "Mensajes de agentes entre instancias",
		description:
			"Permite que otras instancias de omp en la misma carpeta lean la salida de los agentes y les envíen mensajes que pueden reactivarlos",
	},
	"auth.encrypt": {
		label: "Cifrado de credenciales",
	},
	"git.childRepoDiscovery": {
		label: "Detectar repositorios en subcarpetas",
		description:
			"Cuando estés fuera de un repositorio, busca en las subcarpetas inmediatas y usa la única copia de trabajo encontrada para la barra de estado, las consultas de Git/PR y el contexto de las instrucciones.",
	},
	"tui.screen": {
		label: "Pantalla",
		description:
			"Dónde se muestra la sesión en un terminal convencional (Tern gestiona su propia visualización): el modo en línea mantiene el historial de conversación en el búfer de desplazamiento del terminal; el modo de pantalla completa usa la pantalla alternativa, fija el editor en la parte inferior y desplaza el historial dentro de omp (PgUp/PgDn, Ctrl+Home/Ctrl+End, rueda del ratón). Al salir, el historial se escribe en el terminal, salvo que se desactive la opción de escribir el historial al salir de pantalla completa. Arrastra para seleccionar texto; haz doble clic para seleccionar una palabra y triple clic para seleccionar una línea. ⇧+arrastrar (Option+arrastrar en iTerm2) omite el mecanismo de selección de omp",
	},
	"tui.copyOnSelect": {
		label: "Copiar al seleccionar en pantalla completa",
		description:
			"Copia el texto seleccionado en modo de pantalla completa al soltar el ratón (activado de forma predeterminada).",
	},
	"tui.wheelLines": {
		label: "Líneas de desplazamiento en pantalla completa",
		description:
			"Número de líneas que se desplazan por cada evento de la rueda del ratón en modo de pantalla completa; 0 adapta el desplazamiento a la velocidad de uso de la rueda.",
	},
	"tui.fullscreenMouse": {
		label: "Ratón en pantalla completa",
		description:
			"Usa el ratón para seleccionar el historial de conversación, manejar la barra de desplazamiento y desplazarte con la rueda. Si se desactiva, el terminal gestiona la selección de texto; usa el teclado para desplazarte.",
	},
	"tui.exitTranscript": {
		label: "Escribir el historial al salir de pantalla completa",
		description:
			"Escribe el historial de conversación en la pantalla normal al salir. Si se desactiva, restaura la pantalla original sin añadir el historial.",
	},
	"tui.scrollbar": {
		label: "Barra de desplazamiento en pantalla completa",
		description:
			"Muestra una barra de desplazamiento en modo de pantalla completa cuando el contenido supera el área visible (activado de forma predeterminada).",
	},
	"tui.showLinkUrl": {
		label: "URL de los enlaces",
		description:
			"Muestra la URL de destino entre paréntesis después de los enlaces Markdown con etiqueta; si se desactiva, solo oculta la URL cuando los hipervínculos del terminal permiten hacer clic en la etiqueta",
	},
	"display.toolActivity": {
		label: "Actividad de herramientas",
		description:
			"Cómo se muestran las llamadas a herramientas iniciadas por el modelo en el historial de conversación (el modo compacto muestra una línea de estado por llamada; el botón de salida de herramientas abre la tarjeta completa)",
	},
	"startup.modelScopeNotice": {
		label: "Aviso de modelos disponibles",
		description:
			"Al iniciar, enumera los modelos entre los que alterna Ctrl+P cuando --models o enabledModels limitan la selección. El inicio silencioso también oculta este aviso.",
	},
	"tier.devin": {
		label: "Nivel de servicio — Devin",
		description:
			"Nivel de procesamiento de solicitudes de Devin. `priority` usa la vía rápida del modelo (ID de protocolo con el sufijo `-fast`, `-priority`, `-lightning`) si está disponible; equivale al comando `/fast` en los modelos de Devin.",
	},
	"speech.cloud": {
		label: "Lectura en voz alta mediante servicios en la nube",
		description:
			"Lee en voz alta con los modelos de voz en la nube configurados (openai-speech/xai-tts) en modelRoles.speech y los modelos de respaldo, enviando cada fragmento que se va a leer a ese punto de conexión. Si se desactiva, sigue usando Phonon de forma local",
	},
	"codexResets.expirySalvage": {
		label: "Aprovechar los restablecimientos de Codex a punto de caducar",
		description:
			"Usa los restablecimientos de Codex guardados que están a punto de caducar, aunque no se haya agotado la cuota de ninguna ventana de chat (un restablecimiento completo descarta la cuota semanal restante y reinicia la ventana). Si se desactiva, el uso automático de restablecimientos solo recupera las cuentas bloqueadas por falta de cuota; los restablecimientos próximos a caducar perderán su validez, incluso en los últimos 5 minutos.",
	},
	"compaction.handoffTimeoutSeconds": {
		label: "Tiempo de espera para crear el documento de traspaso",
		description:
			"Máximo de segundos para crear el documento de traspaso antes de notificar un error y pasar al siguiente método de compresión automática; 0 desactiva el límite",
	},
	"compaction.summaryMaxTokens": {
		label: "Máximo de tokens del resumen de compresión del contexto",
	},
	"find.timeoutMs": {
		label: "Tiempo de espera de búsqueda",
		description:
			"Límite de tiempo real para una llamada a la herramienta find, en milisegundos (de 1000 a 600000). Aumenta el límite si el evaluador es lento o procesa de forma secuencial; al agotarse el tiempo, find devuelve los resultados verificados hasta ese momento",
	},
	"images.questionRouting": {
		label: "Enrutamiento de preguntas sobre imágenes",
		description:
			"Modelo que responde a las preguntas ?q= sobre imágenes de la herramienta read. Automático prueba sucesivamente el rol de visión, el rol predeterminado, el modelo activo y después cualquier modelo con capacidad de visión disponible, que puede ser de otro proveedor. Solo el modelo activo usa únicamente el modelo actual y genera un error si no puede leer imágenes.",
	},
	"gitlab.enabled": {
		label: "CLI de GitLab",
		description:
			"Activa la herramienta gitlab (distribución por operación para flujos de trabajo de proyectos, archivos, incidencias, solicitudes de fusión, discusiones, búsquedas, checkout, push y canalizaciones de CI)",
	},
	"wait.idleTimeout": {
		label: "Tiempo de espera sin novedades",
		description:
			"Tiempo durante el que `wait` bloquea la ejecución a la espera de tareas y servicios en segundo plano del propio agente cuando no hay novedades, antes de devolver una instantánea del estado que indica que siguen en ejecución. Escalonado: 5 segundos y después 4 minutos para las esperas consecutivas. Duración fija: usa la misma duración cada vez. Sin límite: solo finaliza cuando se completa una tarea o un servicio, llega un mensaje o una nueva instrucción, o se produce una interrupción. La espera de respuestas sigue usando el mecanismo escalonado",
	},
	"tui.titlePrefix": {
		label: "Prefijo del título de la terminal",
		description:
			"Texto que precede al título de la terminal de omp, por ejemplo, un emoji por perfil: «🔵 π > project». Déjalo vacío si no quieres un prefijo. Los títulos definidos por extensiones se muestran tal cual.",
	},
	"input.confirmExit": {
		label: "Confirmar al salir",
		description:
			"Qué hace Ctrl+D con el editor vacío: salir de inmediato, exigir una segunda pulsación en breve o pedir confirmación.",
	},
	"input.confirmClear": {
		label: "Confirmar al borrar el texto",
		description:
			"Qué hace Ctrl+C cuando hay texto escrito: borrarlo de inmediato, exigir una segunda pulsación en breve o pedir confirmación.",
	},
	"input.confirmInterrupt": {
		label: "Confirmar al detener un turno",
		description:
			"Pulsar Esc durante un turno activo del agente principal pide confirmación antes de detenerlo. El botón de detención sigue actuando de inmediato.",
	},
	"prewalk.escalateTimeoutMs": {
		label: "Tiempo de espera del evaluador en el modo Escalate",
		description:
			"Milisegundos que el modo Escalate de Auto Prewalk espera al evaluador antes de configurar la tarea (1000 por defecto). Si la respuesta llega tarde, la tarea sigue con el modelo activo. Aumenta el valor si el evaluador suele tardar más de un segundo.",
	},
	thinkingProgressUpdates: {
		label: "Avisos de progreso en lugar de resúmenes de razonamiento",
		description:
			"Muestra las notas breves de progreso que el modelo escribe entre llamadas a herramientas, en lugar de los resúmenes de razonamiento (Claude Fable 5, Mythos 5.1+, Opus 5.5, Sonnet 5.5).",
	},
	"providers.anthropic.cacheKeepalive": {
		label: "Renovación de la caché de Anthropic",
		description:
			"Mientras uses la sesión de Claude con suscripción, renueva cada 30 segundos su caché de instrucciones, que tiene una vigencia inicial de una hora (beta `cache-keepalive-2026-09-03` de Anthropic, si está disponible para tu cuenta). Con la renovación activa, la caché vence unos 5 minutos después de la última renovación, en lugar de una hora después de la última solicitud.",
	},
	"live.sleepPrevention": {
		label: "Evitar la suspensión durante las llamadas Live",
		description:
			"Mantiene el equipo activo mientras la llamada Live esté conectada, incluso al escuchar y entre turnos. Puedes seguir bloqueando el equipo manualmente.",
	},
	"tools.approvalKeys": {
		label: "Teclas de aprobación",
		description:
			"Teclas para responder a una solicitud de aprobación. En el modo estricto, Intro no hace nada y las flechas se reservan para el editor: pulsar Intro por error no aprueba ni rechaza llamadas ni envía un borrador a medias. Aprueba con un clic o Ctrl+Intro; rechaza con Esc.",
	},
	"launch.ownerNotifications": {
		label: "Notificaciones a la sesión propietaria del servicio",
		description:
			"Notificar a esta sesión sobre los servicios que inicia o adopta. Si se desactiva, el estado y los registros siguen en proc://; los servicios iniciados con un patrón notify explícito siguen enviando notificaciones.",
	},
	"lsp.projectConfig": {
		label: "Configuración de LSP del proyecto",
		description:
			"Carga las definiciones de servidores de lenguaje del proyecto (lsp.json/.lsp.* en el directorio de trabajo, lsp.* en .omp/, .claude/ y otros directorios de configuración, además de los complementos del proyecto). Si se desactiva, solo se usa la configuración de usuario. El proyecto no puede modificar esta opción.",
	},
	"lsp.localBinaries": {
		label: "Ejecutables de LSP del proyecto",
		description:
			"Da prioridad a los ejecutables de servidores de lenguaje en directorios del proyecto (node_modules/.bin, .venv/bin, venv/bin, vendor/bundle/bin, bin, etc.) frente a PATH. Si se desactiva, solo busca en PATH. El proyecto no puede modificar esta opción.",
	},
	"lsp.workspaceDiagnostics": {
		label: "Diagnóstico del espacio de trabajo",
		description:
			'Permite que el diagnóstico de LSP con el nombre de archivo "*" ejecute los comprobadores del proyecto (cargo check, npx tsc --noEmit, go build, pyright). Estas herramientas ejecutan código y usan configuraciones bajo el control del proyecto. El proyecto no puede modificar esta opción.',
	},
	"eval.envPassthrough.names": { label: "Nombres de variables de entorno que recibe Python" },
	"eval.envPassthrough.prefixes": { label: "Prefijos de nombres de variables de entorno que recibe Python" },
	"task.peerMessaging": {
		label: "Mensajes entre subagentes",
		description:
			"Permite que los subagentes se envíen mensajes entre sí y al agente principal. Si se desactiva, no reciben una lista de otros agentes y solo pueden informar mediante su resultado final.",
	},
	"task.maxEffortByModel": { label: "Límite de razonamiento de los subagentes por modelo" },
	"mcp.allowedServers": {
		label: "Servidores MCP permitidos",
		description:
			"Cargar solo los servidores MCP configurados cuyos nombres estén en la lista. Dejarla vacía para no filtrar por nombre.",
	},
	"mcp.acpServers": { label: "Servidores MCP configurados localmente para ACP" },
	"usage.refreshInterval": {
		label: "Intervalo de actualización del uso",
		description:
			"Frecuencia con la que omp consulta el uso al proveedor para mostrar las cuotas en la línea de estado y clasificar las cuentas. Si se desactiva, no se realizan consultas periódicas en segundo plano; los datos proceden de las cabeceras de respuesta, /usage y los restablecimientos. El intermediario de autenticación sigue su propio calendario.",
	},
	"display.stepSummaries": {
		label: "Resúmenes de cada paso",
		description:
			"Añade a cada paso de uso de herramientas una leyenda en inglés claro sobre la fila de uso. Los pasos de lectura agrupados sin fila propia no reciben una leyenda. Cada leyenda envía una pequeña solicitud al modelo del rol tiny, que puede pertenecer a otro proveedor salvo que models.offline esté activado. La solicitud contiene el texto del paso, las llamadas a herramientas y sus resultados, pero no tu petición ni el razonamiento del modelo.",
	},
	"input.continueShortcuts": {
		label: "Atajos para continuar",
		description:
			"Enviar exactamente uno de los elementos seleccionados aquí hace que el agente continúe sin enviar un mensaje e interrumpe el turno en curso. Los elementos no seleccionados se envían como mensajes normales.",
	},
	"composer.predictionTimeoutMs": {
		label: "Tiempo de espera de las predicciones",
		description:
			"Tiempo de espera del resultado de una predicción; los resultados que lleguen después del límite ya no se muestran. Aumenta este valor si la lentitud del proveedor provoca que las predicciones agoten el tiempo de espera con frecuencia.",
	},
	relocateForeignReasoning: {
		label: "Conservar el razonamiento de otros modelos al cambiar a Claude",
		description:
			"Tras cambiar a Claude, conserva los bloques de código y las notas técnicas del razonamiento de otros modelos en sus resultados de herramientas, en lugar de descartar ese razonamiento.",
	},
	"compaction.idleMethodOrder": {
		label: "Orden de los métodos de compactación durante la inactividad",
		description:
			"Orden de prioridad de los métodos alternativos para compactar el contexto durante la inactividad. Los métodos que no conservan el prefijo (spotlight, shake, smolscan, snapcompact) se aplazan hasta que se reanude la sesión, cuando el prefijo ya no esté en caché. Los que conservan el prefijo en caché (remote, handoff, soft) se ejecutan al vencer el temporizador de inactividad.",
	},
	"compaction.spotlightTargetTokens": {
		label: "Presupuesto objetivo de tokens de Spotlight",
		description:
			"Presupuesto objetivo de tokens para la compactación del contexto según la consulta y la reducción progresiva con Spotlight.",
	},
	"autolearn.maxTurns": { label: "Número máximo de turnos de Auto-Learn" },
	"hindsight.conversationTags": { label: "Etiquetas de conversación de Hindsight" },
	"task.pendingJobs": {
		label: "Trabajos en segundo plano pendientes de los subagentes",
		description:
			"Comportamiento cuando un subagente termina mientras los trabajos en segundo plano que inició siguen en ejecución.",
	},
	"task.maxIdleAgents": {
		label: "Número máximo de agentes inactivos",
		description:
			"Número de subagentes que han terminado y se mantienen activos en memoria al mismo tiempo. Al superar el límite, los agentes que llevan más tiempo inactivos se guardan en disco de inmediato, incluso antes de que venza el periodo de retención. Se restauran automáticamente al recibir un mensaje o reanudarse. El valor 0 elimina el límite.",
	},
	"task.agentCacheRetentionOverrides": { label: "Periodos de retención de caché personalizados por agente" },
	"task.agentMcp": { label: "Servidores MCP por agente" },
	enabledExtensions: { label: "Extensiones activadas" },
	"exa.searchMode": {
		label: "Modo de búsqueda de Exa",
		description: "Cómo busca Exa al usar una clave API.",
	},
	"browser.relayBrowser": {
		label: "Navegador para Browser Relay",
		description:
			"Navegador en el que `omp browser-relay install` registra la extensión y que `omp browser-relay chill` reinicia. La selección automática elige Google Chrome si está instalado; de lo contrario, el primer navegador compatible que encuentre. Si el navegador elegido explícitamente no está instalado, se informa de un error en lugar de sustituirlo por otro.",
	},
	"dev.perfSampling": {
		label: "Muestreo de CPU en segundo plano",
		description:
			"Mientras el agente está en ejecución, recoge perfiles de CPU de todos los hilos durante 5–20 segundos a intervalos aleatorios. Un proceso en segundo plano agrupa los puntos de mayor uso de CPU y los bloqueos del bucle de eventos en perf/perf.db, dentro del directorio del agente.",
	},
};
