import { type CSSProperties, useMemo } from "react";
import { useT } from "../../lib/i18n";
import { floorHeight, officeWidth } from "./office-floor";
import { type OfficeTheme, SHARED_ROOMS } from "./office-theme";
import { type OfficeActor, type OfficeRoom, RoomScene } from "./RoomScene";

export const OFFICE_ROOM_LABELS = {
	coordination: "mascot.mainRoom",
	garden: "mascot.courtyard",
	review: "mascot.reviewRoom",
} as const;

export function OfficeThemePreview({ theme, expanded = false }: { theme: OfficeTheme; expanded?: boolean }) {
	const t = useT();
	const scene = useMemo<{ main: OfficeActor; rooms: OfficeRoom[] }>(
		() => ({
			main: {
				id: "lead",
				name: t("mascot.sessionAgent"),
				mascotId: "wisa",
				pose: "idle",
				statusKey: "mascot.sessionAgent",
			},
			rooms: [
				...SHARED_ROOMS.map(id => ({ id, name: t(OFFICE_ROOM_LABELS[id]), actors: [] })),
				{
					id: "team",
					name: t("mascot.themePreviewTeam"),
					actors: [
						{
							id: "team-agent",
							name: "Claude",
							mascotId: "anthropic",
							pose: "working",
							statusKey: "mascot.sessionAgent",
						},
					],
				},
			],
		}),
		[t],
	);
	const { columns } = theme.layout;

	return (
		<div
			className={expanded ? "office-theme-preview office-theme-preview-expanded" : "office-theme-preview"}
			data-testid={expanded ? "office-theme-preview-expanded" : "office-theme-preview"}
			style={
				expanded
					? ({
							"--office-preview-ratio": officeWidth(columns) / floorHeight(scene.rooms.length, columns),
						} as CSSProperties)
					: undefined
			}
		>
			<RoomScene {...scene} theme={theme} motion={false} />
		</div>
	);
}
