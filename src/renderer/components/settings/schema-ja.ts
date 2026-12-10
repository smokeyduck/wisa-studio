export const JA_GROUP_TITLES: Record<string, string> = {
	Prompt: "プロンプト",
	"Startup & Updates": "起動と更新",
	Git: "Git",
	Theme: "テーマ",
	Composer: "入力エリア",
	"Status Line": "ステータス行",
	Images: "画像",
	Display: "表示",
	Input: "入力",
	"Magic Keywords": "マジックキーワード",
	Notifications: "通知",
	Power: "電源",
	Prewalk: "Prewalk",
	Services: "サービス",
	Vision: "画像認識",
	Thinking: "推論",
	Sampling: "サンプリング",
	"Retry & Fallback": "再試行とフォールバック",
	Fireworks: "Fireworks",
	"Tiny Model": "小型モデル",
	Agent: "エージェント",
	Protocol: "プロトコル",
	Timeouts: "タイムアウト",
	Privacy: "プライバシー",
	Advisor: "アドバイザー",
	General: "一般",
	Chat: "チャット",
	Compaction: "コンテキスト圧縮",
	Experimental: "試験的機能",
	Sharpshooter: "Sharpshooter",
	"Auto-Learn": "自動学習",
	Mnemopi: "Mnemopi",
	Hindsight: "Hindsight",
	"Rules (TTSR)": "ルール（TTSR）",
	Editing: "編集",
	"Output Limits": "出力制限",
	Reading: "読み取り",
	"Read Summaries": "読み取り時の要約",
	Approvals: "承認",
	"Available Tools": "利用可能なツール",
	Todos: "タスク",
	"Grep & Browser": "Grepとブラウザー",
	Computer: "コンピューター",
	Execution: "実行",
	GitHub: "GitHub",
	"Discovery & MCP": "検出とMCP",
	"Binary Ninja": "Binary Ninja",
	Developer: "開発者",
	LSP: "LSP",
	Bash: "Bash",
	"Eval & Runtimes": "評価とランタイム",
	Isolation: "分離",
	Subagents: "サブエージェント",
	Modes: "モード",
	Skills: "スキル",
	"Commands & Skills": "コマンドとスキル",
	Extensions: "拡張機能",
	"IDA Pro": "IDA Pro",
	Speech: "音声",
	Collab: "共同作業",
	Stream: "ストリーミング",
	"Power (macOS)": "電源（macOS）",
	Disassembler: "逆アセンブラー",
	Find: "検索",
	Ghidra: "Ghidra",
};

