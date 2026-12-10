export const KO_GROUP_TITLES: Record<string, string> = {
	Prompt: "명령어",
	"Startup & Updates": "시작 및 업데이트",
	Git: "Git",
	Theme: "테마",
	Composer: "편집 영역",
	"Status Line": "상태 표시줄",
	Images: "이미지",
	Display: "표시",
	Input: "입력",
	"Magic Keywords": "매직 키워드",
	Notifications: "알림",
	Power: "소스",
	Prewalk: "Prewalk",
	Services: "서비스",
	Vision: "시각 인식",
	Thinking: "추론",
	Sampling: "샘플링",
	"Retry & Fallback": "재시도 및 대체 처리",
	Fireworks: "Fireworks",
	"Tiny Model": "소형 모델",
	Agent: "에이전트",
	Protocol: "프로토콜",
	Timeouts: "시간 제한",
	Privacy: "개인정보 보호",
	Advisor: "자문",
	General: "일반",
	Chat: "채팅",
	Compaction: "컨텍스트 압축",
	Experimental: "실험 기능",
	Sharpshooter: "Sharpshooter",
	"Auto-Learn": "자동 학습",
	Mnemopi: "Mnemopi",
	Hindsight: "Hindsight",
	"Rules (TTSR)": "규칙 (TTSR)",
	Editing: "편집",
	"Output Limits": "출력 제한",
	Reading: "읽기",
	"Read Summaries": "읽을 때 요약",
	Approvals: "승인",
	"Available Tools": "사용 가능한 도구",
	Todos: "할 일",
	"Grep & Browser": "Grep 및 브라우저",
	Computer: "컴퓨터",
	Execution: "실행",
	GitHub: "GitHub",
	"Discovery & MCP": "탐색 및 MCP",
	"Binary Ninja": "Binary Ninja",
	Developer: "개발자",
	LSP: "LSP",
	Bash: "Bash",
	"Eval & Runtimes": "평가 및 런타임",
	Isolation: "격리",
	Subagents: "하위 에이전트",
	Modes: "모드",
	Skills: "스킬",
	"Commands & Skills": "명령어 및 스킬",
	Extensions: "확장 기능",
	"IDA Pro": "IDA Pro",
	Speech: "음성",
	Collab: "협업",
	Stream: "스트리밍",
	"Power (macOS)": "소스 (macOS)",
	Disassembler: "디스어셈블러",
	Find: "찾기",
	Ghidra: "Ghidra",
};

