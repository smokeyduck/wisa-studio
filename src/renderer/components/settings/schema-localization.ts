import type { Language } from "../../../shared/languages";
import { DE_GROUP_TITLES, DE_SETTINGS } from "./schema-de";
import { ES_GROUP_TITLES, ES_SETTINGS } from "./schema-es";
import { FR_GROUP_TITLES, FR_SETTINGS } from "./schema-fr";
import { JA_GROUP_TITLES, JA_SETTINGS } from "./schema-ja";
import { KO_GROUP_TITLES, KO_SETTINGS } from "./schema-ko";
import { DE_SCHEMA_OPTION_TEXT } from "./schema-option-de";
import { ES_SCHEMA_OPTION_TEXT } from "./schema-option-es";
import { FR_SCHEMA_OPTION_TEXT } from "./schema-option-fr";
import { JA_SCHEMA_OPTION_TEXT } from "./schema-option-ja";
import { KO_SCHEMA_OPTION_TEXT } from "./schema-option-ko";
import { RU_SCHEMA_OPTION_TEXT } from "./schema-option-ru";
import { VI_SCHEMA_OPTION_TEXT } from "./schema-option-vi";
import { ZH_SCHEMA_OPTION_TEXT } from "./schema-option-zh";
import { RU_GROUP_TITLES, RU_SETTINGS } from "./schema-ru";
import { VI_GROUP_TITLES, VI_SETTINGS } from "./schema-vi";
import { ZH_GROUP_TITLES, ZH_SETTINGS } from "./schema-zh";

const ADDED_TRANSLATIONS = {
	de: { settings: DE_SETTINGS, groups: DE_GROUP_TITLES, options: DE_SCHEMA_OPTION_TEXT },
	es: { settings: ES_SETTINGS, groups: ES_GROUP_TITLES, options: ES_SCHEMA_OPTION_TEXT },
	fr: { settings: FR_SETTINGS, groups: FR_GROUP_TITLES, options: FR_SCHEMA_OPTION_TEXT },
	ja: { settings: JA_SETTINGS, groups: JA_GROUP_TITLES, options: JA_SCHEMA_OPTION_TEXT },
	ko: { settings: KO_SETTINGS, groups: KO_GROUP_TITLES, options: KO_SCHEMA_OPTION_TEXT },
};

function addedTranslation(language: Language) {
	return language === "de" || language === "es" || language === "fr" || language === "ja" || language === "ko"
		? ADDED_TRANSLATIONS[language]
		: undefined;
}

// Core exposes these advanced settings without display metadata.
const EN_ADVANCED_SETTINGS: Record<string, { label: string; description: string }> = {
	"launch.ownerNotifications": {
		label: "Service notifications to the owning session",
		description:
			"Notify this session about services it starts or adopts. When off, status and logs remain in proc://, and services started with an explicit notify pattern still send notifications.",
	},
	"mcp.allowedServers": {
		label: "Allowed MCP servers",
		description:
			"Load only configured MCP servers with these names. Leave the list empty to load all configured servers without this filter.",
	},
};