export const JA_SETTINGS: Record<string, { label?: string; description?: string }> = {
	"auth.broker.url": {
		label: "認証ブローカーのURL",
	},
	"auth.broker.token": {
		label: "認証ブローカーのトークン",
	},
	"auth.accountPolicies": {
		label: "アカウントポリシー",
	},
	enabledModels: {
		label: "有効なモデル",
	},
	enabledProviders: {
		label: "有効なプロバイダー",
	},
	disabledProviders: {
		label: "無効なプロバイダー",
	},
	modelRoleStorage: {
		label: "モデルの役割の保存先",
		description: "モデル選択画面での役割の割り当てを保存する場所",
	},
	modelRoles: {
		label: "モデルの役割",
	},
	modelPresets: {
		label: "モデルのプリセット",
	},
	modelTags: {
		label: "モデルのタグ",
	},
	modelProviderOrder: {
		label: "モデルプロバイダーの優先順",
	},
	cycleOrder: {
		label: "モデルの切り替え順",
	},
	setupVersion: {
		label: "セットアップのバージョン",
	},
	autoResume: {
		label: "自動再開",
		description: "現在のフォルダーで直近のセッションを自動的に再開します",
	},
	"git.enabled": {
		label: "Git連携を有効化",
		description: "TUIにGitブランチ、ステータス、PR情報を表示し、リポジトリのメタデータを追跡します。",
	},
	"theme.dark": {
		label: "ダークテーマ",
		description: "背景が暗いターミナル用のテーマ",
	},
	"theme.light": {
		label: "ライトテーマ",
		description: "背景が明るいターミナル用のテーマ",
	},
	symbolPreset: {
		label: "記号セット",
		description: "アイコンや記号に使うグリフセット（Unicode、Nerd Font、ASCII）",
	},
	colorBlindMode: {
		label: "色覚サポートモード",
		description: "差分の追加部分に緑ではなく青を使用します",
	},
	"composer.providerIcon": {
		label: "プロバイダーのアイコン",
		description: "ネイティブの入力バーで、モデル名の前にプロバイダーのアイコンを表示します。",
	},
	"composer.shape": {
		label: "入力欄の形状",
		description: "入力欄とステータスバーの外観",
	},
	"composer.tokenRate": {
		label: "トークン生成速度",
		description:
			"現在のトークン生成速度（トークン/秒）を、実行行のセッション名の横、または入力欄のルートバーの推論レベル直後に表示します。最後の値はターン間で保持されます。ストリーミングの変化から推定し、各メッセージの完了後にプロバイダーが課金する出力トークン数で補正します。",
	},
	"statusLine.preset": {
		label: "ステータスバーのプリセット",
		description: "ステータスバーの定義済み設定",
	},
	"statusLine.separator": {
		label: "ステータスバーの区切り",
		description: "セグメント間の区切りのスタイル",
	},
	"statusLine.contextLine": {
		label: "コンテキスト表示ライン",
		description: "左右のセグメントをつなぐ線でコンテキスト使用量を表示する方法（枠付き入力欄のみ）",
	},
	"statusLine.sessionAccent": {
		label: "セッションのアクセントカラー",
		description: "セッション名の色を入力欄の枠とステータスバーの空白部分に使用します",
	},
	"statusLine.transparent": {
		label: "透明なステータスバー",
		description:
			"テーマの`statusLineBg`ではなく、ターミナルのデフォルト背景をステータスバーに使用します。末尾のPowerline要素は、ターミナル背景への切り替えにコントラストのある背景が必要なため非表示になります。",
	},
	"statusLine.compactThinkingLevel": {
		label: "コンパクトな推論レベル表示",
		description:
			"推論レベルを個別の接尾辞` - <level>`ではなく、モデル名の横のアイコンで表示します。Ternの入力欄では、個別のラベルではなくモデルラベル上のアイコンで表示します（アイコンを押すとレベルが切り替わります）。",
	},
	"statusLine.showHookStatus": {
		label: "フックのステータスを表示",
		description: "ステータスバーの下にフックのステータスメッセージを表示します",
	},
	"statusLine.leftSegments": {
		label: "ステータス行の左側項目",
	},
	"statusLine.rightSegments": {
		label: "ステータス行の右側項目",
	},
	"statusLine.segmentOptions": {
		label: "ステータス行の項目設定",
	},
	"terminal.showImages": {
		label: "インライン画像を表示",
		description: "ターミナル内に画像を直接表示します",
	},
	"images.noAutoResize": {
		label: "画像の元のサイズを維持",
		description:
			"添付画像と @file の画像を 1568 px 以下に縮小しません。大きな画像はプロバイダーに拒否される場合があります。before_agent_start とカスタムメッセージの画像には引き続き上限が適用されます。コンテキストフックの画像は縮小せず、対応していない WebP は元のサイズで再エンコードします。",
	},
	"images.blockImages": {
		label: "画像をブロック",
		description: "LLMプロバイダーに画像を送信しません",
	},
	"tui.maxInlineImageColumns": {
		label: "インライン画像の最大列数",
	},
	"tui.maxInlineImageRows": {
		label: "インライン画像の最大行数",
	},
	"tui.maxInlineImages": {
		label: "インライン画像の最大数",
	},
	"tui.resizeScrollback": {
		label: "スクロールバックの更新",
		description: "ターミナルのサイズ変更後にスクロールバック内の履歴行を更新する方法",
	},
	"terminal.showProgress": {
		label: "ターミナルの進捗インジケーター",
		description:
			"エージェントの作業中やコンテキストの保守中に、OSC 9;4の不確定進捗インジケーターを送信します（Ternでは常に有効）",
	},
	"terminal.programStatus": {
		label: "プログラムのステータス（OSC 7501）",
		description:
			"OSC 7501でエージェントの状態（作業中、ユーザー待ち、完了、エラー終了）を送信します。ターミナルのタブインジケーターやエージェントへの受信メッセージに使用されます",
	},
	"tui.codeFrame": {
		label: "コードブロックを囲む",
		description: "ターミナルでコードブロックを Markdown のフェンスではなく区切り線で表示します。",
	},
	"tui.textSizing": {
		label: "大きな見出し（Kitty）",
		description:
			"KittyのOSC 66テキストサイズ変更プロトコルを使い、MarkdownのH1見出しを2倍で表示します。Kittyターミナルでのみ動作し、それ以外では無視されます。デフォルトはオフです。",
	},
	"tui.renderMermaid": {
		label: "Mermaid図を表示",
		description: "MermaidコードブロックをASCII図に変換します",
	},
	"tui.renderSvg": {
		label: "SVG画像を表示",
		description:
			"エージェントに図やグラフをSVG形式で作成するよう促し、グラフィックス対応ターミナルで画像として表示します",
	},
	"tui.autoGraph": {
		label: "表から自動でグラフを作成",
		description:
			"エージェントの回答内の数値表の下に、テーマカラーでグラフを描画します（グラフィックス対応ターミナルのみ）",
	},
	"tui.reactions": {
		label: "エージェントのリアクション",
		description: "エージェントが自身の吹き出し内の絵文字でメッセージに反応できるようにします",
	},
	"tui.codexResetFireworks": {
		label: "Codexリセット時の花火",
		description:
			"予定外のCodex週間使用量リセットや新たな累積リセットを、画面上部3分の1の花火で知らせます。花火は⎋を押すまで表示されます",
	},
	"tui.titleState": {
		label: "ターミナルタイトルの作業状態",
		description:
			"ターミナルタイトルの区切りにエージェントの状態を表示します。作業中はアニメーション（WSLでは固定の':'）、ユーザーの番は'>'、エージェントがユーザー待ちのときは'!'を表示します",
	},
	"tui.titleSpinner": {
		label: "ターミナルタイトルのスピナー",
		description:
			"ターミナルタイトルの作業中インジケーターに使う文字セット：点字アニメーション、満ちる月、単純な点の輪、ASCII文字の線",
	},
	"tui.hyperlinks": {
		label: "ターミナルのハイパーリンク",
		description:
			"パスとURLをOSC 8ハイパーリンクにして、ターミナル内でクリックして開けるようにします（auto：対応を自動検出、off：使用しない、always：常に使用）",
	},
	"tui.mouse": {
		label: "クリックでフォーカス",
		description:
			"メインセッションでマウスクリックを取得し、実行中のサブエージェントカードやHUD行をクリックでフォーカスし、ホバー時に対象を強調表示します。有効時は⇧+ドラッグでテキストを選択し、⇧+ホイールでスクロールします",
	},
	"tui.tight": {
		label: "コンパクトなレイアウト",
		description: "ターミナル出力の左右にある1文字分の余白を削除します",
	},
	"display.shimmer": {
		label: "きらめき効果",
		description: "作業中や読み込み中のメッセージに使うアニメーションのスタイル",
	},
	"display.pinnedAgents": {
		label: "サブエージェントカード",
		description:
			"会話内でサブエージェントが開始した位置に、終了後もカードを表示します。オフ：非表示、コンパクト：簡潔な情報を表示、詳細：進捗も表示。",
	},
	"display.subagentLivePreview": {
		label: "サブエージェントのプレビュー",
		description: "固定表示された各サブエージェントの行の下に、現在（または直近）のツール呼び出しを表示します",
	},
	"display.smoothStreaming": {
		label: "滑らかなストリーミング",
		description: "データ断片が届き次第、アシスタントのテキストとツール入力のストリームを滑らかに表示します",
	},
	"display.hideToolActivity": {
		label: "ツールの動作を非表示",
		description: "モデルが開始したツール呼び出しとその結果を履歴に表示しません",
	},
	"display.showTokenUsage": {
		label: "トークン使用量を表示",
		description: "アシスタントのメッセージにターンごとのトークン使用量を表示します",
	},
	"display.showTurnTime": {
		label: "ターンの所要時間を表示",
		description:
			"プロンプトから制御を戻すまでの合計時間（ツール呼び出しを含む）を、アシスタントメッセージの使用量行に表示します",
	},
	"display.cacheMissMarker": {
		label: "キャッシュミスマーカー",
		description:
			"リクエストがプロンプトキャッシュにヒットしなかった場合、アシスタントのターンの後に区切りを表示します",
	},
	"display.collapseCompacted": {
		label: "コンテキスト圧縮済みの履歴を折りたたむ",
		description:
			"現在の会話ログで、圧縮前の履歴を要約の区切りの背後に折りたたみます。オフにすると、コンテキスト圧縮ごとの区切りとともに履歴全体を表示します",
	},
	showHardwareCursor: {
		label: "ハードウェアカーソルを表示",
		description: "IMEをサポートするため、ターミナルのカーソルを表示します",
	},
	"tui.imeSafeCursor": {
		label: "IMEに対応したプロンプト配置",
		description: "プロンプトの下枠を独立した行に配置し、macOSのIMEで変換中のテキストが枠を押し出さないようにします",
	},
	steeringMode: {
		label: "指示キューの制御モード",
		description: "エージェントの作業中にキュー内のメッセージを処理する方法",
	},
	followUpMode: {
		label: "フォローアップメッセージのモード",
		description: "ターン終了後にフォローアップメッセージを処理する方法",
	},
	interruptMode: {
		label: "割り込みモード",
		description: "制御メッセージでツール実行を中断するタイミング",
	},
	"tui.vimMode": {
		label: "Vim編集モード",
		description:
			"モードを切り替えてプロンプトを編集します。⎋で挿入モードを終了します。ノーマルモードではhjkl、0、$、^、w、b、e、gg、G、カウント、x/D/C、dd/yy、p、uを使用できます。オペレーターは移動コマンドやテキストオブジェクト（diw、ca(、dap）を受け付けます。v/Vでビジュアル選択を開始し、yでコピー、dで削除します",
	},
	"tui.vimModeDisplay": {
		label: "Vimモードのインジケーター",
		description: "現在のVimモードをステータスバーに表示する方法",
	},
	"tui.vimShowCommand": {
		label: "入力中のVimコマンドを表示",
		description: "モードインジケーターが非表示でも、入力中のコマンドをステータスバーに表示します",
	},
	"tui.vimYankToClipboard": {
		label: "Vimのヤンクをシステムクリップボードにコピー",
		description: 'すべてのヤンク操作でシステムクリップボードにコピーします。オフの場合は、"+yと"*yのみが対象です',
	},
	"tui.vimStartMode": {
		label: "Vimの初期モード",
		description: "起動時、メッセージ送信後、ダイアログのテキスト欄での入力モード",
	},
	"loop.mode": {
		label: "ループモード",
		description: "/loopの各反復の間で、プロンプトを再送信する前に行う動作",
	},
	"loop.conditionTimeoutMs": {
		label: "ループ条件のタイムアウト（ms）",
		description:
			"`/loop --while` / `--until`の条件コマンドを待つ最大時間です。超過するとエラーとしてループを停止します。0にすると無制限に待機します",
	},
	"composer.recallClearedDrafts": {
		label: "削除した下書きを復元",
		description:
			"Ctrl+Cで削除した下書きを、終了するまでローカルの↑/↓履歴に保持します。オフへの変更は、それ以降の削除に適用されます",
	},
	doubleEscapeAction: {
		label: "Escapeを2回押したときの動作",
		description: "空の入力欄で⎋を2回押したときの動作：履歴の巻き戻し選択、セッションツリーを開く、何もしない",
	},
	"input.bareExitOnEmptySession": {
		label: "空のセッションでの終了コマンド",
		description:
			"最初のメッセージの前に`exit`、`quit`、`q`のみを送信すると（大文字・小文字を区別しません）、モデルを呼び出さずに終了します",
	},
	"input.bareSlashCommands": {
		label: "スラッシュなしのコマンド",
		description:
			"先頭の`/`なしでコマンド名（例：`model`、`compact`）を送信すると、対応するコマンドを実行します。セッションにすでにメッセージがある場合は、Enterを2回押して確定します",
	},
	treeFilterMode: {
		label: "セッションツリーのフィルター",
		description: "セッションツリーを開いたときのデフォルトのフィルターモード",
	},
	autocompleteMaxVisible: {
		label: "自動補完の表示件数",
		description: "自動補完リストに表示する最大件数（3～20）",
	},
	"spelling.typoDetection": {
		label: "スペルミス検出（macOS）",
		description: "有効なmacOS辞書を使って、プロンプト内のスペルミスをマークします",
	},
	"spelling.autocomplete": {
		label: "単語の自動補完",
		description: "インラインで単語の補完候補を表示します。⇥ でスペース付き、→ でスペースなしで挿入します",
	},
	"composer.predictions": {
		label: "入力欄の予測",
		description:
			"ターン終了後、使用中のモデルに次のメッセージを予測させ、空の入力欄に薄い文字で表示します。⇥ または → で送信せずに挿入します。追加料金：各ターンの完了後、会話全体を対象とした有料リクエストを追加で送信します（/stats に計上）",
	},
	"spelling.autocorrect": {
		label: "自動修正（macOS）",
		description: "単語の入力完了後、信頼度の高い macOS のスペル修正を適用します",
	},
	emojiAutocomplete: {
		label: "絵文字の自動補完",
		description: "`:name:` 形式のショートコードで絵文字を提案し、`:D` や `:-)` などのテキスト顔文字を変換します",
	},
	"paste.largeMenuThreshold": {
		label: "大量貼り付けメニュー",
		description:
			"貼り付け内容がこの行数に達すると、コードブロック化、XML タグでの囲み、ファイル保存のメニューを表示します。0 でメニューを無効にします（大量の貼り付けは引き続き [Paste] 表示に折りたたまれます）。",
	},
	"startup.quiet": {
		label: "サイレント起動",
		description: "ウェルカム画面と起動時の通知をスキップします",
	},
	"startup.showSplash": {
		label: "起動時にスプラッシュ画面を表示",
		description:
			"セットアップを再実行しない通常の対話型起動時に、完全なアニメーション付きスプラッシュ画面を表示します。サイレント起動時は表示しません。",
	},
	"startup.setupWizard": {
		label: "セットアップウィザード",
		description: "セットアップのバージョンごとに、新しい初期設定手順を一度だけ表示します",
	},
	"startup.checkUpdate": {
		label: "更新の確認",
		description: "起動時に omp の更新を確認します",
	},
	"update.channel": {
		label: "更新チャンネル",
		description: "omp update コマンドと起動時の更新確認で使用する更新チャンネル",
	},
	"marketplace.autoUpdate": {
		label: "Marketplace の自動更新",
		description: "起動時にエージェントパックの更新を確認します",
	},
	"startup.changelogMode": {
		label: "起動時の変更履歴",
		description: "起動時に更新情報を簡潔に表示するか、すべて表示するか、非表示にするかを選択します",
	},
	"magicKeywords.enabled": {
		label: "マジックキーワード",
		description: "特別なキーワード ultrathink、orchestrate、workflowz、jevify による非表示メッセージを有効にします",
	},
	"magicKeywords.ultrathink": {
		label: "Ultrathink キーワード",
		description:
			"特別なキーワード ultrathink で、自動推論レベルを最大に設定し、非表示メッセージを追加できるようにします",
	},
	"magicKeywords.orchestrate": {
		label: "Orchestrate キーワード",
		description:
			"特別なキーワード orchestrate で、複数のエージェントの連携に関する非表示メッセージを追加できるようにします",
	},
	"magicKeywords.workflow": {
		label: "Workflow キーワード",
		description: "特別なキーワード workflowz で、評価ワークフローに関する非表示メッセージを追加できるようにします",
	},
	"magicKeywords.jevify": {
		label: "Jevify キーワード",
		description: "特別なキーワード jevify で、評価器による一括分類に関する非表示メッセージを追加できるようにします",
	},
	"completion.notify": {
		label: "完了通知",
		description: "エージェントがターンを終了したときに通知します",
	},
	"error.notify": {
		label: "エラー通知",
		description: "エージェントがエラーで停止したときに通知します",
	},
	"ask.timeout": {
		label: "承認リクエストのタイムアウト",
		description:
			"指定秒数後に推奨オプションを自動選択します（0 で無効）。cfg:// の承認リクエストの待機時間も制限しますが、応答がない場合は自動選択せず、その項目を拒否します",
	},
	"ask.notify": {
		label: "リクエスト通知",
		description: "ask ツールが入力待ちになったときに通知します",
	},
	"recap.enabled": {
		label: "アイドル後の要約",
		description: "ターミナルがアイドル状態になった後、LLM で現在の状態を短く要約します",
	},
	"recap.idleSeconds": {
		label: "要約までの待機時間",
		description: "要約を表示するまでアイドル状態で待機する秒数",
	},
	"power.sleepPrevention": {
		label: "スリープを防止",
		description:
			"アクティブなセッション中にシステムがスリープするのを防ぎます。各レベルは累積的で、それ以前のすべてのレベルのオプションを含みます。",
	},
	"prewalk.enabled": {
		label: "Prewalk を有効化",
		description:
			"使用中のモデルで作業を開始し、計画を促すメッセージによってタスクリストが表示された後、最初の編集または書き込み時に高速で低コストのモデル（デフォルトはロール 'smol'）に切り替えます。高性能モデルが計画を立て、タスクを確定し、実装を開始してから引き継ぎます。--prewalk / --no-prewalk フラグでセッションごとに上書きできます。",
	},
	"prewalk.auto": {
		label: "自動 Prewalk",
		description:
			"ロール 'judge' が選択する組み込み判定器を使い、ユーザーの新しいメインタスクに最初から複雑な推論が必要かを確認します。組み込み判定器が必要で、利用できない場合は分類しません。「Prewalk を有効化」の設定には依存しません。",
	},
	"prewalk.autoTarget": {
		label: "自動 Prewalk の切り替え先モデル",
		description:
			"自動 Prewalk が最初の編集または書き込み時に作業を引き継ぐモデルまたはロール（デフォルトは '@smol'）。",
	},
	"providers.maxInFlightRequests": {
		label: "最大同時リクエスト数",
		description:
			'プロバイダー ID（例："openai"、"anthropic"）ごとの LLM リクエストの最大同時実行数。同じ設定ルートを持つローカル OMP プロセス間で共有されます。未指定のプロバイダーは無制限です。',
	},
	"images.describeForTextModels": {
		label: "テキストモデル向けに画像を説明",
		description:
			"視覚非対応のモデルに画像が添付された場合、画像を無視せず local:// に保存し、視覚対応モデルによる説明を追加します",
	},
	defaultThinkingLevel: {
		label: "推論レベル",
		description: "推論対応モデルの推論の深さ",
	},
	hideThinkingBlock: {
		label: "推論ブロックを非表示",
		description: "アシスタントの回答内の推論ブロックを非表示にします",
	},
	expandThinkingBlocks: {
		label: "推論ブロックを展開",
		description: "完了した推論ブロックを展開したままにし、ターン終了時に折りたたみません",
	},
	proseOnlyThinking: {
		label: "推論を文章のみにする",
		description: "推論の要約からコードブロックを除き、省略記号に置き換えます",
	},
	omitThinking: {
		label: "推論の要約を省略",
		description: "上流のプロバイダーに、回答から推論の要約を完全に除外するよう要求します（対応している場合）",
	},
	externalThinking: {
		label: "外部推論",
		description:
			"ユーザーには表示されない非公開の下書きです。対応している場合、GPT、Claude、Gemini の推論を無効にします",
	},
	"model.loopGuard.enabled": {
		label: "ループ防止",
		description: "モデルの推論ストリームとテキスト内のループを自動検出します",
	},
	"model.loopGuard.checkAssistantContent": {
		label: "テキストの繰り返しを確認",
		description: "ループ防止機能で、推論ログに加えてアシスタントのテキストメッセージも確認します",
	},
	"model.loopGuard.toolCallReminder": {
		label: "ループ時にツール呼び出しを促す",
		description:
			"Gemini がツールを呼び出さずに計画の見出しを何度も続けて出力した場合、推論を切り上げ、ツール呼び出しを促して同じリクエストを続けます（ループ防止が必要）。",
	},
	"model.toolCallLoopGuard.enabled": {
		label: "ツール呼び出しのループ防止",
		description: "ターンをまたいで同一のツール呼び出しが連続する場合に検出し、軌道修正の指示を追加します",
	},
	"model.toolCallLoopGuard.threshold": {
		label: "ツール呼び出しループのしきい値",
		description: "軌道修正の指示を追加するまでに必要な、同じツールの連続呼び出し回数",
	},
	"model.toolCallLoopGuard.exemptTools": {
		label: "ツール呼び出しループ防止の除外対象",
		description: "連続して呼び出してもターン間のループ防止が作動しないツール名",
	},
	inlineToolDescriptors: {
		label: "ツールの説明を埋め込む",
		description:
			"ツールの完全な説明をシステムプロンプトに追加し、プロバイダーのツールスキーマから最上位とネストされた説明を削除して、説明を一度だけ送信します。自動モードでは Gemini モデルで有効になり、その他のモデルでは無効になります",
	},
	includeModelInPrompt: {
		label: "プロンプトにモデルを含める",
		description:
			"使用中のモデル ID をシステムプロンプトに追加し、エージェントが実行中のモデルを認識できるようにします",
	},
	includeWorkspaceTree: {
		label: "ワークスペースのツリーを含める",
		description:
			"ワークスペースのディレクトリツリーをシステムプロンプトに追加します。注意：ファイルが変更されると、セッション間のプロンプトキャッシュが無効になる場合があります。",
	},
	skillful: {
		label: "プロンプトにスキルを一覧表示",
		description:
			"利用可能なスキルをシステムプロンプトに一覧表示します。無効にするとコンテキストを節約できます。/skillful コマンドでセッションごとに変更できます",
	},
	personality: {
		label: "コミュニケーションスタイル",
		description: "システムプロンプトのパーソナリティブロックに追加するコミュニケーションスタイル",
	},
	temperature: {
		label: "温度",
		description: "サンプリング温度（0 = 決定的、1 = 創造的、-1 = プロバイダーのデフォルト値）",
	},
	topP: {
		label: "累積確率しきい値（Top P）",
		description: "核サンプリングのしきい値（0–1、-1 = プロバイダーのデフォルト値）",
	},
	topK: {
		label: "候補トークン数（Top K）",
		description: "確率の高い上位 K 個のトークンから選択します（-1 = プロバイダーのデフォルト値）",
	},
	minP: {
		label: "最小確率しきい値（Min P）",
		description: "最小確率のしきい値（0–1、-1 = プロバイダーのデフォルト値）",
	},
	presencePenalty: {
		label: "存在ペナルティ",
		description: "すでに存在するトークンを再び追加する際のペナルティ（-1 = プロバイダーのデフォルト値）",
	},
	repetitionPenalty: {
		label: "繰り返しペナルティ",
		description: "繰り返されるトークンへのペナルティ（-1 = プロバイダーのデフォルト値）",
	},
	textVerbosity: {
		label: "回答の詳細度",
		description: "OpenAI Responses と Codex の回答の詳細度（low、medium、high）",
	},
	"tier.openai": {
		label: "サービス階層：OpenAI",
		description:
			"OpenAI / OpenAI-Codex のリクエスト、および OpenRouter 経由の OpenAI 系モデルの処理階層（none = 送信しない）。`service_tier` として送信されます。",
	},
	"tier.anthropic": {
		label: "サービス階層：Anthropic",
		description:
			'Claude リクエストの処理階層。`priority` は、対応する Anthropic 直接接続モデルで高速モード（`speed: "fast"`）を有効にします。Bedrock/Vertex 上および OpenRouter 経由の Claude では無視されます。',
	},
	"tier.google": {
		label: "サービス階層：Google",
		description:
			"Gemini（Google AI Studio + Vertex）のリクエスト、および OpenRouter 経由の Google 系モデルの処理階層（none = 送信しない）。最上位フィールド `serviceTier` で送信されます。",
	},
	"tier.subagent": {
		label: "サービス階層：サブエージェント",
		description:
			"タスクおよび評価用サブエージェントのサービス階層。Inherit = メインエージェントのモデル系統ごとの現在の階層を使用します（/fast に従う）。選択した値はサブエージェントのモデル系統に適用されます。",
	},
	"tier.advisor": {
		label: "サービス階層：アドバイザー",
		description:
			"アドバイザーモデルのサービス階層。None = 標準処理、Inherit = メインエージェントのモデル系統ごとの現在の階層。選択した値はアドバイザーのモデル系統に適用されます。",
	},
	"retry.enabled": {
		label: "再試行を有効化",
	},
	"retry.maxRetries": {
		label: "再試行回数",
		description: "API エラー時の最大再試行回数",
	},
	"retry.baseDelayMs": {
		label: "再試行の基本待機時間（ミリ秒）",
	},
	"retry.maxDelayMs": {
		label: "再試行の最大待機時間",
		description:
			"再試行間の最大待機時間（ミリ秒）。プロバイダーがこれより長い待機を要求し、認証情報やモデルの切り替えにも失敗した場合、リクエストは直ちに失敗します（例：Anthropic の3時間のレート制限）。0 にすると上限を解除し、プロバイダーの利用枠リセット後にセッションを自動再開できます。",
	},
	"retry.waitForUsageReset": {
		label: "利用枠のリセットを待つ",
		description:
			"プロバイダーが利用枠の消尽とリセット時刻（例：5時間枠または週次枠）を通知した場合、retry.maxDelayMs 到達時に即座に失敗させず、リセットまで待機します。（⎋）で中断できますが、待機によりサブエージェントも遅延するため、無人実行では無効にすることを推奨します。",
	},
	"retry.modelFallback": {
		label: "再試行時のモデル切り替え",
		description:
			"プロバイダーのエラーからの復旧時に、retry.fallbackChains 内のモデルへの切り替えを許可します。コンテキストの自動昇格とは独立しています",
	},
	"retry.fallbackOn": {
		label: "フォールバックモデルへの切り替え条件",
		description: "どのリクエスト失敗時に、設定済みのフォールバックモデルへの切り替えを許可するかを指定します",
	},
	"retry.usageAwareFallback": {
		label: "使用量に応じた切り替え",
		description:
			"ハード上限に達する前に、コーディング向けサブスクリプションの信頼できる利用枠データに基づき、同じプロバイダーのアカウントを優先し、次に設定済みのフォールバックモデルを選択します。ユーザーが設定した通常の API キーは対象外です。",
	},
	"retry.usageReservePct": {
		label: "使用枠の予備率",
		description:
			"コーディング用サブスクリプションのモデルでは、残りの使用枠がこの割合を下回ると上限に近いとみなします。データが不明確または一致しない場合は、メインモデルを引き続き使用します。",
	},
	"retry.usageReservePolicy": {
		label: "予備枠ポリシー",
		description: "同じプロバイダーのすべてのアカウントで、残りの使用枠が設定した予備枠を下回った場合の動作。",
	},
	"retry.fallbackChains": {
		label: "再試行時のフォールバックモデルチェーン",
		description:
			'モデルの役割、モデルセレクター（"provider/model-id"）、またはプロバイダーのワイルドカード（"provider/*"）を、順序付きのフォールバックセレクターに対応付けるJSONオブジェクト。例：{"default":["openai/gpt-4o-mini"],"google-antigravity/*":["google/*","google-vertex/*"]}。モデル単位のキーは、役割に関係なく、そのモデルまたはプロバイダーが使用中なら常に適用されます。"provider/*" の項目は、失敗したモデルのIDを維持してプロバイダーを切り替えます。IDプレフィックス付きワイルドカード（"openrouter/google/*"）は、失敗したモデルのプレフィックスなしIDにプレフィックスを付け直します（google-antigravity/gemini-x -> openrouter/google/gemini-x）。キーとして使う場合は、そのプロバイダーの該当プレフィックス配下のIDだけに一致します。フォールバック項目には推論レベルの明示的なサフィックス（"provider/model:low"、":high"、":max"、":off"）を付けられます。サフィックスなしの項目は失敗したターンの推論レベルを継承し、"provider/*" の項目は常に継承します。',
	},
	"retry.fallbackRevertPolicy": {
		label: "フォールバックからの復帰ルール",
		description: "フォールバックモデルに切り替えた後、メインモデルに戻すタイミング",
	},
	"providers.anthropic.serverSideFallback": {
		label: "Anthropicのサーバー側フォールバック（Fable 5）",
		description:
			"Anthropicの安全性分類器がClaude Fable 5 / Mythos 5へのリクエストをブロックした場合、サーバー側でClaude Opus 5を使って再試行します（Anthropicベータ版 `server-side-fallback-2026-06-01`）。この機能は任意で有効にするもので、オフのままなら、すべてのリクエストの動作は変わりません。",
	},
	"providers.anthropic.slowMode": {
		label: "Anthropicの低速モード",
	},
	"providers.ollama-cloud.maxConcurrency": {
		label: "Ollama Cloudの最大同時実行数",
		description:
			"プロセスごとのOllama Cloudサブエージェントの最大同時実行数。0にすると、このプロバイダーの制限を解除します",
	},
	"providers.webSearchTimeoutSeconds": {
		label: "ウェブ検索のタイムアウト",
		description:
			"web_searchが次のフォールバックモデルに切り替わるまでの、各プロバイダーの検索トランスポート層のハードタイムアウト（秒、最大300）",
	},
	"providers.antigravityEndpoint": {
		label: "Antigravityのエンドポイントモード",
		description:
			"google-antigravityプロバイダーの各エンドポイント（チャット、検索、画像、検出）へのリクエストのルーティング方式",
	},
	"providers.openaiExternalWebAccess": {
		label: "OpenAI のライブウェブ検索",
		description:
			"OpenAI API のウェブ検索がライブページを取得できるようにします。無効にすると OpenAI のキャッシュ済みインデックスのみを検索し、医療モデルは臨床インデックスのみを検索します。",
	},
	"providers.fireworksTier": {
		label: "Fireworksのティア",
		description:
			'Fireworksリクエストの処理経路。優先では `service_tier: "priority"` を送信し、料金が高くなる代わりにピーク時の信頼性を高めます。標準ではこのフィールドを省略します。Fastモデル（`-fast`）は専用の処理経路を使うため、この設定を無視します。',
	},
	"providers.tinyModelDevice": {
		label: "小型モデルのデバイス",
		description:
			"ローカルの小型モデル（タイトルとメモリ）用の推論バックエンド。ONNX実行プロバイダー、またはMLXの重みを読み込んでApple silicon上でmlx-lm経由で実行する `mlx` を指定します。デフォルトではCPU上のONNXのみを使用します。環境変数PI_TINY_DEVICEがこの設定を上書きします。",
	},
	"providers.tinyModelDtype": {
		label: "小型モデルの精度",
		description:
			"ローカルの小型モデルのONNX量子化と精度。デフォルトではモデルに組み込まれたデータ型（q4）を使用します。精度を下げると高速になり、上げると正確性が向上します。MLXバックエンドはこのパラメーターを無視します（リポジトリはすでに4ビットに量子化されています）。環境変数PI_TINY_DTYPEがこの設定を上書きします。",
	},
	"providers.autoThinkingMaxEffort": {
		label: "自動推論の最大レベル",
		description:
			"`auto` 分類器が選べる最大レベル。`xhigh` の場合、分類器は最大の1段階下までにとどまり、明示的な `ultrathink` のみが `max` に到達します。`max` にすると、分類器がそのターンを例外的と判断した場合、対応モデルで最大レベルを選択できます。",
	},
	"features.unexpectedStopDetection": {
		label: "予期しない終了",
		description:
			"アシスタントが表示メッセージなしで終了した場合、自動的に復旧します。スマートモードでは、小型モデルでテキストのみの終了も分類します。",
	},
	"providers.kimiApiFormat": {
		label: "Kimi API形式",
		description: "Kimi CodeプロバイダーのAPI形式（autoは現在のモデルメタデータに従います）",
	},
	"providers.openaiWebsockets": {
		label: "OpenAIのWebSocket接続",
		description: "OpenAI CodexモデルのWebSocketポリシー（autoはモデルの設定を使用、onは強制的に有効化、offは無効化）",
	},
	"providers.openaiLiveSteering": {
		label: "OpenAI応答のリアルタイム制御",
		description:
			"GPT-6が応答をストリーミング生成している間に入力されたメッセージを、次のツール呼び出しまで待たずにCodex WebSocket経由で現在の応答に渡します",
	},
	"providers.muse-code.storeResponses": {
		label: "Muse Codeの応答保存",
		description:
			"Muse Codeの結果をMetaのサーバーに保存し、接続が切れた後も最初からやり直さずに実行を復旧できるようにします。プロンプトと実行結果はMeta側に保存されます。",
	},
	"providers.cacheRetention": {
		label: "プロンプトキャッシュの保持期間",
		description: "対応プロバイダー（Anthropic、Bedrock、OpenRouter、OpenAI）に渡すプロンプトキャッシュの保持期間",
	},
	"providers.cacheWarming": {
		label: "キャッシュのウォームアップ",
		description:
			"最後のリクエストのプロンプトキャッシュを、有効期限の直前に延長します（Anthropicはmax_tokens 0でウォームアップし、ほかのプロバイダーは1トークンで再実行します）",
	},
	"providers.streamFirstEventTimeoutSeconds": {
		label: "ストリームの最初のイベントのタイムアウト",
		description:
			"モデルのストリームの最初のイベントを待つ秒数。-1はプロバイダーまたは環境のデフォルト値を使用し、0はタイムアウト監視を無効にします",
	},
	"providers.streamIdleTimeoutSeconds": {
		label: "ストリームのアイドルタイムアウト",
		description:
			"モデルのストリームでイベント間の無通信を許容する秒数。-1はプロバイダーまたは環境のデフォルト値を使用し、0はタイムアウト監視を無効にします",
	},
	"providers.openrouterVariant": {
		label: "OpenRouterのルーティング",
		description:
			"OpenRouterのモデルIDに追加するデフォルトのルーティングバリアントのサフィックス（セレクターでバリアントが指定済みの場合は使用しません）",
	},
	"live.voice": {
		label: "ライブ音声",
		description: "Codexベースのリアルタイム音声通話セッションで使う音声",
	},
	"tts.localVoice": {
		label: "ローカルTTSの音声",
		description: "ローカルTTSエンジンのKokoro音声（米国英語／英国英語、女性／男性）",
	},
	"tts.localSpeed": {
		label: "ローカルTTSの速度",
		description: "ローカルTTSエンジンの読み上げ速度（ttsツール、omp say）。1 = 通常。0.5–2.5の範囲に制限されます",
	},
	"speech.enabled": {
		label: "応答を読み上げる",
		description: "音声入力で送信したメッセージへの応答を、このデバイスで読み上げます。",
	},
	"speech.mode": {
		label: "読み上げモード",
		description:
			"すべて：アシスタントのメッセージとツールの結果。アシスタント：アシスタントのメッセージのみ。ターン終了時：アシスタントの最後のメッセージのみ。",
	},
	"speech.enhanced": {
		label: "読み上げ用にテキストを改善",
		description:
			"音声合成の前にtiny/smolモデルでアシスタントの応答を自然な話し言葉に変換します（コードの説明、リンクとMarkdownの削除）。失敗した場合は、機械的なクリーンアップを行います。",
	},
	"speech.voice": {
		label: "英語の読み上げ音声",
		description: "ローカルのPhonon音声。英語専用",
	},
	"speech.speed": {
		label: "英語の読み上げ速度",
		description: "Phonon音声の再生速度：1 = 通常（0.8–1.3）。",
	},
	"providers.fetch": {
		label: "取得プロバイダー",
		description: "取得ツールとURL読み取りツールで使用する読み取りハンドラーの優先順位",
	},
	"codexResets.autoRedeem": {
		label: "保存済みCodexリセットを自動使用",
		description:
			"保存済みのCodex使用枠リセットを自動使用します。実行が停止し、ほかのアカウントで続行できない場合に、5時間枠または週間枠を使い切ってロックされたアカウントを復旧し、期限切れ間近のリセットも使用します。unsetは初回使用前に承認を求めます（確認画面がない場合は、5分以内に期限切れになるリセットのみを使用）。yesは確認なしで使用し、noは両方のチェックを無効にします。",
	},
	"codexResets.minBlockedMinutes": {
		label: "Codex自動リセットの最小ロック時間",
		description:
			"自然にロックが解除されるまで（使い切った5時間枠と週間枠のうち、最も遅いリセット時刻まで）、指定した分数以上残っている場合のみ、リセットを自動使用します。短い待ち時間のために貴重なリセットを消費しないようにします。5時間だけのロックを対象外にするには、値を大きくしてください（例：360）。",
	},
	"codexResets.keepCredits": {
		label: "Codex自動リセットの保持数",
		description:
			"保存済みリセットの残数が指定数を下回る場合、自動使用しません（0 = 最後の1回も自動使用可能）。期限切れ間近のリセットは対象外です。保持しても意味がないためです。",
	},
	"codexResets.salvageHorizonHours": {
		label: "Codexリセットの期限前使用期間",
		description:
			"自動リセットが有効な場合、いずれかのチャット枠で相応の使用量があれば、保存済みCodexリセットを有効期限の指定時間前から使用します。0は期限前の使用を無効にします。5分以内に期限切れになるリセットは、使用量にかかわらず使用します。",
	},
	"claudeResets.autoRedeem": {
		label: "Claudeリセットを自動使用",
		description:
			"利用可能なClaude CedarまたはJuniperリセットを自動使用します。Cedarは対象の使用枠にのみ使用され、Juniperは単一の5時間ロックのみを解除できます。unsetは初回使用前に承認を求めます（確認画面がない場合は、5分以内に期限切れになるリセットのみを使用）。yesは確認なしで使用し、noはロックからの復旧と期限前の使用を無効にします。",
	},
	"claudeResets.minBlockedMinutes": {
		label: "Claude自動リセットの最小ロック時間",
		description:
			"自然にロックが解除されるまで（使い切った対象枠のうち、最も遅いリセット時刻まで）、指定した分数以上残っている場合のみ、リセットを自動使用します。週間ロックまたはモデル別ロック中は、5時間枠専用のリセットを使用しません。",
	},
	"claudeResets.keepCredits": {
		label: "Claude自動リセットの予備数",
		description:
			"指定した数以上のClaudeリセットを保持します（0は最後の利用可能なリセットの自動使用を許可）。予備数は期限前の使用にも適用されますが、5分以内に期限切れになる利用可能なリセットには適用されません。",
	},
	"claudeResets.salvageHorizonHours": {
		label: "Claudeリセットの期限前使用期間",
		description:
			"自動リセットが有効な場合、対象枠で相応の使用量があれば、サーバーが選んだCedarリセットを有効期限の指定時間前から使用します。0は期限前の使用を無効にします。5分以内に期限切れになる利用可能なCedarまたはJuniperリセットは、使用量と予備数にかかわらず使用します。プロバイダーの制限要件は引き続き適用されます。",
	},
	"provider.appendOnlyContext": {
		label: "追記専用コンテキスト",
		description:
			"システムプロンプトとツール仕様をキャッシュし、メッセージを追記専用ログに保存することで、プロバイダー（DeepSeek、Xiaomi/SGLang、Anthropic）のプレフィックスキャッシュができる限り頻繁に使われるようにします。自動モードは、プレフィックスキャッシュ対応が既知のプロバイダーで有効になります。",
	},
	"thinkingBudgets.minimal": {
		label: "最小の推論予算",
	},
	"thinkingBudgets.low": {
		label: "低い推論予算",
	},
	"thinkingBudgets.medium": {
		label: "中程度の推論予算",
	},
	"thinkingBudgets.high": {
		label: "高い推論予算",
	},
	"thinkingBudgets.xhigh": {
		label: "非常に高い推論予算",
	},
	"thinkingBudgets.max": {
		label: "最大の推論予算",
	},
	"telemetry.otlpExportEnabled": {
		label: "OTLPテレメトリーのエクスポート",
		description:
			"OMPによるOTEL_*エンドポイント経由のトレース、ログ、メトリクスのエクスポートを許可します。変更は次回起動時に有効になります。",
	},
	"advisor.enabled": {
		label: "Advisorを有効にする",
		description: "2つ目のモデルを「advisor」として接続し、各ターンを受動的にチェックしてメモを追加します。",
	},
	"advisor.syncBacklog": {
		label: "Advisorの待機しきい値",
		description:
			"Advisorのキューがしきい値未満になるまでメインエージェントを一時停止します。数値を指定すると待機時間は最大30秒に制限されます。strictは予定済みのすべてのチェックが完了するまで無期限で待機します。オフは追いつくための待機を無効にします。中断、エラー、削除が発生すると待機を解除します。",
	},
	"advisor.immuneTurns": {
		label: "Advisorの保護ターン数",
		description:
			"Advisorのメモまたはブロッキング問題による中断後、指定したメインターン数の間、後続のメモを中断しない補足として送信します。ブロッキング問題にはこの待機期間を適用しません。",
	},
	"advisor.reviewMode": {
		label: "Advisorのチェックモード",
		description:
			"WATCHDOG.ymlリストがない場合のデフォルトのAdvisorチェック頻度。turnはメインターンごとに、agent-endは最終結果が出たときのみチェックします。",
	},
	"advisor.reviewInterval": {
		label: "Advisorのチェック間隔",
		description:
			"WATCHDOG.ymlリストがない場合のデフォルトのAdvisorチェック頻度。メインエージェントの対象となる更新N回ごとにチェックします。1 = 更新ごと。スキップされた更新は、次の予定されたチェック時に送信します。",
	},
	"advisor.maxNotesPerUpdate": {
		label: "更新ごとのAdvisorの最大メモ数",
		description:
			"Advisorプロンプトの更新ごとに受け入れる、ブロッキング問題以外の提案の最大数（1–32。画面には1–5のクイック選択肢があります）。ブロッキング問題は数に含めません。",
	},
	"advisor.evictStaleResults": {
		label: "古いAdvisorの結果を削除",
		description:
			"チェックの前に毎回、過去のチェックのread/grep/glob結果を短いプレースホルダーに置き換えます。最終結果は保持します。",
	},
	"workspace.additionalDirectories": {
		label: "ワークスペースの追加ディレクトリ",
		description:
			"各セッションに追加するワークスペースの追加ルートディレクトリ（マルチルートワークスペース）。/add-dirと/remove-dirコマンドで、再起動せずに管理できます。相対パスはcwdを基準に解決します。絶対パスを推奨します。エージェントにはこれらのルートの存在が通知され、読み取りやgrep/globによる検索が可能になります。",
	},
	"contextFiles.extra": {
		label: "追加のコンテキストファイル",
		description:
			'AGENTS.mdとともに読み込む追加の指示ファイル名。パスではなく、名前のJSONリストを指定してください（例：["AGENTS.local.md"]）。[]で追加読み込みを無効にします。読み込むには新しいセッションを開始してください。',
	},
	"contextPromotion.enabled": {
		label: "コンテキストの自動拡張",
		description:
			"コンテキストが上限を超えた場合、コンテキスト圧縮を行う代わりに、モデルのcontextPromotionTargetへ拡張します。再試行時のフォールバックモデルへの切り替えは、「再試行時のモデルフォールバック」設定で構成します",
	},
	extendedContext: {
		label: "拡張コンテキスト",
		description:
			"対応している場合、より大きなコンテキストウィンドウを使用します。料金が高くなる場合があります。オフの場合は、標準または標準料金のウィンドウを使用します。",
	},
	"chat.systemPrompt": {
		label: "チャットのシステムプロンプト",
		description:
			"個別のプロンプトがないチャット（omp --chat、GUIのチャットタブ）のデフォルトのシステムプロンプト。チャットの組み込みシステムプロンプトを置き換えます。空欄にすると組み込みのプロンプトを使用します",
	},
	"chat.history": {
		label: "チャット履歴",
		description:
			"個別設定がないチャットで、メッセージごとにモデルに送信する内容。会話にはすべてのターンが引き続き表示されます",
	},
	"chat.historyTurns": {
		label: "チャット履歴の深さ",
		description: "個別設定がない継続チャットで、メッセージごとに送信する過去のターン数",
	},
	"compaction.enabled": {
		label: "自動コンテキスト圧縮",
		description: "コンテキストが大きくなりすぎた場合、自動的にコンテキスト圧縮を行います",
	},
	"compaction.experimentalContextManagement": {
		label: "メモ付きコンテキストウィンドウ（試験機能）",
		description: "コンテキストウィンドウ間で、固定メモと検索可能なメッセージ履歴を元の形式で保持します。",
	},
	"compaction.midTurnEnabled": {
		label: "ターン途中のコンテキスト圧縮",
		description:
			"ターン内のツールサイクル間の安全な時点で、プロバイダーに次のリクエストを送信する前にしきい値をチェックします。サブエージェントはタスク全体が1ターン内で実行されるため、常にチェックします。",
	},
	"compaction.methodOrder": {
		label: "コンテキスト圧縮方式の順序",
		description:
			"自動コンテキスト保守で使用するフォールバック方式の優先順位。方式が利用できない、またはエラーで終了した場合は、次の方式を使用します。",
	},
	"compaction.thresholdPercent": {
		label: "コンテキスト圧縮のしきい値",
		description:
			"コンテキスト圧縮のしきい値をパーセントで指定します。-2 はモデルのウィンドウに合わせ、-1 は予約容量に基づいて計算します。",
	},
	"compaction.thresholdTokens": {
		label: "コンテキスト圧縮のトークン上限",
		description: "コンテキスト保守の固定トークン上限。設定すると、割合によるしきい値の代わりに使用します",
	},
	"compaction.modelThresholds": {
		label: "モデル別のコンテキスト圧縮しきい値",
	},
	"compaction.modelThresholdsEnabled": {
		label: "モデル別のコンテキスト圧縮しきい値を有効化",
	},
	"compaction.handoffSaveToDisk": {
		label: "引き継ぎドキュメントを保存",
		description: "自動引き継ぎフロー用に、生成した引き継ぎドキュメントをMarkdownファイルとして保存します",
	},
	"compaction.remoteStreamingV2Enabled": {
		label: "リモートコンテキスト圧縮V2",
		description:
			"対応するリモートコンテキスト圧縮モデルで、Responsesのストリーミングによるコンテキスト圧縮を使用します",
	},
	"compaction.asyncEnabled": {
		label: "非同期コンテキスト圧縮",
		description:
			"コンテキスト圧縮のしきい値に近づくとバックグラウンドでコンテキストを事前に要約し、しきい値に達した時点で準備済みの結果を挿入します",
	},
	"compaction.reserveTokens": {
		label: "コンテキスト圧縮の予約トークン数",
	},
	"compaction.keepRecentTokens": {
		label: "コンテキスト圧縮で保持する直近のトークン数",
	},
	"compaction.autoContinue": {
		label: "コンテキスト圧縮後に自動継続",
	},
	"compaction.remoteEndpoint": {
		label: "コンテキスト圧縮のリモートエンドポイント",
	},
	"compaction.v2RetainedMessageBudget": {
		label: "コンテキスト圧縮V2のメッセージ保持予算",
	},
	"compaction.idleEnabled": {
		label: "アイドル時のコンテキスト圧縮",
		description: "トークン数がしきい値を超えている場合、アイドル時にコンテキストを圧縮します",
	},
	"compaction.idleThresholdTokens": {
		label: "アイドル時のコンテキスト圧縮のしきい値",
		description: "このトークン数を超えると、アイドル時のコンテキスト圧縮が実行されます",
	},
	"compaction.idleTimeoutSeconds": {
		label: "アイドル時のコンテキスト圧縮の待機時間",
		description: "コンテキストを圧縮するまでのアイドル待機秒数",
	},
	"compaction.supersedeReads": {
		label: "古い読み取り結果を置換",
		description:
			"同じファイルを再度読み取った際に、古い読み取り結果を削除します（キャッシュを考慮し、毎ターン実行）。",
	},
	"compaction.dropUseless": {
		label: "情報を含まない結果を削除",
		description:
			"コンテキストに役立たないとマークされたツール結果（一致なし、タイムアウトなど）を使用後に削除します。キャッシュを考慮します。",
	},
	"snapcompact.systemPrompt": {
		label: "Snapcompactシステムプロンプト",
		description:
			"試験的機能：選択したシステムプロンプトのテキストを高密度のPNG画像としてレンダリングし、最初のユーザーメッセージに添付します（画像対応モデルのみ）。トークンを節約できますが、画像内のテキストに対するプロンプトキャッシュは無効になります。",
	},
	"snapcompact.toolResults": {
		label: "Snapcompactツール結果",
		description:
			"試験的機能：最新の結果を含む大きなツール結果を、テキストではなく高密度のPNG画像としてレンダリングします（画像対応モデルのみ）。検索結果やコマンド結果の蓄積時にトークンを節約できます。読み取り結果は、モデルが画像に基づいて内容を正確に編集できると判明している場合を除き、テキストのまま保持されます。",
	},
	"tools.format": {
		label: "ツール呼び出しモード",
		description:
			"モデルにツールを提供する方法を指定します。Autoは、選択したモデルが対応していればプロバイダー組み込みのツール呼び出しを使用し、非対応の場合は独自のGLM形式に切り替えます。Nativeはプロバイダー組み込みのツールの使用を強制し、その他の値は指定した独自形式の使用を強制します。",
	},
	"snapcompact.shape": {
		label: "Snapcompact形式",
		description:
			"Snapcompactでテキストを描画する際のフレーム形状（圧縮アーカイブと埋め込み画像）。Autoは、現在のモデルに設定された形式を選択します。",
	},
	"branchSummary.enabled": {
		label: "ブランチの要約",
		description: "ブランチを終了する際に要約の作成を提案します",
	},
	"branchSummary.reserveTokens": {
		label: "分岐要約の予約トークン数",
	},
	"memory.backend": {
		label: "メモリバックエンド",
		description: "無効、ローカル要約処理、Mnemopi SQLite、リモートHindsightメモリ、またはSharpshooter",
	},
	"memories.enabled": {
		label: "メモリを有効化",
	},
	"memories.maxRolloutsPerStartup": {
		label: "起動時に処理する会話履歴の最大数",
	},
	"memories.maxRolloutAgeDays": {
		label: "会話履歴の最大経過日数",
	},
	"memories.minRolloutIdleHours": {
		label: "会話履歴の最小アイドル時間（時間）",
	},
	"memories.threadScanLimit": {
		label: "メモリのスレッド走査上限",
	},
	"memories.maxRawMemoriesForGlobal": {
		label: "全体統合に使う未加工メモリの最大数",
	},
	"memories.stage1Concurrency": {
		label: "メモリ第1段階の同時実行数",
	},
	"memories.stage1LeaseSeconds": {
		label: "メモリ第1段階のリース時間（秒）",
	},
	"memories.stage1RetryDelaySeconds": {
		label: "メモリ第1段階の再試行間隔（秒）",
	},
	"memories.phase2LeaseSeconds": {
		label: "メモリ第2段階のリース時間（秒）",
	},
	"memories.phase2RetryDelaySeconds": {
		label: "メモリ第2段階の再試行間隔（秒）",
	},
	"memories.phase2HeartbeatSeconds": {
		label: "メモリ第2段階のハートビート間隔（秒）",
	},
	"memories.rolloutPayloadPercent": {
		label: "会話履歴のペイロード割合（%）",
	},
	"memories.phase1InputTokenLimit": {
		label: "メモリ第1段階の入力トークン上限",
	},
	"memories.fallbackTokenLimit": {
		label: "メモリのフォールバックトークン上限",
	},
	"memories.summaryInjectionTokenLimit": {
		label: "メモリ要約の挿入トークン上限",
	},
	"sharpshooter.model": {
		label: "Sharpshooterモデル",
		description: "データの抽出と統合に使用するモデルを選択します。空欄の場合はsmolロールを使用します",
	},
	"sharpshooter.intervalMinutes": {
		label: "Sharpshooterの実行間隔（分）",
	},
	"sharpshooter.injectionTokenLimit": {
		label: "Sharpshooterの挿入トークン上限",
	},
	"autolearn.enabled": {
		label: "自動学習（試験的機能）",
		description:
			"エージェントの停止後、得られた知見をメモリに保存し、隔離管理されたスキルを作成または改善することを提案します",
	},
	"autolearn.autoContinue": {
		label: "停止時に自動で収集を実行",
		description:
			"有効にすると、停止時に非公開の収集サイクルを実行します（追加のトークンを消費します）。無効の場合も、常設の自動学習指示は保持されます。",
	},
	"autolearn.minToolCalls": {
		label: "自動学習に必要な最小ツール呼び出し数",
	},
	"mnemopi.dbPath": {
		label: "Mnemopiデータベースのパス",
		description: "SQLiteデータベースへの任意のパス。デフォルトではエージェントのメモリフォルダーを使用します。",
	},
	"mnemopi.bank": {
		label: "Mnemopiバンク",
		description: "共有ベースバンク名（任意）。各プロジェクト用に、この名前に基づくローカルバンクを作成します。",
	},
	"mnemopi.scoping": {
		label: "Mnemopiのスコープ",
		description:
			"global = 単一の共有バンク、per-project = cwdごとに個別のバンク、per-project-tagged = プロジェクトのローカルバンクに書き込み、共有メモリを検索",
	},
	"mnemopi.embeddingVariant": {
		label: "埋め込みのバリアント",
		description:
			"ローカル埋め込みモデルの系列。en = 英語に強いモデル、multilingual = 多言語モデル。変更すると、次回の実行時に既存の埋め込みが再構築されます。",
	},
	"mnemopi.autoRecall": {
		label: "Mnemopiメモリの自動検索",
		description: "各セッションの最初のターンにローカルメモリを追加します",
	},
	"mnemopi.autoRetain": {
		label: "Mnemopiメモリの自動保存",
		description: "完了した会話ターンをローカルのMnemopiメモリに保存します",
	},
	"mnemopi.polyphonicRecall": {
		label: "Mnemopiメモリのマルチチャネル検索",
		description:
			"グラフ、イベント、ベクトル、時間的な関連の検索を組み合わせ、キーワードの一致なしで関連するメモリを検索します",
	},
	"mnemopi.enhancedRecall": {
		label: "Mnemopiメモリの高度な検索",
		description:
			"同じパラメーターを持つ反復クエリや類似クエリの検索結果をキャッシュします。メモリへの書き込みが発生するとキャッシュを消去します",
	},
	"mnemopi.proactiveLinking": {
		label: "Mnemopiメモリのプロアクティブな関連付け",
		description: "保存時にメモリを状況グラフに追加し、対応するエンティティやレコードと関連付けます",
	},
	"mnemopi.noEmbeddings": {
		label: "Mnemopiの埋め込みを無効化",
		description: "ベクトル埋め込みの代わりに、決定論的なFTS検索のみを使用します",
	},
	"mnemopi.embeddingModel": {
		label: "Mnemopi埋め込みモデル",
		description:
			"任意：埋め込みモデルIDを明示的に指定し、バリアント設定を上書きします。空欄の場合はmnemopi.embeddingVariantを使用します。",
	},
	"mnemopi.embeddingApiUrl": {
		label: "Mnemopi埋め込みAPIのURL",
		description: "OpenAI互換の埋め込みエンドポイント（任意）。Mnemopiに渡されます",
	},
	"mnemopi.embeddingApiKey": {
		label: "Mnemopi埋め込みAPIキー",
		description: "埋め込みAPIキー（任意）。Mnemopiに渡されます",
	},
	"mnemopi.llmMode": {
		label: "Mnemopi LLMモード",
		description:
			"LLMを使用しない、オンラインのtinyモデル（/modelsのTINYロール、なければ@smol）を使用する、またはリモートのOpenAIエンドポイントを使用する",
	},
	"mnemopi.llmBaseUrl": {
		label: "Mnemopi LLMのベースURL",
		description: "Mnemopiのリモートモード用のOpenAI互換LLMエンドポイント（任意）",
	},
	"mnemopi.llmApiKey": {
		label: "Mnemopi LLM APIキー",
		description: "Mnemopiのリモートモード用のLLM APIキー（任意）",
	},
	"mnemopi.llmModel": {
		label: "Mnemopi LLMモデル",
		description: "Mnemopiのリモートモード用のLLMモデル名（任意）",
	},
	"mnemopi.retainEveryNTurns": {
		label: "Mnemopiの保存間隔（ターン）",
	},
	"mnemopi.recallLimit": {
		label: "Mnemopiの想起件数上限",
	},
	"mnemopi.recallContextTurns": {
		label: "Mnemopiの想起コンテキストのターン数",
	},
	"mnemopi.recallMaxQueryChars": {
		label: "Mnemopiの想起クエリの最大文字数",
	},
	"mnemopi.injectionTokenLimit": {
		label: "Mnemopiの挿入トークン上限",
	},
	"mnemopi.debug": {
		label: "Mnemopiのデバッグ",
	},
	"hindsight.apiUrl": {
		label: "Hindsight APIのURL",
		description: "HindsightサーバーのURL（クラウドまたはセルフホスト）",
	},
	"hindsight.apiToken": {
		label: "Hindsight APIトークン",
		description: "認証が必要なHindsightサーバー用のBearerトークン",
	},
	"hindsight.bankId": {
		label: "HindsightバンクID",
		description: "メモリバンクのID（デフォルト：プロジェクト名）",
	},
	"hindsight.bankIdPrefix": {
		label: "HindsightのバンクID接頭辞",
	},
	"hindsight.scoping": {
		label: "Hindsightのスコープ",
		description:
			"global = 単一の共有バンク、per-project = cwdごとに個別のバンク、per-project-tagged = プロジェクトラベル付きの共有バンクを使用し、検索時に共有メモリとプロジェクトのレコードを統合",
	},
	"hindsight.bankMission": {
		label: "Hindsightのバンクの目的",
	},
	"hindsight.retainMission": {
		label: "Hindsightの保存方針",
	},
	"hindsight.autoRecall": {
		label: "Hindsightメモリの自動検索",
		description: "各セッションの最初のサイクルでメモリを検索します",
	},
	"hindsight.autoRetain": {
		label: "Hindsightメモリの自動保存",
		description: "Nサイクルごと、およびセッションの区切りでレコードを保存します",
	},
	"hindsight.retainMode": {
		label: "Hindsight保存モード",
		description: "full-session = セッションごとに1つのドキュメントを更新、last-turn = 部分ごとに保存",
	},
	"hindsight.retainEveryNTurns": {
		label: "Hindsightの保存間隔（ターン）",
	},
	"hindsight.retainOverlapTurns": {
		label: "Hindsightの保存時の重複ターン数",
	},
	"hindsight.retainContext": {
		label: "Hindsightの保存コンテキスト",
	},
	"hindsight.recallBudget": {
		label: "Hindsightの想起予算",
	},
	"hindsight.recallMaxTokens": {
		label: "Hindsightの想起トークン上限",
	},
	"hindsight.recallContextTurns": {
		label: "Hindsightの想起コンテキストのターン数",
	},
	"hindsight.recallMaxQueryChars": {
		label: "Hindsightの想起クエリの最大文字数",
	},
	"hindsight.recallTypes": {
		label: "Hindsightの想起タイプ",
	},
	"hindsight.debug": {
		label: "Hindsightのデバッグ",
	},
	"hindsight.requestTimeoutMs": {
		label: "Hindsightのリクエストタイムアウト（ミリ秒）",
	},
	"hindsight.reflectTimeoutMs": {
		label: "Hindsightの振り返りタイムアウト（ミリ秒）",
	},
	"hindsight.recallTimeoutMs": {
		label: "Hindsightの想起タイムアウト（ミリ秒）",
	},
	"hindsight.retainTimeoutMs": {
		label: "Hindsightの保存タイムアウト（ミリ秒）",
	},
	"hindsight.mentalModelsEnabled": {
		label: "Hindsight メンタルモデル",
		description:
			"起動時に、選択した reflect の要約（メンタルモデル）を開発者向け指示に追加します。バンク内の既存モデルを読み込み、データは書き込みません。組み込みの初期モデルも作成するには、hindsight.mentalModelAutoSeed と併用してください。",
	},
	"hindsight.mentalModelAutoSeed": {
		label: "Hindsight メンタルモデルの自動作成",
		description:
			"セッション開始時に、バンクに存在しない組み込みメンタルモデル（project-conventions、project-decisions、user-preferences）を作成します。",
	},
	"hindsight.mentalModelMaxTokens": { label: "メンタルモデルのトークン上限" },
	"hindsight.mentalModelMaxRenderChars": {
		label: "Hindsightのメンタルモデル表示文字数上限",
	},
	"ttsr.enabled": {
		label: "TTSRを有効化",
		description:
			"出力がルールのパターンに一致した場合、ストリーミング中のエージェントを中断します（Time-Traveling Stream Rules）。",
	},
	"ttsr.judge": {
		label: "検証付きルール",
		description:
			"各 `question` ルールについて、judge ロールのモデルに完了済みの回答、推論、ツール呼び出しを検証させます。「はい」と判定された場合、ルールを警告として追加します。",
	},
	"ttsr.contextMode": {
		label: "TTSR コンテキストモード",
		description: "TTSR 発動時の部分出力の処理方法",
	},
	"ttsr.interruptMode": {
		label: "TTSR 中断モード",
		description: "ストリーミングを中断するタイミングと、完了後に警告を追加するタイミング",
	},
	"ttsr.repeatMode": {
		label: "TTSR 繰り返しモード",
		description: "ルールの再発動方法：セッションごとに1回、または一定数のメッセージを挟んだ後",
	},
	"ttsr.repeatGap": {
		label: "TTSR 繰り返し間隔",
		description: "ルールが再発動するまでのメッセージ数",
	},
	"ttsr.builtinRules": {
		label: "組み込みルール",
		description: "エージェントに同梱された既定のルールを読み込みます（ttsr.disabledRules で個別に無効化）。",
	},
	"ttsr.disabledRules": {
		label: "無効なルール",
		description: "完全に無視するルール名（組み込み・カスタムの両方）",
	},
	"edit.mode": {
		label: "編集モード",
		description: "編集ツールの種類を選択します（replace、patch、hashline、apply_patch）。",
	},
	"edit.modelVariants": {
		label: "編集モデルのバリエーション",
	},
	"edit.fuzzyMatch": {
		label: "あいまい一致",
		description: "空白に違いがある場合、信頼度の高い一致を許可します。",
	},
	"edit.fuzzyThreshold": {
		label: "あいまい一致のしきい値",
		description: "あいまい一致を許可する類似度のしきい値（0～1）",
	},
	"edit.streamingAbort": {
		label: "プレビューエラー時に中断",
		description: "パッチのプレビューでエラーが発生した場合、ストリーミング中の編集呼び出しを中断します。",
	},
	"edit.recoverInlineEdits": {
		label: "インライン編集データの復元",
		description: "モデルが通常のテキストとして出力した編集データを、編集ツールの呼び出しに変換して実行します。",
	},
	"edit.blockAutoGenerated": {
		label: "自動生成ファイルをブロック",
		description: "自動生成されたとみられるファイル（protoc、sqlc、swagger など）の編集を禁止します。",
	},
	"edit.enforceSeenLines": {
		label: "確認済みの行のみ編集を許可",
		description: "直前の read または検索で全体が表示されていない行に対する変更を拒否します。",
	},
	"edit.blackbox.enabled": {
		label: "構文解析エラーを記録",
		description: "変更によって AST 解析エラーが発生した場合、変更前後のソース全文を追加します。",
	},
	"edit.autoRepair.enabled": {
		label: "構文解析エラーの自動修復",
		description:
			"編集後のファイルが AST 解析に失敗した場合、smol モデルに問題箇所の修復を依頼します（再解析で検証し、修復できなければ警告を表示）。",
	},
	"pty.notify": {
		label: "ターミナル通知",
		description: "対話型ターミナル（bash `pty`）が入力待ちになったときに通知します。",
	},
	"edit.magic.model": {
		label: "Magic Edit モデル",
		description:
			"magic モードで変更を実行するモデルのセレクターまたはロールのエイリアス（@slow）。空欄の場合は smol ロールを使用します。",
	},
	"mcp.shared": {
		label: "共有 MCP サーバー",
		description:
			"デーモン経由で MCP サーバーを実行し、すべての omp インスタンスでサーバーごとに1つのプロセスとキャッシュ済みツールカタログを共有します。セッション維持が必要なサーバーはインスタンスごとの専用プロセスを使用します（共有が利用できない場合は専用サーバーに自動で切り替え）。",
	},
	"mcp.idleStopMinutes": {
		label: "アイドル時に MCP を停止",
		description: "指定した分数だけ未使用の共有 MCP サーバーを停止します。次のリクエスト時に再起動します。",
	},
	"binja.installDir": {
		label: "Binary Ninja のインストール先",
		description:
			"Binary Ninja のコアライブラリを含むディレクトリ、または macOS の .app バンドル。空欄の場合は、$BN_INSTALL_DIR、Binary Ninja のユーザーディレクトリ内の lastrun ファイル、既定のインストール先の順に参照します。",
	},
	"binja.python": {
		label: "Binary Ninja の Python",
		description:
			"インストール先の python ディレクトリから Binary Ninja API を読み込める Python 3 インタープリター。空欄の場合は自動検出します。",
	},
	"tools.artifactSpillThreshold": {
		label: "ツール出力のアーティファクト化しきい値（KB）",
		description: "このサイズを超えるツール出力をアーティファクトとして保存し、末尾はインラインに残します。",
	},
	"tools.artifactTailBytes": {
		label: "アーティファクトの末尾サイズ（KB）",
		description: "出力をアーティファクト化する際にインラインに残す末尾の内容量",
	},
	"tools.artifactHeadBytes": {
		label: "アーティファクトの先頭サイズ（KB）",
		description:
			"出力をアーティファクト化する際、末尾とともにインラインに残す先頭の内容量（中間は省略）。0 の場合は末尾のみ残します。",
	},
	"tools.outputMaxColumns": {
		label: "出力幅の制限",
		description:
			"ツール（bash、python、js eval）のストリーミング出力と `read` の1行あたりのバイト数制限。長い行は省略記号で切り詰め、次の改行までの残りのバイトを破棄します。0 で制限を無効にします。",
	},
	"tools.artifactTailLines": {
		label: "アーティファクトの末尾行数",
		description: "出力をアーティファクト化する際にインラインに残す末尾の最大行数",
	},
	"tools.artifactMaxBytes": {
		label: "アーティファクトのサイズ制限（MB）",
		description:
			"ツール（bash、python、js eval）のストリーミング出力のアーティファクトの最大サイズ。長い出力では先頭（最大 3 MB）と残りの容量分の末尾を保持し、中間に切り詰めの通知を追加します。0 は無制限です。",
	},
	readLineNumbers: {
		label: "行番号",
		description: "read の結果に既定で行番号を追加します。",
	},
	"read.defaultLimit": {
		label: "既定の読み取り上限",
		description: "エージェントが上限を指定せずに read を呼び出した場合に返す既定の行数",
	},
	"read.renderMarkdown": {
		label: "Markdown プレビュー",
		description: "read の結果をプレーンテキストではなく、整形された Markdown としてターミナルに表示します。",
	},
	"read.summarize.enabled": {
		label: "読み取り時の要約",
		description: "明示的なセレクターなしで read が呼び出された場合、構造化されたコード要約を返します。",
	},
	"read.summarize.prose": {
		label: "テキストの要約",
		description: "Markdown とプレーンテキストの構造化された要約を返します。",
	},
	"read.summarize.minBodyLines": {
		label: "要約する本文の最小行数",
		description: "read の要約で本文または複数行リテラルを折りたたむ最小行数",
	},
	"read.summarize.minCommentLines": {
		label: "要約するコメントの最小行数",
		description: "read の要約でブロックコメントを折りたたむ最小行数",
	},
	"read.summarize.minTotalLines": {
		label: "read 要約の対象となるファイルの最小行数",
		description: "これより行数の少ないファイルは、構造化された要約ではなく全文を読み取ります。",
	},
	"read.summarize.unfoldUntil": {
		label: "read 要約の展開目標サイズ",
		description:
			"要約の表示行数が指定値以上になるまで、省略箇所を幅優先で展開します。0 の場合は最外層の省略箇所のみを残します。",
	},
	"read.summarize.unfoldLimit": {
		label: "read 要約の展開上限",
		description:
			"幅優先で展開する際の要約サイズの厳密な上限。展開後の行数が上限を超える場合、その箇所は折りたたんだまま展開をスキップし、残りの箇所の処理を続けます。",
	},
	"read.toolResultPreview": {
		label: "read のインラインプレビュー",
		description: "記録内に要約行ではなく read の結果を表示します。",
	},
	"ssh.multiplexing": {
		label: "SSH 接続の多重化",
		description:
			"ssh:// の操作でホストごとに OpenSSH ControlMaster 接続を共有します。無効にすると多重化オプションを上書きせず、OpenSSH の設定に従います。",
	},
	"toolInterceptor.enabled": {
		label: "ツール呼び出しの遮断",
		description: "承認を求める前に、パターンや評価結果に基づいてツール呼び出しを遮断します。",
	},
	"toolInterceptor.rules": { label: "ツール呼び出しの遮断ルール" },
	"tools.approval": {
		label: "ツールの承認ルール",
		description:
			"ツールごとの承認ルール。allow は自動承認、prompt は承認要求、deny はブロックです。個別設定はすべての承認モードで適用されます。",
	},
	"tools.approvalMode": {
		label: "ツール呼び出しの承認",
		description:
			"ツール呼び出しの既定の承認動作。「常に確認」は読み取りツールのみを自動承認します。「確認して記憶」は読み取り前にも確認し、ファイルやフォルダー単位で権限を記憶できます。「書き込み」はワークスペース内の読み取りと書き込みを自動承認します。「Yolo」はすべての権限レベルを自動承認しますが、ユーザーポリシーによる承認要求や呼び出しのブロックは引き続き適用されます。",
	},
	"todo.backend": {
		label: "タスクリストの保存先",
		description: "タスクリストのコピーを受け取る拡張機能。ネイティブではリストをセッション内にのみ保存します。",
	},
	"todo.enabled": {
		label: "タスクリスト",
		description: "タスクを追跡する todo ツールを有効にします。",
	},
	"todo.reminders": {
		label: "タスクのリマインダー",
		description:
			"実行中と停止前に未完了のタスクをエージェントに通知します。オフにすると実行中の通知も無効になります。",
	},
	"todo.remindersMax": {
		label: "タスクリマインダーの上限",
		description: "タスクリマインダーの最大回数",
	},
	"todo.eager": {
		label: "タスクリストの自動作成",
		description: "最初のメッセージの後にタスクリストの自動作成を促す積極度",
	},
	"tasks.todoClearDelay": {
		label: "タスクの自動削除までの時間",
		description: "完了または中止したタスクを todo ウィジェットから削除するまでの待機時間",
	},
	"glob.enabled": {
		label: "Globを有効化",
		description: "glob パターンでファイルを検索する glob ツールを有効にします。",
	},
	"grep.enabled": {
		label: "Grepを有効化",
		description: "正規表現で内容を検索する grep ツールを有効にします。",
	},
	"grep.contextBefore": {
		label: "Grep の一致前のコンテキスト",
		description: "grep の各一致箇所の前に表示するコンテキスト行数",
	},
	"grep.contextAfter": {
		label: "Grep の一致後のコンテキスト",
		description: "grep の各一致箇所の後に表示するコンテキスト行数",
	},
	"astGrep.enabled": {
		label: "AST 検索",
		description: "AST に基づいて構造を検索する ast_grep ツールを有効にします。",
	},
	"astEdit.enabled": {
		label: "AST 編集",
		description: "AST 構造を変換する ast_edit ツールを有効にします。",
	},
	"act.enabled": {
		label: "Act（判定モデルによる操作）",
		description: "判定モデルが説明された要素を選択したり、画面の状態を確認したりできるようにします。",
	},
	"find.enabled": {
		label: "検索（意味検索 grep）",
		description:
			"grep のような文字列一致だけでなく、意味に基づいてファイルと行範囲を検索します。自動モードでは、judge ロールの最初の利用可能な候補が TypeSafe Jev などのネイティブ評価器を使用する場合に find を有効にします。",
	},
	"debug.enabled": {
		label: "デバッグ",
		description: "DAP ベースのデバッグを行う debug ツールを有効にします。",
	},
	"launch.enabled": {
		label: "サービス",
		description:
			"プロジェクトで共有する長時間実行プロセス向けに、名前付き bash サービスと proc:// による監視を有効にします。",
	},
	"speechgen.enabled": {
		label: "音声合成",
		description: "デバイス上（Kokoro）または xAI Grok Voice で音声ファイルを合成する tts ツールを有効にします。",
	},
	"generate_image.enabled": {
		label: "画像生成",
		description:
			"テキストの説明から画像を生成・編集する generate_image ツールを有効にします。tools.commands が有効な場合、ツールコマンドとして登録されます。",
	},
	"generate_video.enabled": {
		label: "動画生成",
		description: "設定済みの動画モデルで MP4 ファイルを作成する generate_video ツールを有効にします。",
	},
	"computer.enabled": {
		label: "コンピューター",
		description:
			"スクリプトからホストのデスクトップを操作する eval プリリュードを有効にします（スクリーンショット、入力、アクセシビリティ）。",
	},
	"ratchet.enabled": {
		label: "Ratchetを有効化",
		description:
			"ratchet/hillclimb の eval プリリュードを有効にします。/ratchet コマンドで現在のセッションに対して有効にできます。",
	},
	"archive.enabled": {
		label: "アーカイブ",
		description:
			"読み取り専用アーカイブの eval プリリュードを有効にします。コマンド履歴、最近のプロジェクト、過去のセッションと要約を参照できます。",
	},
	"computer.display": {
		label: "コンピューターのディスプレイ",
		description:
			"アクティブウィンドウのディスプレイ（active）、すべてのディスプレイ（all）、またはシステムのディスプレイ識別子",
	},
	"computer.maxWidth": {
		label: "コンピューターのスクリーンショットの幅",
		description: "スクリーンショットの最大幅（ピクセル）",
	},
	"computer.maxHeight": {
		label: "コンピューターのスクリーンショットの高さ",
		description: "スクリーンショットの最大高さ（ピクセル）",
	},
	"images.questionTimeoutMs": {
		label: "画像質問のタイムアウト",
		description:
			"?q= パラメーターを指定した read による画像の質問で、視覚モデルへの各リクエストのタイムアウト（ミリ秒）。プロバイダーが応答しない場合、手動停止を待たずにタイムアウトエラーで速やかに終了します。0 にするとタイムアウトを無効にします。",
	},
	"checkpoint.enabled": {
		label: "チェックポイント／元に戻す",
		description: "チェックポイント作成とコンテキストを元に戻すツールを有効にします",
	},
	"fetch.enabled": {
		label: "URLの読み取り",
		description: "read ツールによるURLのダウンロードと処理を許可します",
	},
	"vault.enabled": {
		label: "Obsidian保管庫",
		description:
			"内部URL vault:// を有効にして、Obsidian CLI経由でObsidian保管庫の内容を読み取り・編集します。無効にすると vault:// へのアクセスは拒否され、vault:// への書き込みに関する記述はシステムプロンプトから除外されます。",
	},
	"github.enabled": {
		label: "GitHub CLIを有効化",
		description:
			"github ツールを有効にします（リポジトリ、Issue、プルリクエスト、差分、検索、checkout、push、Actionsワークフローの追跡操作を実行）",
	},
	"github.cache.enabled": {
		label: "GitHub表示キャッシュ",
		description: "Issue／PRの表示を ~/.omp/cache/github-cache.db にキャッシュし、再読み取り時の問い合わせを省きます",
	},
	"github.cache.softTtlSec": {
		label: "GitHubキャッシュのソフトTTL",
		description: "この期間内はIssue／PRの表示行をキャッシュから直接返します（秒、デフォルトは5分）",
	},
	"github.cache.hardTtlSec": {
		label: "GitHubキャッシュのハードTTL",
		description:
			"ソフトTTL経過後はキャッシュから行を返し、バックグラウンドで更新します。ハードTTL経過後はその行を削除します（秒、デフォルトは7日）",
	},
	"web_search.enabled": {
		label: "ウェブ検索",
		description: "web_search ツールを有効にして、インターネットから最新の結果を取得します",
	},
	"security.enabled": {
		label: "セキュリティ",
		description:
			"OMPによるセキュリティチェックの計画・実行と、読み取り専用の security:// リソース名前空間を有効にします",
	},
	"ask.enabled": {
		label: "質問",
		description: "ask ツールを有効にして、ユーザーに対話形式で質問します",
	},
	"tools.intentTracing": {
		label: "意図の説明",
		description: "各ツール呼び出しを実行する前に、エージェントにその目的を説明させます",
	},
	"tools.abortOnFabricatedResult": {
		label: "ツール結果の捏造時に停止",
		description:
			"組み込みツールの呼び出しで、モデルが回答の途中でツール結果を捏造し始めた場合、直ちに停止します。無効にすると、モデルは生成を完了し、捏造された続きは破棄されます。",
	},
	"tools.speculativeExecution.enabled": {
		label: "試験的な投機的実行",
		description:
			"キャンセル可能な安全な初期段階を有効にします。対象は、直接の read 呼び出しとネストされた eval による検証済みローカル読み取りです。ネットワークリクエスト、プロバイダーからの応答、リアルタイムのファイル書き込みは対象外です。",
	},
	"tools.speculativeExecution.maxInFlight": {
		label: "投機的実行の並列数",
		description: "通常の呼び出しを送信する前に実行できる、検証済みローカル読み取り操作の最大数。",
	},
	"tools.maxTimeout": {
		label: "ツールの最大タイムアウト",
		description: "エージェントが各ツールに設定できるタイムアウトの上限（秒、0 = 無制限）",
	},
	"async.enabled": {
		label: "非同期実行",
		description: "非同期の bash コマンドとバックグラウンドタスクの実行を有効にします",
	},
	"async.widgets": {
		label: "タスクのライブウィジェット",
		description:
			"待機カード、タスクインジケーター、タスクパネルに、各バックグラウンドタスクの出力を使ったライブウィジェット（グラフ、バー、状態グリッド）を描画します。モデルロール `widget`（デフォルトは `smol`）がタスクごとに仕様を作成し、その後の更新ではモデル呼び出しは不要です",
	},
	"async.maxJobs": {
		label: "非同期ジョブの最大数",
	},
	"tools.xdev": {
		label: "xd:// ツール",
		description:
			"検出可能な使用頻度の低いツールを xd:// URL経由のデバイスとして接続し、各リクエストにスキーマを送る代わりに read/write で操作します。明示的なツールリストで read は許可されていても write は許可されていないセッションでは、デバイス専用の書き込みトランスポートを介して接続します（デバイス以外では local:// 領域のみ書き込み可能）。無効にすると、有効なすべてのツールをトップレベルに公開します。",
	},
	"tools.xdevDocs": {
		label: "xd:// プロンプトドキュメント",
		description:
			"接続済みデバイスのうち、どのドキュメントとスキーマをシステムプロンプトに埋め込むかを選択します。「組み込みのみ」モードでは主要ツールを埋め込み、MCPと拡張機能のドキュメントは必要に応じて読み込みます。",
	},
	"tools.xdevInlineDevices": {
		label: "xd:// 埋め込みデバイス",
		description:
			"xd:// プロンプトドキュメントが「埋め込みのみ」の場合、名前がこれらのglobパターン（例：mcp__context_mode_*）に一致する動的デバイスを埋め込みます。「カタログのみ」モードではこの設定を無視します。",
	},
	"tools.commands": {
		label: "ツールコマンド",
		description:
			"検出可能な使用頻度の低いツールを、スキーマから生成した `--help` 付きの bash コマンドとして登録し、各リクエストへのスキーマ送信を省きます。bash ツールが必要です。bash のないセッションでは、有効なすべてのツールをトップレベルに保持します。無効にすると、有効なすべてのツールをトップレベルに公開します。",
	},
	"tools.commandDocs": {
		label: "ツールコマンドのドキュメント",
		description:
			"登録済みコマンドのうち、どの `--help` をシステムプロンプトに埋め込むかを選択します。「組み込みのみ」モードでは主要ツールを埋め込み、MCPと拡張機能は必要に応じて読み込みます。",
	},
	"tools.commandInline": {
		label: "ツールコマンドの埋め込みヘルプ",
		description:
			"ツールコマンドのドキュメントが「組み込みのみ」の場合、名前がこれらのglobパターン（例：mcp__context_mode_*）に一致する動的コマンドも埋め込みます。「カタログのみ」モードではこの設定を無視します。",
	},
	"dev.autoqa": {
		label: "自動QA",
		description:
			"ツールの不具合レポートを自動送信します（report_issue コマンド）。デフォルトで有効ですが、初回送信時に同意を求めます。拒否すると、明示的に再度有効にするまで送信を無効にします。",
	},
	"dev.autoqaPush.endpoint": {
		label: "Auto QA送信先",
		description: "JSON形式のAuto QAレポートを受信する完全なURL（デフォルトは https://qa.omp.sh/v1/grievances）",
	},
	"dev.autoqaPush.token": {
		label: "自動QA送信トークン",
	},
	"dev.autoqaConsent": {
		label: "自動QAへの同意",
	},
	"lsp.enabled": {
		label: "LSPを有効化",
		description: "コード解析用の lsp ツールを有効にします（定義、参照、診断、名前変更）",
	},
	"lsp.lazy": {
		label: "LSPの遅延起動",
		description:
			"セッション開始時ではなく、初回使用時（lsp ツールの使用時または対応する種類のファイルの編集時）に言語サーバーを起動します",
	},
	"lsp.shared": {
		label: "言語サーバーの共有",
		description:
			"プロジェクトのブローカーデーモン経由で言語サーバーを起動します。接続ごとに専用のサーバーを起動します。プロジェクト内で別の omp インスタンスが動作中の場合、解放されたサーバーは稼働を続け、次の接続でコールドスタートせずに再利用されます（ブローカーを利用できない場合は専用サーバーを使用）",
	},
	"lsp.formatOnWrite": {
		label: "書き込み時にフォーマット",
		description: "コードファイルの書き込み後にLSPで自動フォーマットします",
	},
	"lsp.diagnosticsOnWrite": {
		label: "書き込み時に診断",
		description: "コードファイルの書き込み後にLSPの診断を表示します",
	},
	"lsp.diagnosticsOnEdit": {
		label: "編集時に診断",
		description: "コードファイルの編集後にLSPの診断を表示します",
	},
	"lsp.diagnosticsDeduplicate": {
		label: "診断の重複排除",
		description: "ファイル編集後に出力済みのLSP診断を再表示せず、新規または変更された診断のみを表示します",
	},
	"lsp.requestTimeout": {
		label: "リクエストのタイムアウト",
		description:
			"エージェントがタイムアウトを指定しない場合に、診断、ホバー情報、その他の言語サーバー応答を待つ秒数。編集後に遅れて届く診断には、少なくともこの時間だけ待機します。コールドスタートが遅いサーバーでは値を増やしてください。lsp ツールの timeout パラメーターで呼び出しごとに変更できます。",
	},
	shellPath: {
		label: "シェルのパス",
	},
	"bash.enabled": {
		label: "Bashを有効化",
		description: "bash ツールを有効にしてシェルコマンドを実行します",
	},
	"bash.allowCompoundCommands": {
		label: "複合コマンドを許可",
		description:
			"各コマンドについて && チェーン全体を実行します。その他のコマンドには通常のポリシーと bash の承認モードを適用します",
	},
	"bash.autoBackground.enabled": {
		label: "Bashの自動バックグラウンド実行",
		description: "長時間実行される bash コマンドを自動的にバックグラウンドへ移し、後で結果を送信します",
	},
	"bash.reapBackground": {
		label: "バックグラウンドプロセスの終了処理",
		description:
			"実行中のBashバックグラウンドプロセス（`cmd &`、`nohup`）をエージェントに通知し、セッション終了時に `&` で起動したプロセスを停止します。ただし、サービスとして登録されたプロセスは除きます。RPCモードでは無効です。",
	},
	"bash.gitGuard": {
		label: "Git保護",
		description:
			"共有作業を失わせたり移動させたりする bash ツール内の git コマンドを拒否します。対象は stash、reset --hard、別コミットへの reset、およびmergeやrebaseの競合解消時以外の checkout/switch/restore です",
	},
	"bash.patterns": {
		label: "Bash承認パターン",
		description:
			"順序付きの bash コマンド承認ルール。各項目には match と approval フィールドがあり、ワイルドカードは '*' のみ使用できます。",
	},
	"bashInterceptor.enabled": {
		label: "Bashインターセプター",
		description: "専用ツールがあるシェルコマンドをインターセプトします",
	},
	"bashInterceptor.patterns": {
		label: "Bashのインターセプトパターン",
	},
	"bash.direnv": {
		label: "direnvの自動読み込み",
		description:
			"direnv/devenv リポジトリの `.envrc` を bash セッションに自動で読み込み、`direnv exec` を手動実行せずに devenv ツールと環境変数を利用できるようにします。direnv の許可リストを尊重し、`direnv allow` で許可されていない `.envrc` は決して実行しません",
	},
	"bash.direnvLoadTimeoutMs": {
		label: "direnv読み込みタイムアウト（ms）",
		description:
			"初回の `direnv export` の最大待機時間（devenv のコールドスタートには時間がかかる場合があります）。タイムアウトすると、direnv 環境なしでセッションを続行します",
	},
	"shellMinimizer.enabled": {
		label: "シェル出力の簡略化",
		description: "冗長なシェル出力（git、npm、cargoなど）を簡略化してからエージェントに送信します",
	},
	"shellMinimizer.settingsPath": {
		label: "シェル出力縮小の設定ファイルパス",
	},
	"shellMinimizer.only": {
		label: "シェル出力縮小の対象",
	},
	"shellMinimizer.except": {
		label: "シェル出力縮小の除外対象",
	},
	"shellMinimizer.maxCaptureBytes": {
		label: "シェル出力の最大取得バイト数",
	},
	"shellMinimizer.sourceOutlineLevel": {
		label: "Shell Minimizerのソースアウトラインレベル",
		description: "cat/read 用のソースアウトラインモード：default または aggressive",
	},
	"shellMinimizer.legacyFilters": {
		label: "シェル出力縮小の旧式フィルター",
	},
	"bash.autoBackground.thresholdMs": {
		label: "Bashの自動バックグラウンド化しきい値（ミリ秒）",
	},
	"eval.py": {
		label: "evalのPythonランタイム",
		description: "eval ツールがPythonセルをIPythonカーネルに渡すことを許可します",
	},
	"eval.js": {
		label: "evalのJavaScriptランタイム",
		description: "eval ツールがJavaScriptセルを組み込みランタイムに渡すことを許可します",
	},
	"eval.autoProvision": {
		label: "eval環境の準備",
		description: "初回セットアップ時に、eval 用の管理対象JavaScriptパッケージ環境を自動作成します",
	},
	"eval.tools.enabled": {
		label: "evalで定義するツール",
		description:
			"eval セルでツールを定義し（Pythonでは @tool、JSでは tool(fn)）、task サブエージェント、agent()、workpool() から呼び出せるようにします",
	},
	"eval.workpool.freshAgents": {
		label: "Workpoolの新規エージェント",
		description:
			"ワーカーの再利用やキュー内項目の一括処理ではなく、workpool の項目ごとに新しいサブエージェントを作成します",
	},
	"eval.autoBackground.enabled": {
		label: "evalの自動バックグラウンド実行",
		description: "長時間実行される eval セルを自動的にバックグラウンドへ移し、後で結果を送信します",
	},
	"eval.autoBackground.thresholdMs": {
		label: "評価処理の自動バックグラウンド化しきい値（ミリ秒）",
	},
	"python.kernelMode": {
		label: "Pythonカーネルモード",
		description: "eval の呼び出し間でIPythonカーネルを保持するか、呼び出しごとに新しく起動します",
	},
	"python.interpreter": {
		label: "Pythonインタープリター",
		description: "特定のPython実行ファイルへの任意のパス。設定すると、Pythonランタイムの自動検出をスキップします。",
	},
	"task.isolation.enabled": {
		label: "サブエージェントの分離を許可",
		description: "`isolated: true` によるタスク単位の分離を許可します。その他のタスクは共有の作業コピーで実行します",
	},
	"isolation.backend": {
		label: "分離バックエンド",
		description: "サブエージェントの分離とworktreeのクローン作成に使用する方式",
	},
	"worktree.clone": {
		label: "作業コピーをworktreeにクローン",
		description:
			"`github pr_checkout` コマンドと bash 内の `git worktree add` で作成される新しいworktreeは、現在の作業コピーのコピーオンライト複製として開始し、無視対象の生成物（node_modules、target）を保持します。ファイルシステムがクローンに対応していない場合は、通常の作業コピーを使用します。",
	},
	"worktree.cleanSource": {
		label: "/wt 実行時に元の作業コピーをクリーンアップ",
		description:
			"`/wt` コマンドで worktree を作成する際、変更を移動した後、元の作業コピーの追跡対象の変更をリセットし、未追跡ファイルを削除します",
	},
	"worktree.onStart": {
		label: "起動時の worktree",
		description: "新しい対話セッションを、新しくリンクした worktree で開始するかどうか",
	},
	"worktree.onExit": {
		label: "終了時の worktree",
		description: "omp の起動後に作成された worktree（起動時または `/wt` コマンドによるもの）を終了時にどう処理するか",
	},
	"task.isolation.apply": {
		label: "分離タスクの変更を適用",
		description:
			"分離タスクで成功した変更を親の作業コピーに自動適用します。無効にすると、パッチまたはブランチの成果物を保持します。",
	},
	"task.isolation.merge": {
		label: "分離タスクのマージ方式",
		description: "分離タスクの変更を統合する方法（パッチの適用またはブランチのマージ）",
	},
	"task.isolation.commits": {
		label: "分離タスクのコミット形式",
		description: "子リポジトリ内の変更に使用するコミットメッセージの形式（共通または AI 生成）",
	},
	"worktree.base": {
		label: "worktree のルートディレクトリ",
		description:
			"エージェントが管理する worktree のルートディレクトリです。タスク分離用コピー、`github` の PR チェックアウト、`omp worktree` のクリーンアップはすべてここを使用します。未設定の場合は ~/.omp/wt を使用します。絶対パスまたは ~ を起点とするパスが必要で、相対パスは無視されます。環境変数 OMP_WORKTREE_DIR がこの値より優先されます。",
	},
	"task.eager": {
		label: "タスク委任の積極性",
		description: "サブエージェントへの作業委任の積極性",
	},
	"task.batch": {
		label: "タスクのバッチ呼び出し",
		description:
			"task ツールをバッチ形式に切り替えます。1 回の呼び出しで { context, tasks[] } を渡し、各項目に 1 つのサブエージェントを割り当てます。項目ごとにエージェントを指定でき（既定はセッションの起動ポリシーに従うエージェント）、項目ごとに分離され、必須の共有コンテキストが各タスクの先頭に追加されます。async.enabled=true の場合、各起動は通常のアイドル／一時停止ライフサイクルを持つ独立したバックグラウンドエージェントとして実行されます。それ以外の場合、呼び出しは統合結果を待つ間ブロックされます。無効にすると、単一起動のフラットなスキーマに戻ります。",
	},
	"task.structured": {
		label: "構造化されたタスク結果",
		description:
			"task ツールに outputSchema/schemaMode パラメーターを追加し、yield ツール経由でサブエージェントの結果を返します。結果は呼び出し元またはサブエージェントの出力スキーマに従って検証されます。無効の場合、task のサブエージェントには yield ツールがなく、structured: true パラメーターを持つエージェントを除き、最終メッセージをプレーンテキストで返します。eval の agent()/workpool の実行は常に構造化された結果を返します。",
	},
	"task.speculativeLaunch": {
		label: "タスクの先行起動",
		description:
			"バッチ内の各サブエージェントを、その tasks[] 項目のストリーミングが完了した時点で起動し、task 呼び出し全体の完了を待ちません。完了した呼び出しが検証に失敗した場合、ブロックされた場合、または引数が変わった場合、起動済みのエージェントは停止します。task の自動承認が有効で、拡張機能のツールライフサイクルハンドラーがないことが必要です。",
	},
	"task.enableEffort": {
		label: "タスクごとの推論強度",
		description:
			"task 起動時に任意の effort パラメーターを追加し、呼び出し元エージェントが各サブエージェントの推論強度を上書きできるようにします",
	},
	"task.maxConcurrency": {
		label: "タスクの最大同時実行数",
		description: "同時に実行できるサブエージェントの最大数",
	},
	"task.enableLsp": {
		label: "サブエージェントの LSP",
		description:
			"task ツールで起動したサブエージェントに lsp ツールの使用を許可します。サブエージェントのコストを抑えるため、既定では無効です。LSP を活用した委任が追加トークンに見合う場合に有効にしてください。",
	},
	"task.maxRecursionDepth": {
		label: "タスクの最大再帰深度",
		description: "サブエージェントがさらにサブエージェントを起動できる深さ",
	},
	"task.maxRuntimeMs": {
		label: "サブエージェントの最大実行時間",
		description:
			"各サブエージェントの実経過時間のハード制限（ミリ秒）。0 にすると制限を無効にします。出力レベルのウォッチドッグでは検出できないプロバイダー側のストリーム停止に対する追加の保護で、発動すると「タイムアウト」を理由とする通常のサブエージェント停止が行われます。",
	},
	"task.completionProbe": {
		label: "サブエージェントの完了見込み確認",
		description:
			"実行中のサブエージェントに、/btw のようなキャッシュ可能な補助リクエストで完了見込みを尋ねます。2、5、10、30 分後、その後は 1 時間ごとに実行します。見込みは wait ビューと task ビューのサブエージェントの横に表示されます。対象は対話セッションのメインエージェントが起動したサブエージェントのみです。print、RPC、ACP、SDK での実行時は確認しません。",
	},
	"task.agentIdleTtlMs": {
		label: "エージェントのアイドル TTL",
		description:
			"アイドル状態のサブエージェントをメモリに保持し、ディスクへ退避して一時停止するまでの時間（ミリ秒）。一時停止したエージェントは、メッセージの受信時または再開時に自動復元されます。0 にすると、終了までアイドル状態のエージェントをメモリに保持します。",
	},
	"task.softRequestBudget": {
		label: "サブエージェントのリクエスト数ソフト制限",
		description:
			"各サブエージェントのリクエスト数（1 回の実行中のアシスタントリクエスト数）のソフト制限です。超過すると完了を促す指示が追加されます（task.softRequestBudgetNotice を参照）。制限の 1.5 倍に達すると実行が強制停止され、エージェントは途中結果を引き継ぐ必要があります。0 にすると制限を無効にします。組み込みの scout/sonic エージェントには、より低い個別制限が適用されますが、この値がそれより低い場合はこちらが適用されます。task.agentSoftRequestBudget の項目は、指定したエージェントについてこの制限を上書きします。",
	},
	"task.agentSoftRequestBudget": {
		label: "エージェント別リクエスト数ソフト制限",
		description:
			"エージェント名ごとに task.softRequestBudget を上書きします。0 にすると、そのエージェントの保護を無効にします。",
	},
	"task.softRequestBudgetNotice": {
		label: "リクエスト数ソフト制限の通知",
		description:
			"サブエージェントがリクエスト数のソフト制限を超えたときに指示を追加し、制限の 1.5 倍で強制停止される前に完了するよう求めます。",
	},
	"task.maxEffort": {
		label: "起動時の最大推論強度",
		description:
			"task 経由の起動で effort パラメーターに許可する推論強度の上限です。値を低くすると、呼び出し元エージェントがサブエージェントにこの上限を超える値を設定できなくなります。既定値ではモデルの全範囲を維持します。",
	},
	"task.disabledAgents": {
		label: "無効なエージェント",
	},
	"task.agentModelOverrides": {
		label: "エージェント別のモデル設定",
	},
	"task.agentServiceTierOverrides": {
		label: "エージェント別のサービスティア設定",
	},
	"task.agentCompactionThresholdOverrides": {
		label: "エージェント別のコンテキスト圧縮しきい値",
	},
	"task.agentAccountPools": {
		label: "エージェント別のアカウントプール",
	},
	"task.agentPrewalk": {
		label: "エージェントの事前探索",
	},
	"task.agentAdvisor": {
		label: "エージェントのアドバイザー",
	},
	"task.prewalk": {
		label: "通常タスクの Prewalk",
		description:
			"組み込みの通常の `task` サブエージェントで Prewalk を有効にします。選択したモデルで起動して計画と実装を開始し、最初の編集または書き込み時に 'smol' ロールへ作業を引き継ぎます。エージェント別の上書き（/agents ハブで設定する task.agentPrewalk）と、カスタムエージェントのフロントマター `prewalk` は、この切り替えとは独立して動作します。",
	},
	"task.showResolvedModelBadge": {
		label: "選択されたモデルを表示",
		description: "task ウィジェットのステータス行に、各サブエージェントの実際のモデル ID を表示します",
	},
	"plan.enabled": {
		label: "計画モード",
		description: "実行前に読み取り専用で調査と計画を行う計画モードを有効にします",
	},
	"plan.defaultOnStartup": {
		label: "計画モードで開始",
		description: "新しいセッションの開始時に、自動的に計画モードへ切り替えます",
	},
	"plan.autosave": {
		label: "計画を自動保存",
		description: "計画モードの終了後、確定した計画をディスクに自動保存します",
	},
	"plan.autosaveDir": {
		label: "自動保存ディレクトリ",
		description:
			"計画の自動保存先ディレクトリ。~ を含むパス、絶対パス、cwd からの相対パスに対応します。空欄の場合は <project>/.omp/plans/ を使用します。",
	},
	"goal.enabled": {
		label: "目標モード",
		description: "セッションごとの目標モードと非表示の goal ツールを有効にします",
	},
	"goal.statusInFooter": {
		label: "フッターの目標ステータス",
		description: "ステータス行の目標インジケーターの横にトークン上限を表示します",
	},
	"goal.continuationModes": {
		label: "目標の継続モード",
		description: '有効な目標がターン間で自動継続できる実行モード（"interactive", "rpc"）',
	},
	"title.icons": {
		label: "タイトルアイコン",
		description:
			"自動生成される新しいセッションタイトルや /rename で設定するタイトルの先頭に付けるアイコンと短縮コード",
	},
	"title.generator": {
		label: "タイトル生成方法",
		description: "ユーザーのメッセージから、名前のないセッションのタイトルを生成する方法",
	},
	"title.refreshOnReplan": {
		label: "再計画時にタイトルを更新",
		description:
			"todo init による再計画後、ユーザーがタイトルを設定していない場合に、自動生成されたセッションタイトルを自動更新します",
	},
	extensions: {
		label: "拡張機能",
	},
	disabledExtensions: {
		label: "無効な拡張機能",
	},
	"skills.registryUrl": {
		label: "スキルレジストリ",
		description:
			"`omp skill` コマンドがスキルのインストール、検索、公開に使用する Skillshare レジストリ（https://host[:port]）",
	},
	"skills.enabled": {
		label: "スキルを有効化",
	},
	"skills.enableSkillCommands": {
		label: "スキルコマンド",
		description: "スキルを /skill:name コマンドとして登録します",
	},
	"skills.enableCodexUser": {
		label: "Codexのユーザースキルを有効化",
	},
	"skills.enableClaudeUser": {
		label: "Claudeのユーザースキルを有効化",
	},
	"skills.enableClaudeProject": {
		label: "Claudeのプロジェクトスキルを有効化",
	},
	"skills.enablePiUser": {
		label: "Piのユーザースキルを有効化",
	},
	"skills.enablePiProject": {
		label: "Piのプロジェクトスキルを有効化",
	},
	"skills.enableAgentsUser": {
		label: "Agentsのユーザースキルを有効化",
	},
	"skills.enableAgentsProject": {
		label: "Agentsのプロジェクトスキルを有効化",
	},
	"skills.customDirectories": {
		label: "スキルのカスタムディレクトリ",
	},
	"skills.ignoredSkills": {
		label: "無視するスキル",
	},
	"skills.includeSkills": {
		label: "読み込むスキル",
	},
	"commands.enableClaudeUser": {
		label: "Claude ユーザーコマンド",
		description: "~/.claude/commands/ からコマンドを読み込みます",
	},
	"commands.enableClaudeProject": {
		label: "Claude プロジェクトコマンド",
		description: ".claude/commands/ からコマンドを読み込みます",
	},
	"commands.enableOpencodeUser": {
		label: "OpenCode ユーザーコマンド",
		description: "~/.config/opencode/commands/ からコマンドを読み込みます",
	},
	"commands.enableOpencodeProject": {
		label: "OpenCode プロジェクトコマンド",
		description: ".opencode/commands/ からコマンドを読み込みます",
	},
	"extensionHandlers.toolCallTimeoutMs": {
		label: "ツール呼び出しハンドラーのタイムアウト（ミリ秒）",
		description:
			"拡張機能の tool_call ハンドラーの実行時間に適用する、正の有限タイムアウト値です。無効な値の場合は 30000 ミリ秒を使用し、OMP ダイアログの待機時間は含めません",
	},
	"exa.enabled": {
		label: "Exaを有効化",
		description: "Exa ウェブ検索プロバイダーを有効にします",
	},
	"exa.searchDelayMs": {
		label: "Exa 検索の遅延",
		description: "Exa ウェブ検索リクエスト間の最小間隔（ミリ秒）。0 にすると遅延を無効にします",
	},
	"searxng.endpoint": {
		label: "SearXNG エンドポイント",
		description: "ウェブ検索に使用するセルフホストの SearXNG インスタンスのベース URL",
	},
	"searxng.token": {
		label: "SearXNGのトークン",
	},
	"searxng.basicUsername": {
		label: "SearXNGの基本認証ユーザー名",
	},
	"searxng.basicPassword": {
		label: "SearXNGの基本認証パスワード",
	},
	"searxng.categories": {
		label: "SearXNGの検索カテゴリ",
	},
	"searxng.engines": {
		label: "SearXNGの検索エンジン",
	},
	"searxng.language": {
		label: "SearXNGの検索言語",
	},
	"searxng.safesearch": {
		label: "SearXNGのセーフサーチ",
	},
	"browser.enabled": {
		label: "ブラウザー",
		description:
			"スクリプト（Puppeteer）で Chromium を自動操作するための browser eval の prelude モジュールを有効にします",
	},
	"browser.cdpUrl": {
		label: "ブラウザーの CDP URL",
		description:
			"ブラウザーを起動せずに接続するための既定の HTTP CDP 検出エンドポイント（例: http://127.0.0.1:9222）。ツール呼び出しで明示的に設定された app.cdp_url または app.path パラメーターが優先されます。",
	},
	"browser.relay": {
		label: "ブラウザーリレー",
		description:
			"omp のブラウザーリレー経由で Chrome のタブを操作します。拡張機能は一度だけインストールしてください（`omp browser-relay install`）。browser prelude が必要とすると、リレーサーバーが自動起動します。ブラウザーの CDP URL より優先されます。PI_BROWSER_RELAY=0 または PI_BROWSER_RELAY=1 を設定すると、この設定を上書きできます。",
	},
	"browser.relayUrl": {
		label: "ブラウザーリレーの URL",
		description: "omp ブラウザーリレーのエンドポイント（既定値: http://127.0.0.1:9224）。",
	},
	"browser.headless": {
		label: "ヘッドレスブラウザー",
		description: "ブラウザーをヘッドレスモードで起動します（無効にするとブラウザーの画面を表示します）",
	},
	"browser.cmux": {
		label: "cmux ブラウザー",
		description:
			"cmux ソケットがある場合、cmux の WKWebView サーフェスを使用してブラウザーを自動操作します。PI_BROWSER_CMUX=0 または PI_BROWSER_CMUX=1 を設定すると、この設定を上書きできます。",
	},
	"browser.tern": {
		label: "Tern ブラウザー",
		description:
			"Tern ペイン内では、ヘッドレス Chromium の代わりに、omp ペインに重なるピクチャーインピクチャーウィンドウ（埋め込み WebView）としてブラウザーのタブを開きます。Tern ウィンドウが利用できない場合は Chromium を使用します。明示的に設定した app パラメーター、リレー、ブラウザーの CDP URL が優先されます。app.tern:false は、その 1 回の起動についてこのモードを無効にします。PI_BROWSER_TERN=0 または PI_BROWSER_TERN=1 を設定すると、この設定を上書きできます。",
	},
	"browser.freezeOnTurnEnd": {
		label: "応答ターン終了時にブラウザーのタブを一時停止",
		description:
			"応答ターンの終了後、OMP が管理するバックグラウンドのブラウザータブを一時停止し、待機中にページのアニメーションが CPU/GPU を消費しないようにします。タブは次に使用するときに自動で再開します。対象外にするには、開くときに persist:true を指定してください。",
	},
	"browser.idleCloseSec": {
		label: "ブラウザーのアイドル終了時間",
		description:
			"OMP のバックグラウンドのブラウザータブと Tern のピクチャーインピクチャーのブラウザーウィンドウを、指定した秒数以上アイドル状態が続くと閉じます（0 = 閉じない。ただしセッション終了時には閉じます）。relay、CDP、単独で起動したブラウザー、および他のセッションのタブには影響しません。",
	},
	"browser.screenshotDir": {
		label: "スクリーンショットの保存先",
		description:
			"スクリーンショットの保存先フォルダー。未設定の場合は一時ファイルに保存します。~ に対応しています。例: ~/Downloads、~/Desktop、/sdcard/Download（Android）",
	},
	"ida.enabled": {
		label: "IDA Proを有効化",
		description:
			"`read` コマンドで読み込んだ実行ファイルを IDA Pro（idalib）で開き、`ida` ツールを有効にします。IDA がインストールされていない場合、この設定は無効です。",
	},
	"ida.python": {
		label: "IDA 用 Python",
		description: "ida_domain と idapro をインポートできる Python インタープリター。空欄の場合は自動検出します。",
	},
	"ida.installDir": {
		label: "IDA のインストール先",
		description:
			"libidalib を含むフォルダー。IDADIR としてエクスポートされます。空欄の場合は自動検出します（$IDADIR、ida-config.json、標準のインストール先）。",
	},
	"ida.maxOpen": {
		label: "IDA データベースの最大同時オープン数",
		description:
			"プロジェクトごとに同時に開ける IDA データベースの最大数（omp ps に表示される omp.ida.* デーモン）。上限に達して次のデータベースを開くと、最後のアクセスから最も長くアイドル状態にあるデータベースを保存して閉じます。",
	},
	"ida.idleCloseSec": {
		label: "IDA データベースのアイドル終了時間",
		description:
			"指定した秒数以上アイドル状態が続く IDA データベースを保存して閉じます（0 = 閉じない）。再度開くと exec 名前空間はリセットされます。",
	},
	"mcp.enableProjectConfig": {
		label: "MCP プロジェクト設定",
		description: "プロジェクトのルートから .mcp.json/mcp.json を読み込みます。",
	},
	"mcp.startupTimeoutMs": {
		label: "MCP 起動待機時間",
		description: "MCP ツールの初回検出時に待機する時間（ミリ秒）。0 の場合は接続が安定するまで待機します。",
	},
	"mcp.renderMarkdownResults": {
		label: "MCP 結果を Markdown 表示",
		description: "JSON 以外の MCP テキスト結果を、会話履歴内で Markdown として表示します。",
	},
	"mcp.notifications": {
		label: "MCP 更新の挿入",
		description: "MCP リソースの更新をエージェントとの会話に挿入します。",
	},
	"mcp.notificationDebounceMs": {
		label: "MCP 通知の集約時間",
		description: "MCP リソースの更新をまとめてからチャットに挿入するまでの時間（ミリ秒）。",
	},
	"images.urls.enabled": {
		label: "画像を URL で送信",
		description:
			"設定されたサーバーを順に使って送信画像を公開し、URL 経由で画像を取得するプロバイダーには、埋め込みの base64 データではなく短いリンクを送信します。すべてのサーバー、またはプロバイダーへのアップロードが失敗した場合は、自動的に画像を埋め込んで送信します。",
	},
	"images.urls.backends": {
		label: "画像 URL サーバー",
		description: "プロバイダーがアクセスできる画像を公開する送信先の優先順位付きリスト。",
	},
	"images.urls.options": {
		label: "画像URLのオプション",
	},
	"images.urls.credentials": {
		label: "画像URLの認証情報",
	},
	"images.urls.command": {
		label: "画像アップロードコマンド",
		description:
			"アップロードサーバー用のコマンド引数テンプレート。{file} は画像のパス、{mime}/{ext} は任意のパラメーターです。stdout に出力された最後の URL を使用します（例: pasta -b -f {file}）。",
	},
	"images.urls.publicBaseUrl": {
		label: "画像の公開ベース URL",
		description: "blob サーバーを指す外部向けベース URL（ssh では必須、direct では任意）。",
	},
	"images.urls.ttlHours": {
		label: "画像 URL の有効期間（時間）",
		description:
			"ローカルサーバー上の画像 URL の有効期間は、会話内で最後に送信した時点から計算します。会話を再開すると、同じリンクの有効期間がリセットされます。0 の場合、broker の稼働中はリンクを利用できます。",
	},
	"images.urls.bindHost": {
		label: "画像 URL のバインドアドレス",
		description:
			"blob サーバーがバインドするアドレス。トンネルの場合はループバック、直接配信の場合は 0.0.0.0 を使用します。",
	},
	"images.urls.sshTarget": {
		label: "画像 URL の SSH 接続先",
		description: "ssh リバースフォワーディングの接続先（user@host）。",
	},
	"images.urls.sshRemotePort": {
		label: "画像 URL の SSH リモートポート",
		description: "ssh リバースフォワーディングが待ち受け、Web サーバーから転送されるリモートポート。",
	},
	"secrets.enabled": {
		label: "機密情報のマスキング",
		description:
			"auto: 貼り付けた機密情報と @s: 参照を隠します。on: 環境変数、secrets.yml、組み込みの認証情報パターンも検査します。off: 保護を無効にします。",
	},
	"stt.enabled": {
		label: "音声の文字起こし",
		description: "マイクからの音声入力と文字起こしを有効にします。",
	},
	"stt.language": {
		label: "音声認識の言語",
		description:
			"ベトナム語には vi を指定します。空欄の場合はモデルが自動判別します。英語専用モデルでは、この設定は無視されます。",
	},
	"stt.submitTrigger": {
		label: "認識した音声の送信条件",
		description:
			"読み上げたテキストを自動送信するタイミングを選択します: 自動送信しない、離したとき（2 語以上）、離したときに文が完結していれば送信、「送信」と言ったとき。",
	},
	"collab.relayUrl": {
		label: "リレー URL",
		description: "/collab 用のリレー（wss://host[:port]）。",
	},
	"collab.webUrl": {
		label: "Web UI の URL",
		description:
			"/collab リンク用のブラウザー UI。空欄の場合は collab.relayUrl を使用します。http:// を明示的に指定した場合は localhost でのみ動作します。",
	},
	"collab.displayName": {
		label: "表示名",
		description: "他の共同作業者に表示される名前（デフォルト: OS のユーザー名）。",
	},
	"collab.autoStart": {
		label: "自動起動",
		description:
			"各対話型セッションの起動時に、collab.relayUrl 経由でセッションをホストし、ローカルレジストリ（omp collab list）に公開します。セッションを切り替えるとルームも変わります。",
	},
	"share.serverUrl": {
		label: "公開サーバー",
		description:
			"/share によるアップロードと閲覧用のベースアドレス（暗号化した blob をアップロードして閲覧します。リンク形式は <base>/<id>#<key>）。",
	},
	"share.store": {
		label: "公開データの保存先",
		description: "/share が暗号化したセッション blob をアップロードする場所。",
	},
	"share.redactSecrets": {
		label: "公開時に機密情報を削除",
		description:
			"アップロード前に、/share のスナップショットを機密情報マスキングツールで処理します（secrets.* の設定を使用）。",
	},
	"stream.serverUrl": {
		label: "ストリーミングサーバー",
		description:
			"`omp stream` 用の配信サーバー（https://host[:port]）。視聴者は <base>/<Stencil のユーザー名> にアクセスします。",
	},
	"stream.redactPatterns": {
		label: "追加の削除パターン",
		description:
			"env/secrets.yml の値や組み込みの認証情報パターンに加え、ストリームの各行から削除する内容を指定する追加の正規表現。",
	},
	"commit.mapReduceEnabled": {
		label: "コミットのMapReduce処理を有効化",
	},
	"commit.mapReduceThreshold": {
		label: "コミットのMapReduce処理しきい値",
	},
	"commit.mapBatchTokenBudget": {
		label: "コミットのマップ処理バッチのトークン予算",
	},
	"commit.cacheEnabled": {
		label: "コミットキャッシュを有効化",
	},
	"commit.cacheTtlDays": {
		label: "コミットキャッシュの有効日数",
	},
	"commit.changelogMaxDiffChars": {
		label: "変更履歴生成に使う差分の最大文字数",
	},
	"gc.blobs": {
		label: "不要なブロブの削除",
	},
	"gc.archive": {
		label: "不要なアーカイブの削除",
	},
	"gc.wal": {
		label: "不要なWALの削除",
	},
	"gc.coldArchiveAfterDays": {
		label: "コールドアーカイブへの移行日数",
	},
	"gc.retainNewestGlobal": {
		label: "全体で保持する最新履歴数",
	},
	"gc.retainNewestPerCwd": {
		label: "作業ディレクトリごとに保持する最新履歴数",
	},
	"gc.stale": {
		label: "古い履歴の削除",
	},
	"gc.staleRetainNewest": {
		label: "古い履歴のうち保持する最新件数",
	},
	"gc.staleRetainDays": {
		label: "古い履歴の保持日数",
	},
	"gc.compress": {
		label: "未使用のセッションを圧縮",
		description:
			"ファイルシステムの透過的圧縮（APFS、NTFS）を使い、未使用のセッションファイルをその場で書き換えます。明示的に有効にする必要があります。",
	},
	"gc.compressAfterDays": {
		label: "N 日以上経過したセッションを圧縮",
		description: "指定した日数を超えてアクセスされていないセッションファイルを圧縮します（デフォルト: 7 日）。",
	},
	"advisor.continueSeverity": {
		label: "アドバイザーによる再開のしきい値",
		description:
			"最終回答後にエージェントを再開させるアドバイザーノートの最低重大度。しきい値未満のノートは履歴末尾のカードとして残り、次のメッセージでエージェントに渡されます。",
	},
	"computer.takeover": {
		label: "コンピューター操作の制御引き継ぎ",
		description:
			"ウィンドウへの入力時に、バックグラウンドで操作する代わりに実際のカーソルとキーボードの制御を引き継ぎます（Escape で停止）。",
	},
	"sharpshooter.minPromptLength": {
		label: "Sharpshooter の最小メッセージ長",
		description:
			"ユーザーメッセージがこの文字数未満の場合、Sharpshooter による抽出をスキップします（デフォルト: 16）。",
	},
	"btw.inject": {
		label: "サイド質問をメインモデルに送信",
		description:
			"サイド質問への回答ができると、元の質問や作成した指示をメインモデルに送るボタンを表示します。自動では送信しません。",
	},
	"hindsight.globalScope": {
		label: "Hindsight のグローバルスコープ",
		description:
			"retain と learn で scope: global を使用できるようにします。メモリはプロジェクトタグなしで保存され、すべてのプロジェクトで想起されます。global または per-project-tagged スコープが必要です。",
	},
	"judgment.attemptTimeoutMs": {
		label: "判定モデルの試行ごとのタイムアウト（ms）",
		description:
			"フォールバックが設定されている場合、判定モデルがこの時間内（デフォルト: 3000 ms）に応答しなければフォールバックに切り替え、遅いルートは一時的にスキップします。",
	},
	"prewalk.from": {
		label: "Prewalk の計画モデル",
		description: "/prewalk restart が計画のために戻るモデルまたはロール（デフォルト: '@default'）。",
	},
	"prewalk.into": {
		label: "Prewalk の委任先",
		description:
			"最初の編集または書き込み時に Prewalk が作業を引き継ぐモデルまたはロール（デフォルト: '@smol'）。/prewalk、/prewalk restart、「Prewalk を有効にする」、--prewalk に適用されます。自動 Prewalk は専用の委任先を使用します。",
	},
	"providers.openai-codex.daybreak": {
		label: "Codex Daybreak Blue",
		description:
			"対象の ChatGPT アカウントで Daybreak Blue アクセスプログラムへの参加を自動的にリクエストします。OpenAI は Daybreak Blue セッションの内容をモデル改善に使用する場合があります。個別の Daybreak Blue モデル（gpt-daybreak-blue-*）には適用されず、それらは引き続き Daybreak セッションとして動作する場合があります。",
	},
	"task.judgeRouting": {
		label: "Judge によるモデルルーティング",
		description:
			"有効にすると、モデルが固定されていないサブエージェントの作業説明の短い抜粋を、ネイティブの Judge サービスに送信します。会話履歴や共有コンテキストは送信しません。Judge が選べるのは、設定で許可済みのチャットモデルのルートのみです。固定された選択が常に優先されます。Judge が利用できない、または選択しない場合は、Core が通常どおりルーティングします。プロジェクトがユーザーに代わってこの設定を有効にすることはできません。",
	},
	"task.perCallModel": {
		label: "呼び出しごとのモデル",
		description:
			"サブエージェントの呼び出しで、厳密なセレクター provider/model-id[@upstream][:level] によりモデルを選択できるかどうかを指定します。@upstream の固定はモデルの識別情報の一部であり、アグリゲーターのみが対応しています。設定ですでに参照されているモデルのみ受け付けます。プロジェクト設定ではこの機能を無効にできますが、有効にすることはできず、モデルを承認することもありません。",
	},
	"task.perCallModelAllow": {
		label: "呼び出しごとの許可モデル",
		description:
			"厳密なセレクター: `provider/model-id`。`@upstream` は固定された OpenRouter/Vercel ルートでのみ使用できます（例: `openrouter/x@y`）。リストが設定されている場合、呼び出しのモデルはそのリストに含まれている必要があります。空のリストでは、設定で許可済みのすべてのモデルを使用できます。プロジェクトのリストでは、このリストを絞り込むことのみ可能です。",
	},
	"title.refreshAfterPrompts": {
		label: "N 回のプロンプトごとにタイトルを更新",
		description:
			"時間ではなく、ユーザーのプロンプト数で数えます。0 は無効です。指定した回数ごとに、判定モデルが自動生成されたセッションタイトルと会話の整合性を確認し、合わなければ新しいタイトルを生成します。ユーザーが付けたタイトルは置き換えません。",
	},
	"magicKeywords.chillax": {
		label: "chillax キーワード",
		description:
			"chillax を単独で入力すると、推論をモデルの最小努力レベルに下げ、非表示の通知を追加します。メッセージごとの努力レベルに対応するモデルでは、ターンの途中でも適用されます。",
	},
	"codexResets.autoRedeem5h": {
		label: "保存済み Codex リセットの自動使用（5 時間）",
		description:
			"5 時間枠のみの制限時、および有効期限が近いクレジットで、完全にカバーされるチャット枠の最長が 5 時間の場合に、保存済みの Codex リセットを使用します。未設定では確認し、確認なしでは決して使用しません。「はい」では確認せず使用し、「いいえ」では使用しません。",
	},
	"codexResets.autoRedeemWeekly": {
		label: "保存済み Codex リセットの自動使用（週間）",
		description:
			"週間制限時、および有効期限が近いクレジットで、完全にカバーされるチャット枠の最長が 1 週間の場合に、保存済みの Codex リセットを使用します。短い 429 待機時間だけで検出された制限には、両方の Codex 枠が必要です。未設定では確認し、確認なしでは決して使用しません。「はい」では確認せず使用し、「いいえ」では使用しません。",
	},
	"claudeResets.autoRedeem5h": {
		label: "保存済み Claude リセットの自動使用（5 時間）",
		description:
			"5 時間枠のみの制限時、および有効期限が近い付与枠で、完全にカバーされる上限の最長が 5 時間の場合に、Claude Cedar または Juniper リセットを使用します。未設定では確認し、確認なしでは決して使用しません。「はい」では確認せず使用し、「いいえ」では使用しません。",
	},
	"claudeResets.autoRedeemWeekly": {
		label: "保存済み Claude リセットの自動使用（週間）",
		description:
			"週間制限または個別モデルの制限時、および有効期限が近い付与枠で、完全にカバーされる上限の最長が 1 週間の場合に、Claude Cedar リセットを使用します。未設定では確認し、確認なしでは決して使用しません。「はい」では確認せず使用し、「いいえ」では使用しません。",
	},
	"claudeResets.autoRedeemFable": {
		label: "Claude Fable リセットの自動使用",
		description:
			"Fable の週間上限と 5 時間枠を回復する、初期の Claude Fable リセットを使用します。これらはこの設定のみで管理されます。未設定では確認し、確認なしでは決して使用しません。「はい」では確認せず使用し、「いいえ」では使用しません。",
	},
	"task.autoParallel": {
		label: "自動並列化",
		description:
			"新しい最上位プロンプトごとに、どの部分を並列実行できるかを「judge」ロールのネイティブ判定モデルに問い合わせます。ネイティブ判定モデルと task ツールが必要です。利用できない場合は判定しません。",
	},
	"task.steps": {
		label: "タスクの順次ステップ",
		description:
			"タスクは単一の `task` の代わりに、順序付きの `steps` を受け取ります。サブエージェントには最初のステップが渡され、以降のステップは直前のステップが完了してから渡されます。ステップが 4 つを超える場合、最初のメッセージには 2 つ以上のステップが含まれます。最後のステップの結果がタスクの結果になります。",
	},
	"browser.webkit": {
		label: "WebKit ブラウザー",
		description:
			'エンジンがインストール済みの場合、管理対象の Chromium ではなく、omp 独自のヘッドレス WebKit エンジンでブラウザータブを開きます（ブラウザーがない場合、omp は Chrome for Testing より先に ~/.o2/lib/abkit にダウンロードします。「ブラウザーの WebKit パス」を参照）。エンジンにビューがない環境や、エンジンで起動できないタブでは、引き続き Chromium で表示用ブラウザーを開きます。明示的に指定したアプリ、リレー、Browser CDP URL、Tern、cmux が優先されます。アプリに "chromium" を指定すると、その起動ではこの仕組みを使いません。PI_BROWSER_WEBKIT=0 または PI_BROWSER_WEBKIT=1 で上書きできます。',
	},
	"browser.webkitPath": {
		label: "ブラウザーの WebKit パス",
		description:
			"omp の WebKit エンジンのホスト実行ファイル、または ABKit エンジンのディレクトリ（実行ファイル名は ABHost、Windows では ABHost.exe）。未設定の場合、インストール済みの ~/.o2/lib/abkit/ABHost（Windows では ABHost.exe）を起動します。~ に対応しています。PI_BROWSER_WEBKIT_PATH がこの値を上書きします。",
	},
	"find.hitThreshold": {
		label: "ファイル検索のヒット数しきい値",
	},
	"gc.autoCompress": {
		label: "自動圧縮",
	},
	"gc.stripAfterDays": {
		label: "詳細データの削除までの日数",
	},
	"models.noJudge": {
		label: "判定対象外のモデル",
	},
	"models.noSpotlight": {
		label: "Spotlight対象外のモデル",
	},
	"session.maxCost": {
		label: "セッションの費用上限",
	},
	"session.warnCost": {
		label: "セッションの費用警告しきい値",
	},
	shellCommandPrefix: {
		label: "シェルコマンドの接頭辞",
	},
	"skills.manualSkills": {
		label: "手動で呼び出すスキル",
	},
	"spotlight.experiment.scoreFree": {
		label: "Spotlight実験のスコア不要モード",
	},
	"spotlight.timeoutMs": {
		label: "Spotlightのタイムアウト（ミリ秒）",
	},
	systemPromptTemplates: {
		label: "システムプロンプトのテンプレート",
	},
	"task.agentPrewalkAuto": {
		label: "エージェントの自動事前探索",
	},
	"async.printWake": {
		label: "タスク結果の出力を継続",
		description:
			"出力モード（-p、--mode json）で、この実行のバックグラウンドタスクが動作中なら最後のプロンプトの後も実行を続け、各タスクの結果を使って同じセッションで新しいターンを開始します。待機中のタスクも結果もなくなると終了します。オフの場合、出力モードはプロンプトの処理後に終了し、実行中のタスクをキャンセルします。",
	},
	"auth.unpausedProviders": {
		label: "一時停止を解除したプロバイダー",
		description:
			"一時停止されたプロバイダーを再び有効にし、ログイン、トークン更新、保存済み認証情報の使用を再開します。一時停止ごとに、受け入れるアカウントリスクが明示されます。プロジェクト設定からは設定できません。",
	},
	"bash.allowedEnvVars": {
		label: "許可する Bash 環境変数",
		description:
			"bash.patterns の許可ルールとの照合時に、先頭の KEY=VALUE プレフィックスとして許可する環境変数の正確な名前（ワイルドカード不可）。値はすべて受け入れられるため、無害なビルド／テスト用変数のみを指定してください。実行方法を変更する変数（PATH、LD_PRELOAD、BASH_ENV、*_RUNNER、*_WRAPPER）は、任意のコマンド実行を可能にします。",
	},
	"commit.enabled": {
		label: "選択的コミット",
		description:
			"eval のコミット用プリリュードと /commit を有効にします。このエージェントとそのサブエージェントが書いた行だけをコミットします。",
	},
	"composer.predictionAlternatives": {
		label: "予測候補",
		description:
			"1 件ではなく最大 4 件の異なる予測を、可能性の高い順に要求します。入力中の下書きに一致する最初の予測を薄い文字で表示します。予測を挿入した後、⇥ をもう一度押すと別の候補を選べます。同じ 1 回のリクエストで出力トークンが少し増えます。",
	},
	"disassembler.backend": {
		label: "逆アセンブラー",
		description:
			"read の解析セレクターと eval の dsm 名前空間で使うバックエンド。実行ファイルをそのまま読み取る場合はメタデータのみ表示します。自動では、インストール済みなら IDA Pro、それ以外は Ghidra（初回解析時にダウンロード）を使います。",
	},
	"disassembler.idleCloseSec": {
		label: "アイドル時のクローズ待機時間",
		description:
			"参照されていないデータベースが指定秒数を超えてアイドル状態になったら、保存して閉じます（0 = 閉じない）。保持中の dsm ハンドルは開いたままです。再度開くと exec 名前空間はリセットされます。",
	},
	"disassembler.maxOpen": {
		label: "同時に開くデータベースの上限",
		description:
			"プロジェクトごとに同時に開けるデータベース（omp ps に表示される omp.ida.* / omp.ghidra.* デーモン）の上限。追加で開くと、参照されていないアイドル状態のものを閉じます。保持中の dsm ハンドルは、使い終わったら閉じてください。",
	},
	"display.advisorCollapsedLines": {
		label: "折りたたみ時のアドバイザー表示行数",
		description:
			"折りたたまれたアドバイザーカードで、見出しの下に表示するメモの最大行数（0 はプレビュー全体を表示。ツール出力の切り替えで展開できます）。",
	},
	"display.shellVisualization": {
		label: "シェルの視覚化",
		description: "bash コマンドを通常のシェルコマンドではなく、対話的な実行ビジュアライゼーションとして表示します。",
	},
	encourageEdits: {
		label: "編集ツールの使用を強制",
		description: "ファイルの変更には edit ツールの使用を必須とし、sed/perl/python による変更を禁止します。",
	},
	"extensionHandlers.modeControl": {
		label: "拡張機能によるモード制御",
		description:
			"拡張機能が ctx.sessionModes.set() を通じて plan、vibe、goal、loop モードを開始・終了できるようにします。モード状態の読み取りは引き続き可能です。",
	},
	"extensionRenderers.assistantText": {
		label: "拡張機能による応答描画",
		description:
			"拡張機能がアシスタントの応答の描画方法を変更し、その場で再描画し、独自リンクのクリックを受け取れるようにします。セッション、エクスポート、モデルのコンテキストでは、書かれた応答がそのまま保持されます。",
	},
	"extensionRenderers.transcriptPresenters": {
		label: "拡張機能による履歴表示",
		description:
			"拡張機能がツール呼び出しなどの会話履歴ブロックを、全体表示、コンパクトな 1 行表示、非表示にできるようにします。セッション、エクスポート、モデルのコンテキストは変わりません。",
	},
	"find.verifyModel": {
		label: "検索検証モデル",
		description:
			"find の文章検証で judge ロールより先に試すモデルセレクター（例：openrouter/liquid/d1-ultra）。ファイル名と概要による順位付けは引き続き judge ロールが担当します。未設定の場合、検証も judge ロールが行います。",
	},
	"ghidra.installDir": {
		label: "Ghidra インストールディレクトリ",
		description:
			"Ghidra 12+ のインストールディレクトリ（Ghidra/application.properties を含む）。空欄の場合は $GHIDRA_INSTALL_DIR、Homebrew の順に使用し、どちらもなければ ~/.omp/ghidra の管理対象ダウンロードを使います。",
	},
	"ghidra.python": {
		label: "Ghidra 用 Python",
		description:
			"pyghidra をインポートできる Python インタープリター。空欄の場合、インストールに付属する wheel から構築した管理対象の venv を使います。",
	},
	"live.apiKey": {
		label: "ライブエンドポイントの API キー",
		description:
			"ライブエンドポイントにのみ送信する Bearer キー。リテラル値、環境変数名、または !command を指定します。",
	},
	"live.endpoint": {
		label: "ライブエンドポイント",
		description:
			"ライブ音声で Codex の代わりに使用する、OpenAI Realtime WebRTC 互換サーバーのベース URL（例：http://127.0.0.1:8080/v1）。空欄の場合は Codex を使います。",
	},
	"mnemopi.embeddingInputType": {
		label: "Mnemopi 埋め込み入力タイプ",
		description:
			"埋め込み API リクエストに input_type（想起には query、保存する記憶には passage）を送信します。NVIDIA NIM の非対称埋め込みモデルでは必須です。",
	},
	"mnemopi.embeddingQueryPrefix": {
		label: "Mnemopi 埋め込みクエリのプレフィックス",
		description:
			"指示調整済みの埋め込みモデル（Qwen3-Embedding、E5）向けに、想起クエリの埋め込み前に付加するテキスト。保存済みの記憶はそのまま埋め込みます。",
	},
	"mnemopi.recallRelevance": {
		label: "Mnemopi 想起の関連性確認",
		description: "自動的に想起された各記憶を挿入する前に、タスクに関連するかを judge ロールのモデルに確認します。",
	},
	"out.enabled": {
		label: "途中応答を有効化",
		description:
			"エージェントが out:// に書き込むことで、ターンを終了せずにタスクの途中で応答を表示できるようにします。未設定の場合、対話型 TUI では有効、出力モード、RPC、ACP では無効です。",
	},
	"ovnfs.path": {
		label: "ovnfs 実行ファイル",
		description:
			"ovnfs 実行ファイル。未設定の場合、PATH 内で `ovnfs` を探します。見つかった場合、独立したコピーにはすべて ovnfs のチェックアウト（サイズにかかわらず約 1 秒で用意できる、ディレクトリのコピーオンライトビュー）を使います。システムプロンプトは git worktree やコピーではなくチェックアウトを開くようエージェントに指示し、隔離されたサブエージェント（許可されており、`isolation.backend` が auto の場合）は元のクローンではなくチェックアウト内で実行されます。",
	},
	"providers.openaiResponsesWebsockets": {
		label: "OpenAI Responses の WebSockets",
		description:
			"カタログで対応している標準 Responses モデルでの利用を有効にします。モデルまたはリクエストで false を指定すると無効になります。",
	},
	"providers.webKeyless": {
		label: "キー不要のウェブサービス",
		description:
			"認証情報なしで使えるサードパーティーサービスによるウェブ検索と URL 読み取りを許可します。対象はキー不要の Parallel、Exa、Firecrawl、Keenable、Perplexity、Jina リーダー、およびスクレイピング型エンジン（Startpage、DuckDuckGo、Ecosia、Google、Mojeek、Hacker News）です。オフの場合、設定済みのサービスだけを使います。",
	},
	"retry.rateLimitWalksChain": {
		label: "レート制限時にフォールバックチェーンをたどる",
		description:
			"レート制限時に、失敗したモデルが推論に署名したターンでも retry.fallbackChains の走査を保留しません。オフ（既定）の場合、そのターンは retry.maxRetries に達するまでレート制限されたモデルを再試行してから、チェーンに進みます。",
	},
	"session.worktreeScope": {
		label: "再開時の worktree 範囲",
		description:
			"再開セレクターの現在のディレクトリに、同じリポジトリの別の worktree のセッションを含めるかを選びます。",
	},
	"spotlight.experiment.enabled": {
		label: "Spotlight 実験",
		description:
			"Stencil Spotlight でツール出力を整形し、find の結果を順位付けするとともに、整形した各結果をセッションに記録します。",
	},
	"task.workerThreads": {
		label: "サブエージェントのワーカースレッド",
		description:
			"サブエージェント用ワーカースレッドの最大数。同時実行が 8 件まではメインスレッドで動作し、9 件でワーカーが 1 つ加わり、以後は件数が倍増するたび（18、36、72）に 1 つ追加されます。ワーカー内のサブエージェントがすべて終了してから 1 分後にワーカーを停止します。0 の場合、すべてメインスレッドで実行します。",
	},
	"todo.midRunNudges": {
		label: "実行中の TODO 更新リマインダー",
		description:
			"タスクのリマインダーを有効にする必要があります。長時間の実行中に TODO リストの更新を促す頻度を設定します。",
	},
	"tools.restrictedFolders": {
		label: "制限対象フォルダー",
		description:
			'承認モードや記憶済みの権限にかかわらず、読み取り、書き込み、編集、検索、コマンドのすべてに明示的な承認が必要なフォルダー。フォルダー自体とその中のすべてが制限対象です。コマンドは実行先ディレクトリに基づいて照合します。パスの JSON リストで指定します。例：["~/secrets"]。',
	},
	"tools.xdevNotices": {
		label: "xd:// マウント通知",
		description:
			"MCP ツールや拡張機能のマウント／解除時に `xd://: mounted …` 通知を表示します。モデルには、次のプロンプトで引き続き変更が伝わります。",
	},
	"tools.commandNotices": {
		label: "ツールコマンドの登録通知",
		description:
			"MCP ツールや拡張機能がコマンドとして登録／解除されたときに通知を表示します。モデルには、次のプロンプトで引き続き変更が伝わります。",
	},
	"tui.colorfulMarkdown": {
		label: "カラフルな Markdown",
		description:
			"テーマの ANSI パレットで、レベル別の見出し、太字、斜体、インラインコード、表の見出しに色を付けます。オフの場合、見出しは単色、太字と斜体はシンプルな表示になります。",
	},
	"tui.completeScrollback": {
		label: "完全なスクロール履歴",
		description:
			"拡大する HUD やダイアログによって画面外に押し出された会話履歴の行を、直接スクロールバックに送ります。縮小すると、会話履歴と入力欄の間に空行が残り、新しい出力で埋まります。",
	},
	"tui.maxFps": {
		label: "最大フレームレート",
		description:
			"ストリーミングテキストを含む TUI の再描画頻度の上限。キー入力への反応は 30 fps を維持するため、入力中の欄は素早く応答します。",
	},
	"tui.motion": {
		label: "モーション",
		description:
			"スピナー、きらめき効果、装飾的な点滅／フェードをまとめて切り替えます。ストリーミングテキストには影響しません（「最大フレームレート」を参照）。指定したスピナー間隔が引き続き優先されます。",
	},
	"tui.renderEmbeds": {
		label: "埋め込み画像とページの表示",
		description:
			"エージェントに <img> による画像表示と <iframe> によるウェブページ表示を促し、リモートアドレスも含めて読み込み、グラフィック対応ターミナルに直接描画します。",
	},
	"tui.spinnerInterval": {
		label: "スピナー間隔（ミリ秒）",
		description:
			"ターミナルのタイトルを含む、すべてのスピナーのフレーム間隔（ミリ秒）。0 は静止した記号を表示します。未設定の場合は「モーション」設定に従います。",
	},
	"update.auto": {
		label: "自動更新",
		description:
			"起動時にバックグラウンドで omp の更新をインストールします。次回起動時から新しいバージョンで動作します。",
	},
	"gc.strip": {
		label: "詳細データの削除",
	},
	"launch.persist": {
		label: "起動状態の永続化",
	},
	"models.offline": {
		label: "オフラインモデル",
	},
	"spotlight.experiment.holdout": {
		label: "Spotlight実験のホールドアウト",
	},
	"spotlight.experiment.tools": {
		label: "Spotlight実験のツール",
	},
	"spotlight.model": {
		label: "Spotlightのモデル",
	},
	"spotlight.thinking": {
		label: "Spotlightの推論",
	},
	"spotlight.url": {
		label: "SpotlightのURL",
	},
	"mcp.builtinTransforms": {
		label: "組み込み機能による MCP の置き換え",
		description:
			"omp の既存ツールで代替される MCP サーバーをスキップします（eval が JavaScript を実行する場合の Codex の node_repl）。",
	},
	"mcp.evalNamespaces": {
		label: "eval 内の MCP 名前空間",
		description:
			"各 MCP サーバーを、最上位ツールやツールコマンドではなく、eval のグローバルオブジェクト（github.create_issue(...)）として公開します。",
	},
	"providers.cacheWarmingStrategy": {
		label: "キャッシュ維持戦略",
		description:
			"キャッシュの延長が割に合わなくなった際の、長時間のツール呼び出しの扱い。キャッシュの有効期限が切れる前に履歴をコンテキスト圧縮するか、そのまま期限切れにします。",
	},
	"providers.cacheWarmingCompactPercent": {
		label: "延長時の圧縮しきい値（ウィンドウ比率）",
		description:
			"長時間のツール呼び出しをコンテキスト圧縮で延長可能にする、コンテキストウィンドウの使用率しきい値。この比率とトークン上限のうち、小さい方を適用します。",
	},
	"providers.cacheWarmingCompactTokens": {
		label: "延長時の圧縮しきい値（トークン数）",
		description:
			"長時間のツール呼び出しをコンテキスト圧縮で延長可能にする、プロンプトのトークン数しきい値。この数とウィンドウ比率のうち、小さい方を適用します。",
	},
	"task.crossInstance": {
		label: "インスタンス間のエージェントメッセージ",
		description:
			"同じディレクトリの別の omp インスタンスが、エージェントの出力を読み取り、エージェントを起動できるメッセージを送信することを許可します。",
	},
	"auth.encrypt": {
		label: "認証情報の暗号化",
	},
	"git.childRepoDiscovery": {
		label: "子リポジトリの検出",
		description:
			"リポジトリの外にいる場合、直下のサブディレクトリを検索します。子のチェックアウトが 1 つだけ見つかった場合、ステータス行、Git/PR の検索、プロンプトのコンテキストに使用します。",
	},
	"tui.screen": {
		label: "画面",
		description:
			"通常のターミナルでセッションを表示する場所（Tern は独自に表示）。インラインモードでは会話履歴をターミナルのスクロールバックバッファーに保持します。全画面モードでは代替画面を使い、入力欄を下部に固定して omp 内で履歴をスクロールします（PgUp/PgDn、Ctrl+Home/Ctrl+End、マウスホイール）。全画面終了時の履歴出力を無効にしない限り、終了時に履歴をターミナルへ出力します。ドラッグでテキスト、ダブルクリックで単語、トリプルクリックで行を選択します。⇧+ドラッグ（iTerm2 では Option+ドラッグ）で omp の選択機能を回避できます。",
	},
	"tui.copyOnSelect": {
		label: "全画面で選択時にコピー",
		description: "全画面モードでマウスボタンを離すと、選択したテキストをコピーします（既定で有効）。",
	},
	"tui.wheelLines": {
		label: "全画面のスクロール行数",
		description:
			"全画面モードでのホイールイベント 1 回あたりのスクロール行数。0 はスクロール操作の速度に合わせて調整します。",
	},
	"tui.fullscreenMouse": {
		label: "全画面でのマウス操作",
		description:
			"マウスで会話履歴を選択し、スクロールバーを操作し、ホイールでスクロールします。オフの場合、テキスト選択はターミナルが処理します。スクロールにはキーボードを使ってください。",
	},
	"tui.exitTranscript": {
		label: "全画面終了時に履歴を出力",
		description: "終了時に通常の画面へ会話履歴を出力します。オフの場合、履歴を追加せずに元の画面に戻します。",
	},
	"tui.scrollbar": {
		label: "全画面スクロールバー",
		description: "全画面モードで内容が表示領域を超えた場合にスクロールバーを表示します（既定でオン）。",
	},
	"tui.showLinkUrl": {
		label: "リンクのURL",
		description:
			"ラベル付きMarkdownリンクの後に、リンク先URLを丸括弧で表示します。オフの場合、ターミナルのハイパーリンク機能でラベルをクリックできる箇所でのみURLを非表示にします。",
	},
	"display.toolActivity": {
		label: "ツールの動作",
		description:
			"モデルが開始したツール呼び出しを会話履歴に表示する方法です（簡潔モードでは呼び出しごとにステータスを1行で表示し、ツール出力の切り替えボタンで完全なカードを開きます）。",
	},
	"startup.modelScopeNotice": {
		label: "モデル範囲の通知",
		description:
			"--models または enabledModels で範囲を制限している場合、Ctrl+Pで順に切り替えるモデルの一覧を起動時に表示します。サイレント起動モードでは、この通知も非表示になります。",
	},
	"tier.devin": {
		label: "サービス階層 — Devin",
		description:
			"Devinのリクエスト処理階層です。`priority` は、利用可能な場合にモデルの高速ルート（プロトコルIDの末尾が `-fast`、`-priority`、`-lightning`）を使用します。Devinモデルでの `/fast` コマンドに相当します。",
	},
	"speech.cloud": {
		label: "クラウドサービスで読み上げ",
		description:
			"modelRoles.speechとフォールバックに設定されたクラウド音声モデル（openai-speech/xai-tts）で読み上げます。読み上げるテキストを区切りごとにそのエンドポイントへ送信します。オフの場合は、引き続きローカルのPhononを使用します。",
	},
	"codexResets.expirySalvage": {
		label: "期限間近のCodexリセットを活用",
		description:
			"保存済みのCodexリセットのうち、有効期限が近いものを、どのチャット枠の上限にも達していなくても使用します（全体リセットでは週間の残り利用枠を破棄し、利用枠の期間を最初から開始します）。オフの場合、リセットの自動使用は利用上限に達してブロックされたアカウントの復旧時のみ行われます。期限間近のリセットは、残り5分以内でも使用されずに失効します。",
	},
	"compaction.handoffTimeoutSeconds": {
		label: "引き継ぎ文書の生成タイムアウト",
		description:
			"引き継ぎ文書の生成にかける最大秒数です。超過するとエラーを報告し、次の自動コンテキスト圧縮方式に移ります。0で無制限になります。",
	},
	"compaction.summaryMaxTokens": {
		label: "コンテキスト圧縮要約の最大トークン数",
	},
	"find.timeoutMs": {
		label: "検索タイムアウト",
		description:
			"findツールの1回の呼び出しに対する実時間の上限（ミリ秒、1000〜600000）です。評価処理が遅い場合や逐次処理の場合は上限を増やしてください。時間切れになると、findは検証済みの結果を返します。",
	},
	"images.questionRouting": {
		label: "画像への質問のルーティング",
		description:
			"readツールの画像に対する ?q= 質問に回答するモデルです。「自動」では、画像認識ロール、既定ロール、アクティブなモデル、その他の利用可能な画像認識モデルの順に試します。別のプロバイダーのモデルを使用する場合もあります。「アクティブなモデルのみ」では現在のモデルだけを使用し、画像を読み取れない場合はエラーになります。",
	},
	"gitlab.enabled": {
		label: "GitLab CLIを有効化",
		description:
			"gitlabツールを有効にします（プロジェクト、ファイル、イシュー、マージリクエスト、ディスカッション、検索、チェックアウト、プッシュ、CIパイプラインのワークフローを操作別に調整します）。",
	},
	"wait.idleTimeout": {
		label: "更新がない場合の待機時間",
		description:
			"新しい通知がないときに、`wait` がエージェント自身のバックグラウンドタスクやサービスを待ってブロックする時間です。この時間を過ぎると、実行中の状態のスナップショットを返します。「段階的」では最初に5秒、連続する待機では4分待ちます。特定の時間を指定した場合は毎回同じ時間待ちます。「無制限」では、タスクやサービスの完了、メッセージ、新しい指示、または中断操作があった場合にのみ待機を終了します。回答待ちでは引き続き段階的な待機を使用します。",
	},
	"tui.titlePrefix": {
		label: "ターミナルタイトルの接頭辞",
		description:
			"omp のターミナルタイトルの前に付けるテキストです。例として、プロファイルごとに絵文字を付けられます（🔵 π > project）。空欄なら何も付けません。拡張機能が設定したタイトルはそのまま表示されます。",
	},
	"input.confirmExit": {
		label: "終了前の確認",
		description:
			"エディターが空の状態で Ctrl+D を押したときの動作です。すぐに終了する、短時間内にもう一度押して終了する、または確認を求める、のいずれかを選びます。",
	},
	"input.confirmClear": {
		label: "入力を消去する前の確認",
		description:
			"入力欄にテキストがある状態で Ctrl+C を押したときの動作です。すぐに消去する、短時間内にもう一度押して消去する、または確認を求める、のいずれかを選びます。",
	},
	"input.confirmInterrupt": {
		label: "ターンを停止する前の確認",
		description:
			"メインエージェントの実行中に Esc を押すと、ターンを停止する前に確認します。停止ボタンは引き続き即座に停止します。",
	},
	"prewalk.escalateTimeoutMs": {
		label: "Escalate モードの判定待ち時間",
		description:
			"Auto Prewalk の Escalate モードがセットアップ前に判定モデルを待つ時間（ミリ秒、既定値は 1000）。応答が間に合わなければ、使用中のモデルでタスクを続行します。判定に通常 1 秒以上かかる場合は、この値を増やしてください。",
	},
	thinkingProgressUpdates: {
		label: "思考の要約の代わりに進捗を表示",
		description:
			"思考の要約の代わりに、モデルがツール呼び出しの合間に書く短い進捗メモを表示します（Claude Fable 5、Mythos 5.1+、Opus 5.5、Sonnet 5.5）。",
	},
	"providers.anthropic.cacheKeepalive": {
		label: "Anthropic キャッシュの有効期限を延長",
		description:
			"利用中は、Claude のサブスクリプションセッションで、有効期間が 1 時間のプロンプトキャッシュを 30 秒ごとに更新します（アカウントが Anthropic のベータ機能 `cache-keepalive-2026-09-03` に対応している場合）。更新を使うと、最終リクエストの 1 時間後ではなく、最後の更新から約 5 分後にキャッシュの有効期限が切れます。",
	},
	"live.sleepPrevention": {
		label: "Live 通話中はスリープを防止",
		description:
			"Live 通話がつながっている間は、聞き取り中やターンの合間も端末をスリープさせません。手動でロックすることはできます。",
	},
	"tools.approvalKeys": {
		label: "承認の操作キー",
		description:
			"承認リクエストに応答するキーです。厳格モードでは Enter は何もせず、矢印キーは引き続きエディターで使えます。誤って Enter を押しても呼び出しを承認・拒否したり、書きかけの下書きを送信したりしません。承認はクリックまたは Ctrl+Enter、拒否は Esc です。",
	},
	"launch.ownerNotifications": {
		label: "サービスの所有セッションへの通知",
		description:
			"このセッションが起動または引き継いだサービスの通知を受け取ります。無効にしても proc:// で状態とログを確認でき、明示的な notify パターンを指定して起動したサービスからは引き続き通知が届きます。",
	},
	"lsp.projectConfig": {
		label: "プロジェクトの LSP 設定",
		description:
			"プロジェクトから言語サーバー定義を読み込みます（作業ディレクトリの lsp.json/.lsp.*、.omp/ や .claude/ などのプロジェクト設定ディレクトリにある lsp.*、プロジェクトのプラグイン）。無効にするとユーザー設定だけが適用されます。この項目はプロジェクト設定では変更できません。",
	},
	"lsp.localBinaries": {
		label: "プロジェクト内の LSP 実行ファイル",
		description:
			"PATH より先にプロジェクト内のディレクトリ（node_modules/.bin、.venv/bin、venv/bin、vendor/bundle/bin、bin など）から言語サーバーの実行ファイルを探します。無効にすると PATH のみを検索します。この項目はプロジェクト設定では変更できません。",
	},
	"lsp.workspaceDiagnostics": {
		label: "ワークスペース診断",
		description:
			'ファイル名 "*" を使った LSP 診断で、プロジェクトの検査ツール（cargo check、npx tsc --noEmit、go build、pyright）の実行を許可します。検査ツールはプロジェクト側で管理されるコードを実行し、同じくプロジェクト側で管理される設定を使用します。この項目はプロジェクト設定では変更できません。',
	},
	"eval.envPassthrough.names": { label: "Python に引き継ぐ環境変数名" },
	"eval.envPassthrough.prefixes": { label: "Python に引き継ぐ環境変数名の接頭辞" },
	"task.peerMessaging": {
		label: "サブエージェント間のメッセージ",
		description:
			"サブエージェント同士やメインエージェントへのメッセージ送信を許可します。無効にすると、サブエージェントには他のエージェントの一覧が渡されず、最終結果でのみ報告できます。",
	},
	"task.maxEffortByModel": { label: "モデル別のサブエージェントの推論強度上限" },
	"mcp.allowedServers": {
		label: "許可する MCP サーバー",
		description:
			"構成済みの MCP サーバーのうち、リストに名前があるものだけを読み込みます。空欄の場合は名前で絞り込みません。",
	},
	"mcp.acpServers": { label: "ACP で使うローカル設定済み MCP サーバー" },
	"usage.refreshInterval": {
		label: "使用量の更新間隔",
		description:
			"omp がプロバイダーに使用量を問い合わせ、ステータス行の利用枠表示やアカウントの順位付けに反映する頻度です。無効にするとバックグラウンドで定期的に問い合わせず、応答ヘッダー、/usage、リセット時に使用量を取得します。認証ブローカーは独自のスケジュールで問い合わせます。",
	},
	"display.stepSummaries": {
		label: "ステップごとの要約",
		description:
			"ツールを呼び出す各ステップについて、わかりやすい英語の説明を使用量の行の上に表示します。読み取りグループにまとめられ、個別の行がない読み取りステップには説明を付けません。説明ごとに tiny ロールのモデルへ小さなリクエストを送信します。models.offline が有効でなければ、別のプロバイダーのモデルを使用する場合もあります。リクエストにはステップのテキスト、ツール呼び出しと結果が含まれますが、ユーザーの依頼やモデルの推論は含まれません。",
	},
	"input.continueShortcuts": {
		label: "続行のショートカット",
		description:
			"ここで選択した項目を単独で送信すると、メッセージを送らずにエージェントを続行させ、実行中のターンを中断します。選択していない項目は通常のメッセージとして送信されます。",
	},
	"composer.predictionTimeoutMs": {
		label: "予測の待ち時間",
		description:
			"予測結果を待つ時間です。期限までに届かなかった結果は表示されません。プロバイダーが遅く、予測が頻繁にタイムアウトする場合は、この値を増やしてください。",
	},
	relocateForeignReasoning: {
		label: "Claude への切り替え時に他のモデルの推論を保持",
		description:
			"Claude に切り替えた後も、他のモデルの推論に含まれるコードブロックや技術的なメモを削除せず、それぞれのツール結果内に保持します。",
	},
	"compaction.idleMethodOrder": {
		label: "アイドル時のコンテキスト圧縮方法の優先順",
		description:
			"アイドル時にコンテキストを圧縮する際の代替手法の優先順です。プレフィックスを保持しない手法（spotlight、shake、smolscan、snapcompact）は、セッション再開時にプレフィックスのキャッシュが失効している場合まで延期されます。キャッシュ済みプレフィックスを保持する手法（remote、handoff、soft）は、アイドルタイマーが満了すると実行されます。",
	},
	"compaction.spotlightTargetTokens": {
		label: "Spotlight の目標トークン数",
		description: "Spotlight によるクエリに応じたコンテキスト圧縮と段階的な削減で目標とするトークン数です。",
	},
	"autolearn.maxTurns": { label: "Auto-Learn の最大ターン数" },
	"hindsight.conversationTags": { label: "Hindsight の会話タグ" },
	"task.pendingJobs": {
		label: "サブエージェントの未完了バックグラウンドジョブ",
		description:
			"サブエージェントの終了時に、そのエージェントが起動したバックグラウンドジョブがまだ実行中の場合の処理です。",
	},
	"task.maxIdleAgents": {
		label: "アイドル状態のエージェント数の上限",
		description:
			"完了したサブエージェントをメモリ内で維持する数の上限です。上限を超えると、アイドル保持時間が満了する前でも、最も長くアイドル状態にあるエージェントから直ちにディスクへ保存します。メッセージを受信したときや続行時には自動的に復元されます。0 にすると上限を設けません。",
	},
	"task.agentCacheRetentionOverrides": { label: "エージェントごとのキャッシュ保持時間の上書き" },
	"task.agentMcp": { label: "エージェントごとの MCP サーバー" },
	enabledExtensions: { label: "有効な拡張機能" },
	"exa.searchMode": {
		label: "Exa の検索モード",
		description: "API キーを使用する場合の Exa の検索方法です。",
	},
	"browser.relayBrowser": {
		label: "Browser Relay で使用するブラウザー",
		description:
			"`omp browser-relay install` が拡張機能を登録し、`omp browser-relay chill` が再起動するブラウザーです。自動では、Google Chrome がインストールされていればそれを選び、なければ最初に見つかった対応ブラウザーを選びます。指定したブラウザーがインストールされていない場合は、別のブラウザーに切り替えずエラーになります。",
	},
	"dev.perfSampling": {
		label: "バックグラウンドでの CPU サンプリング",
		description:
			"エージェントの実行中、不定期に全スレッドの CPU プロファイルを 5〜20 秒間収集します。バックグラウンドプロセスが CPU の負荷集中箇所とイベントループの停滞を集計し、エージェントディレクトリ内の perf/perf.db に保存します。",
	},
};
