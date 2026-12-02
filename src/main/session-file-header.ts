import { open } from "node:fs/promises";

export async function readSessionHeaderId(sessionFile: string): Promise<string | null> {
	const handle = await open(sessionFile, "r");
	try {
		const buffer = Buffer.allocUnsafe(64 * 1024);
		const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
		const bytes = buffer.subarray(0, bytesRead);
		const newline = bytes.indexOf(10);
		const header: { type?: unknown; id?: unknown } | null = JSON.parse(
			bytes.toString("utf8", 0, newline < 0 ? bytesRead : newline),
		);
		return header?.type === "session" && typeof header.id === "string" ? header.id : null;
	} finally {
		await handle.close();
	}
}