const TH_SETTINGS: Record<string, { label: string; description: string }> = {
	"launch.ownerNotifications": {
		label: "ส่งการแจ้งเตือนบริการให้เซสชันเจ้าของ",
		description:
			"แจ้งเซสชันนี้เกี่ยวกับบริการที่เริ่มหรือรับมาดูแล เมื่อปิด ยังดูสถานะและบันทึกได้ใน proc:// และบริการที่เริ่มโดยระบุรูปแบบ notify ยังส่งการแจ้งเตือน",
	},
	"mcp.allowedServers": {
		label: "เซิร์ฟเวอร์ MCP ที่อนุญาต",
		description: "โหลดเฉพาะเซิร์ฟเวอร์ MCP ที่ตั้งค่าไว้และมีชื่อตรงกับรายการนี้ เว้นรายการว่างไว้หากไม่ต้องการกรองตามชื่อ",
	},
	skillful: {
		label: "แสดงรายการทักษะในพรอมต์",
		description: "แสดงทักษะที่ใช้ได้ในพรอมต์ระบบ ปิดเพื่อประหยัดบริบท และเปลี่ยนแยกตามเซสชันได้ด้วย /skillful",
	},
	"skills.registryUrl": {
		label: "รีจิสทรีทักษะ",
		description: "รีจิสทรี Skillshare ที่คำสั่ง `omp skill` ใช้ติดตั้ง ค้นหา และเผยแพร่ทักษะ (https://host[:port])",
	},
	"skills.enabled": { label: "เปิดใช้ทักษะ", description: "เปิดหรือปิดการค้นหาและโหลดทักษะ" },
	"skills.enableSkillCommands": { label: "คำสั่งทักษะ", description: "ลงทะเบียนทักษะเป็นคำสั่ง /skill:name" },
	"skills.enableCodexUser": { label: "ทักษะผู้ใช้ Codex", description: "โหลดทักษะจาก ~/.codex/skills" },
	"skills.enableClaudeUser": { label: "ทักษะผู้ใช้ Claude", description: "โหลดทักษะจาก ~/.claude/skills" },
	"skills.enableClaudeProject": { label: "ทักษะโปรเจกต์ Claude", description: "โหลดทักษะจาก .claude/skills" },
	"skills.enablePiUser": { label: "ทักษะผู้ใช้ Pi", description: "โหลดทักษะจาก ~/.omp/agent/skills" },
	"skills.enablePiProject": { label: "ทักษะโปรเจกต์ Pi", description: "โหลดทักษะจาก .omp/skills" },
	"skills.enableAgentsUser": {
		label: "ทักษะผู้ใช้ Agent",
		description: "โหลดทักษะจาก ~/.agent/skills และ ~/.agents/skills",
	},
	"skills.enableAgentsProject": {
		label: "ทักษะโปรเจกต์ Agent",
		description: "โหลดทักษะจาก .agent/skills และ .agents/skills",
	},
	"skills.customDirectories": { label: "โฟลเดอร์ทักษะเพิ่มเติม", description: "โฟลเดอร์กำหนดเองที่จะค้นหาทักษะเพิ่มเติม" },
	"skills.ignoredSkills": { label: "ทักษะที่ไม่โหลด", description: "ไม่โหลดทักษะที่ชื่อตรงกับรูปแบบ glob เหล่านี้" },
	"skills.includeSkills": {
		label: "โหลดเฉพาะทักษะที่เลือก",
		description: "เมื่อระบุรายการ จะโหลดเฉพาะทักษะที่ชื่อตรงกับรูปแบบ glob เหล่านี้",
	},
	"autolearn.enabled": {
		label: "เรียนรู้อัตโนมัติ (ทดลอง)",
		description: "หลังเอเจนต์หยุด เสนอให้บันทึกบทเรียนในหน่วยความจำ และสร้างหรือปรับปรุงทักษะที่ระบบจัดการแยกไว้",
	},
};