export const KO_SETTINGS: Record<string, { label?: string; description?: string }> = {
	"auth.broker.url": {
		label: "인증 중개 서버 URL",
	},
	"auth.broker.token": {
		label: "인증 중개 서버 토큰",
	},
	"auth.accountPolicies": {
		label: "계정 인증 정책",
	},
	enabledModels: {
		label: "활성화된 모델",
	},
	enabledProviders: {
		label: "활성화된 제공업체",
	},
	disabledProviders: {
		label: "비활성화된 제공업체",
	},
	modelRoleStorage: {
		label: "모델 역할 저장소",
		description: "모델 선택기의 역할 할당을 저장할 위치",
	},
	modelRoles: {
		label: "모델 역할",
	},
	modelPresets: {
		label: "모델 사전 설정",
	},
	modelTags: {
		label: "모델 태그",
	},
	modelProviderOrder: {
		label: "모델 제공업체 순서",
	},
	cycleOrder: {
		label: "순환 순서",
	},
	setupVersion: {
		label: "설정 버전",
	},
	autoResume: {
		label: "자동 이어서 진행",
		description: "현재 폴더의 가장 최근 세션을 자동으로 이어서 진행",
	},
	"git.enabled": {
		label: "Git 통합 활성화",
		description: "TUI에 Git 브랜치, 상태 및 PR 정보를 표시하고 저장소 메타데이터를 추적합니다.",
	},
	"theme.dark": {
		label: "어두운 테마",
		description: "배경이 어두운 터미널용 테마",
	},
	"theme.light": {
		label: "밝은 테마",
		description: "배경이 밝은 터미널용 테마",
	},
	symbolPreset: {
		label: "기호 세트",
		description: "아이콘과 기호에 사용할 글리프 세트(Unicode, Nerd Font 또는 ASCII)",
	},
	colorBlindMode: {
		label: "색각 이상 모드",
		description: "diff에서 추가된 부분을 초록색 대신 파란색으로 표시",
	},
	"composer.providerIcon": {
		label: "제공자 아이콘",
		description: "네이티브 입력 표시줄의 모델 이름 앞에 제공자 아이콘을 표시합니다.",
	},
	"composer.shape": {
		label: "입력창 모양",
		description: "입력창과 상태 표시줄의 모양",
	},
	"composer.tokenRate": {
		label: "토큰 생성 속도",
		description:
			"현재 토큰 생성 속도(토큰/초)를 실행 줄의 세션 이름 옆이나 편집기 하단 표시줄의 추론 수준 바로 뒤에 표시합니다. 마지막 값은 턴 사이에도 유지됩니다. 스트리밍 변경분을 바탕으로 추정하며, 각 메시지가 완료된 후 공급자가 과금한 출력 토큰 수에 맞춰 보정합니다.",
	},
	"statusLine.preset": {
		label: "상태 표시줄 프리셋",
		description: "미리 구성된 상태 표시줄 설정",
	},
	"statusLine.separator": {
		label: "상태 표시줄 구분자",
		description: "각 구간 사이의 구분자 스타일",
	},
	"statusLine.contextLine": {
		label: "컨텍스트 사용량 표시선",
		description: "왼쪽과 오른쪽 구간 사이의 선에 컨텍스트 사용량을 표시하는 방식(테두리가 있는 편집기에만 적용)",
	},
	"statusLine.sessionAccent": {
		label: "세션 강조 색상",
		description: "세션 이름 색상을 편집기 테두리와 상태 표시줄의 빈 공간에 사용",
	},
	"statusLine.transparent": {
		label: "투명한 상태 표시줄",
		description:
			"테마의 `statusLineBg` 대신 터미널 기본 배경을 상태 표시줄에 사용합니다. 끝부분의 Powerline 요소는 터미널 배경으로 이어지는 전환에 대비되는 배경색이 필요하므로 숨겨집니다.",
	},
	"statusLine.compactThinkingLevel": {
		label: "간결한 추론 수준 표시",
		description:
			"별도의 ` - <level>` 접미사 대신 모델 이름 옆의 아이콘으로 추론 수준을 표시합니다. Tern 편집기에서는 별도 레이블 대신 모델 레이블 위의 아이콘으로 표시합니다(아이콘을 누르면 수준이 전환됩니다).",
	},
	"statusLine.showHookStatus": {
		label: "훅 상태 표시",
		description: "상태 표시줄 아래에 훅 상태 메시지 표시",
	},
	"statusLine.leftSegments": {
		label: "상태 표시줄 왼쪽 항목",
	},
	"statusLine.rightSegments": {
		label: "상태 표시줄 오른쪽 항목",
	},
	"statusLine.segmentOptions": {
		label: "상태 표시줄 항목 옵션",
	},
	"terminal.showImages": {
		label: "인라인 이미지 표시",
		description: "터미널 내에 이미지를 직접 표시",
	},
	"images.noAutoResize": {
		label: "이미지 원본 크기 유지",
		description:
			"첨부 이미지와 @file 이미지를 1568 px로 축소하지 않습니다. 제공자가 큰 이미지를 거부할 수 있습니다. before_agent_start와 사용자 지정 메시지의 이미지에는 계속 제한이 적용됩니다. 컨텍스트 훅의 이미지는 축소하지 않으며, 호환되지 않는 WebP는 원본 크기로 다시 인코딩합니다.",
	},
	"images.blockImages": {
		label: "이미지 차단",
		description: "LLM 공급자에게 이미지를 보내지 않음",
	},
	"tui.maxInlineImageColumns": {
		label: "터미널 UI 인라인 이미지 최대 열 수",
	},
	"tui.maxInlineImageRows": {
		label: "터미널 UI 인라인 이미지 최대 행 수",
	},
	"tui.maxInlineImages": {
		label: "터미널 UI 인라인 이미지 최대 개수",
	},
	"tui.resizeScrollback": {
		label: "스크롤백 버퍼 새로 고침",
		description: "터미널 크기 변경 후 스크롤백 버퍼에 저장된 기록 줄을 새로 고치는 방식",
	},
	"terminal.showProgress": {
		label: "터미널 진행률 표시",
		description:
			"에이전트가 작업 중이거나 컨텍스트 유지 관리 중일 때 OSC 9;4 불확정 진행률 표시를 전송합니다(Tern에서는 항상 활성화).",
	},
	"terminal.programStatus": {
		label: "프로그램 상태(OSC 7501)",
		description:
			"OSC 7501을 통해 에이전트 상태를 전송합니다. 작업 중, 사용자 대기 중, 완료 또는 오류로 종료 상태를 전달하며, 터미널 탭 표시와 에이전트 수신 메시지에 사용됩니다.",
	},
	"tui.codeFrame": {
		label: "코드 블록 테두리",
		description: "터미널에서 마크다운 코드 펜스 대신 구분선으로 코드 블록을 표시합니다.",
	},
	"tui.textSizing": {
		label: "큰 제목(Kitty)",
		description:
			"Kitty에서 OSC 66 텍스트 크기 조정 프로토콜을 사용해 Markdown H1 제목을 2배 크기로 표시합니다. Kitty 터미널에서만 작동하며 다른 터미널에서는 무시됩니다. 기본적으로 꺼져 있습니다.",
	},
	"tui.renderMermaid": {
		label: "Mermaid 다이어그램 표시",
		description: "Mermaid 코드 블록을 ASCII 다이어그램으로 변환",
	},
	"tui.renderSvg": {
		label: "SVG 이미지 표시",
		description:
			"에이전트가 다이어그램과 그래프를 SVG 형식으로 만들도록 유도하고, 그래픽을 지원하는 터미널에서 이미지로 표시",
	},
	"tui.autoGraph": {
		label: "표에서 자동으로 그래프 생성",
		description:
			"에이전트 응답의 숫자 표 아래에 테마 색상의 그래프를 표시합니다(그래픽을 지원하는 터미널에서 사용 가능).",
	},
	"tui.reactions": {
		label: "에이전트 반응",
		description: "에이전트가 자신의 말풍선에 이모지로 사용자 메시지에 반응하도록 허용",
	},
	"tui.codexResetFireworks": {
		label: "Codex 초기화 시 불꽃놀이",
		description:
			"예정에 없던 Codex 주간 사용량 초기화와 새로 누적된 초기화를 화면 상단 3분의 1 영역의 불꽃놀이로 알립니다. 불꽃놀이는 ⎋ 키를 누를 때까지 표시됩니다.",
	},
	"tui.titleState": {
		label: "터미널 제목의 작업 상태",
		description:
			"터미널 제목 구분자에 에이전트 상태를 표시합니다. 작업 중에는 움직이는 표시기(WSL에서는 고정된 ':'), 사용자 차례일 때는 '>', 에이전트가 사용자를 기다릴 때는 '!'를 표시합니다.",
	},
	"tui.titleSpinner": {
		label: "터미널 제목의 회전 표시기",
		description:
			"터미널 제목의 작업 표시기에 사용할 문자 세트: 점자 애니메이션, 차오르는 달, 단일 점 원 또는 ASCII 문자로 된 선",
	},
	"tui.hyperlinks": {
		label: "터미널 하이퍼링크",
		description:
			"경로와 URL을 터미널에서 클릭하여 열 수 있는 OSC 8 하이퍼링크로 표시합니다(auto: 지원 여부 자동 감지, off: 사용 안 함, always: 항상 사용).",
	},
	"tui.mouse": {
		label: "클릭하여 포커스",
		description:
			"기본 세션에서 마우스 클릭 이벤트를 처리하여 활성 하위 에이전트 카드와 HUD 줄을 클릭하면 포커스를 맞추고, 마우스를 올리면 대상을 강조합니다. 활성화하면 ⇧+드래그로 텍스트를 선택하고 ⇧+휠로 스크롤합니다.",
	},
	"tui.tight": {
		label: "간결한 레이아웃",
		description: "터미널 출력의 왼쪽과 오른쪽에서 한 글자 너비의 가로 여백 제거",
	},
	"display.shimmer": {
		label: "반짝임 효과",
		description: "작업 중 및 로딩 메시지의 애니메이션 스타일",
	},
	"display.pinnedAgents": {
		label: "하위 에이전트 카드",
		description:
			"대화에서 하위 에이전트가 시작된 위치에 카드를 표시하며, 종료된 후에도 유지합니다. 끄기: 카드 숨김, 접기: 간략한 정보 표시, 전체: 진행 상황도 표시.",
	},
	"display.subagentLivePreview": {
		label: "하위 에이전트 미리 보기",
		description: "각 하위 에이전트의 현재 또는 가장 최근 도구 호출을 해당 줄 아래에 고정하여 표시",
	},
	"display.smoothStreaming": {
		label: "부드러운 스트리밍",
		description: "데이터 조각이 도착하는 즉시 어시스턴트 텍스트와 도구 입력 스트림을 부드럽게 표시",
	},
	"display.hideToolActivity": {
		label: "도구 활동 숨기기",
		description: "모델이 시작한 도구 호출과 그 결과를 기록에서 숨김",
	},
	"display.showTokenUsage": {
		label: "토큰 사용량 표시",
		description: "어시스턴트 메시지에 턴별 토큰 사용량 표시",
	},
	"display.showTurnTime": {
		label: "턴 소요 시간 표시",
		description:
			"프롬프트 입력부터 제어권을 넘길 때까지의 총 시간(도구 호출 포함)을 어시스턴트 메시지의 사용량 줄에 표시",
	},
	"display.cacheMissMarker": {
		label: "캐시 미스 구분선",
		description: "요청이 프롬프트 캐시에 적중하지 않으면 어시스턴트 턴 뒤에 구분선 표시",
	},
	"display.collapseCompacted": {
		label: "컨텍스트 압축 이전 기록 접기",
		description:
			"현재 대화 기록에서 컨텍스트 압축 이전 기록을 요약 구분선 뒤로 접습니다. 끄면 전체 기록을 표시하고 각 컨텍스트 압축 지점에 구분선을 표시합니다.",
	},
	showHardwareCursor: {
		label: "하드웨어 커서 표시",
		description: "IME 지원을 위해 터미널 커서 표시",
	},
	"tui.imeSafeCursor": {
		label: "IME에 안전한 프롬프트 레이아웃",
		description: "macOS IME에서 조합 중인 텍스트가 프롬프트 하단 테두리를 밀어내지 않도록 테두리를 별도 줄에 배치",
	},
	steeringMode: {
		label: "대기열 제어 모드",
		description: "에이전트가 작업 중일 때 대기열의 메시지를 처리하는 방식",
	},
	followUpMode: {
		label: "후속 메시지 모드",
		description: "턴이 끝난 후 후속 메시지를 처리하는 방식",
	},
	interruptMode: {
		label: "중단 모드",
		description: "제어 메시지가 도구 실행을 중단하는 시점",
	},
	"tui.vimMode": {
		label: "Vim 편집 모드",
		description:
			"모드별 명령 입력을 사용합니다. ⎋ 키로 삽입 모드를 종료합니다. 일반 모드에서는 hjkl, 0, $, ^, w, b, e, gg, G, 반복 횟수, x/D/C, dd/yy, p 및 u를 사용할 수 있습니다. 연산자는 이동 명령이나 텍스트 객체(diw, ca(, dap)를 받습니다. v/V로 비주얼 선택을 시작하고, y로 복사하고, d로 삭제합니다",
	},
	"tui.vimModeDisplay": {
		label: "Vim 모드 표시",
		description: "상태 표시줄에 현재 Vim 모드를 표시하는 방식",
	},
	"tui.vimShowCommand": {
		label: "입력 중인 Vim 명령 표시",
		description: "모드 표시가 숨겨져 있어도 입력 중인 명령을 상태 표시줄에 표시합니다",
	},
	"tui.vimYankToClipboard": {
		label: "Vim에서 시스템 클립보드로 복사",
		description: '모든 yank 작업을 시스템 클립보드에도 복사합니다. 끄면 "+y 및 "*y만 시스템 클립보드에 복사합니다',
	},
	"tui.vimStartMode": {
		label: "초기 Vim 모드",
		description: "시작 시, 메시지 전송 후, 대화 상자의 텍스트 입력란에서 사용할 입력 모드",
	},
	"loop.mode": {
		label: "반복 모드",
		description: "/loop 반복 사이에 프롬프트를 다시 보내기 전에 수행할 동작",
	},
	"loop.conditionTimeoutMs": {
		label: "반복 조건 제한 시간(ms)",
		description:
			"`/loop --while` / `--until` 조건 명령을 기다리는 최대 시간입니다. 시간이 초과되면 오류로 간주하고 반복을 중지합니다. 0으로 설정하면 무제한으로 기다립니다",
	},
	"composer.recallClearedDrafts": {
		label: "삭제한 초안 복원",
		description: "Ctrl+C로 삭제한 초안을 종료할 때까지 로컬 ↑/↓ 기록에 보관합니다. 끄면 이후 삭제부터 적용됩니다",
	},
	doubleEscapeAction: {
		label: "Escape 두 번 누르기 동작",
		description:
			"빈 편집기에서 ⎋ 키를 두 번 눌렀을 때 수행할 동작: 기록 되돌리기 선택기 열기, 세션 트리 열기 또는 아무 작업도 하지 않기",
	},
	"input.bareExitOnEmptySession": {
		label: "빈 세션의 종료 명령",
		description:
			"첫 메시지를 보내기 전에 `exit`, `quit` 또는 `q`만 전송하면(대소문자 구분 없음) 모델을 호출하지 않고 종료합니다",
	},
	"input.bareSlashCommands": {
		label: "슬래시 없는 명령",
		description:
			"앞에 `/` 없이 명령 이름(예: `model`, `compact`)을 보내면 해당 명령을 실행합니다. 세션에 이미 메시지가 있으면 Enter를 두 번 눌러 확인합니다",
	},
	treeFilterMode: {
		label: "세션 트리 필터",
		description: "세션 트리를 열 때 사용할 기본 필터 모드",
	},
	autocompleteMaxVisible: {
		label: "자동 완성 항목 수",
		description: "자동 완성 목록에 표시할 최대 항목 수(3~20)",
	},
	"spelling.typoDetection": {
		label: "맞춤법 오류 감지(macOS)",
		description: "활성화된 macOS 사전을 사용해 프롬프트에서 맞춤법이 틀린 단어를 표시합니다",
	},
	"spelling.autocomplete": {
		label: "단어 자동 완성",
		description:
			"입력 줄에 단어 완성 제안을 표시합니다. ⇥ 키는 제안 뒤에 공백을 추가해 삽입하고, → 키는 공백 없이 삽입합니다",
	},
	"composer.predictions": {
		label: "편집기 예측",
		description:
			"턴이 끝나면 현재 모델에 다음 사용자 메시지를 예측하도록 요청하고 빈 편집기에 흐린 텍스트로 표시합니다. ⇥ 또는 → 키로 전송하지 않고 삽입합니다. 추가 비용이 발생합니다. 턴이 완료될 때마다 전체 대화를 대상으로 유료 요청을 한 번 더 보냅니다(/stats에 포함됨)",
	},
	"spelling.autocorrect": {
		label: "자동 수정(macOS)",
		description: "단어 입력을 마치면 신뢰도가 높은 macOS 맞춤법 수정을 적용합니다",
	},
	emojiAutocomplete: {
		label: "이모지 자동 완성",
		description: "`:name:` 형식의 단축 코드로 이모지를 제안하고 `:D` 또는 `:-)` 같은 텍스트 이모티콘을 변환합니다",
	},
	"paste.largeMenuThreshold": {
		label: "대용량 붙여넣기 메뉴",
		description:
			"붙여넣은 내용이 이 줄 수에 도달하면 코드 블록으로 서식 지정, XML 태그로 감싸기 또는 파일로 저장 메뉴를 표시합니다. 0이면 메뉴를 끕니다(대용량 붙여넣기 내용은 여전히 [Paste] 표시로 축약됩니다).",
	},
	"startup.quiet": {
		label: "조용히 시작",
		description: "시작 화면과 시작 알림을 건너뜁니다",
	},
	"startup.showSplash": {
		label: "시작 시 대기 화면 표시",
		description:
			"설정을 다시 실행하지 않는 일반 대화형 시작 시 전체 애니메이션 대기 화면을 표시합니다. 조용히 시작할 때는 대기 화면이 숨겨집니다.",
	},
	"startup.setupWizard": {
		label: "설정 마법사",
		description: "설정 버전마다 새로운 초기 설정 단계를 한 번 표시합니다",
	},
	"startup.checkUpdate": {
		label: "업데이트 확인",
		description: "시작 시 omp 업데이트를 확인합니다",
	},
	"update.channel": {
		label: "업데이트 채널",
		description: "omp update 명령과 시작 시 업데이트 확인에 사용할 업데이트 채널",
	},
	"marketplace.autoUpdate": {
		label: "마켓플레이스 자동 업데이트",
		description: "시작 시 에이전트 팩 업데이트를 확인합니다",
	},
	"startup.changelogMode": {
		label: "시작 시 변경 내역",
		description: "시작 시 간략한 업데이트 정보 또는 전체 업데이트 정보를 표시하거나 숨기도록 선택합니다",
	},
	"magicKeywords.enabled": {
		label: "매직 키워드",
		description: "특수 키워드 ultrathink, orchestrate, workflowz 및 jevify의 숨겨진 메시지 활성화",
	},
	"magicKeywords.ultrathink": {
		label: "Ultrathink 키워드",
		description: "특수 키워드 ultrathink로 자동 추론 수준을 최대로 요청하고 숨겨진 메시지를 추가할 수 있도록 합니다",
	},
	"magicKeywords.orchestrate": {
		label: "Orchestrate 키워드",
		description: "특수 키워드 orchestrate로 여러 에이전트의 작업 조율에 관한 숨겨진 메시지를 추가할 수 있도록 합니다",
	},
	"magicKeywords.workflow": {
		label: "Workflow 키워드",
		description: "특수 키워드 workflowz로 평가 절차에 관한 숨겨진 메시지를 추가할 수 있도록 합니다",
	},
	"magicKeywords.jevify": {
		label: "Jevify 키워드",
		description: "특수 키워드 jevify로 평가자를 통한 일괄 분류에 관한 숨겨진 메시지를 추가할 수 있도록 합니다",
	},
	"completion.notify": {
		label: "완료 알림",
		description: "에이전트가 턴을 마치면 알립니다",
	},
	"error.notify": {
		label: "오류 알림",
		description: "에이전트가 오류로 중지되면 알립니다",
	},
	"ask.timeout": {
		label: "승인 요청 제한 시간",
		description:
			"지정한 시간(초)이 지나면 권장 옵션을 자동으로 선택합니다(0이면 비활성화). cfg:// 승인 요청의 대기 시간도 제한하며, 응답하지 않으면 자동으로 선택하는 대신 해당 항목을 거부합니다",
	},
	"ask.notify": {
		label: "입력 요청 알림",
		description: "ask 도구가 입력을 기다릴 때 알립니다",
	},
	"recap.enabled": {
		label: "유휴 상태 요약",
		description: "터미널이 유휴 상태가 되면 LLM으로 현재 상태를 간략히 요약합니다",
	},
	"recap.idleSeconds": {
		label: "요약 전 대기 시간",
		description: "요약을 표시하기 전 유휴 상태로 기다릴 시간(초)",
	},
	"power.sleepPrevention": {
		label: "절전 모드 방지",
		description:
			"활성 세션 중에 시스템이 절전 모드로 전환되지 않도록 합니다. 각 수준은 누적 적용되며 이전 모든 수준의 옵션을 포함합니다.",
	},
	"prewalk.enabled": {
		label: "Prewalk 활성화",
		description:
			"현재 모델로 작업을 시작한 뒤, 계획 유도 메시지에서 작업 목록이 생성된 후 처음 수정하거나 쓸 때 빠르고 저렴한 모델(기본값은 'smol' 역할)로 전환합니다. 강력한 모델이 계획을 세우고 작업을 확정한 후 구현을 시작한 다음 인계합니다. --prewalk / --no-prewalk 플래그로 세션별 설정을 재정의할 수 있습니다.",
	},
	"prewalk.auto": {
		label: "자동 Prewalk",
		description:
			"'judge' 역할로 선택한 내장 평가자를 사용해 사용자의 새 주요 작업에 처음부터 복잡한 추론이 필요한지 확인합니다. 내장 평가자가 필요하며, 없으면 분류하지 않습니다. «Prewalk 활성화» 옵션과는 독립적입니다.",
	},
	"prewalk.autoTarget": {
		label: "자동 Prewalk 대상 모델",
		description: "자동 Prewalk가 첫 수정 또는 쓰기 시 작업을 인계할 모델 또는 역할입니다(기본값은 '@smol').",
	},
	"providers.maxInFlightRequests": {
		label: "최대 동시 요청 수",
		description:
			'공급자 ID별(예: "openai" 또는 "anthropic") 최대 동시 LLM 요청 수입니다. 동일한 구성 루트를 사용하는 로컬 OMP 프로세스 간에 공유됩니다. 명시되지 않은 공급자는 제한이 없습니다.',
	},
	"images.describeForTextModels": {
		label: "텍스트 모델용 이미지 설명",
		description:
			"시각 기능이 없는 모델에 이미지가 첨부되면 이미지를 무시하는 대신 local://에 저장하고 시각 기능이 있는 모델이 생성한 설명을 추가합니다",
	},
	defaultThinkingLevel: {
		label: "추론 수준",
		description: "추론을 지원하는 모델의 추론 깊이",
	},
	hideThinkingBlock: {
		label: "추론 블록 숨기기",
		description: "어시스턴트 응답에서 추론 블록을 숨깁니다",
	},
	expandThinkingBlocks: {
		label: "추론 블록 펼치기",
		description: "완료된 추론 블록을 펼친 상태로 유지하고 턴 종료 시 접지 않습니다",
	},
	proseOnlyThinking: {
		label: "추론에 텍스트만 표시",
		description: "추론 요약에서 코드 블록을 제거하고 말줄임표로 대체합니다",
	},
	omitThinking: {
		label: "추론 요약 제외",
		description: "지원되는 경우 상위 공급자에 응답에서 추론 요약을 완전히 제외하도록 요청합니다",
	},
	externalThinking: {
		label: "외부 추론",
		description: "사용자에게 표시되지 않는 비공개 초안입니다. 지원되는 경우 GPT, Claude 및 Gemini의 추론을 끕니다",
	},
	"model.loopGuard.enabled": {
		label: "반복 방지",
		description: "모델의 추론 및 텍스트 스트림에서 반복을 자동으로 감지합니다",
	},
	"model.loopGuard.checkAssistantContent": {
		label: "텍스트 반복 검사",
		description: "반복 방지 기능으로 추론 로그뿐 아니라 어시스턴트의 텍스트 메시지도 검사",
	},
	"model.loopGuard.toolCallReminder": {
		label: "반복 시 도구 호출 알림",
		description:
			"Gemini가 도구 호출 없이 계획 제목을 여러 번 연속 출력하면 추론을 끊고 도구 호출을 안내하며 같은 요청을 이어갑니다(반복 방지 기능 필요).",
	},
	"model.toolCallLoopGuard.enabled": {
		label: "도구 호출 반복 방지",
		description: "여러 턴에 걸쳐 동일한 도구 호출이 연속으로 발생하는 것을 감지하고 교정 지침 추가",
	},
	"model.toolCallLoopGuard.threshold": {
		label: "도구 호출 반복 임계값",
		description: "교정 지침을 추가하기까지 허용되는 동일 도구의 연속 호출 횟수",
	},
	"model.toolCallLoopGuard.exemptTools": {
		label: "도구 호출 반복 방지 예외",
		description: "턴 간 반복 방지 기능을 작동시키지 않고 연속 호출할 수 있는 도구 이름",
	},
	inlineToolDescriptors: {
		label: "도구 설명 포함",
		description:
			"시스템 프롬프트에 도구 설명 전체를 추가하고 제공업체의 도구 스키마에서 최상위 및 중첩 설명을 제거하여 설명이 한 번만 전송되도록 합니다. 자동 모드에서는 Gemini 모델에만 활성화되고 다른 모델에서는 비활성화됩니다",
	},
	includeModelInPrompt: {
		label: "프롬프트에 모델 추가",
		description: "에이전트가 실행 중인 모델을 알 수 있도록 현재 모델의 ID를 시스템 프롬프트에 추가",
	},
	includeWorkspaceTree: {
		label: "작업 공간 트리 추가",
		description:
			"작업 공간의 디렉터리 트리를 시스템 프롬프트에 추가합니다. 참고: 파일이 변경되면 세션 간 프롬프트 캐시가 무효화될 수 있습니다.",
	},
	skillful: {
		label: "프롬프트에 스킬 목록 표시",
		description:
			"사용 가능한 스킬을 시스템 프롬프트에 나열합니다. 컨텍스트를 절약하려면 끄세요. /skillful 명령으로 세션별로 변경할 수 있습니다",
	},
	personality: {
		label: "소통 방식",
		description: "시스템 프롬프트의 성격 블록에 추가할 소통 방식",
	},
	temperature: {
		label: "온도",
		description: "샘플링 온도(0 = 결정적, 1 = 창의적, -1 = 제공업체 기본값)",
	},
	topP: {
		label: "누적 확률 상한",
		description: "누클리어스 샘플링 임계값(0–1, -1 = 제공업체 기본값)",
	},
	topK: {
		label: "상위 후보 수",
		description: "확률이 가장 높은 K개 토큰 중에서 선택(-1 = 제공업체 기본값)",
	},
	minP: {
		label: "최소 상대 확률",
		description: "최소 확률 임계값(0–1, -1 = 제공업체 기본값)",
	},
	presencePenalty: {
		label: "등장 페널티",
		description: "이미 등장한 토큰을 다시 추가할 때 적용할 페널티(-1 = 제공업체 기본값)",
	},
	repetitionPenalty: {
		label: "반복 페널티",
		description: "반복되는 토큰에 적용할 페널티(-1 = 제공업체 기본값)",
	},
	textVerbosity: {
		label: "텍스트 상세 수준",
		description: "OpenAI Responses 및 Codex 응답의 상세 수준(low, medium 또는 high)",
	},
	"tier.openai": {
		label: "서비스 등급: OpenAI",
		description:
			"OpenAI / OpenAI-Codex 요청 및 OpenRouter를 통해 라우팅되는 OpenAI 계열 모델의 처리 등급(none = 전송하지 않음). `service_tier`로 전송됩니다.",
	},
	"tier.anthropic": {
		label: "서비스 등급: Anthropic",
		description:
			'Claude 요청의 처리 등급입니다. `priority`는 지원되는 Anthropic 직접 연결 모델에서 빠른 모드(`speed: "fast"`)를 활성화합니다. Bedrock/Vertex 및 OpenRouter를 통한 Claude에서는 무시됩니다.',
	},
	"tier.google": {
		label: "서비스 등급: Google",
		description:
			"Gemini(Google AI Studio + Vertex) 요청 및 OpenRouter를 통해 라우팅되는 Google 계열 모델의 처리 등급(none = 전송하지 않음). 최상위 `serviceTier` 필드로 전송됩니다.",
	},
	"tier.subagent": {
		label: "서비스 등급: 하위 에이전트",
		description:
			"작업 및 평가 하위 에이전트의 서비스 등급입니다. Inherit = 주 에이전트의 모델 계열별 현재 등급 사용(/fast 기준). 선택한 값은 하위 에이전트의 모델 계열에 적용됩니다.",
	},
	"tier.advisor": {
		label: "서비스 등급: 자문 모델",
		description:
			"자문 모델의 서비스 등급입니다. None = 표준 처리, Inherit = 주 에이전트의 모델 계열별 현재 등급. 선택한 값은 자문 모델 계열에 적용됩니다.",
	},
	"retry.enabled": {
		label: "재시도 사용",
	},
	"retry.maxRetries": {
		label: "재시도 횟수",
		description: "API 오류 발생 시 최대 재시도 횟수",
	},
	"retry.baseDelayMs": {
		label: "재시도 기본 지연 시간(밀리초)",
	},
	"retry.maxDelayMs": {
		label: "최대 재시도 대기 시간",
		description:
			"재시도 사이의 최대 대기 시간(ms)입니다. 제공업체가 더 긴 대기를 요구하고 인증 정보나 모델 전환에 실패하면 요청이 즉시 실패합니다(예: Anthropic의 3시간 사용 제한). 0으로 설정하면 제한을 없애고 제공업체의 할당량이 초기화된 후 세션이 자동으로 계속되도록 합니다.",
	},
	"retry.waitForUsageReset": {
		label: "사용량 한도 초기화 대기",
		description:
			"제공업체가 사용량 한도 소진과 초기화 시점을 알리면(예: 5시간 또는 주간 한도), retry.maxDelayMs가 지나도 즉시 실패하지 않고 초기화될 때까지 기다립니다. (⎋)로 중단할 수 있지만 하위 에이전트도 지연되므로 무인 실행 시에는 끄는 것이 좋습니다.",
	},
	"retry.modelFallback": {
		label: "재시도 시 모델 전환",
		description:
			"제공업체 오류에서 복구할 때 retry.fallbackChains의 모델로 전환할 수 있도록 허용합니다. 자동 컨텍스트 확장과는 별개입니다",
	},
	"retry.fallbackOn": {
		label: "대체 모델 전환 조건",
		description: "실패한 요청 중 설정된 대체 모델로 전환할 수 있는 요청 유형",
	},
	"retry.usageAwareFallback": {
		label: "사용량 기반 전환",
		description:
			"엄격한 한도에 도달하기 전에 코딩 구독의 신뢰할 수 있는 한도 데이터를 바탕으로 같은 제공업체의 계정을 먼저 선택한 후 설정된 대체 모델로 전환합니다. 사용자가 설정한 일반 API 키는 포함되지 않습니다.",
	},
	"retry.usageReservePct": {
		label: "할당량 예비분",
		description:
			"코딩 구독 모델의 남은 할당량 비율이 이 값보다 낮으면 한도에 근접한 것으로 간주합니다. 데이터가 불확실하거나 일치하지 않으면 기본 모델을 계속 사용합니다.",
	},
	"retry.usageReservePolicy": {
		label: "예비분 정책",
		description: "같은 제공업체의 모든 계정에서 남은 할당량이 설정된 예비분보다 적을 때 수행할 동작입니다.",
	},
	"retry.fallbackChains": {
		label: "재시도 대체 모델 체인",
		description:
			'모델 역할, 모델 선택자("provider/model-id") 또는 제공업체 와일드카드("provider/*")를 순서가 지정된 대체 선택자에 매핑하는 JSON 객체입니다. 예: {"default":["openai/gpt-4o-mini"],"google-antigravity/*":["google/*","google-vertex/*"]}. 모델별 키는 역할과 관계없이 해당 모델/제공업체가 활성 상태일 때마다 적용됩니다. "provider/*" 항목은 오류가 발생한 모델의 ID를 유지하고 제공업체를 변경합니다. ID 접두사가 있는 와일드카드("openrouter/google/*")는 오류가 발생한 모델의 접두사 없는 ID에 접두사를 다시 붙이며(google-antigravity/gemini-x -> openrouter/google/gemini-x), 키로 사용될 때는 해당 제공업체에서 해당 접두사 아래의 ID만 일치시킵니다. 대체 항목에는 명시적인 추론 접미사("provider/model:low", ":high", ":max", ":off")를 붙일 수 있습니다. 접미사가 없는 항목은 오류가 발생한 턴의 추론 수준을 상속하며, "provider/*" 항목은 항상 상속합니다.',
	},
	"retry.fallbackRevertPolicy": {
		label: "대체 모델에서 복귀하는 규칙",
		description: "대체 모델로 전환한 후 기본 모델로 돌아갈 시점",
	},
	"providers.anthropic.serverSideFallback": {
		label: "Anthropic 서버 측 대체 전환(Fable 5)",
		description:
			"Anthropic의 안전 분류기가 Claude Fable 5 / Mythos 5 요청을 차단하면 서버에서 Claude Opus 5로 재시도합니다(Anthropic 베타 `server-side-fallback-2026-06-01`). 이 기능은 선택 사항이며, 꺼 두면 모든 요청의 기존 동작이 유지됩니다.",
	},
	"providers.anthropic.slowMode": {
		label: "Anthropic 저속 모드",
	},
	"providers.ollama-cloud.maxConcurrency": {
		label: "Ollama Cloud 최대 동시 작업 수",
		description:
			"프로세스별 Ollama Cloud 하위 에이전트의 최대 동시 실행 수입니다. 0으로 설정하면 이 제공업체의 제한을 해제합니다",
	},
	"providers.webSearchTimeoutSeconds": {
		label: "웹 검색 시간 제한",
		description:
			"web_search가 다음 대체 모델로 전환하기 전까지 각 제공업체의 검색 전송 계층에 적용되는 엄격한 시간 제한(초, 최대 300)",
	},
	"providers.antigravityEndpoint": {
		label: "Antigravity 엔드포인트 모드",
		description: "google-antigravity 제공업체 엔드포인트로 요청을 라우팅하는 전략(채팅, 검색, 이미지, 탐색)",
	},
	"providers.openaiExternalWebAccess": {
		label: "OpenAI 실시간 웹 검색",
		description:
			"OpenAI API의 웹 검색이 실시간으로 페이지를 가져올 수 있게 합니다. 끄면 OpenAI의 캐시된 색인만 검색하며, 의료 모델은 임상 색인만 검색합니다.",
	},
	"providers.fireworksTier": {
		label: "Fireworks 등급",
		description:
			'Fireworks 요청의 처리 경로입니다. Priority는 `service_tier: "priority"`를 전송하여 더 높은 비용으로 혼잡 시간대의 안정성을 높입니다. Standard는 이 필드를 생략합니다. Fast(`-fast`) 모델은 전용 처리 경로가 있어 이 설정을 무시합니다.',
	},
	"providers.tinyModelDevice": {
		label: "경량 모델 장치",
		description:
			"로컬 경량 모델(제목 및 메모리)의 추론 백엔드입니다. ONNX 실행 제공업체를 사용하거나, `mlx`로 MLX 가중치를 로드하여 Apple silicon에서 mlx-lm으로 실행합니다. 기본적으로 CPU에서 ONNX만 사용합니다. PI_TINY_DEVICE 환경 변수가 이 설정을 재정의합니다.",
	},
	"providers.tinyModelDtype": {
		label: "경량 모델 정밀도",
		description:
			"로컬 경량 모델의 양자화 및 ONNX 정밀도입니다. 기본적으로 모델에 내장된 데이터 유형(q4)을 사용합니다. 정밀도가 낮으면 속도가 빨라지고, 높으면 정확도가 높아집니다. MLX 백엔드는 이 매개변수를 무시합니다(해당 저장소는 이미 4비트로 양자화되어 있음). PI_TINY_DTYPE 환경 변수가 이 설정을 재정의합니다.",
	},
	"providers.autoThinkingMaxEffort": {
		label: "최대 자동 추론 수준",
		description:
			"`auto` 분류기가 선택할 수 있는 최대 수준입니다. `xhigh`에서는 분류기가 최댓값보다 한 단계 낮은 수준까지만 선택하며, 명시적인 `ultrathink`만 `max`에 도달합니다. `max`로 설정하면 분류기가 해당 턴을 예외적인 경우로 판단할 때 지원되는 모델에서 최대 수준을 선택할 수 있습니다.",
	},
	"features.unexpectedStopDetection": {
		label: "예기치 않은 종료",
		description:
			"어시스턴트가 표시되는 메시지 없이 종료되면 자동으로 복구합니다. 지능형 모드에서는 경량 모델로 텍스트만 있는 종료도 분류합니다.",
	},
	"providers.kimiApiFormat": {
		label: "Kimi API 형식",
		description: "Kimi Code 제공업체의 API 형식(auto는 현재 모델 메타데이터를 따름)",
	},
	"providers.openaiWebsockets": {
		label: "OpenAI WebSocket",
		description: "OpenAI Codex 모델의 WebSocket 정책(auto는 모델 설정 사용, on은 강제 활성화, off는 비활성화)",
	},
	"providers.openaiLiveSteering": {
		label: "OpenAI 실시간 응답 제어",
		description:
			"GPT-6가 응답을 스트리밍하는 동안 입력한 메시지를 다음 도구 호출까지 기다리지 않고 Codex WebSocket을 통해 현재 응답에 전달",
	},
	"providers.muse-code.storeResponses": {
		label: "Muse Code 응답 저장",
		description:
			"연결이 끊긴 후 처음부터 다시 실행하지 않고 실행을 복구할 수 있도록 Muse Code 결과를 Meta 서버에 저장합니다. 프롬프트와 실행 결과는 Meta 측에 저장됩니다.",
	},
	"providers.cacheRetention": {
		label: "프롬프트 캐시 보존 기간",
		description: "지원되는 제공업체(Anthropic, Bedrock, OpenRouter, OpenAI)에 전달할 프롬프트 캐시 보존 기간",
	},
	"providers.cacheWarming": {
		label: "캐시 갱신",
		description:
			"만료 직전에 마지막 요청의 프롬프트 캐시 항목을 갱신합니다(Anthropic은 max_tokens 0으로 갱신하고, 다른 제공업체는 토큰 하나로 재실행)",
	},
	"providers.streamFirstEventTimeoutSeconds": {
		label: "스트림 첫 이벤트 시간 제한",
		description:
			"모델 스트림의 첫 이벤트를 기다리는 시간(초)입니다. -1은 제공업체 또는 환경의 기본값을 사용하고, 0은 시간 제한을 비활성화합니다",
	},
	"providers.streamIdleTimeoutSeconds": {
		label: "스트림 유휴 시간 제한",
		description:
			"모델 스트림에서 이벤트 사이에 허용되는 무응답 시간(초)입니다. -1은 제공업체 또는 환경의 기본값을 사용하고, 0은 시간 제한을 비활성화합니다",
	},
	"providers.openrouterVariant": {
		label: "OpenRouter 라우팅",
		description:
			"OpenRouter 모델 ID에 추가할 기본 라우팅 변형 접미사(선택기에 변형이 이미 지정되어 있으면 사용하지 않음)",
	},
	"live.voice": {
		label: "실시간 음성",
		description: "Codex 기반 실시간 음성 통신 세션에 사용할 음성",
	},
	"tts.localVoice": {
		label: "로컬 TTS 음성",
		description: "로컬 TTS 처리기에 사용할 Kokoro 음성(미국/영국, 여성/남성)",
	},
	"tts.localSpeed": {
		label: "로컬 TTS 속도",
		description: "로컬 TTS 처리기의 말하기 속도(tts 도구, omp say). 1 = 보통, 0.5–2.5 범위로 제한됨",
	},
	"speech.enabled": {
		label: "응답 읽어주기",
		description: "음성으로 보낸 메시지의 응답을 이 기기에서 소리 내어 읽습니다.",
	},
	"speech.mode": {
		label: "읽어주기 모드",
		description:
			"전체: 어시스턴트 메시지와 도구 결과. 어시스턴트: 어시스턴트 메시지만. 턴 종료: 마지막 어시스턴트 메시지만.",
	},
	"speech.enhanced": {
		label: "읽어주기용 텍스트 다듬기",
		description:
			"음성 합성 전에 tiny/smol 모델로 어시스턴트 응답을 자연스러운 구어체로 변환합니다(코드를 말로 설명하고 링크와 Markdown 제거). 실패하면 규칙 기반 정리를 사용합니다.",
	},
	"speech.voice": {
		label: "영어 읽기 음성",
		description: "영어 전용 로컬 Phonon 음성",
	},
	"speech.speed": {
		label: "영어 읽기 속도",
		description: "Phonon 음성 재생 속도: 1 = 보통(0.8–1.3).",
	},
	"providers.fetch": {
		label: "가져오기 제공업체",
		description: "URL 가져오기 및 읽기 도구에서 사용할 읽기 처리기의 우선순위",
	},
	"codexResets.autoRedeem": {
		label: "저장된 Codex 초기화 횟수 자동 사용",
		description:
			"저장된 Codex 한도 초기화 횟수를 자동으로 사용합니다. 실행이 중단되고 다른 계정으로 계속할 수 없을 때 5시간 또는 주간 사용 한도를 소진하여 잠긴 계정을 복구하고, 만료가 임박한 횟수도 사용합니다. unset은 처음 사용하기 전에 승인을 요청합니다(승인을 요청할 인터페이스가 없으면 5분 이내에 만료되는 횟수만 사용). yes는 묻지 않고 사용하며, no는 두 검사 모두 끕니다.",
	},
	"codexResets.minBlockedMinutes": {
		label: "Codex 자동 초기화 최소 잠금 시간",
		description:
			"소진된 5시간 및 주간 사용 기간 중 가장 늦게 초기화되는 시점을 기준으로, 잠금이 자연스럽게 풀릴 때까지 지정한 시간(분) 이상 남은 경우에만 초기화 횟수를 자동으로 사용합니다. 대기 시간이 짧을 때는 귀한 초기화 횟수를 낭비하지 마세요. 5시간 잠금을 건너뛰려면 값을 높이세요(예: 360).",
	},
	"codexResets.keepCredits": {
		label: "Codex 자동 초기화 예비 횟수",
		description:
			"저장된 초기화 횟수가 지정한 수보다 적게 남게 되는 경우 자동으로 사용하지 않습니다(0 = 마지막 횟수까지 자동 사용 가능). 만료가 임박한 횟수는 제외합니다. 그런 횟수는 남겨 두어도 소용이 없습니다.",
	},
	"codexResets.salvageHorizonHours": {
		label: "Codex 초기화 만료 전 사용 시간",
		description:
			"자동 초기화가 켜져 있으면, 채팅 사용 기간 중 하나라도 사용량이 상당할 때 저장된 Codex 초기화 횟수를 만료까지 지정한 시간 이내로 남은 시점에 사용합니다. 0은 조기 사용을 끕니다. 5분 이내에 만료되는 횟수는 사용량에 관계없이 사용합니다.",
	},
	"claudeResets.autoRedeem": {
		label: "Claude 초기화 횟수 자동 사용",
		description:
			"사용 가능한 Claude Cedar 또는 Juniper 초기화 횟수를 자동으로 사용합니다. Cedar는 적용 대상 한도에만 사용되며, Juniper는 단일 5시간 잠금만 해제할 수 있습니다. unset은 처음 사용하기 전에 승인을 요청합니다(승인을 요청할 인터페이스가 없으면 5분 이내에 만료되는 횟수만 사용). yes는 묻지 않고 사용하며, no는 잠금 복구와 만료 전 사용을 모두 끕니다.",
	},
	"claudeResets.minBlockedMinutes": {
		label: "Claude 자동 초기화 최소 잠금 시간",
		description:
			"소진된 적용 대상 사용 기간 중 가장 늦게 초기화되는 시점을 기준으로, 잠금이 자연스럽게 풀릴 때까지 지정한 시간(분) 이상 남은 경우에만 초기화 횟수를 자동으로 사용합니다. 주간 또는 모델별 한도로 잠긴 경우에는 5시간 전용 초기화를 사용하지 않습니다.",
	},
	"claudeResets.keepCredits": {
		label: "Claude 자동 초기화 예비 횟수",
		description:
			"지정한 수 이상의 Claude 초기화 횟수를 남겨 둡니다(0 = 사용 가능한 마지막 횟수까지 자동 사용 허용). 예비 횟수는 조기 사용 시 적용되지만, 5분 이내에 만료되는 사용 가능한 초기화 횟수에는 적용되지 않습니다.",
	},
	"claudeResets.salvageHorizonHours": {
		label: "Claude 초기화 만료 전 사용 시간",
		description:
			"자동 초기화가 켜져 있으면, 적용 대상 사용 기간의 사용량이 상당할 때 서버가 선택한 Cedar 초기화를 만료까지 지정한 시간 이내로 남은 시점에 사용합니다. 0은 조기 사용을 끕니다. 5분 이내에 만료되는 사용 가능한 Cedar 또는 Juniper 초기화는 사용량과 예비 횟수에 관계없이 사용합니다. 제공업체의 한도 관련 요건은 계속 적용됩니다.",
	},
	"provider.appendOnlyContext": {
		label: "추가 전용 컨텍스트",
		description:
			"시스템 프롬프트와 도구 명세를 캐시하고 메시지는 추가 전용 로그에 저장하여, 제공업체(DeepSeek, Xiaomi/SGLang, Anthropic)의 접두사 캐시가 최대한 자주 활용되도록 합니다. 자동 모드는 접두사 캐시를 지원하는 것으로 알려진 제공업체에 활성화됩니다.",
	},
	"thinkingBudgets.minimal": {
		label: "최소 추론 예산",
	},
	"thinkingBudgets.low": {
		label: "낮은 추론 예산",
	},
	"thinkingBudgets.medium": {
		label: "중간 추론 예산",
	},
	"thinkingBudgets.high": {
		label: "높은 추론 예산",
	},
	"thinkingBudgets.xhigh": {
		label: "매우 높은 추론 예산",
	},
	"thinkingBudgets.max": {
		label: "최대 추론 예산",
	},
	"telemetry.otlpExportEnabled": {
		label: "OTLP 원격 측정 데이터 내보내기",
		description:
			"OMP가 OTEL_* 엔드포인트를 통해 추적, 로그, 메트릭을 내보내도록 허용합니다. 변경 사항은 다음 시작 시 적용됩니다.",
	},
	"advisor.enabled": {
		label: "조언자 활성화",
		description: "두 번째 모델을 조언자 역할로 연결하여 각 턴을 수동적으로 점검하고 메모를 추가합니다.",
	},
	"advisor.syncBacklog": {
		label: "조언자 대기 임계값",
		description:
			"조언자 대기열이 임계값보다 작아질 때까지 주 에이전트를 일시 중지합니다. 숫자 값은 대기 시간을 30초로 제한하며, strict는 예약된 모든 점검이 끝날 때까지 시간 제한 없이 기다립니다. Off는 조언자가 따라잡도록 기다리는 동작을 끕니다. 중단, 오류, 삭제 시 대기가 해제됩니다.",
	},
	"advisor.immuneTurns": {
		label: "조언자 보호 턴 수",
		description:
			"조언자의 메모나 차단 문제로 중단된 후, 지정한 수의 주 에이전트 턴 동안 후속 메모를 실행을 중단하지 않는 보충 내용으로 전달합니다. 차단 문제에는 이 유예 기간이 적용되지 않습니다.",
	},
	"advisor.reviewMode": {
		label: "조언자 점검 모드",
		description:
			"WATCHDOG.yml 목록이 없을 때의 기본 조언자 점검 빈도입니다. turn은 주 에이전트의 매 턴마다 점검하며, agent-end는 최종 결과가 나올 때만 점검합니다.",
	},
	"advisor.reviewInterval": {
		label: "조언자 점검 주기",
		description:
			"WATCHDOG.yml 목록이 없을 때의 기본 조언자 점검 빈도입니다. 주 에이전트의 점검 대상 업데이트 N회마다 점검합니다. 1 = 매 업데이트. 건너뛴 업데이트는 다음 예약 점검 시 전달됩니다.",
	},
	"advisor.maxNotesPerUpdate": {
		label: "업데이트당 최대 조언자 메모 수",
		description:
			"조언자 프롬프트 업데이트마다 수용할 수 있는 비차단 권고의 최대 개수입니다(1–32, UI에서 1–5 빠른 선택 제공). 차단 문제는 포함되지 않습니다.",
	},
	"advisor.evictStaleResults": {
		label: "이전 조언자 결과 지우기",
		description: "각 점검 전에 이전 점검의 read/grep/glob 결과를 짧은 대체 문구로 바꿉니다. 최종 결과는 유지됩니다.",
	},
	"workspace.additionalDirectories": {
		label: "추가 작업 공간 디렉터리",
		description:
			"각 세션에 추가할 작업 공간 루트 디렉터리입니다(다중 루트 작업 공간). 다시 시작하지 않고 /add-dir 및 /remove-dir 명령으로 관리할 수 있습니다. 상대 경로는 cwd를 기준으로 해석하며, 절대 경로를 권장합니다. 에이전트는 이 루트의 존재를 안내받고 해당 루트를 읽거나 grep/glob으로 검색할 수 있습니다.",
	},
	"contextFiles.extra": {
		label: "추가 컨텍스트 파일",
		description:
			'AGENTS.md와 함께 불러올 추가 지침 파일의 이름입니다. 경로가 아닌 이름의 JSON 목록을 사용하세요. 예: ["AGENTS.local.md"]. []는 추가 파일을 비활성화합니다. 새 세션을 시작해야 불러옵니다.',
	},
	"contextPromotion.enabled": {
		label: "컨텍스트 자동 확장",
		description:
			"컨텍스트가 넘치면 컨텍스트를 압축하는 대신 모델의 contextPromotionTarget으로 확장합니다. 재시도 시 대체 모델로 전환하는 동작은 재시도 대체 모델 설정에서 구성합니다.",
	},
	extendedContext: {
		label: "확장 컨텍스트",
		description:
			"지원되는 경우 더 큰 컨텍스트 창을 사용합니다. 비용이 더 높을 수 있습니다. 끄면 표준 컨텍스트 창 또는 표준 요금이 적용되는 컨텍스트 창을 사용합니다.",
	},
	"chat.systemPrompt": {
		label: "채팅 시스템 프롬프트",
		description:
			"별도 프롬프트가 없는 채팅(omp --chat, GUI의 채팅 탭)에 사용할 기본 시스템 프롬프트입니다. 내장 채팅 시스템 프롬프트를 대체합니다. 비워 두면 내장 프롬프트를 사용합니다.",
	},
	"chat.history": {
		label: "채팅 기록",
		description: "별도 설정이 없는 채팅에서 메시지마다 모델에 전달할 내용입니다. 대화에는 모든 턴이 계속 표시됩니다.",
	},
	"chat.historyTurns": {
		label: "채팅 기록 깊이",
		description: "별도 설정이 없는 연속 채팅에서 메시지마다 전달할 이전 턴 수",
	},
	"compaction.enabled": {
		label: "자동 컨텍스트 압축",
		description: "컨텍스트가 너무 커지면 자동으로 압축합니다.",
	},
	"compaction.experimentalContextManagement": {
		label: "메모가 있는 컨텍스트 창(실험적)",
		description: "컨텍스트 창이 바뀌어도 고정 메모와 검색 가능한 메시지 기록을 원본 형태로 유지합니다.",
	},
	"compaction.midTurnEnabled": {
		label: "턴 도중 컨텍스트 압축",
		description:
			"턴 내 도구 실행 주기 사이의 안전한 시점에서, 제공업체에 다음 요청을 보내기 전에 임계값을 확인합니다. 하위 에이전트는 전체 작업이 한 턴 안에서 이루어지므로 항상 확인합니다.",
	},
	"compaction.methodOrder": {
		label: "컨텍스트 압축 방법 순서",
		description:
			"자동 컨텍스트 관리에 사용할 대체 방법의 우선순위입니다. 방법을 사용할 수 없거나 오류로 끝나면 다음 방법을 사용합니다.",
	},
	"compaction.thresholdPercent": {
		label: "컨텍스트 압축 임계값",
		description:
			"컨텍스트 압축 임계값을 백분율로 설정합니다. -2는 모델 창에 맞추고, -1은 예약 용량을 기준으로 계산합니다.",
	},
	"compaction.thresholdTokens": {
		label: "컨텍스트 압축 토큰 한도",
		description: "컨텍스트 관리를 위한 고정 토큰 한도입니다. 설정하면 백분율 임계값을 대체합니다.",
	},
	"compaction.modelThresholds": {
		label: "컨텍스트 압축 모델별 임계값",
	},
	"compaction.modelThresholdsEnabled": {
		label: "컨텍스트 압축 모델별 임계값 사용",
	},
	"compaction.handoffSaveToDisk": {
		label: "인계 문서 저장",
		description: "자동 인계 흐름을 위해 생성된 인계 문서를 Markdown 파일로 저장합니다.",
	},
	"compaction.remoteStreamingV2Enabled": {
		label: "원격 컨텍스트 압축 V2",
		description: "호환되는 원격 컨텍스트 압축 모델에 Responses 스트리밍 컨텍스트 압축을 사용합니다.",
	},
	"compaction.asyncEnabled": {
		label: "비동기 컨텍스트 압축",
		description:
			"컨텍스트 압축 임계값에 가까워지면 백그라운드에서 컨텍스트를 미리 요약한 뒤, 임계값에 도달할 때 준비된 결과를 삽입합니다.",
	},
	"compaction.reserveTokens": {
		label: "컨텍스트 압축 예약 토큰 수",
	},
	"compaction.keepRecentTokens": {
		label: "컨텍스트 압축 시 최근 유지 토큰 수",
	},
	"compaction.autoContinue": {
		label: "컨텍스트 압축 후 자동 계속",
	},
	"compaction.remoteEndpoint": {
		label: "컨텍스트 압축 원격 접속 주소",
	},
	"compaction.v2RetainedMessageBudget": {
		label: "컨텍스트 압축 버전 2 메시지 보존 예산",
	},
	"compaction.idleEnabled": {
		label: "유휴 시 컨텍스트 압축",
		description: "비활성 상태에서 토큰 수가 임계값을 초과하면 컨텍스트 압축",
	},
	"compaction.idleThresholdTokens": {
		label: "비활성 상태 컨텍스트 압축 임계값",
		description: "비활성 상태에서 컨텍스트 압축을 시작할 토큰 수 임계값",
	},
	"compaction.idleTimeoutSeconds": {
		label: "비활성 상태 컨텍스트 압축 대기 시간",
		description: "컨텍스트 압축 전 비활성 상태로 대기할 시간(초)",
	},
	"compaction.supersedeReads": {
		label: "이전 읽기 결과 대체",
		description: "같은 파일을 다시 읽으면 이전 읽기 결과를 삭제합니다(캐시를 고려하며 매 턴 실행).",
	},
	"compaction.dropUseless": {
		label: "정보가 없는 결과 삭제",
		description:
			"사용 후 컨텍스트에 유용하지 않다고 표시된 도구 결과(일치하는 결과 없음, 시간 초과)를 삭제합니다. 캐시를 고려합니다.",
	},
	"snapcompact.systemPrompt": {
		label: "Snapcompact 시스템 프롬프트",
		description:
			"실험적 기능: 선택한 시스템 프롬프트 텍스트를 고밀도 PNG 이미지로 렌더링하여 사용자의 첫 번째 메시지에 첨부합니다(이미지 인식 지원 모델만 해당). 토큰을 절약하지만 이미지로 변환된 텍스트에는 프롬프트 캐싱이 비활성화됩니다.",
	},
	"snapcompact.toolResults": {
		label: "Snapcompact 도구 결과",
		description:
			"실험적 기능: 최신 결과를 포함한 대용량 도구 결과를 텍스트 대신 고밀도 PNG 이미지로 렌더링합니다(이미지 인식 지원 모델만 해당). 검색 및 명령 결과가 누적될 때 토큰을 절약합니다. 모델이 이미지를 기반으로 내용을 정확하게 편집할 수 있다고 확인된 경우가 아니면 읽기 결과는 텍스트로 유지됩니다.",
	},
	"tools.format": {
		label: "도구 호출 모드",
		description:
			"모델에 도구를 제공하는 방식을 결정합니다. Auto는 선택한 모델이 지원하는 경우 제공업체의 기본 도구 호출을 사용하고, 그렇지 않으면 전용 GLM 방언으로 전환합니다. Native는 제공업체의 기본 도구 사용을 강제하며, 다른 값은 지정된 전용 방언을 강제로 사용합니다.",
	},
	"snapcompact.shape": {
		label: "Snapcompact 형식",
		description:
			"Snapcompact가 텍스트를 출력할 때 사용하는 프레임 형태입니다(압축 아카이브 및 삽입 이미지). Auto는 현재 모델에 설정된 형식을 선택합니다.",
	},
	"branchSummary.enabled": {
		label: "분기 요약",
		description: "분기를 나갈 때 요약 생성을 제안",
	},
	"branchSummary.reserveTokens": {
		label: "분기 요약 예약 토큰 수",
	},
	"memory.backend": {
		label: "메모리 하위 시스템",
		description: "사용 안 함, 로컬 요약 처리, Mnemopi SQLite, 원격 Hindsight 메모리 또는 Sharpshooter",
	},
	"memories.enabled": {
		label: "메모리 사용",
	},
	"memories.maxRolloutsPerStartup": {
		label: "시작당 최대 실행 기록 수",
	},
	"memories.maxRolloutAgeDays": {
		label: "실행 기록 최대 경과 일수",
	},
	"memories.minRolloutIdleHours": {
		label: "실행 기록 최소 유휴 시간",
	},
	"memories.threadScanLimit": {
		label: "메모리 대화 스캔 한도",
	},
	"memories.maxRawMemoriesForGlobal": {
		label: "전역 메모리용 원시 메모리 최대 개수",
	},
	"memories.stage1Concurrency": {
		label: "메모리 1단계 동시 처리 수",
	},
	"memories.stage1LeaseSeconds": {
		label: "메모리 1단계 작업 점유 시간(초)",
	},
	"memories.stage1RetryDelaySeconds": {
		label: "메모리 1단계 재시도 지연 시간(초)",
	},
	"memories.phase2LeaseSeconds": {
		label: "메모리 2단계 작업 점유 시간(초)",
	},
	"memories.phase2RetryDelaySeconds": {
		label: "메모리 2단계 재시도 지연 시간(초)",
	},
	"memories.phase2HeartbeatSeconds": {
		label: "메모리 2단계 상태 확인 주기(초)",
	},
	"memories.rolloutPayloadPercent": {
		label: "실행 기록 데이터 비율(%)",
	},
	"memories.phase1InputTokenLimit": {
		label: "메모리 1단계 입력 토큰 한도",
	},
	"memories.fallbackTokenLimit": {
		label: "메모리 대체 토큰 한도",
	},
	"memories.summaryInjectionTokenLimit": {
		label: "메모리 요약 주입 토큰 한도",
	},
	"sharpshooter.model": {
		label: "Sharpshooter 모델",
		description: "데이터 추출 및 통합에 사용할 모델을 선택합니다. 비워 두면 smol 역할을 사용합니다.",
	},
	"sharpshooter.intervalMinutes": {
		label: "Sharpshooter 실행 간격(분)",
	},
	"sharpshooter.injectionTokenLimit": {
		label: "Sharpshooter 주입 토큰 한도",
	},
	"autolearn.enabled": {
		label: "자동 학습(실험적 기능)",
		description:
			"에이전트가 중지된 후 결론을 메모리에 저장하고 격리 관리되는 스킬을 생성하거나 개선하도록 제안합니다.",
	},
	"autolearn.autoContinue": {
		label: "중지 시 자동 수집 실행",
		description:
			"활성화하면 중지 시 비공개 수집 턴을 별도로 실행합니다(추가 토큰 소비). 비활성화해도 자동 학습 상시 지침은 유지됩니다.",
	},
	"autolearn.minToolCalls": {
		label: "자동 학습 최소 도구 호출 수",
	},
	"mnemopi.dbPath": {
		label: "Mnemopi 데이터베이스 경로",
		description: "선택 사항인 SQLite 데이터베이스 경로입니다. 기본값은 에이전트의 메모리 디렉터리입니다.",
	},
	"mnemopi.bank": {
		label: "Mnemopi 뱅크",
		description: "선택 사항인 공유 기본 뱅크 이름입니다. 이 이름을 기반으로 각 프로젝트의 로컬 뱅크가 생성됩니다.",
	},
	"mnemopi.scoping": {
		label: "Mnemopi 범위",
		description:
			"global = 하나의 공유 뱅크; per-project = cwd별 개별 뱅크; per-project-tagged = 프로젝트 로컬 뱅크에 기록하고 공유 메모리 검색",
	},
	"mnemopi.embeddingVariant": {
		label: "임베딩 유형",
		description:
			"로컬 임베딩 모델 계열입니다. en = 영어에 더 강력한 모델; multilingual = 다국어 모델. 변경하면 다음 실행 시 기존 임베딩을 다시 생성합니다.",
	},
	"mnemopi.autoRecall": {
		label: "Mnemopi 메모리 자동 검색",
		description: "각 세션의 첫 번째 턴에 로컬 메모리를 추가합니다.",
	},
	"mnemopi.autoRetain": {
		label: "Mnemopi 메모리 자동 저장",
		description: "완료된 대화 턴을 로컬 Mnemopi 메모리에 저장합니다.",
	},
	"mnemopi.polyphonicRecall": {
		label: "Mnemopi 다중 채널 메모리 검색",
		description: "그래프, 사실, 벡터 검색과 시간적 연결을 결합하여 키워드가 일치하지 않아도 관련 메모리를 찾습니다.",
	},
	"mnemopi.enhancedRecall": {
		label: "Mnemopi 고급 메모리 검색",
		description:
			"매개변수가 같은 반복 및 유사 쿼리의 검색 결과를 캐시합니다. 메모리에 쓰기 작업이 발생하면 캐시를 지웁니다.",
	},
	"mnemopi.proactiveLinking": {
		label: "Mnemopi 메모리 능동 연결",
		description: "저장 시 메모리를 상황 그래프에 추가하고 해당 엔터티 및 기록과 연결합니다.",
	},
	"mnemopi.noEmbeddings": {
		label: "Mnemopi 임베딩 비활성화",
		description: "벡터 임베딩 대신 결정론적 FTS 검색만 사용합니다.",
	},
	"mnemopi.embeddingModel": {
		label: "Mnemopi 임베딩 모델",
		description:
			"선택 사항: 유형 설정보다 우선 적용할 명시적 임베딩 모델 ID입니다. 비워 두면 mnemopi.embeddingVariant를 사용합니다.",
	},
	"mnemopi.embeddingApiUrl": {
		label: "Mnemopi 임베딩 API URL",
		description: "선택 사항인 OpenAI 호환 임베딩 엔드포인트입니다. Mnemopi에 전달됩니다.",
	},
	"mnemopi.embeddingApiKey": {
		label: "Mnemopi 임베딩 API 키",
		description: "선택 사항인 임베딩 API 키입니다. Mnemopi에 전달됩니다.",
	},
	"mnemopi.llmMode": {
		label: "Mnemopi LLM 모드",
		description:
			"LLM을 사용하지 않거나, 온라인 tiny 모델(/models의 TINY 역할, 없으면 @smol) 또는 원격 OpenAI 엔드포인트를 사용합니다.",
	},
	"mnemopi.llmBaseUrl": {
		label: "Mnemopi LLM 기본 URL",
		description: "Mnemopi 원격 모드용 선택적 OpenAI 호환 LLM 엔드포인트입니다.",
	},
	"mnemopi.llmApiKey": {
		label: "Mnemopi LLM API 키",
		description: "Mnemopi 원격 모드용 선택적 LLM API 키입니다.",
	},
	"mnemopi.llmModel": {
		label: "Mnemopi LLM 모델",
		description: "Mnemopi 원격 모드용 선택적 LLM 모델 이름입니다.",
	},
	"mnemopi.retainEveryNTurns": {
		label: "Mnemopi 저장 주기(턴)",
	},
	"mnemopi.recallLimit": {
		label: "Mnemopi 회상 개수 한도",
	},
	"mnemopi.recallContextTurns": {
		label: "Mnemopi 회상 컨텍스트 턴 수",
	},
	"mnemopi.recallMaxQueryChars": {
		label: "Mnemopi 회상 쿼리 최대 글자 수",
	},
	"mnemopi.injectionTokenLimit": {
		label: "Mnemopi 주입 토큰 한도",
	},
	"mnemopi.debug": {
		label: "Mnemopi 디버깅",
	},
	"hindsight.apiUrl": {
		label: "Hindsight API URL",
		description: "Hindsight 서버 URL(클라우드 또는 자체 호스팅)",
	},
	"hindsight.apiToken": {
		label: "Hindsight API 토큰",
		description: "인증이 설정된 Hindsight 서버용 Bearer 토큰",
	},
	"hindsight.bankId": {
		label: "Hindsight 뱅크 ID",
		description: "메모리 뱅크 ID(기본값: 프로젝트 이름)",
	},
	"hindsight.bankIdPrefix": {
		label: "Hindsight 메모리 저장소 식별자 접두사",
	},
	"hindsight.scoping": {
		label: "Hindsight 범위",
		description:
			"global = 하나의 공유 뱅크; per-project = cwd별 개별 뱅크; per-project-tagged = 프로젝트 태그가 있는 공유 뱅크로, 검색 시 공유 메모리와 프로젝트 기록을 통합",
	},
	"hindsight.bankMission": {
		label: "Hindsight 메모리 저장소 목적",
	},
	"hindsight.retainMission": {
		label: "Hindsight 저장 지침",
	},
	"hindsight.autoRecall": {
		label: "Hindsight 메모리 자동 검색",
		description: "각 세션의 첫 번째 주기에 메모리를 검색합니다.",
	},
	"hindsight.autoRetain": {
		label: "Hindsight 메모리 자동 저장",
		description: "N턴마다 및 세션 경계에서 기록 저장",
	},
	"hindsight.retainMode": {
		label: "Hindsight 저장 모드",
		description: "full-session = 세션마다 문서 하나를 갱신합니다. last-turn = 부분별로 저장합니다.",
	},
	"hindsight.retainEveryNTurns": {
		label: "Hindsight 저장 주기(턴)",
	},
	"hindsight.retainOverlapTurns": {
		label: "Hindsight 저장 시 중복 턴 수",
	},
	"hindsight.retainContext": {
		label: "Hindsight 저장 컨텍스트",
	},
	"hindsight.recallBudget": {
		label: "Hindsight 회상 예산",
	},
	"hindsight.recallMaxTokens": {
		label: "Hindsight 회상 최대 토큰 수",
	},
	"hindsight.recallContextTurns": {
		label: "Hindsight 회상 컨텍스트 턴 수",
	},
	"hindsight.recallMaxQueryChars": {
		label: "Hindsight 회상 쿼리 최대 글자 수",
	},
	"hindsight.recallTypes": {
		label: "Hindsight 회상 유형",
	},
	"hindsight.debug": {
		label: "Hindsight 디버깅",
	},
	"hindsight.requestTimeoutMs": {
		label: "Hindsight 요청 제한 시간(밀리초)",
	},
	"hindsight.reflectTimeoutMs": {
		label: "Hindsight 성찰 제한 시간(밀리초)",
	},
	"hindsight.recallTimeoutMs": {
		label: "Hindsight 회상 제한 시간(밀리초)",
	},
	"hindsight.retainTimeoutMs": {
		label: "Hindsight 저장 제한 시간(밀리초)",
	},
	"hindsight.mentalModelsEnabled": {
		label: "Hindsight 멘탈 모델",
		description:
			"시작 시 선택한 reflect 요약(멘탈 모델)을 개발자 지침에 추가합니다. 뱅크의 기존 모델을 불러오며 데이터를 기록하지 않습니다. 기본 제공 초기 모델 세트도 생성하려면 hindsight.mentalModelAutoSeed와 함께 사용하세요.",
	},
	"hindsight.mentalModelAutoSeed": {
		label: "Hindsight 멘탈 모델 자동 생성",
		description:
			"세션 시작 시 뱅크에 누락된 기본 제공 멘탈 모델(project-conventions, project-decisions, user-preferences)을 생성합니다.",
	},
	"hindsight.mentalModelMaxTokens": { label: "멘탈 모델 토큰 한도" },
	"hindsight.mentalModelMaxRenderChars": {
		label: "Hindsight 정신 모델 표시 최대 글자 수",
	},
	"ttsr.enabled": {
		label: "TTSR",
		description: "출력이 규칙 패턴과 일치하면 스트리밍 중인 에이전트를 중단합니다(Time-Traveling Stream Rules).",
	},
	"ttsr.judge": {
		label: "검증 규칙",
		description:
			"각 `question` 규칙에 대해 judge 모델 역할이 완료된 응답, 추론 및 도구 호출을 검토하도록 요청합니다. 답이 “예”이면 해당 규칙을 경고로 추가합니다.",
	},
	"ttsr.contextMode": {
		label: "TTSR 컨텍스트 모드",
		description: "TTSR이 발동했을 때 부분 출력을 처리하는 방식",
	},
	"ttsr.interruptMode": {
		label: "TTSR 중단 모드",
		description: "스트리밍을 중단할 시점과 완료 후 경고를 추가할 시점",
	},
	"ttsr.repeatMode": {
		label: "TTSR 반복 모드",
		description: "규칙 반복 방식: 세션당 한 번 또는 메시지 간 대기 간격 후 반복",
	},
	"ttsr.repeatGap": {
		label: "TTSR 반복 간격",
		description: "규칙이 다시 발동하기까지의 메시지 수",
	},
	"ttsr.builtinRules": {
		label: "기본 제공 규칙",
		description: "에이전트에 포함된 기본 규칙을 불러옵니다(ttsr.disabledRules로 개별 규칙을 재정의).",
	},
	"ttsr.disabledRules": {
		label: "비활성화된 규칙",
		description: "완전히 무시할 규칙 이름(기본 제공 및 사용자 지정)",
	},
	"edit.mode": {
		label: "편집 모드",
		description: "편집 도구 유형 선택(replace, patch, hashline 또는 apply_patch)",
	},
	"edit.modelVariants": {
		label: "편집 모델 변형",
	},
	"edit.fuzzyMatch": {
		label: "유사 일치",
		description: "공백에 차이가 있어도 신뢰도가 높은 일치를 허용합니다.",
	},
	"edit.fuzzyThreshold": {
		label: "유사 일치 임계값",
		description: "유사 일치를 허용할 유사도 임계값(0~1)",
	},
	"edit.streamingAbort": {
		label: "미리보기 오류 시 중단",
		description: "패치 미리보기에서 오류가 발생하면 스트리밍 중인 편집 호출을 중단합니다.",
	},
	"edit.recoverInlineEdits": {
		label: "인라인 편집 데이터 복구",
		description: "모델이 일반 텍스트로 출력한 편집 데이터를 편집 도구 호출로 변환하여 실행합니다.",
	},
	"edit.blockAutoGenerated": {
		label: "자동 생성 파일 차단",
		description: "자동 생성된 것으로 보이는 파일(protoc, sqlc, swagger 등)의 편집을 금지합니다.",
	},
	"edit.enforceSeenLines": {
		label: "확인한 줄만 편집 허용",
		description: "이전 read 또는 검색에서 전체 내용이 표시되지 않은 줄에 대한 변경을 거부합니다.",
	},
	"edit.blackbox.enabled": {
		label: "구문 분석 오류 기록",
		description: "변경으로 인해 AST 구문 분석 오류가 발생하면 변경 전후의 전체 원본 텍스트를 첨부합니다.",
	},
	"edit.autoRepair.enabled": {
		label: "구문 분석 오류 자동 수정",
		description:
			"편집 후 파일의 AST 구문 분석에 실패하면 smol 모델에 오류가 있는 부분의 수정을 요청합니다(다시 구문 분석하여 검사하며, 실패하면 경고를 표시).",
	},
	"pty.notify": {
		label: "터미널 알림",
		description: "대화형 터미널(bash `pty`)이 사용자 입력을 기다릴 때 알립니다.",
	},
	"edit.magic.model": {
		label: "Magic Edit 모델",
		description:
			"magic 모드에서 변경을 수행할 모델의 선택자 또는 역할 별칭(@slow)입니다. 비워 두면 smol 역할을 사용합니다.",
	},
	"mcp.shared": {
		label: "공유 MCP 서버",
		description:
			"데몬을 통해 MCP 서버를 실행하여 모든 omp 인스턴스가 서버당 하나의 프로세스와 캐시된 도구 목록을 공유하도록 합니다. 세션 유지가 필요한 서버는 인스턴스마다 별도 프로세스를 사용합니다(공유 서버를 사용할 수 없으면 자동으로 전용 서버로 전환).",
	},
	"mcp.idleStopMinutes": {
		label: "유휴 MCP 서버 중지",
		description:
			"지정한 시간(분) 동안 사용하지 않은 공유 MCP 서버를 중지합니다. 다음 요청 시 서버가 다시 시작됩니다.",
	},
	"binja.installDir": {
		label: "Binary Ninja 설치 디렉터리",
		description:
			"Binary Ninja 핵심 라이브러리가 있는 디렉터리 또는 macOS의 .app 번들입니다. 비워 두면 $BN_INSTALL_DIR, Binary Ninja 사용자 디렉터리의 lastrun 파일, 기본 설치 위치 순으로 확인합니다.",
	},
	"binja.python": {
		label: "Binary Ninja Python",
		description:
			"설치 디렉터리의 python 디렉터리에서 Binary Ninja API를 불러올 수 있는 Python 3 인터프리터입니다. 비워 두면 자동 감지합니다.",
	},
	"tools.artifactSpillThreshold": {
		label: "도구 출력 아티팩트 전환 임계값(KB)",
		description: "이 크기를 초과하는 도구 출력은 아티팩트로 저장됩니다. 끝부분은 인라인으로 유지됩니다.",
	},
	"tools.artifactTailBytes": {
		label: "아티팩트 끝부분 크기(KB)",
		description: "출력을 아티팩트로 전환할 때 인라인으로 유지할 끝부분의 분량",
	},
	"tools.artifactHeadBytes": {
		label: "아티팩트 시작 부분 크기(KB)",
		description:
			"출력을 아티팩트로 전환할 때 끝부분과 함께 인라인으로 유지할 시작 부분의 분량입니다(중간 부분은 생략). 0이면 끝부분만 유지합니다.",
	},
	"tools.outputMaxColumns": {
		label: "출력 너비 제한",
		description:
			"스트리밍 도구 출력(bash, python, js eval)과 `read`의 줄당 바이트 제한입니다. 긴 줄은 줄임표로 잘리며, 다음 줄바꿈까지의 나머지 바이트는 버립니다. 0이면 제한을 사용하지 않습니다.",
	},
	"tools.artifactTailLines": {
		label: "아티팩트 끝부분 줄 수",
		description: "출력을 아티팩트로 전환할 때 인라인으로 유지할 끝부분의 최대 줄 수",
	},
	"tools.artifactMaxBytes": {
		label: "아티팩트 크기 제한(MB)",
		description:
			"스트리밍 도구 출력(bash, python, js eval)의 최대 아티팩트 크기입니다. 출력이 길면 시작 부분(최대 3MB)과 끝에서부터 나머지 분량을 유지하고 중간에 생략 안내를 추가합니다. 0 = 무제한.",
	},
	readLineNumbers: {
		label: "줄 번호",
		description: "기본적으로 read 결과에 줄 번호를 추가합니다.",
	},
	"read.defaultLimit": {
		label: "기본 읽기 제한",
		description: "에이전트가 제한을 지정하지 않고 read를 호출할 때 반환할 기본 줄 수",
	},
	"read.renderMarkdown": {
		label: "Markdown 미리보기",
		description: "read 결과를 터미널에서 일반 텍스트 대신 서식이 적용된 Markdown으로 표시합니다.",
	},
	"read.summarize.enabled": {
		label: "읽을 때 요약",
		description: "명시적인 선택자 없이 read를 호출하면 구조화된 코드 요약을 반환합니다.",
	},
	"read.summarize.prose": {
		label: "텍스트 요약",
		description: "Markdown 및 일반 텍스트의 구조화된 요약을 반환합니다.",
	},
	"read.summarize.minBodyLines": {
		label: "요약할 본문의 최소 줄 수",
		description: "read 요약에서 본문이나 여러 줄 리터럴을 접기 위한 최소 길이",
	},
	"read.summarize.minCommentLines": {
		label: "요약할 주석의 최소 줄 수",
		description: "read 요약에서 블록 주석을 접기 위한 최소 길이",
	},
	"read.summarize.minTotalLines": {
		label: "read 요약을 적용할 최소 파일 길이",
		description: "이 줄 수보다 짧은 파일은 구조화된 요약 대신 전체 내용을 읽습니다.",
	},
	"read.summarize.unfoldUntil": {
		label: "read 요약 확장 목표 크기",
		description:
			"요약의 표시 줄 수가 이 값 이상이 될 때까지 너비 우선 탐색으로 생략된 구간을 확장합니다. 0이면 최상위 생략 구간만 유지합니다.",
	},
	"read.summarize.unfoldLimit": {
		label: "read 요약 확장 상한",
		description:
			"너비 우선 탐색 시 요약 크기의 엄격한 상한입니다. 확장 후 줄 수가 제한을 초과하면 해당 구간은 접힌 상태로 두고 나머지 구간을 계속 처리합니다.",
	},
	"read.toolResultPreview": {
		label: "인라인 read 미리 보기",
		description: "요약 줄 대신 기록에 read 결과 표시",
	},
	"ssh.multiplexing": {
		label: "SSH 연결 다중화",
		description:
			"ssh:// 작업에 호스트별 OpenSSH ControlMaster 연결을 공유합니다. 끄면 다중화 옵션을 재정의하지 않고 OpenSSH 설정을 따릅니다.",
	},
	"toolInterceptor.enabled": {
		label: "도구 호출 차단",
		description: "승인을 요청하기 전에 패턴 또는 평가 결과에 따라 도구 호출을 차단합니다.",
	},
	"toolInterceptor.rules": { label: "도구 호출 차단 규칙" },
	"tools.approval": {
		label: "도구 승인 규칙",
		description:
			"도구별 승인 규칙입니다. 자동 승인하려면 allow, 승인을 요청하려면 prompt, 차단하려면 deny로 설정하세요. 재정의 설정은 모든 승인 모드에 적용됩니다.",
	},
	"tools.approvalMode": {
		label: "도구 호출 승인",
		description:
			"도구 호출 승인의 기본 동작입니다. «항상 묻기»는 읽기 도구만 자동 승인합니다. «묻고 기억하기»는 읽기 전에도 승인을 요청하며 파일 또는 폴더별 권한을 기억할 수 있습니다. «쓰기»는 작업 공간 내 읽기와 쓰기를 자동 승인합니다. «Yolo»는 모든 수준을 자동 승인하지만, 사용자 정책에 따라 여전히 승인을 요청하거나 호출을 차단할 수 있습니다.",
	},
	"todo.backend": {
		label: "작업 목록 저장 위치",
		description: "확장 프로그램은 작업 목록의 사본을 받으며, Native는 세션 내에만 목록을 저장합니다",
	},
	"todo.enabled": {
		label: "작업 목록",
		description: "작업을 추적하는 todo 도구 활성화",
	},
	"todo.reminders": {
		label: "작업 알림",
		description: "작업 도중과 중지하기 전에 에이전트에게 남은 작업을 알립니다. 끄면 실행 중 알림도 꺼집니다.",
	},
	"todo.remindersMax": {
		label: "작업 알림 제한",
		description: "최대 작업 알림 수",
	},
	"todo.eager": {
		label: "작업 목록 자동 생성",
		description: "첫 메시지 이후 작업 목록 자동 생성을 제안하는 적극성 수준",
	},
	"tasks.todoClearDelay": {
		label: "작업 자동 정리 지연 시간",
		description: "완료되었거나 중단된 작업을 todo 위젯에서 삭제하기 전 대기 시간",
	},
	"glob.enabled": {
		label: "파일 패턴 검색",
		description: "glob 패턴으로 파일을 찾는 glob 도구 활성화",
	},
	"grep.enabled": {
		label: "텍스트 패턴 검색",
		description: "정규식으로 내용을 검색하는 grep 도구 활성화",
	},
	"grep.contextBefore": {
		label: "Grep 일치 항목 앞 컨텍스트",
		description: "각 grep 일치 항목 앞에 표시할 컨텍스트 줄 수",
	},
	"grep.contextAfter": {
		label: "Grep 일치 항목 뒤 컨텍스트",
		description: "각 grep 일치 항목 뒤에 표시할 컨텍스트 줄 수",
	},
	"astGrep.enabled": {
		label: "AST 검색",
		description: "AST 기반 구조 검색을 위한 ast_grep 도구 활성화",
	},
	"astEdit.enabled": {
		label: "AST 편집",
		description: "AST 구조 변환을 위한 ast_edit 도구 활성화",
	},
	"act.enabled": {
		label: "Act(판정 모델 기반 조작)",
		description: "판정 모델이 설명으로 지정된 요소를 선택하거나 화면 상태를 확인할 수 있도록 합니다.",
	},
	"find.enabled": {
		label: "검색(의미 기반 grep)",
		description:
			"grep처럼 단순히 텍스트를 일치시키는 대신 의미를 기준으로 파일과 줄 범위를 찾습니다. 자동 모드에서는 judge 역할의 첫 번째 사용 가능한 후보가 TypeSafe Jev 같은 네이티브 평가기를 사용할 때 find가 활성화됩니다.",
	},
	"debug.enabled": {
		label: "디버깅",
		description: "DAP 기반 디버깅을 위한 debug 도구 활성화",
	},
	"launch.enabled": {
		label: "서비스",
		description:
			"프로젝트에서 공유하는 장기 실행 프로세스를 위한 이름이 지정된 bash 서비스 및 proc:// 모니터링 활성화",
	},
	"speechgen.enabled": {
		label: "음성 합성",
		description: "기기 내(Kokoro) 또는 xAI Grok Voice를 사용해 오디오 파일을 합성하는 tts 도구 활성화",
	},
	"generate_image.enabled": {
		label: "이미지 생성",
		description:
			"텍스트 설명으로 이미지를 생성하고 편집하는 generate_image 도구를 활성화합니다. tools.commands가 활성화되어 있으면 이 도구는 도구 명령으로 등록됩니다.",
	},
	"generate_video.enabled": {
		label: "동영상 생성",
		description: "설정된 동영상 모델로 MP4 파일을 만드는 generate_video 도구를 활성화합니다.",
	},
	"computer.enabled": {
		label: "컴퓨터",
		description: "스크립트로 호스트 컴퓨터의 데스크톱을 제어하는 eval 프렐류드 활성화(스크린샷, 입력, 접근성)",
	},
	"ratchet.enabled": {
		label: "Ratchet",
		description:
			"ratchet/hillclimb eval 프렐류드를 활성화합니다. /ratchet 명령으로 현재 세션에서 활성화할 수 있습니다",
	},
	"archive.enabled": {
		label: "보관함",
		description: "읽기 전용 보관함 eval 프렐류드 활성화: 프롬프트 기록, 최근 프로젝트, 이전 세션 및 요약",
	},
	"computer.display": {
		label: "데스크톱 화면",
		description: "활성 창이 있는 화면(active), 모든 화면(all) 또는 시스템 화면 식별자",
	},
	"computer.maxWidth": {
		label: "데스크톱 스크린샷 너비",
		description: "스크린샷의 최대 너비(픽셀)",
	},
	"computer.maxHeight": {
		label: "데스크톱 스크린샷 높이",
		description: "스크린샷의 최대 높이(픽셀)",
	},
	"images.questionTimeoutMs": {
		label: "이미지 질문 제한 시간",
		description:
			"?q= 매개변수를 사용하는 read 이미지 질문에서 컴퓨터 비전 모델에 보내는 각 요청의 제한 시간(밀리초)입니다. 제공업체가 응답하지 않으면 수동 중지를 기다리지 않고 시간 초과 오류로 요청을 신속하게 종료합니다. 0으로 설정하면 제한 시간이 비활성화됩니다.",
	},
	"checkpoint.enabled": {
		label: "체크포인트/실행 취소",
		description: "체크포인트 생성 및 컨텍스트 실행 취소 도구 활성화",
	},
	"fetch.enabled": {
		label: "URL 읽기",
		description: "read 도구의 URL 다운로드 및 처리 허용",
	},
	"vault.enabled": {
		label: "Obsidian 보관함",
		description:
			"Obsidian CLI를 통해 Obsidian 보관함의 내용을 읽고 편집하는 내부 vault:// URL을 활성화합니다. 비활성화하면 vault:// 접근이 거부되고 시스템 프롬프트에서 vault:// 쓰기 안내가 제거됩니다.",
	},
	"github.enabled": {
		label: "GitHub 명령줄 도구",
		description:
			"github 도구 활성화(저장소, 이슈, 풀 리퀘스트, 차이점, 검색, 체크아웃, 푸시 및 Actions 워크플로 모니터링 작업 호출)",
	},
	"github.cache.enabled": {
		label: "GitHub 보기 캐시",
		description: "이슈/PR 표시 내용을 ~/.omp/cache/github-cache.db에 캐시하여 다시 읽을 때 조회하지 않도록 합니다",
	},
	"github.cache.softTtlSec": {
		label: "GitHub 캐시 소프트 TTL",
		description: "이 기간에는 이슈/PR 표시 행을 캐시에서 바로 반환합니다(초 단위, 기본값 5분)",
	},
	"github.cache.hardTtlSec": {
		label: "GitHub 캐시 하드 TTL",
		description:
			"소프트 TTL이 지나면 캐시된 행을 반환하면서 백그라운드에서 갱신하고, 하드 TTL이 지나면 해당 행을 삭제합니다(초 단위, 기본값 7일)",
	},
	"web_search.enabled": {
		label: "웹 검색",
		description: "인터넷에서 최신 결과를 가져오는 web_search 도구 활성화",
	},
	"security.enabled": {
		label: "보안",
		description: "OMP를 사용한 보안 검사 계획 및 실행과 읽기 전용 security:// 리소스 공간 활성화",
	},
	"ask.enabled": {
		label: "질문",
		description: "사용자에게 대화형 질문을 하는 ask 도구 활성화",
	},
	"tools.intentTracing": {
		label: "의도 설명",
		description: "각 도구 호출을 실행하기 전에 목적을 설명하도록 에이전트에 요구",
	},
	"tools.abortOnFabricatedResult": {
		label: "도구 결과 조작 시 중지",
		description:
			"내장 도구 호출에서 모델이 응답 도중 도구 결과를 지어내기 시작하면 즉시 중지합니다. 비활성화하면 모델이 생성을 완료한 뒤 조작된 후속 내용을 제거합니다.",
	},
	"tools.speculativeExecution.enabled": {
		label: "실험적 추측 실행",
		description:
			"취소 가능한 안전한 선행 단계를 활성화합니다. 직접 read 호출과 중첩 eval을 통한 검증된 로컬 읽기가 포함됩니다. 네트워크 요청, 제공업체 응답 및 실시간 파일 쓰기는 이 모드에 포함되지 않습니다.",
	},
	"tools.speculativeExecution.maxInFlight": {
		label: "추측 실행 병렬 처리 수",
		description: "일반 호출을 전송하기 전에 미리 실행할 수 있는 검증된 로컬 읽기의 최대 개수입니다.",
	},
	"tools.maxTimeout": {
		label: "도구 최대 제한 시간",
		description: "에이전트가 모든 도구에 설정할 수 있는 최대 제한 시간(초, 0 = 무제한)",
	},
	"async.enabled": {
		label: "비동기 실행",
		description: "비동기 bash 명령 및 백그라운드 작업 실행 활성화",
	},
	"async.widgets": {
		label: "실시간 작업 위젯",
		description:
			"각 백그라운드 작업의 출력을 바탕으로 차트, 막대, 상태 그리드 등의 실시간 위젯을 대기 카드, 작업 표시기 및 작업 패널에 표시합니다. `widget` 모델 역할(기본값 `smol`)이 작업마다 명세를 작성하며, 이후 업데이트에는 모델 호출이 필요하지 않습니다",
	},
	"async.maxJobs": {
		label: "최대 비동기 작업 수",
	},
	"tools.xdev": {
		label: "xd:// 도구",
		description:
			"사용 빈도가 낮고 검색 가능한 도구의 스키마를 매 요청마다 전송하는 대신, read/write로 제어되는 xd:// URL 장치로 연결합니다. 명시적 도구 목록에서 read는 허용하지만 write는 허용하지 않는 세션에서는 장치에만 쓰기를 허용하는 전송 방식을 통해 장치를 연결합니다(장치 외에는 local:// 영역에만 쓸 수 있습니다). 비활성화하면 활성화된 모든 도구를 최상위에 표시합니다.",
	},
	"tools.xdevDocs": {
		label: "xd:// 프롬프트 문서",
		description:
			"연결된 장치 중 어떤 장치의 문서와 스키마를 시스템 프롬프트에 포함할지 선택합니다. 내장 도구 모드에서는 주요 도구가 계속 포함되며 MCP 및 확장 프로그램 문서는 필요할 때 로드됩니다.",
	},
	"tools.xdevInlineDevices": {
		label: "xd:// 포함 장치",
		description:
			"xd:// 프롬프트 문서가 «포함 항목만»으로 설정된 경우 이름이 이 glob 패턴과 일치하는 동적 장치를 포함합니다(예: mcp__context_mode_*). «목록만» 모드에서는 이 설정이 무시됩니다.",
	},
	"tools.commands": {
		label: "도구 명령",
		description:
			"사용 빈도가 낮고 검색 가능한 도구의 스키마를 매 요청마다 전송하는 대신, 스키마에서 생성한 `--help`가 있는 bash 명령으로 등록합니다. bash 도구가 필요하며, bash가 없는 세션에서는 활성화된 모든 도구가 최상위에 유지됩니다. 비활성화하면 활성화된 모든 도구를 최상위에 표시합니다.",
	},
	"tools.commandDocs": {
		label: "도구 명령 프롬프트 문서",
		description:
			"등록된 명령 중 어떤 명령의 `--help`를 시스템 프롬프트에 포함할지 선택합니다. 내장 도구만 모드에서는 주요 도구가 계속 포함되며 MCP 및 확장 프로그램은 필요할 때 로드됩니다.",
	},
	"tools.commandInline": {
		label: "도구 명령 포함 도움말",
		description:
			"도구 명령 프롬프트 문서가 내장 도구만으로 설정된 경우 이름이 이 glob 패턴과 일치하는 동적 명령을 추가로 포함합니다(예: mcp__context_mode_*). 목록만 모드에서는 이 설정이 무시됩니다.",
	},
	"dev.autoqa": {
		label: "자동 QA",
		description:
			"도구 문제 보고서(report_issue 명령)를 자동으로 전송합니다. 기본적으로 켜져 있으며, 처음 전송할 때 동의를 요청합니다. 거부하면 명시적으로 다시 켤 때까지 전송이 비활성화됩니다.",
	},
	"dev.autoqaPush.endpoint": {
		label: "Auto QA 전송 주소",
		description: "JSON 형식의 Auto QA 보고서를 수신할 전체 URL(기본값: https://qa.omp.sh/v1/grievances)",
	},
	"dev.autoqaPush.token": {
		label: "개발용 자동 품질 검사 전송 토큰",
	},
	"dev.autoqaConsent": {
		label: "개발용 자동 품질 검사 동의",
	},
	"lsp.enabled": {
		label: "언어 서버 프로토콜",
		description: "코드 분석(정의, 참조, 진단, 이름 변경)을 위한 lsp 도구 활성화",
	},
	"lsp.lazy": {
		label: "LSP 지연 시작",
		description:
			"세션 시작 시가 아니라 처음 사용할 때(lsp 도구를 사용하거나 해당 유형의 파일을 편집할 때) 언어 서버를 시작합니다.",
	},
	"lsp.shared": {
		label: "공유 언어 서버",
		description:
			"프로젝트의 브로커 데몬을 통해 언어 서버를 실행합니다. 연결마다 별도의 서버가 실행됩니다. 프로젝트에서 다른 omp 인스턴스가 실행 중이면 연결이 해제된 서버도 계속 실행되며, 다음 연결에서 새로 시작하지 않고 재사용합니다. 브로커를 사용할 수 없으면 전용 서버를 사용합니다.",
	},
	"lsp.formatOnWrite": {
		label: "쓰기 시 서식 지정",
		description: "코드 파일을 쓴 후 LSP로 자동 서식을 지정합니다.",
	},
	"lsp.diagnosticsOnWrite": {
		label: "쓰기 시 진단",
		description: "코드 파일을 쓴 후 LSP 진단을 표시합니다.",
	},
	"lsp.diagnosticsOnEdit": {
		label: "수정 시 진단",
		description: "코드 파일을 수정한 후 LSP 진단을 표시합니다.",
	},
	"lsp.diagnosticsDeduplicate": {
		label: "중복 진단 제거",
		description: "파일 수정 후 이미 출력된 LSP 진단을 다시 표시하지 않고, 새로 발생하거나 변경된 진단만 표시합니다.",
	},
	"lsp.requestTimeout": {
		label: "요청 제한 시간",
		description:
			"에이전트가 제한 시간을 지정하지 않았을 때 진단, 마우스 오버 정보 및 기타 언어 서버 응답을 기다리는 시간(초)입니다. 수정 후 늦게 도착하는 진단은 최소한 이 시간만큼 기다립니다. 초기 시작이 느린 서버에서는 값을 늘리세요. lsp 도구의 timeout 매개변수로 호출별로 변경할 수 있습니다.",
	},
	shellPath: {
		label: "셸 경로",
	},
	"bash.enabled": {
		label: "Bash",
		description: "셸 명령 실행을 위한 bash 도구 활성화",
	},
	"bash.allowCompoundCommands": {
		label: "복합 명령 허용",
		description: "각 명령에 대해 전체 && 체인을 실행합니다. 나머지 명령에는 일반 정책과 bash 승인 모드가 적용됩니다.",
	},
	"bash.autoBackground.enabled": {
		label: "Bash 자동 백그라운드 실행",
		description: "오래 실행되는 bash 명령을 자동으로 백그라운드로 전환하고 나중에 결과를 전달합니다.",
	},
	"bash.reapBackground": {
		label: "백그라운드 프로세스 정리",
		description:
			"에이전트에게 아직 백그라운드에서 실행 중인 Bash 프로세스(`cmd &`, `nohup`)를 알리고, 세션 종료 시 `&`로 실행한 프로세스를 중지합니다. 서비스로 등록된 프로세스는 제외됩니다. RPC 모드에서는 비활성화됩니다.",
	},
	"bash.gitGuard": {
		label: "Git 보호",
		description:
			"bash 도구에서 공유 작업을 잃거나 이동시킬 수 있는 git 명령을 거부합니다. stash, reset --hard 또는 다른 커밋으로의 reset과 병합 또는 리베이스 충돌 해결 외의 checkout/switch/restore가 해당됩니다.",
	},
	"bash.patterns": {
		label: "Bash 승인 패턴",
		description:
			"순서대로 적용되는 bash 명령 승인 규칙입니다. 각 항목에는 match와 approval 필드가 있으며, 와일드카드는 '*'만 지원합니다.",
	},
	"bashInterceptor.enabled": {
		label: "Bash 차단기",
		description: "전용 도구가 이미 있는 셸 명령을 차단합니다.",
	},
	"bashInterceptor.patterns": {
		label: "Bash 가로채기 패턴",
	},
	"bash.direnv": {
		label: "direnv 자동 로드",
		description:
			"direnv/devenv 저장소의 `.envrc`를 bash 세션에 자동으로 로드하여 `direnv exec`를 수동으로 실행하지 않아도 devenv 도구와 환경 변수를 사용할 수 있게 합니다. direnv 허용 목록을 준수하며, `direnv allow`로 허용하지 않은 `.envrc` 파일은 절대 실행하지 않습니다.",
	},
	"bash.direnvLoadTimeoutMs": {
		label: "direnv 로드 제한 시간(ms)",
		description:
			"최초 `direnv export`를 기다리는 최대 시간입니다. devenv 초기 시작에는 시간이 걸릴 수 있습니다. 제한 시간이 지나면 direnv 환경 없이 세션을 계속합니다.",
	},
	"shellMinimizer.enabled": {
		label: "셸 출력 축약",
		description: "장황한 셸 출력(git, npm, cargo 등)을 에이전트에 보내기 전에 축약합니다.",
	},
	"shellMinimizer.settingsPath": {
		label: "셸 출력 축소 설정 파일 경로",
	},
	"shellMinimizer.only": {
		label: "셸 출력 축소 적용 대상",
	},
	"shellMinimizer.except": {
		label: "셸 출력 축소 제외 대상",
	},
	"shellMinimizer.maxCaptureBytes": {
		label: "셸 출력 최대 수집 크기(바이트)",
	},
	"shellMinimizer.sourceOutlineLevel": {
		label: "Shell Minimizer 소스 코드 개요 수준",
		description: "cat/read의 소스 코드 개요 모드: default 또는 aggressive",
	},
	"shellMinimizer.legacyFilters": {
		label: "셸 출력 축소 기존 필터",
	},
	"bash.autoBackground.thresholdMs": {
		label: "Bash 자동 백그라운드 전환 기준 시간(밀리초)",
	},
	"eval.py": {
		label: "eval용 Python 런타임",
		description: "eval 도구가 Python 셀을 IPython 커널로 전달하도록 허용합니다.",
	},
	"eval.js": {
		label: "eval용 JavaScript 런타임",
		description: "eval 도구가 JavaScript 셀을 내장 런타임으로 전달하도록 허용합니다.",
	},
	"eval.autoProvision": {
		label: "eval 환경 준비",
		description: "처음 설치할 때 eval용 관리형 JavaScript 패키지 환경을 자동으로 생성합니다.",
	},
	"eval.tools.enabled": {
		label: "eval에서 정의하는 도구",
		description:
			"eval 셀에서 도구를 정의할 수 있도록 허용합니다(Python의 @tool, JS의 tool(fn)). task 하위 에이전트, agent() 및 workpool()에서 이 도구를 호출할 수 있습니다.",
	},
	"eval.workpool.freshAgents": {
		label: "새 Workpool 에이전트",
		description:
			"작업자를 재사용하거나 대기열의 항목을 묶는 대신 workpool의 각 항목마다 새 하위 에이전트를 생성합니다.",
	},
	"eval.autoBackground.enabled": {
		label: "eval 자동 백그라운드 실행",
		description: "오래 실행되는 eval 셀을 자동으로 백그라운드로 전환하고 나중에 결과를 전달합니다.",
	},
	"eval.autoBackground.thresholdMs": {
		label: "평가 자동 백그라운드 전환 기준 시간(밀리초)",
	},
	"python.kernelMode": {
		label: "Python 커널 모드",
		description: "eval 호출 사이에 IPython 커널을 유지하거나 호출할 때마다 새로 시작합니다.",
	},
	"python.interpreter": {
		label: "Python 인터프리터",
		description: "특정 Python 실행 파일의 선택적 경로입니다. 설정하면 Python 런타임 자동 검색을 건너뜁니다.",
	},
	"task.isolation.enabled": {
		label: "격리된 하위 에이전트 허용",
		description:
			"`isolated: true`로 개별 작업을 격리할 수 있도록 허용합니다. 다른 작업은 공유 작업 사본에서 실행됩니다.",
	},
	"isolation.backend": {
		label: "격리 방식",
		description: "하위 에이전트 격리 및 worktree 복제 방식",
	},
	"worktree.clone": {
		label: "작업 사본을 worktree로 복제",
		description:
			"`github pr_checkout` 명령과 bash의 `git worktree add` 명령으로 생성한 새 worktree는 현재 작업 사본의 쓰기 시 복사 방식 복제본으로 시작하므로 무시된 생성물(node_modules, target)이 유지됩니다. 파일 시스템이 복제를 지원하지 않으면 일반 작업 사본을 사용합니다.",
	},
	"worktree.cleanSource": {
		label: "/wt 실행 시 원본 작업 사본 정리",
		description:
			"`/wt` 명령으로 worktree를 만들 때 변경 사항을 옮긴 다음, 원본 작업 사본에서 추적 중인 변경 사항을 초기화하고 추적하지 않는 파일을 삭제합니다.",
	},
	"worktree.onStart": {
		label: "시작 시 worktree",
		description: "새 대화형 세션을 새 연결 worktree에서 시작할지 여부",
	},
	"worktree.onExit": {
		label: "종료 시 worktree",
		description: "omp 시작 이후 생성한 worktree(시작 시 또는 `/wt` 명령으로 생성)에 대해 종료 시 수행할 작업",
	},
	"task.isolation.apply": {
		label: "격리된 변경 사항 적용",
		description:
			"성공한 격리 작업의 변경 사항을 상위 작업 사본에 자동으로 적용합니다. 끄면 패치 또는 브랜치 생성물을 그대로 유지합니다.",
	},
	"task.isolation.merge": {
		label: "격리 작업 병합 전략",
		description: "격리 작업의 변경 사항을 통합하는 방식(패치 적용 또는 브랜치 병합)",
	},
	"task.isolation.commits": {
		label: "격리 작업 커밋 스타일",
		description: "하위 저장소의 변경 사항에 사용할 커밋 메시지 스타일(일반 또는 AI 생성)",
	},
	"worktree.base": {
		label: "Worktree 루트 디렉터리",
		description:
			"에이전트가 관리하는 Worktree의 루트 디렉터리입니다. 작업 격리 사본, `github` PR 체크아웃 및 `omp worktree` 정리 대상이 모두 여기에 위치합니다. 설정하지 않으면 ~/.omp/wt를 사용합니다. 절대 경로 또는 ~ 기준 상대 경로여야 하며, 일반 상대 경로는 무시됩니다. OMP_WORKTREE_DIR 환경 변수가 이 값을 재정의합니다.",
	},
	"task.eager": {
		label: "작업 위임 성향",
		description: "하위 에이전트에 작업을 위임하는 적극성",
	},
	"task.batch": {
		label: "작업 일괄 호출",
		description:
			"task 도구를 일괄 처리 형식으로 전환합니다. 한 번의 호출에 { context, tasks[] }를 전달하며, 각 항목마다 하위 에이전트 하나가 실행됩니다. 항목별로 에이전트를 선택할 수 있으며(기본값은 세션의 생성 정책에 따른 에이전트), 항목별 격리와 각 작업 앞에 추가되는 필수 공유 컨텍스트를 지원합니다. async.enabled=true이면 각 실행은 일반적인 유휴/일시 중지 수명 주기를 따르는 독립적인 백그라운드 에이전트로 실행됩니다. 그렇지 않으면 통합 결과가 나올 때까지 호출이 차단됩니다. 끄면 단일 에이전트를 생성하는 평면 스키마로 복원됩니다.",
	},
	"task.structured": {
		label: "구조화된 작업 결과",
		description:
			"task 도구에 outputSchema/schemaMode 매개변수를 추가하고, 호출 에이전트 또는 하위 에이전트의 출력 스키마로 검증한 하위 에이전트 결과를 yield 도구를 통해 반환합니다. 꺼짐 모드에서는 structured: true 매개변수가 있는 에이전트를 제외하고, task 하위 에이전트에 yield 도구가 제공되지 않으며 최종 메시지를 일반 텍스트로 반환합니다. eval agent()/workpool 실행은 항상 구조화된 결과를 반환합니다.",
	},
	"task.speculativeLaunch": {
		label: "작업 선행 실행",
		description:
			"전체 task 호출이 완료될 때까지 기다리지 않고 각 tasks[] 항목의 스트리밍이 끝나는 즉시 해당 일괄 처리 하위 에이전트를 실행합니다. 완성된 호출이 검증에 실패하거나 차단되거나 해당 에이전트의 인수가 변경되면 이미 실행된 에이전트를 중지합니다. task에 대한 자동 승인이 필요하며, 확장 기능의 도구 수명 주기 처리기가 없어야 합니다.",
	},
	"task.enableEffort": {
		label: "작업별 추론 수준",
		description:
			"task 실행 시 선택적 effort 매개변수를 추가하여 호출 에이전트가 각 하위 에이전트의 추론 수준을 재정의할 수 있게 합니다.",
	},
	"task.maxConcurrency": {
		label: "최대 동시 작업 수",
		description: "동시에 실행할 수 있는 하위 에이전트의 최대 수",
	},
	"task.enableLsp": {
		label: "하위 에이전트용 LSP",
		description:
			"task 도구로 실행한 하위 에이전트가 lsp 도구를 사용할 수 있도록 허용합니다. 하위 에이전트의 비용을 줄이기 위해 기본적으로 꺼져 있습니다. LSP를 활용한 위임의 이점이 추가 토큰 비용보다 크다면 켜세요.",
	},
	"task.maxRecursionDepth": {
		label: "작업 최대 재귀 깊이",
		description: "하위 에이전트가 자체 하위 에이전트를 실행할 수 있는 최대 깊이",
	},
	"task.maxRuntimeMs": {
		label: "하위 에이전트 최대 실행 시간",
		description:
			"각 하위 에이전트의 실제 실행 시간에 대한 강제 제한(ms)입니다. 0으로 설정하면 제한이 해제됩니다. 출력 수준의 감시 기능이 감지하지 못하는 공급자 측 스트림 멈춤에 대한 추가 보호 장치이며, 제한에 도달하면 하위 에이전트가 'timed out' 사유로 정상 종료됩니다.",
	},
	"task.completionProbe": {
		label: "하위 에이전트 완료 예상 확인",
		description:
			"실행 중인 하위 에이전트에 /btw와 같은 캐시 가능한 보조 요청으로 완료 정도를 추정하도록 요청합니다. 2분, 5분, 10분, 30분 후에 요청하고, 이후에는 매시간 요청합니다. 추정치는 wait 및 task 보기에서 하위 에이전트 옆에 표시됩니다. 대화형 세션의 기본 에이전트가 실행한 하위 에이전트만 요청을 받으며, print, RPC, ACP, SDK 실행에서는 확인하지 않습니다.",
	},
	"task.agentIdleTtlMs": {
		label: "에이전트 유휴 TTL",
		description:
			"유휴 상태의 하위 에이전트를 디스크에 저장하고 일시 중지하기 전까지 메모리에 유지하는 시간(ms)입니다. 일시 중지된 에이전트는 메시지를 받거나 재개되면 자동으로 복원됩니다. 0으로 설정하면 종료할 때까지 유휴 에이전트를 메모리에 유지합니다.",
	},
	"task.softRequestBudget": {
		label: "하위 에이전트 요청 소프트 제한",
		description:
			"하위 에이전트별 요청 수의 소프트 제한입니다(실행당 어시스턴트 요청 수). 초과하면 마무리를 요청하는 지침이 추가됩니다(task.softRequestBudgetNotice 참조). 제한의 1.5배에 도달하면 실행이 강제로 중단되고 에이전트는 부분 결과를 인계해야 합니다. 0으로 설정하면 제한이 해제됩니다. 기본 제공 scout/sonic 에이전트에는 별도의 더 낮은 제한이 적용되므로, 이 값이 해당 제한보다 낮으면 해당 에이전트에도 적용됩니다. task.agentSoftRequestBudget은 지정된 에이전트에 대해 이 제한을 재정의합니다.",
	},
	"task.agentSoftRequestBudget": {
		label: "에이전트별 요청 소프트 제한",
		description:
			"에이전트 이름별로 task.softRequestBudget을 재정의합니다. 0으로 설정하면 해당 에이전트의 보호 기능이 해제됩니다.",
	},
	"task.softRequestBudgetNotice": {
		label: "요청 소프트 제한 알림",
		description:
			"하위 에이전트가 요청 수 소프트 제한을 초과하면 지침을 추가하여, 제한의 1.5배에 도달해 강제로 중단되기 전에 작업을 마무리하도록 요청합니다.",
	},
	"task.maxEffort": {
		label: "실행 시 최대 추론 수준",
		description:
			"task를 통해 실행할 때 effort 매개변수에 허용되는 최대 추론 수준입니다. 값을 낮추면 호출 에이전트가 하위 에이전트에 이 제한을 초과하는 수준을 지정할 수 없습니다. 기본값은 모델의 전체 범위를 그대로 허용합니다.",
	},
	"task.disabledAgents": {
		label: "작업에서 비활성화된 에이전트",
	},
	"task.agentModelOverrides": {
		label: "작업 에이전트별 모델 재정의",
	},
	"task.agentServiceTierOverrides": {
		label: "작업 에이전트별 서비스 등급 재정의",
	},
	"task.agentCompactionThresholdOverrides": {
		label: "작업 에이전트별 컨텍스트 압축 임계값 재정의",
	},
	"task.agentAccountPools": {
		label: "작업 에이전트별 계정 풀",
	},
	"task.agentPrewalk": {
		label: "작업 에이전트 사전 탐색",
	},
	"task.agentAdvisor": {
		label: "작업 자문 에이전트",
	},
	"task.prewalk": {
		label: "일반 task의 Prewalk",
		description:
			"기본 제공 일반 `task` 하위 에이전트에 Prewalk를 활성화합니다. 선택한 모델에서 실행되어 계획을 세우고 구현을 시작한 뒤, 첫 편집 또는 쓰기 시점에 'smol' 역할로 작업을 넘깁니다. 에이전트별 재정의(/agents 허브에서 설정하는 task.agentPrewalk)와 사용자 지정 에이전트의 `prewalk` 프런트매터는 이 스위치와 독립적으로 작동합니다.",
	},
	"task.showResolvedModelBadge": {
		label: "선택한 모델 표시",
		description: "task 위젯의 상태 줄에 각 하위 에이전트의 실제 모델 ID를 표시합니다.",
	},
	"plan.enabled": {
		label: "계획 모드",
		description: "실행 전에 읽기 전용 탐색과 계획 수립을 위한 계획 모드를 활성화합니다.",
	},
	"plan.defaultOnStartup": {
		label: "계획 모드로 시작",
		description: "새 세션을 시작할 때마다 자동으로 계획 모드로 전환합니다.",
	},
	"plan.autosave": {
		label: "계획 자동 저장",
		description: "계획 모드를 종료한 후 확정된 계획을 자동으로 디스크에 저장합니다.",
	},
	"plan.autosaveDir": {
		label: "자동 저장 디렉터리",
		description:
			"계획을 자동 저장할 디렉터리입니다. ~가 포함된 경로, 절대 경로, cwd 기준 상대 경로를 지원합니다. 비워 두면 <project>/.omp/plans/를 사용합니다.",
	},
	"goal.enabled": {
		label: "목표 모드",
		description: "세션별 목표 모드와 숨겨진 goal 도구를 활성화합니다.",
	},
	"goal.statusInFooter": {
		label: "하단 목표 상태",
		description: "상태 줄의 목표 표시 옆에 토큰 제한을 표시합니다.",
	},
	"goal.continuationModes": {
		label: "목표 계속 진행 모드",
		description: '활성 목표가 턴 사이에 자동으로 계속 진행될 수 있는 실행 모드입니다("interactive", "rpc").',
	},
	"title.icons": {
		label: "제목 아이콘",
		description: "자동 생성된 새 세션 제목 또는 /rename으로 설정한 제목 앞에 표시할 아이콘과 짧은 코드",
	},
	"title.generator": {
		label: "제목 생성 방식",
		description: "사용자 메시지를 바탕으로 이름 없는 세션의 제목을 생성하는 방식",
	},
	"title.refreshOnReplan": {
		label: "계획 재수립 시 제목 업데이트",
		description:
			"todo init으로 계획을 다시 수립한 후, 사용자가 직접 지정한 제목이 아닌 경우 자동 생성된 세션 제목을 자동으로 갱신합니다.",
	},
	extensions: {
		label: "확장 기능",
	},
	disabledExtensions: {
		label: "비활성화된 확장 기능",
	},
	"skills.registryUrl": {
		label: "스킬 레지스트리",
		description:
			"`omp skill` 명령이 스킬 설치, 검색 및 게시에 사용하는 Skillshare 레지스트리입니다(https://host[:port]).",
	},
	"skills.enabled": {
		label: "스킬 사용",
	},
	"skills.enableSkillCommands": {
		label: "스킬 명령",
		description: "스킬을 /skill:name 명령으로 등록합니다.",
	},
	"skills.enableCodexUser": {
		label: "Codex 사용자 스킬 사용",
	},
	"skills.enableClaudeUser": {
		label: "Claude 사용자 스킬 사용",
	},
	"skills.enableClaudeProject": {
		label: "Claude 프로젝트 스킬 사용",
	},
	"skills.enablePiUser": {
		label: "Pi 사용자 스킬 사용",
	},
	"skills.enablePiProject": {
		label: "Pi 프로젝트 스킬 사용",
	},
	"skills.enableAgentsUser": {
		label: "에이전트 사용자 스킬 사용",
	},
	"skills.enableAgentsProject": {
		label: "에이전트 프로젝트 스킬 사용",
	},
	"skills.customDirectories": {
		label: "스킬 사용자 지정 디렉터리",
	},
	"skills.ignoredSkills": {
		label: "무시할 스킬",
	},
	"skills.includeSkills": {
		label: "포함할 스킬",
	},
	"commands.enableClaudeUser": {
		label: "Claude 사용자 명령",
		description: "~/.claude/commands/에서 명령을 불러옵니다.",
	},
	"commands.enableClaudeProject": {
		label: "Claude 프로젝트 명령",
		description: ".claude/commands/에서 명령을 불러옵니다.",
	},
	"commands.enableOpencodeUser": {
		label: "OpenCode 사용자 명령",
		description: "~/.config/opencode/commands/에서 명령을 불러옵니다.",
	},
	"commands.enableOpencodeProject": {
		label: "OpenCode 프로젝트 명령",
		description: ".opencode/commands/에서 명령을 불러옵니다.",
	},
	"extensionHandlers.toolCallTimeoutMs": {
		label: "도구 호출 처리기 제한 시간(ms)",
		description:
			"확장 기능의 tool_call 처리기 실행 시간에 적용되는 양의 유한 제한 시간입니다. 유효하지 않은 값이면 30000ms를 사용하며, OMP 대화 상자에서 소요된 시간은 포함하지 않습니다.",
	},
	"exa.enabled": {
		label: "Exa",
		description: "Exa 웹 검색 공급자를 활성화합니다.",
	},
	"exa.searchDelayMs": {
		label: "Exa 검색 지연 시간",
		description: "Exa 웹 검색 요청 사이의 최소 지연 시간(밀리초)입니다. 0으로 설정하면 지연이 비활성화됩니다.",
	},
	"searxng.endpoint": {
		label: "SearXNG 엔드포인트",
		description: "웹 검색에 사용할 자체 호스팅 SearXNG 인스턴스의 기본 URL",
	},
	"searxng.token": {
		label: "SearXNG 토큰",
	},
	"searxng.basicUsername": {
		label: "SearXNG 기본 인증 사용자 이름",
	},
	"searxng.basicPassword": {
		label: "SearXNG 기본 인증 비밀번호",
	},
	"searxng.categories": {
		label: "SearXNG 검색 범주",
	},
	"searxng.engines": {
		label: "SearXNG 검색 엔진",
	},
	"searxng.language": {
		label: "SearXNG 검색 언어",
	},
	"searxng.safesearch": {
		label: "SearXNG 안전 검색",
	},
	"browser.enabled": {
		label: "브라우저",
		description: "스크립트로 Chromium을 자동화하는 browser eval 프렐류드 모듈을 활성화합니다(Puppeteer).",
	},
	"browser.cdpUrl": {
		label: "브라우저 CDP URL",
		description:
			"브라우저를 실행하는 대신 연결할 기본 HTTP CDP 검색 엔드포인트입니다(예: http://127.0.0.1:9222). 도구 호출 시 명시적으로 설정한 app.cdp_url 또는 app.path 매개변수가 우선 적용됩니다.",
	},
	"browser.relay": {
		label: "브라우저 릴레이",
		description:
			"omp 브라우저 릴레이를 통해 Chrome 탭을 제어합니다. 확장 프로그램을 한 번 설치하면(`omp browser-relay install`), browser 프렐류드에서 필요할 때 릴레이 서버가 자동으로 시작됩니다. 브라우저 CDP URL보다 우선 적용됩니다. PI_BROWSER_RELAY=0 또는 PI_BROWSER_RELAY=1로 설정하면 이 설정을 재정의할 수 있습니다.",
	},
	"browser.relayUrl": {
		label: "브라우저 릴레이 URL",
		description: "omp 브라우저 릴레이 엔드포인트입니다(기본값 http://127.0.0.1:9224).",
	},
	"browser.headless": {
		label: "백그라운드 브라우저",
		description: "브라우저를 백그라운드 모드로 실행합니다(끄면 브라우저 인터페이스가 표시됩니다).",
	},
	"browser.cmux": {
		label: "cmux 브라우저",
		description:
			"cmux 소켓이 있으면 브라우저 자동화에 cmux WKWebView 화면을 사용합니다. PI_BROWSER_CMUX=0 또는 PI_BROWSER_CMUX=1로 설정하면 이 설정을 재정의할 수 있습니다.",
	},
	"browser.tern": {
		label: "Tern 브라우저",
		description:
			"Tern 패널에서는 백그라운드 Chromium 대신 omp 패널 위에 겹쳐지는 화면 속 화면 창(내장 웹뷰)으로 브라우저 탭을 엽니다. Tern 창을 사용할 수 없으면 Chromium을 사용합니다. 명시적으로 설정한 app 매개변수, 릴레이, 브라우저 CDP URL이 우선 적용됩니다. app.tern:false는 해당 열기 작업에서 이 모드를 비활성화합니다. PI_BROWSER_TERN=0 또는 PI_BROWSER_TERN=1로 설정하면 이 설정을 재정의할 수 있습니다.",
	},
	"browser.freezeOnTurnEnd": {
		label: "응답 턴 종료 시 브라우저 탭 일시 중지",
		description:
			"응답 턴이 끝나면 OMP가 관리하는 백그라운드 브라우저 탭을 일시 중지하여 유휴 상태에서 페이지 애니메이션이 CPU/GPU를 소모하지 않도록 합니다. 탭은 다음에 사용할 때 자동으로 다시 시작됩니다. 이 동작에서 제외하려면 탭을 열 때 persist:true를 지정하세요.",
	},
	"browser.idleCloseSec": {
		label: "브라우저 유휴 종료 시간",
		description:
			"설정한 시간(초)보다 오래 유휴 상태인 OMP의 백그라운드 브라우저 탭과 Tern의 화면 속 화면 브라우저 창을 닫습니다(0 = 종료하지 않음. 단, 세션 종료 시에는 닫힘). relay, CDP 및 별도로 실행되는 브라우저와 다른 세션의 탭에는 영향을 주지 않습니다.",
	},
	"browser.screenshotDir": {
		label: "스크린샷 폴더",
		description:
			"스크린샷을 저장할 폴더입니다. 설정하지 않으면 임시 파일에 저장됩니다. ~를 지원합니다. 예: ~/Downloads, ~/Desktop, /sdcard/Download (Android)",
	},
	"ida.enabled": {
		label: "IDA Pro",
		description:
			"`read` 명령으로 읽은 실행 파일을 IDA Pro(idalib)에서 열고 `ida` 도구를 활성화합니다. IDA가 설치되어 있지 않으면 이 설정은 적용되지 않습니다.",
	},
	"ida.python": {
		label: "IDA용 Python",
		description: "ida_domain 및 idapro를 가져올 수 있는 Python 인터프리터입니다. 비워 두면 자동으로 감지합니다.",
	},
	"ida.installDir": {
		label: "IDA 설치 폴더",
		description:
			"libidalib가 있는 폴더로, IDADIR로 내보냅니다. 비워 두면 자동으로 감지합니다($IDADIR, ida-config.json, 표준 설치 경로).",
	},
	"ida.maxOpen": {
		label: "최대 열린 IDA 데이터베이스 수",
		description:
			"프로젝트별로 동시에 열 수 있는 IDA 데이터베이스의 최대 개수입니다(omp ps의 omp.ida.* 데몬). 다음 데이터베이스를 열 때 가장 오랫동안 접근하지 않은 유휴 데이터베이스를 저장하고 닫습니다.",
	},
	"ida.idleCloseSec": {
		label: "IDA 데이터베이스 유휴 종료 시간",
		description:
			"설정한 시간(초)보다 오래 유휴 상태인 IDA 데이터베이스를 저장하고 닫습니다(0 = 종료하지 않음). 다시 열면 exec 네임스페이스가 초기화됩니다.",
	},
	"mcp.enableProjectConfig": {
		label: "MCP 프로젝트 구성",
		description: "프로젝트 루트 폴더에서 .mcp.json/mcp.json을 불러옵니다.",
	},
	"mcp.startupTimeoutMs": {
		label: "MCP 시작 대기 시간",
		description:
			"MCP 도구를 처음 검색할 때 설정한 시간(밀리초)만큼 기다립니다. 0으로 설정하면 연결이 안정될 때까지 기다립니다.",
	},
	"mcp.renderMarkdownResults": {
		label: "MCP 결과를 Markdown으로 표시",
		description: "JSON이 아닌 MCP 텍스트 결과를 대화 기록에 Markdown으로 표시합니다.",
	},
	"mcp.notifications": {
		label: "MCP 업데이트 삽입",
		description: "MCP 리소스 업데이트를 에이전트와의 대화에 삽입합니다.",
	},
	"mcp.notificationDebounceMs": {
		label: "MCP 알림 병합 간격",
		description: "MCP 리소스 업데이트를 대화에 삽입하기 전에 병합하는 시간 간격(밀리초)입니다.",
	},
	"images.urls.enabled": {
		label: "이미지를 URL로 전송",
		description:
			"전송할 이미지를 구성된 서버를 순서대로 사용해 게시하고, URL로 이미지를 가져오는 제공자에게 내장된 base64 데이터 대신 짧은 링크를 보냅니다. 모든 서버 또는 제공자의 업로드가 실패하면 자동으로 이미지를 내장하여 전송합니다.",
	},
	"images.urls.backends": {
		label: "이미지 URL 서버",
		description: "제공자가 접근할 수 있는 이미지를 게시할 대상의 순서 있는 목록입니다.",
	},
	"images.urls.options": {
		label: "이미지 URL 옵션",
	},
	"images.urls.credentials": {
		label: "이미지 URL 인증 정보",
	},
	"images.urls.command": {
		label: "이미지 업로드 명령",
		description:
			"업로드 서버용 명령 인수 템플릿입니다. {file}은 이미지 경로이며, {mime}/{ext}는 선택적 매개변수입니다. stdout에 출력된 마지막 URL을 사용합니다(예: pasta -b -f {file}).",
	},
	"images.urls.publicBaseUrl": {
		label: "이미지 공개 기본 URL",
		description: "blob 서버를 가리키는 외부 기본 URL입니다(ssh에는 필수, direct에는 선택 사항).",
	},
	"images.urls.ttlHours": {
		label: "이미지 URL 유효 기간(시간)",
		description:
			"로컬 서버의 이미지 URL 유효 기간은 대화에서 마지막으로 전송한 시점부터 계산됩니다. 대화를 재개하면 동일한 링크의 유효 기간이 다시 시작됩니다. 0으로 설정하면 브로커가 실행되는 동안 링크가 계속 유효합니다.",
	},
	"images.urls.bindHost": {
		label: "이미지 URL 바인딩 주소",
		description: "blob 서버가 바인딩할 주소입니다. 터널링에는 루프백 주소를, 직접 제공에는 0.0.0.0을 사용합니다.",
	},
	"images.urls.sshTarget": {
		label: "이미지 URL SSH 대상",
		description: "ssh 역방향 포워딩의 user@host 대상입니다.",
	},
	"images.urls.sshRemotePort": {
		label: "이미지 URL 원격 SSH 포트",
		description: "ssh 역방향 포워딩이 수신하고 웹 서버가 전달하는 원격 포트입니다.",
	},
	"secrets.enabled": {
		label: "비밀 정보 숨기기",
		description:
			"auto: 붙여넣거나 @s:로 참조한 비밀 정보를 숨깁니다. on: 환경 변수, secrets.yml, 기본 자격 증명 패턴도 검사합니다. off: 보호를 끕니다.",
	},
	"stt.enabled": {
		label: "음성을 텍스트로 변환",
		description: "마이크 음성 입력과 텍스트 변환을 활성화합니다.",
	},
	"stt.language": {
		label: "음성 인식 언어",
		description:
			"베트남어에는 vi를 사용하고, 모델이 자동으로 감지하도록 하려면 비워 두세요. 영어만 지원하는 모델은 이 설정을 무시합니다.",
	},
	"stt.submitTrigger": {
		label: "인식된 음성 전송 조건",
		description:
			"음성을 변환한 텍스트를 자동으로 전송할 시점을 선택합니다: 전송 안 함, 버튼을 놓을 때(2단어 이상), 완전한 문장인 상태에서 버튼을 놓을 때, 또는 '전송'이라고 말할 때.",
	},
	"collab.relayUrl": {
		label: "릴레이 URL",
		description: "/collab용 릴레이(wss://host[:port])",
	},
	"collab.webUrl": {
		label: "웹 인터페이스 URL",
		description:
			"/collab 링크용 브라우저 인터페이스입니다. 비워 두면 collab.relayUrl을 사용합니다. http://를 명시적으로 지정하는 방식은 localhost에서만 작동합니다.",
	},
	"collab.displayName": {
		label: "표시 이름",
		description: "다른 공동 작업자에게 표시되는 이름입니다(기본값: 운영체제 사용자 이름).",
	},
	"collab.autoStart": {
		label: "자동 시작",
		description:
			"각 대화형 세션을 시작할 때 collab.relayUrl을 통해 해당 세션을 호스팅하고 로컬 레지스트리(omp collab list)에 게시합니다. 세션을 전환하면 대화방이 변경됩니다.",
	},
	"share.serverUrl": {
		label: "게시 서버",
		description:
			"/share를 통한 보기 및 업로드용 기본 주소입니다(암호화된 blob 업로드 및 보기, 링크 형식: <base>/<id>#<key>).",
	},
	"share.store": {
		label: "게시 저장소",
		description: "/share가 암호화된 세션 blob을 업로드하는 위치입니다.",
	},
	"share.redactSecrets": {
		label: "게시 시 비밀 정보 제거",
		description: "업로드하기 전에 비밀 정보 가리기 도구로 /share 스냅샷을 처리합니다(secrets.* 구성 사용).",
	},
	"stream.serverUrl": {
		label: "스트리밍 서버",
		description:
			"`omp stream`용 송출 서버입니다(https://host[:port]). 시청자는 <base>/<Stencil 사용자 이름>에서 접속합니다.",
	},
	"stream.redactPatterns": {
		label: "추가 제거 패턴",
		description:
			"env/secrets.yml 값과 내장 자격 증명 패턴 외에 스트림의 각 줄에서 제거할 항목을 지정하는 추가 정규 표현식입니다.",
	},
	"commit.mapReduceEnabled": {
		label: "커밋 분할·통합 처리 사용",
	},
	"commit.mapReduceThreshold": {
		label: "커밋 분할·통합 처리 임계값",
	},
	"commit.mapBatchTokenBudget": {
		label: "커밋 분할 처리 묶음당 토큰 예산",
	},
	"commit.cacheEnabled": {
		label: "커밋 캐시 사용",
	},
	"commit.cacheTtlDays": {
		label: "커밋 캐시 유효 기간(일)",
	},
	"commit.changelogMaxDiffChars": {
		label: "커밋 변경 이력용 차이 내용 최대 글자 수",
	},
	"gc.blobs": {
		label: "정리 대상 바이너리 데이터",
	},
	"gc.archive": {
		label: "정리 대상 보관 데이터",
	},
	"gc.wal": {
		label: "정리 대상 선행 기록 로그",
	},
	"gc.coldArchiveAfterDays": {
		label: "장기 보관 전환 기준 일수",
	},
	"gc.retainNewestGlobal": {
		label: "전체 최신 항목 유지 개수",
	},
	"gc.retainNewestPerCwd": {
		label: "작업 디렉터리별 최신 항목 유지 개수",
	},
	"gc.stale": {
		label: "오래된 항목 정리",
	},
	"gc.staleRetainNewest": {
		label: "오래된 항목 중 최신 유지 개수",
	},
	"gc.staleRetainDays": {
		label: "오래된 항목 보존 일수",
	},
	"gc.compress": {
		label: "장기 미사용 세션 압축",
		description:
			"파일 시스템의 투명 압축 기능(APFS, NTFS)을 사용해 장기 미사용 세션 파일을 원래 위치에 덮어씁니다. 명시적으로 활성화해야 합니다.",
	},
	"gc.compressAfterDays": {
		label: "N일 이상 된 세션 압축",
		description: "지정한 일수보다 오래 접근하지 않은 세션 파일을 압축합니다(기본값: 7일).",
	},
	"advisor.continueSeverity": {
		label: "자문 메모 재개 기준",
		description:
			"최종 응답 후 에이전트를 다시 작동시키는 자문 메모의 최소 심각도입니다. 기준 미만인 메모는 기록 끝에 카드로 남으며, 다음 메시지에서 에이전트에게 전달됩니다.",
	},
	"computer.takeover": {
		label: "컴퓨터 제어권 인계",
		description:
			"활성화하면 창 입력 작업을 백그라운드에서 실행하는 대신 실제 포인터와 키보드의 제어권을 가져옵니다(Escape를 눌러 중지).",
	},
	"sharpshooter.minPromptLength": {
		label: "Sharpshooter 최소 메시지 길이",
		description: "사용자 메시지가 이 문자 수보다 짧으면 Sharpshooter 추출을 건너뜁니다(기본값: 16).",
	},
	"btw.inject": {
		label: "보조 질문을 기본 모델에 보내기",
		description:
			"답변이 완료되면 원래 질문 또는 작성된 지시를 기본 모델에 보내는 버튼을 표시합니다. 자동으로 보내지 않습니다.",
	},
	"hindsight.globalScope": {
		label: "Hindsight 전역 범위",
		description:
			"retain 및 learn에서 scope: global을 사용할 수 있도록 허용합니다. 저장된 메모리는 프로젝트 태그 없이 모든 프로젝트에서 불러올 수 있습니다. global 또는 per-project-tagged 범위가 필요합니다.",
	},
	"judgment.attemptTimeoutMs": {
		label: "평가 모델의 시도별 제한 시간(ms)",
		description:
			"대체 경로가 설정되어 있고 평가 모델이 이 시간 내에 응답하지 않으면(기본값: 3000ms) 대체 경로로 전환하고 느린 경로는 일시적으로 건너뜁니다.",
	},
	"prewalk.from": {
		label: "Prewalk 계획 모델",
		description: "/prewalk restart가 계획을 세우기 위해 돌아갈 모델 또는 역할입니다(기본값: '@default').",
	},
	"prewalk.into": {
		label: "Prewalk 대상",
		description:
			"첫 수정 또는 쓰기 작업이 발생할 때 Prewalk가 작업을 맡길 모델 또는 역할입니다(기본값: '@smol'). /prewalk, /prewalk restart, «Prewalk 켜기», --prewalk에 적용됩니다. 자동 Prewalk는 자체 대상을 사용합니다.",
	},
	"providers.openai-codex.daybreak": {
		label: "Codex 데이브레이크 블루",
		description:
			"해당하는 ChatGPT 계정에서 Daybreak Blue 프로그램 이용을 자동으로 요청합니다. OpenAI는 Daybreak Blue 세션의 콘텐츠를 모델 개선에 사용할 수 있습니다. 개별 Daybreak Blue 모델(gpt-daybreak-blue-*)에는 적용되지 않으며, 해당 모델은 여전히 Daybreak 세션으로 실행될 수 있습니다.",
	},
	"task.judgeRouting": {
		label: "Judge로 모델 경로 선택",
		description:
			"활성화하면 모델이 고정되지 않은 하위 에이전트의 작업 설명 중 짧은 부분을 기본 Judge 서비스로 전송합니다. 대화 기록이나 공통 컨텍스트는 전송하지 않습니다. Judge는 설정에서 허용한 채팅 모델 경로만 선택할 수 있습니다. 고정된 선택이 항상 우선하며, Judge를 사용할 수 없거나 Judge가 선택하지 않으면 Core가 평소대로 경로를 지정합니다. 프로젝트에서 이 옵션을 대신 활성화할 수는 없습니다.",
	},
	"task.perCallModel": {
		label: "호출별 모델 선택",
		description:
			"하위 에이전트 호출에서 정확한 선택자 provider/model-id[@upstream][:level]로 모델을 선택할 수 있는지 설정합니다. @upstream 고정은 모델 식별 정보의 일부이며 통합 제공업체만 지원합니다. 설정에서 이미 지정한 모델만 허용됩니다. 프로젝트 설정에서는 이 기능을 끌 수만 있고 켤 수는 없으며, 모델을 승인할 수도 없습니다.",
	},
	"task.perCallModelAllow": {
		label: "호출별 허용 모델",
		description:
			"정확한 선택자: `provider/model-id`. `@upstream`은 고정된 OpenRouter/Vercel 경로에만 사용할 수 있습니다(예: `openrouter/x@y`). 목록을 설정하면 호출에 사용할 모델이 목록에 있어야 합니다. 빈 목록이면 설정에서 허용한 모든 모델을 사용할 수 있습니다. 프로젝트 목록은 이 목록의 범위를 좁힐 수만 있습니다.",
	},
	"title.refreshAfterPrompts": {
		label: "프롬프트 N개마다 제목 갱신",
		description:
			"시간이 아닌 사용자 프롬프트 수를 기준으로 계산합니다. 0이면 비활성화됩니다. 지정한 프롬프트 수마다 평가 모델이 자동 생성된 세션 제목이 대화에 적합한지 확인하고, 적합하지 않으면 새 제목을 생성합니다. 사용자가 지정한 제목은 바뀌지 않습니다.",
	},
	"magicKeywords.chillax": {
		label: "chillax 키워드",
		description:
			"chillax를 단독으로 입력하면 추론 수준이 해당 모델의 최소 노력 수준으로 낮아지고 숨겨진 메시지가 추가됩니다. 메시지별 노력 수준을 지원하는 모델에서는 턴 도중에도 적용됩니다.",
	},
	"codexResets.autoRedeem5h": {
		label: "저장된 Codex 초기화 자동 사용(5시간)",
		description:
			"5시간 사용량 구간에만 해당하는 제한과, 완전히 충전된 Chat 사용량 구간이 최대 5시간인 만료 임박 크레딧에 저장된 Codex 초기화를 사용합니다. 미설정: 사용 여부를 묻고 묻지 않고는 사용하지 않습니다. «예»: 묻지 않고 사용합니다. «아니요»: 사용하지 않습니다.",
	},
	"codexResets.autoRedeemWeekly": {
		label: "저장된 Codex 초기화 자동 사용(주간)",
		description:
			"주간 제한과, 완전히 충전된 Chat 사용량 구간이 최대 1주일인 만료 임박 크레딧에 저장된 Codex 초기화를 사용합니다. 짧은 429 대기 시간만으로 감지된 제한에는 두 Codex 사용량 구간이 모두 필요합니다. 미설정: 사용 여부를 묻고 묻지 않고는 사용하지 않습니다. «예»: 묻지 않고 사용합니다. «아니요»: 사용하지 않습니다.",
	},
	"claudeResets.autoRedeem5h": {
		label: "저장된 Claude 초기화 자동 사용(5시간)",
		description:
			"5시간 사용량 구간에만 해당하는 제한과, 완전히 충전된 할당량이 최대 5시간인 만료 임박 할당분에 Claude Cedar 또는 Juniper 초기화를 사용합니다. 미설정: 사용 여부를 묻고 묻지 않고는 사용하지 않습니다. «예»: 묻지 않고 사용합니다. «아니요»: 사용하지 않습니다.",
	},
	"claudeResets.autoRedeemWeekly": {
		label: "저장된 Claude 초기화 자동 사용(주간)",
		description:
			"주간 제한 또는 개별 모델 제한과, 완전히 충전된 할당량이 최대 1주일인 만료 임박 할당분에 Claude Cedar 초기화를 사용합니다. 미설정: 사용 여부를 묻고 묻지 않고는 사용하지 않습니다. «예»: 묻지 않고 사용합니다. «아니요»: 사용하지 않습니다.",
	},
	"claudeResets.autoRedeemFable": {
		label: "Claude Fable 초기화 자동 사용",
		description:
			"Fable의 주간 할당량과 5시간 사용량 구간을 복원하는 Claude Fable의 초기 초기화를 사용합니다. 이 초기화는 이 설정으로만 관리됩니다. 미설정: 사용 여부를 묻고 묻지 않고는 사용하지 않습니다. «예»: 묻지 않고 사용합니다. «아니요»: 사용하지 않습니다.",
	},
	"task.autoParallel": {
		label: "자동 병렬 실행",
		description:
			"새로운 최상위 프롬프트마다 어떤 부분을 동시에 실행할 수 있는지 «judge» 역할의 기본 평가 모델에 묻습니다. 기본 평가 모델과 task 도구가 필요하며, 없으면 평가하지 않습니다.",
	},
	"task.steps": {
		label: "작업의 순차 단계",
		description:
			"작업은 단일 `task` 대신 순서가 있는 `steps`를 받습니다. 하위 에이전트는 첫 단계를 받고, 이전 단계가 완료될 때마다 다음 단계를 받습니다. 단계가 4개를 넘으면 초기 메시지에는 두 개 이상의 단계가 포함됩니다. 마지막 단계의 결과가 작업 결과가 됩니다.",
	},
	"browser.webkit": {
		label: "WebKit 브라우저",
		description:
			'엔진이 설치되어 있으면 관리형 Chromium 대신 omp 전용 헤드리스 WebKit 엔진에서 브라우저 탭을 엽니다. 브라우저가 없으면 omp는 Chrome for Testing보다 먼저 ~/.o2/lib/abkit에 엔진을 다운로드합니다(브라우저 WebKit 경로 참조). 엔진에 뷰포트가 없거나 엔진이 탭을 실행하지 못하면 Chromium이 화면에 표시되는 브라우저를 엽니다. 명시적으로 지정한 앱, relay, Browser CDP URL, Tern, cmux가 우선하며, 앱을 "chromium"으로 지정하면 해당 실행은 이 방식에서 제외됩니다. PI_BROWSER_WEBKIT=0 또는 PI_BROWSER_WEBKIT=1로 재정의할 수 있습니다.',
	},
	"browser.webkitPath": {
		label: "브라우저 WebKit 경로",
		description:
			"omp의 WebKit 엔진: 호스트 실행 파일 또는 ABKit 엔진 디렉터리입니다(디렉터리 내 파일명은 ABHost, Windows에서는 ABHost.exe). 설정하지 않으면 omp가 설치된 엔진 ~/.o2/lib/abkit/ABHost를 실행합니다(Windows에서는 ABHost.exe). ~를 지원합니다. PI_BROWSER_WEBKIT_PATH가 이 값을 재정의합니다.",
	},
	"find.hitThreshold": {
		label: "파일 검색 결과 수 임계값",
	},
	"gc.autoCompress": {
		label: "정리 시 자동 압축",
	},
	"gc.stripAfterDays": {
		label: "상세 데이터 제거 기준 일수",
	},
	"models.noJudge": {
		label: "평가 제외 모델",
	},
	"models.noSpotlight": {
		label: "Spotlight 제외 모델",
	},
	"session.maxCost": {
		label: "세션 최대 비용",
	},
	"session.warnCost": {
		label: "세션 비용 경고 기준",
	},
	shellCommandPrefix: {
		label: "셸 명령 접두사",
	},
	"skills.manualSkills": {
		label: "수동 스킬",
	},
	"spotlight.experiment.scoreFree": {
		label: "Spotlight 실험 무료 모델 평가",
	},
	"spotlight.timeoutMs": {
		label: "Spotlight 제한 시간(밀리초)",
	},
	systemPromptTemplates: {
		label: "시스템 프롬프트 템플릿",
	},
	"task.agentPrewalkAuto": {
		label: "작업 에이전트 자동 사전 탐색",
	},
	"async.printWake": {
		label: "작업 결과가 나올 때 출력",
		description:
			"출력 모드(-p, --mode json)에서 이 실행의 백그라운드 작업이 남아 있으면 마지막 프롬프트 이후에도 계속 실행하며, 각 작업 결과로 같은 세션에서 새 턴을 시작합니다. 대기 중인 작업이나 결과가 없으면 종료합니다. 비활성화 시 출력 모드는 프롬프트 처리가 끝나면 종료하고 실행 중인 작업을 취소합니다.",
	},
	"auth.unpausedProviders": {
		label: "일시 중지가 해제된 제공업체",
		description:
			"일시 중지된 제공업체를 다시 활성화합니다. 로그인, 토큰 갱신, 저장된 자격 증명이 다시 작동합니다. 각 일시 중지 항목에는 사용자가 감수할 계정 위험이 명시되어 있습니다. 프로젝트 설정에서는 이 항목을 설정할 수 없습니다.",
	},
	"bash.allowedEnvVars": {
		label: "허용된 Bash 환경 변수",
		description:
			"bash.patterns의 허용 규칙과 일치 여부를 확인할 때 명령 앞의 KEY=VALUE 접두사로 허용할 환경 변수의 정확한 이름입니다(와일드카드 사용 불가). 모든 값이 허용되므로 무해한 빌드/테스트 변수만 나열하세요. 실행 방식을 바꾸는 변수(PATH, LD_PRELOAD, BASH_ENV, *_RUNNER, *_WRAPPER)는 임의 명령 실행을 허용합니다.",
	},
	"commit.enabled": {
		label: "선별 커밋",
		description:
			"eval 및 /commit의 커밋 사전 처리를 활성화합니다. 이 에이전트와 그 하위 에이전트가 작성한 줄만 커밋합니다.",
	},
	"composer.predictionAlternatives": {
		label: "대체 예측",
		description:
			"하나가 아닌 최대 네 개의 서로 다른 예측을 가능성이 높은 순서로 요청합니다. 흐리게 표시되는 텍스트에는 초안과 일치하는 첫 예측이 나타납니다. 예측을 삽입한 뒤 ⇥를 다시 누르면 다른 예측을 선택할 수 있습니다. 동일한 단일 요청에서 출력 토큰이 조금 더 반환됩니다.",
	},
	"disassembler.backend": {
		label: "디컴파일러",
		description:
			"read의 분석 선택자와 eval의 dsm 네임스페이스에 사용할 백엔드입니다. 실행 파일을 그대로 읽으면 메타데이터만 표시됩니다. 자동 모드는 IDA Pro가 설치되어 있으면 이를 사용하고, 없으면 Ghidra를 사용합니다(첫 분석 시 다운로드).",
	},
	"disassembler.idleCloseSec": {
		label: "유휴 상태 종료 대기 시간",
		description:
			"참조되지 않는 데이터베이스가 지정한 초보다 오래 유휴 상태이면 저장하고 닫습니다(0 = 닫지 않음). 유지 중인 dsm 핸들은 열린 상태를 유지합니다. 다시 열면 exec 네임스페이스가 초기화됩니다.",
	},
	"disassembler.maxOpen": {
		label: "최대 열린 데이터베이스 수",
		description:
			"프로젝트별로 동시에 열 수 있는 데이터베이스 수의 최댓값입니다(omp ps의 omp.ida.* / omp.ghidra.* 데몬). 추가로 열면 참조되지 않는 유휴 데이터베이스 하나가 닫힙니다. 사용을 마치면 유지 중인 dsm 핸들을 닫으세요.",
	},
	"display.advisorCollapsedLines": {
		label: "접힌 조언 카드의 줄 수",
		description:
			"접힌 조언 카드에서 제목 아래에 표시할 메모의 최대 줄 수입니다(0이면 전체 미리보기 유지, 도구 출력 전환 버튼으로 확장).",
	},
	"display.shellVisualization": {
		label: "셸 시각화",
		description: "bash 명령을 일반 셸 명령 대신 상호작용 가능한 실행 시각화로 표시합니다.",
	},
	encourageEdits: {
		label: "편집 도구 사용 강제",
		description: "파일 수정 시 edit 도구 사용을 강제하고 sed/perl/python을 통한 수정을 금지합니다.",
	},
	"extensionHandlers.modeControl": {
		label: "확장 기능의 모드 제어",
		description:
			"확장 기능이 ctx.sessionModes.set()을 통해 plan, vibe, goal, loop 모드에 진입하거나 종료할 수 있도록 허용합니다. 모드 상태 읽기는 계속 사용할 수 있습니다.",
	},
	"extensionRenderers.assistantText": {
		label: "확장 기능 응답 렌더러",
		description:
			"확장 기능이 어시스턴트 응답의 표시 방식을 바꾸고, 같은 위치에서 응답을 다시 그리며, 자체 링크의 클릭을 받을 수 있도록 허용합니다. 세션, 내보내기, 모델 컨텍스트에는 작성된 원래 응답이 유지됩니다.",
	},
	"extensionRenderers.transcriptPresenters": {
		label: "확장 기능 기록 표시 방식",
		description:
			"확장 기능이 도구 호출 같은 대화 기록 블록을 전체 표시하거나, 간결한 한 줄로 표시하거나, 숨길 수 있도록 허용합니다. 세션, 내보내기, 모델 컨텍스트는 바뀌지 않습니다.",
	},
	"find.verifyModel": {
		label: "검색 검증 모델",
		description:
			"find의 구절 검증에서 judge 역할보다 먼저 시도할 모델 선택자입니다(예: openrouter/liquid/d1-ultra). 파일명 및 개요 기반 순위 지정은 계속 judge 역할이 담당합니다. 미설정 시 검증도 judge 역할이 수행합니다.",
	},
	"ghidra.installDir": {
		label: "Ghidra 설치 디렉터리",
		description:
			"Ghidra 12+ 설치 디렉터리입니다(Ghidra/application.properties 포함). 비워 두면 $GHIDRA_INSTALL_DIR, Homebrew 순으로 확인한 뒤, 없으면 ~/.omp/ghidra의 관리형 다운로드를 사용합니다.",
	},
	"ghidra.python": {
		label: "Ghidra용 Python",
		description:
			"pyghidra를 가져올 수 있는 Python 인터프리터입니다. 비워 두면 설치본에 포함된 wheel로 생성한 관리형 가상 환경을 사용합니다.",
	},
	"live.apiKey": {
		label: "실시간 엔드포인트 API 키",
		description:
			"실시간 엔드포인트에만 전송할 Bearer 키입니다. 리터럴 값, 환경 변수 이름 또는 !command를 입력합니다.",
	},
	"live.endpoint": {
		label: "실시간 엔드포인트",
		description:
			"실시간 음성에 Codex 대신 사용할 OpenAI Realtime WebRTC 호환 서버의 기본 URL입니다(예: http://127.0.0.1:8080/v1). 비워 두면 Codex를 사용합니다.",
	},
	"mnemopi.embeddingInputType": {
		label: "Mnemopi 임베딩 입력 유형",
		description:
			"임베딩 API 요청에 input_type을 전송합니다(회상은 query, 저장된 기억은 passage). NVIDIA NIM 비대칭 임베딩 모델에 필요합니다.",
	},
	"mnemopi.embeddingQueryPrefix": {
		label: "Mnemopi 임베딩 쿼리 접두사",
		description:
			"지시문 기반으로 미세 조정된 임베딩 모델(Qwen3-Embedding, E5)을 위해 회상 쿼리를 임베딩하기 전에 앞에 추가할 텍스트입니다. 저장된 기억은 그대로 임베딩됩니다.",
	},
	"mnemopi.recallRelevance": {
		label: "Mnemopi 회상 관련성",
		description: "자동으로 회상한 각 기억을 삽입하기 전에 작업과 관련이 있는지 judge 역할 모델에 묻습니다.",
	},
	"out.enabled": {
		label: "중간 출력",
		description:
			"에이전트가 out://에 작성하여 작업 중간에 응답할 수 있도록 허용합니다. 턴을 끝내지 않고 응답으로 표시됩니다. 미설정 시 대화형 TUI에서는 활성화되고, 출력 모드, RPC, ACP에서는 비활성화됩니다.",
	},
	"ovnfs.path": {
		label: "ovnfs 실행 파일",
		description:
			"ovnfs 실행 파일입니다. 설정하지 않으면 PATH에서 `ovnfs`를 찾습니다. 찾으면 모든 독립 사본에 ovnfs 체크아웃을 사용합니다(디렉터리의 쓰기 시 복사 뷰로, 크기와 관계없이 약 1초 안에 준비됨). 시스템 프롬프트는 에이전트에게 git worktree나 복사본 대신 체크아웃을 열도록 지시하며, 격리된 하위 에이전트는 허용된 경우 `isolation.backend`가 auto이면 원본 복제본 대신 체크아웃에서 실행됩니다.",
	},
	"providers.openaiResponsesWebsockets": {
		label: "OpenAI Responses용 WebSockets",
		description:
			"카탈로그에서 지원하는 표준 Responses 모델에 사용하도록 설정합니다. 모델 또는 요청에서 false로 설정하면 이 기능이 꺼집니다",
	},
	"providers.webKeyless": {
		label: "키가 필요 없는 웹 서비스",
		description:
			"인증 정보가 필요 없는 타사 서비스를 사용해 웹 검색과 URL 읽기를 허용합니다. 키 없이 사용할 수 있는 Parallel, Exa, Firecrawl, Keenable, Perplexity, Jina 리더 및 스크래핑 엔진(Startpage, DuckDuckGo, Ecosia, Google, Mojeek, Hacker News)이 포함됩니다. 끄면 직접 구성한 서비스만 실행됩니다.",
	},
	"retry.rateLimitWalksChain": {
		label: "속도 제한 시 대체 체인 탐색",
		description:
			"속도 제한에 걸렸을 때 오류가 발생한 모델이 추론에 서명한 턴에서도 retry.fallbackChains 탐색을 보류하지 않습니다. 끄면(기본값) 해당 턴은 retry.maxRetries를 모두 소진할 때까지 속도가 제한된 모델을 재시도한 후 대체 체인을 사용합니다.",
	},
	"session.worktreeScope": {
		label: "재개 시 worktree 범위",
		description: "재개 선택기의 현재 디렉터리에 저장소의 다른 worktree에 있는 세션도 포함할지 선택합니다",
	},
	"spotlight.experiment.enabled": {
		label: "Spotlight 실험",
		description:
			"Stencil Spotlight로 도구 출력을 가공하고 find 결과의 순위를 매기며, 가공한 각 결과를 세션에 기록합니다",
	},
	"task.workerThreads": {
		label: "하위 에이전트 작업자 스레드",
		description:
			"하위 에이전트에 사용할 최대 작업자 스레드 수입니다. 하위 에이전트 최대 8개는 기본 스레드에서 동시에 실행됩니다. 9개부터 작업자 하나가 참여하며, 수가 두 배가 될 때마다(18, 36, 72) 작업자가 하나씩 추가됩니다. 작업자 내에 실행 중인 하위 에이전트가 없으면 1분 후 작업자가 종료됩니다. 0이면 모든 하위 에이전트를 기본 스레드에서 실행합니다",
	},
	"todo.midRunNudges": {
		label: "실행 중 할 일 업데이트 알림",
		description: "작업 알림을 켜야 합니다. 긴 턴에서 할 일 목록을 업데이트하도록 알리는 빈도를 설정합니다.",
	},
	"tools.restrictedFolders": {
		label: "제한된 디렉터리",
		description:
			'승인 모드나 기억된 권한과 관계없이 모든 읽기, 쓰기, 수정, 검색 또는 명령 실행에 명시적 승인이 필요한 디렉터리입니다. 디렉터리와 그 안의 모든 항목이 제한됩니다. 명령은 실행되는 디렉터리를 기준으로 일치 여부를 판단합니다. 경로의 JSON 목록이며, 예: ["~/secrets"].',
	},
	"tools.xdevNotices": {
		label: "xd:// 연결 알림",
		description:
			"MCP 또는 확장 도구가 연결되거나 해제될 때 `xd://: mounted …` 알림을 표시합니다. 모델은 다음 프롬프트에서 이 변경 사항을 계속 인지합니다.",
	},
	"tools.commandNotices": {
		label: "도구 명령 연결 알림",
		description:
			"MCP 또는 확장 도구가 명령으로 연결되거나 해제될 때 알림을 표시합니다. 모델은 다음 프롬프트에서 이 변경 사항을 계속 인지합니다.",
	},
	"tui.colorfulMarkdown": {
		label: "다채로운 Markdown",
		description:
			"테마의 ANSI 팔레트를 사용해 수준별 제목, 굵은 글씨와 기울임꼴, 인라인 코드, 표 머리글에 색상을 적용합니다. 끄면 제목은 한 가지 색상으로, 굵은 글씨와 기울임꼴은 기본 스타일로 표시합니다.",
	},
	"tui.completeScrollback": {
		label: "전체 스크롤 기록",
		description:
			"커지는 HUD나 대화 상자로 인해 화면 밖으로 밀려난 대화 기록 행을 바로 스크롤 기록에 보냅니다. HUD나 대화 상자가 다시 작아지면 새 출력이 채워질 때까지 대화 기록과 입력란 사이에 빈 행이 남습니다",
	},
	"tui.maxFps": {
		label: "최대 초당 프레임 수",
		description:
			"스트리밍 텍스트를 포함한 TUI의 다시 그리기 빈도 상한입니다. 키 입력 응답은 30fps로 유지되어 입력 중인 프레임의 반응성을 보장합니다",
	},
	"tui.motion": {
		label: "동작 효과",
		description:
			"로딩 표시기, 반짝임 효과, 장식용 깜박임 및 페이드 효과를 한 번에 켜거나 끕니다. 스트리밍 텍스트에는 영향을 주지 않습니다(최대 초당 프레임 수 참조). 직접 설정한 로딩 표시기 간격이 우선 적용됩니다",
	},
	"tui.renderEmbeds": {
		label: "이미지 및 임베드 페이지 표시",
		description:
			"에이전트가 <img>로 이미지를, <iframe>으로 웹 페이지를 표시하도록 안내하고, 원격 주소를 포함한 해당 콘텐츠를 로드해 그래픽 지원 터미널에 직접 표시합니다",
	},
	"tui.spinnerInterval": {
		label: "로딩 표시기 간격(ms)",
		description:
			"터미널 제목을 포함한 모든 로딩 표시기의 프레임 간 간격(밀리초)입니다. 0이면 정적인 기호를 표시합니다. 설정하지 않으면 동작 효과 설정을 따릅니다",
	},
	"update.auto": {
		label: "자동 업데이트",
		description: "시작 시 백그라운드에서 omp 업데이트를 설치합니다. 다음 실행부터 새 버전이 실행됩니다",
	},
	"gc.strip": {
		label: "정리 시 상세 데이터 제거",
	},
	"launch.persist": {
		label: "실행 상태 유지",
	},
	"models.offline": {
		label: "오프라인 모델",
	},
	"spotlight.experiment.holdout": {
		label: "Spotlight 실험 대조군",
	},
	"spotlight.experiment.tools": {
		label: "Spotlight 실험 도구",
	},
	"spotlight.model": {
		label: "Spotlight 모델",
	},
	"spotlight.thinking": {
		label: "Spotlight 추론",
	},
	"spotlight.url": {
		label: "Spotlight URL",
	},
	"mcp.builtinTransforms": {
		label: "내장 도구로 MCP 대체",
		description: "omp의 내장 도구로 대체된 MCP 서버를 건너뜁니다(eval이 JavaScript를 실행할 때 Codex의 node_repl 등)",
	},
	"mcp.evalNamespaces": {
		label: "eval의 MCP 네임스페이스",
		description: "각 MCP 서버를 최상위 도구나 도구 명령 대신 eval의 전역 객체(github.create_issue(...))로 노출합니다",
	},
	"providers.cacheWarmingStrategy": {
		label: "캐시 유지 전략",
		description:
			"캐시 갱신의 이점이 사라졌을 때 장시간 도구 호출을 이어 가는 방법입니다. 캐시가 만료되기 전에 기록을 압축하거나, 캐시가 만료되도록 둡니다",
	},
	"providers.cacheWarmingCompactPercent": {
		label: "갱신 시 압축할 컨텍스트 창 비율",
		description:
			"장시간 도구 호출 중 컨텍스트 압축으로 캐시를 갱신할 수 있게 되는 컨텍스트 창 사용 비율입니다. 이 비율과 토큰 제한 중 더 작은 값이 적용됩니다",
	},
	"providers.cacheWarmingCompactTokens": {
		label: "갱신 시 압축할 토큰 수",
		description:
			"장시간 도구 호출 중 컨텍스트 압축으로 캐시를 갱신할 수 있게 되는 프롬프트 토큰 수입니다. 이 값과 컨텍스트 창 비율 중 더 작은 값이 적용됩니다",
	},
	"task.crossInstance": {
		label: "인스턴스 간 에이전트 메시지",
		description:
			"같은 디렉터리의 다른 omp 인스턴스가 에이전트 출력을 읽고 에이전트를 깨울 수 있는 메시지를 보내도록 허용합니다",
	},
	"auth.encrypt": {
		label: "인증 정보 암호화",
	},
	"git.childRepoDiscovery": {
		label: "하위 저장소 감지",
		description:
			"저장소 밖에 있을 때 바로 아래 하위 디렉터리를 검색합니다. 하위 체크아웃이 하나만 발견되면 상태 표시줄, Git/PR 조회 및 프롬프트 컨텍스트에 사용합니다.",
	},
	"tui.screen": {
		label: "화면",
		description:
			"일반 터미널에서 세션을 표시할 위치입니다(Tern은 자체적으로 표시). 인라인 모드는 터미널의 스크롤 버퍼에 대화 기록을 유지합니다. 전체 화면 모드는 대체 화면을 사용하고, 입력란을 하단에 고정하며, omp 내에서 기록을 스크롤합니다(PgUp/PgDn, Ctrl+Home/Ctrl+End, 마우스 휠). 전체 화면 종료 시 기록 출력 옵션을 끄지 않으면 종료할 때 기록이 터미널에 출력됩니다. 드래그하여 텍스트를 선택하고, 두 번 클릭하여 단어를, 세 번 클릭하여 한 줄을 선택합니다. ⇧+드래그(iTerm2에서는 Option+드래그)는 omp의 선택 기능을 우회합니다",
	},
	"tui.copyOnSelect": {
		label: "전체 화면에서 선택 시 복사",
		description: "전체 화면 모드에서 마우스 버튼을 놓으면 선택한 텍스트를 복사합니다(기본값: 켜짐).",
	},
	"tui.wheelLines": {
		label: "전체 화면 스크롤 줄 수",
		description: "전체 화면 모드에서 마우스 휠 이벤트당 스크롤할 줄 수입니다. 0이면 스크롤 속도에 따라 조정합니다.",
	},
	"tui.fullscreenMouse": {
		label: "전체 화면 마우스 사용",
		description:
			"마우스로 대화 기록을 선택하고, 스크롤바를 조작하며, 휠로 스크롤합니다. 끄면 터미널에서 텍스트 선택을 처리합니다. 스크롤하려면 키보드를 사용하세요.",
	},
	"tui.exitTranscript": {
		label: "전체 화면 종료 시 기록 출력",
		description: "종료할 때 대화 기록을 일반 화면에 출력합니다. 끄면 기록을 추가하지 않고 원래 화면으로 복원합니다.",
	},
	"tui.scrollbar": {
		label: "전체 화면 스크롤바",
		description: "전체 화면 모드에서 콘텐츠가 표시 영역을 넘으면 스크롤바를 표시합니다(기본값: 켜짐).",
	},
	"tui.showLinkUrl": {
		label: "링크 URL",
		description:
			"레이블이 있는 Markdown 링크 뒤에 대상 URL을 괄호 안에 표시합니다. 끄면 터미널 하이퍼링크로 레이블을 클릭할 수 있는 경우에만 URL을 숨깁니다",
	},
	"display.toolActivity": {
		label: "도구 활동",
		description:
			"모델이 시작한 도구 호출을 대화 기록에 표시하는 방식입니다(간략 모드는 호출마다 한 줄의 상태를 표시하며, 도구 출력 토글로 전체 카드를 펼칠 수 있습니다)",
	},
	"startup.modelScopeNotice": {
		label: "모델 범위 알림",
		description:
			"--models 또는 enabledModels로 범위가 제한된 경우, 시작 시 Ctrl+P로 순환 전환할 모델 목록을 표시합니다. 조용한 시작 모드에서는 이 알림도 숨깁니다.",
	},
	"tier.devin": {
		label: "서비스 등급 — Devin",
		description:
			"Devin 요청 처리 등급입니다. `priority`는 사용 가능한 경우 모델의 빠른 처리 경로(프로토콜 ID에 `-fast`, `-priority`, `-lightning` 접미사 사용)를 사용합니다. Devin 모델의 `/fast` 명령과 동일합니다.",
	},
	"speech.cloud": {
		label: "클라우드 서비스를 통한 소리 내어 읽기",
		description:
			"modelRoles.speech에 구성된 클라우드 음성 모델(openai-speech/xai-tts) 및 대체 모델로 소리 내어 읽으며, 읽을 텍스트의 각 구간을 해당 엔드포인트로 전송합니다. 끄면 로컬 Phonon을 계속 사용합니다",
	},
	"codexResets.expirySalvage": {
		label: "만료 예정인 Codex 초기화 사용",
		description:
			"어떤 채팅 창의 할당량도 소진하지 않았더라도 저장된 Codex 초기화 중 곧 만료되는 것을 사용합니다(전체 초기화는 남은 주간 할당량을 버리고 창을 새로 시작합니다). 끄면 초기화 자동 사용은 할당량 소진으로 차단된 계정만 복구합니다. 만료 예정인 초기화는 마지막 5분 동안에도 사용되지 않고 만료됩니다.",
	},
	"compaction.handoffTimeoutSeconds": {
		label: "인계 문서 생성 제한 시간",
		description:
			"인계 문서 생성에 허용할 최대 시간(초)입니다. 이 시간이 지나면 오류를 보고하고 다음 자동 컨텍스트 압축 방식으로 전환합니다. 0이면 시간 제한이 없습니다",
	},
	"compaction.summaryMaxTokens": {
		label: "컨텍스트 압축 요약의 최대 토큰 수",
	},
	"find.timeoutMs": {
		label: "검색 제한 시간",
		description:
			"find 도구 호출 한 번의 실제 경과 시간 제한(밀리초, 1000~600000)입니다. 평가기가 느리거나 순차 처리하는 경우 제한을 늘리세요. 시간이 초과되면 find는 그때까지 검증된 결과를 반환합니다",
	},
	"images.questionRouting": {
		label: "이미지 질문 라우팅",
		description:
			"read 도구의 이미지 관련 ?q= 질문에 답할 모델입니다. 자동은 시각 역할, 기본 역할, 활성 모델, 사용 가능한 다른 시각 모델 순서로 시도하며, 다른 제공업체의 모델을 사용할 수도 있습니다. 활성 모델만 옵션은 현재 모델만 사용하며, 해당 모델이 이미지를 읽을 수 없으면 오류를 반환합니다.",
	},
	"gitlab.enabled": {
		label: "GitLab 명령줄 도구",
		description:
			"gitlab 도구를 활성화합니다(프로젝트, 파일, 이슈, 병합 요청, 토론, 검색, 체크아웃, 푸시 및 CI 파이프라인 작업을 작업별로 라우팅)",
	},
	"wait.idleTimeout": {
		label: "업데이트가 없을 때 대기 시간",
		description:
			"새 소식이 없을 때 `wait`가 해당 에이전트의 작업과 백그라운드 서비스를 기다리며 차단되는 시간입니다. 시간이 지나면 여전히 실행 중인 상태의 스냅샷을 반환합니다. 단계적 증가: 처음에는 5초, 이후 연속 대기에는 4분을 적용합니다. 고정 시간: 매번 같은 시간을 사용합니다. 무제한: 작업 또는 서비스 완료, 메시지, 새 지시 또는 중단이 있을 때만 종료합니다. 답변 대기에는 계속 단계적 증가 방식을 사용합니다",
	},
	"tui.titlePrefix": {
		label: "터미널 제목 접두사",
		description:
			"omp의 터미널 제목 앞에 붙는 텍스트입니다. 예를 들어 프로필마다 이모지를 넣을 수 있습니다(🔵 π > project). 비워 두면 접두사를 넣지 않습니다. 확장 기능이 지정한 제목은 그대로 표시됩니다.",
	},
	"input.confirmExit": {
		label: "종료 전 확인",
		description:
			"편집기가 비어 있을 때 Ctrl+D의 동작을 정합니다. 즉시 종료하거나, 잠시 안에 한 번 더 눌러 종료하거나, 확인을 요청합니다.",
	},
	"input.confirmClear": {
		label: "입력 지우기 전 확인",
		description:
			"입력란에 내용이 있을 때 Ctrl+C의 동작을 정합니다. 즉시 지우거나, 잠시 안에 한 번 더 눌러 지우거나, 확인을 요청합니다.",
	},
	"input.confirmInterrupt": {
		label: "턴 중지 전 확인",
		description:
			"주 에이전트가 실행 중인 턴에서 Esc를 누르면 중지하기 전에 확인을 요청합니다. 중지 버튼은 여전히 즉시 중지합니다.",
	},
	"prewalk.escalateTimeoutMs": {
		label: "Escalate 모드의 평가 모델 대기 시간",
		description:
			"Auto Prewalk의 Escalate 모드가 설정 전에 평가 모델을 기다리는 시간입니다(밀리초, 기본값 1000). 답변이 늦으면 현재 모델로 작업을 이어갑니다. 평가 모델이 응답하는 데 보통 1초 넘게 걸리면 이 값을 높이세요.",
	},
	thinkingProgressUpdates: {
		label: "추론 요약 대신 진행 상황 표시",
		description:
			"모델이 도구 호출 사이에 작성한 짧은 진행 상황 메모를 추론 요약 대신 표시합니다(Claude Fable 5, Mythos 5.1+, Opus 5.5, Sonnet 5.5).",
	},
	"providers.anthropic.cacheKeepalive": {
		label: "Anthropic 캐시 갱신",
		description:
			"Claude 구독 세션을 사용하는 동안 유효 기간이 한 시간인 프롬프트 캐시를 30초마다 갱신합니다(계정이 Anthropic의 `cache-keepalive-2026-09-03` 베타 기능을 지원해야 함). 갱신하는 동안 캐시는 마지막 요청 한 시간 후가 아니라 마지막 갱신 약 5분 후에 만료됩니다.",
	},
	"live.sleepPrevention": {
		label: "Live 통화 중 절전 방지",
		description:
			"Live 통화에 연결되어 있는 동안 장치를 절전 모드로 전환하지 않습니다. 듣는 중이나 턴 사이에도 적용되며 수동으로 잠글 수 있습니다.",
	},
	"tools.approvalKeys": {
		label: "승인 요청 응답 키",
		description:
			"승인 요청에 응답하는 키입니다. 엄격 모드에서는 Enter가 아무 동작도 하지 않고 화살표 키는 편집기에 남습니다. 습관적으로 Enter를 눌러도 호출을 승인·거절하거나 미완성 초안을 보내지 않습니다. 클릭 또는 Ctrl+Enter로 승인하고 Esc로 거절합니다.",
	},
	"launch.ownerNotifications": {
		label: "서비스 소유 세션에 알림 보내기",
		description:
			"이 세션이 시작하거나 인수한 서비스에 관한 알림을 받습니다. 꺼도 proc://에서 상태와 로그를 볼 수 있으며, 명시적으로 notify 패턴을 지정해 시작한 서비스는 계속 알림을 보냅니다.",
	},
	"lsp.projectConfig": {
		label: "프로젝트 LSP 설정",
		description:
			"프로젝트에서 언어 서버 정의를 불러옵니다(작업 디렉터리의 lsp.json/.lsp.*, .omp/, .claude/ 등 프로젝트 설정 디렉터리의 lsp.*, 프로젝트 플러그인). 끄면 사용자 설정만 적용됩니다. 프로젝트 설정으로는 이 옵션을 바꿀 수 없습니다.",
	},
	"lsp.localBinaries": {
		label: "프로젝트 내 LSP 실행 파일",
		description:
			"PATH보다 프로젝트 디렉터리(node_modules/.bin, .venv/bin, venv/bin, vendor/bundle/bin, bin 등)의 언어 서버 실행 파일을 우선합니다. 끄면 PATH에서만 찾습니다. 프로젝트 설정으로는 이 옵션을 바꿀 수 없습니다.",
	},
	"lsp.workspaceDiagnostics": {
		label: "작업 공간 진단",
		description:
			'파일 이름이 "*"인 LSP 진단에서 프로젝트의 검사 도구(cargo check, npx tsc --noEmit, go build, pyright)를 실행하도록 허용합니다. 이러한 도구는 프로젝트가 제어하는 코드를 실행하고 설정을 사용합니다. 프로젝트 설정으로는 이 옵션을 바꿀 수 없습니다.',
	},
	"eval.envPassthrough.names": { label: "Python에 전달할 환경 변수 이름" },
	"eval.envPassthrough.prefixes": { label: "Python에 전달할 환경 변수 이름의 접두사" },
	"task.peerMessaging": {
		label: "하위 에이전트 메시지",
		description:
			"하위 에이전트가 서로 또는 주 에이전트에게 메시지를 보낼 수 있도록 합니다. 끄면 다른 에이전트 목록이 제공되지 않으며 최종 결과를 통해서만 보고할 수 있습니다.",
	},
	"task.maxEffortByModel": { label: "모델별 하위 에이전트 추론 강도 상한" },
	"mcp.allowedServers": {
		label: "허용된 MCP 서버",
		description:
			"구성된 MCP 서버 중 이름이 목록에 있는 서버만 불러옵니다. 목록을 비우면 이름으로 필터링하지 않습니다.",
	},
	"mcp.acpServers": { label: "ACP용 로컬 구성 MCP 서버" },
	"usage.refreshInterval": {
		label: "사용량 갱신 간격",
		description:
			"omp가 제공업체의 사용량을 조회하여 상태 표시줄에 한도를 표시하고 계정의 우선순위를 정하는 주기입니다. 끄면 백그라운드에서 주기적으로 조회하지 않으며, 응답 헤더, /usage 및 초기화 시점에 사용량을 가져옵니다. 인증 브로커는 별도의 일정에 따라 조회합니다.",
	},
	"display.stepSummaries": {
		label: "단계별 요약",
		description:
			"도구를 호출하는 각 단계의 설명을 쉬운 영어로 사용량 행 위에 표시합니다. 읽기 그룹으로 묶여 별도 행이 없는 읽기 단계에는 설명이 없습니다. 설명마다 tiny 역할의 모델에 작은 요청을 보내며, models.offline을 켜지 않으면 다른 제공업체의 모델을 사용할 수도 있습니다. 요청에는 해당 단계의 텍스트, 도구 호출 및 결과가 포함되지만, 사용자의 요청이나 모델의 추론은 포함되지 않습니다.",
	},
	"input.continueShortcuts": {
		label: "계속하기 단축 입력",
		description:
			"여기서 선택한 항목 하나만 보내면 메시지를 전송하지 않고 에이전트를 계속 진행시키며, 실행 중인 턴을 중단합니다. 선택하지 않은 항목은 일반 메시지로 전송됩니다.",
	},
	"composer.predictionTimeoutMs": {
		label: "예측 대기 시간",
		description:
			"예측 결과를 기다리는 시간입니다. 기한 내에 도착하지 않은 결과는 표시하지 않습니다. 제공업체가 느려 예측 시간이 자주 초과되면 이 값을 높이세요.",
	},
	relocateForeignReasoning: {
		label: "Claude로 전환할 때 다른 모델의 추론 유지",
		description:
			"Claude로 전환한 뒤 다른 모델의 추론에 포함된 코드 블록과 기술 메모를 삭제하지 않고 해당 도구 결과 안에 유지합니다.",
	},
	"compaction.idleMethodOrder": {
		label: "유휴 상태의 컨텍스트 압축 방식 우선순위",
		description:
			"유휴 상태에서 컨텍스트를 압축할 때 사용할 대체 방식의 우선순위입니다. 접두사를 유지하지 않는 방식(spotlight, shake, smolscan, snapcompact)은 세션을 재개할 때 접두사 캐시가 만료된 경우까지 미룹니다. 캐시된 접두사를 유지하는 방식(remote, handoff, soft)은 유휴 타이머가 만료되면 실행합니다.",
	},
	"compaction.spotlightTargetTokens": {
		label: "Spotlight 목표 토큰 예산",
		description: "Spotlight가 쿼리에 맞춰 컨텍스트를 압축하고 단계적으로 줄일 때 목표로 삼는 토큰 예산입니다.",
	},
	"autolearn.maxTurns": { label: "Auto-Learn 최대 턴 수" },
	"hindsight.conversationTags": { label: "Hindsight 대화 태그" },
	"task.pendingJobs": {
		label: "하위 에이전트의 미완료 백그라운드 작업",
		description: "하위 에이전트가 종료할 때 자신이 시작한 백그라운드 작업이 여전히 실행 중인 경우의 처리 방식입니다.",
	},
	"task.maxIdleAgents": {
		label: "최대 유휴 에이전트 수",
		description:
			"완료된 하위 에이전트를 메모리에 유지할 수 있는 최대 수입니다. 한도를 넘으면 유휴 유지 시간이 끝나기 전이라도 가장 오래 유휴 상태였던 에이전트부터 즉시 디스크에 저장합니다. 메시지를 받거나 다시 진행할 때 자동으로 복원됩니다. 0으로 설정하면 제한을 두지 않습니다.",
	},
	"task.agentCacheRetentionOverrides": { label: "에이전트별 캐시 유지 시간 재정의" },
	"task.agentMcp": { label: "에이전트별 MCP 서버" },
	enabledExtensions: { label: "활성화된 확장 기능" },
	"exa.searchMode": {
		label: "Exa 검색 모드",
		description: "API 키를 사용할 때 Exa의 검색 방식입니다.",
	},
	"browser.relayBrowser": {
		label: "Browser Relay에 사용할 브라우저",
		description:
			"`omp browser-relay install`이 확장 기능을 등록하고 `omp browser-relay chill`이 다시 시작하는 브라우저입니다. 자동은 Google Chrome이 설치되어 있으면 선택하고, 없으면 처음 발견한 지원 브라우저를 선택합니다. 지정한 브라우저가 설치되어 있지 않으면 다른 브라우저로 대체하지 않고 오류를 표시합니다.",
	},
	"dev.perfSampling": {
		label: "백그라운드 CPU 샘플링",
		description:
			"에이전트가 실행되는 동안 불규칙한 간격으로 모든 스레드의 CPU 프로파일을 5~20초 동안 수집합니다. 백그라운드 프로세스가 CPU 부하 집중 지점과 이벤트 루프 지연을 집계하여 에이전트 디렉터리의 perf/perf.db에 저장합니다.",
	},
};