export function settingTranslation(language: Language, path: string) {
	const added = addedTranslation(language);
	if (added) return added.settings[path];
	if (language === "ru") return RU_SETTINGS[path];
	if (language === "vi") return VI_SETTINGS[path];
	if (language === "zh") return ZH_SETTINGS[path];
	if (language === "th" && TH_SETTINGS[path]) return TH_SETTINGS[path];
	if (EN_ADVANCED_SETTINGS[path]) return EN_ADVANCED_SETTINGS[path];
	if (path === "speech.enabled") {
		return language === "th"
			? { label: "อ่านออกเสียง", description: "อ่านออกเสียงคำตอบของข้อความที่ส่งด้วยเสียงบนอุปกรณ์นี้" }
			: { label: "Read aloud", description: "Read replies to Voice Mode messages aloud on this device." };
	}
	if (path === "speech.voice") {
		return language === "th"
			? { label: "เสียงอ่านภาษาอังกฤษ", description: "เสียง Phonon ในเครื่องสำหรับภาษาอังกฤษเท่านั้น" }
			: { label: "English read-aloud voice", description: "Local Phonon voice for English only." };
	}
	if (path === "speech.speed") {
		return language === "th"
			? { label: "ความเร็วการอ่านภาษาอังกฤษ", description: "ความเร็วของเสียง Phonon: 1 = ปกติ ช่วง 0.8–1.3" }
			: { label: "English read-aloud speed", description: "Phonon playback speed: 1 = normal (0.8–1.3)." };
	}
	if (path === "stt.language") {
		return language === "th"
			? { label: "ภาษาการถอดเสียง", description: "ใช้ vi สำหรับภาษาเวียดนาม หรือเว้นว่างให้โมเดลตรวจจับภาษาเอง" }
			: {
					label: "Dictation language",
					description:
						"Use vi for Vietnamese, or clear the input to request language detection. English-only models ignore this setting.",
				};
	}
	if (language === "th" && path === "task.judgeRouting") {
		return {
			label: "ให้ Judge เลือกเส้นทางโมเดล",
			description:
				"เมื่อเปิด ระบบจะส่งข้อความสั้น ๆ จากคำอธิบายงานของเอเจนต์ย่อยที่ไม่ได้ตรึงโมเดลไปยังบริการ Judge โดยไม่ส่งบทสนทนาหรือบริบทร่วม Judge เลือกได้เฉพาะเส้นทางโมเดลแชตที่การตั้งค่าอนุญาต โดยการเลือกที่ระบุไว้จะมีลำดับก่อน หาก Judge ใช้งานไม่ได้หรืองดเลือก ระบบจะใช้การกำหนดเส้นทางตามปกติ การตั้งค่าโปรเจกต์เปิดคุณสมบัตินี้แทนคุณไม่ได้",
		};
	}
	if (language === "th" && path === "btw.inject") {
		return {
			label: "ส่งคำถามเสริมไปยังโมเดลหลัก",
			description: "เมื่อคำตอบพร้อม จะแสดงปุ่มส่งคำถามเดิมหรือคำสั่งที่ร่างไว้ไปยังโมเดลหลัก โดยไม่ส่งอัตโนมัติ",
		};
	}
	if (path === "display.pinnedAgents") {
		return {
			label: "Subagent cards",
			description:
				"Show subagents where they started in the conversation, even after they finish. Off hides the cards; Collapsed shows brief details; Full adds progress.",
		};
	}
}

export function schemaGroupTitle(language: Language, title: string): string {
	const added = addedTranslation(language);
	if (added) return added.groups[title] ?? title;
	if (language === "th" && title === "Skills") return "ทักษะ";
	if (language === "th" && title === "Commands & Skills") return "คำสั่งและทักษะ";
	const titles =
		language === "ru"
			? RU_GROUP_TITLES
			: language === "vi"
				? VI_GROUP_TITLES
				: language === "zh"
					? ZH_GROUP_TITLES
					: undefined;
	return titles?.[title] ?? title;
}

export function schemaOptionText(language: Language, text: string): string {
	if (language === "th") {
		if (text === "Auto") return "อัตโนมัติ";
		if (text === "Adaptive") return "ปรับตามโมเดล";
		if (text === "Window less its reserve, at most 690K tokens") return "หน้าต่างบริบทหักส่วนสำรอง สูงสุด 690,000 โทเคน";
	}
	const added = addedTranslation(language);
	if (added) return added.options[text] ?? text;
	if (text === "All (messages + thinking)" && (language === "en" || language === "th"))
		return language === "th" ? "ทั้งหมด (ข้อความและผลลัพธ์เครื่องมือ)" : "All (messages + tool results)";
	const options =
		language === "ru"
			? RU_SCHEMA_OPTION_TEXT
			: language === "vi"
				? VI_SCHEMA_OPTION_TEXT
				: language === "zh"
					? ZH_SCHEMA_OPTION_TEXT
					: undefined;
	return options?.[text] ?? text;
}
