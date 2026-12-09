import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type ElectronApplication, _electron as electron } from "playwright";
import { DEFAULT_CATALOGS, OFFERED_CATALOGS_PREF } from "../src/shared/agent-pack-catalogs";
import { appProfilePaths, WISA_PROJECT_CONFIG_DIR } from "../src/shared/profile-paths";
import type { RpcActiveToolsResult } from "../src/shared/rpc-types";

const model = "resource-proof";
const tool = "find_agent_resources";
const catalog = "pottery-proof";
const skill = "ceramic-workflow";
const pack = "ceramic-audit";
const cases = [
	{ query: "Céramic audit", excludeSkills: [] },
	{ query: "ceramic audit", excludeSkills: [skill] },
	{ query: "saffron index", excludeSkills: [] },
	{ query: "ceramic audit", excludeSkills: [skill] },
	{ query: "ceramic audit", excludeSkills: [skill] },
];

test("the Agent finds an enabled skill before a matching pack and distinguishes a catalog failure from no match", async () => {
	const profile = await mkdtemp(join(await realpath(tmpdir()), "wisa-resource-search-"));
	const project = join(profile, "project");
	const { agentDir, root, userData } = appProfilePaths(profile, false);
	const manifestDir = join(profile, "catalog", ".omp-plugin");
	const replies = new Map<number, unknown>();
	let description: string | undefined;
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
			res.writeHead(404).end();
			return;
		}
		let raw = "";
		for await (const chunk of req) raw += chunk;
		const { messages, tools } = JSON.parse(raw) as {
			messages: { role: string; content: unknown }[];
			tools?: { function?: { name?: string; description?: string } }[];
		};
		const user = messages.findLastIndex(message => message.role === "user");
		const match = /Lookup case (\d+)/.exec(JSON.stringify(messages[user]?.content) ?? "");
		const index = Number(match?.[1]);
		const args = cases[index];
		const definition = tools?.find(entry => entry.function?.name === tool)?.function;
		const output = messages.slice(user + 1).find(message => message.role === "tool");
		let delta: object = { role: "assistant", content: args ? `Lookup done ${index}` : "Wisa resource proof" };
		let finish = "stop";
		if (args && output) {
			const text = Array.isArray(output.content) ? output.content[0]?.text : output.content;
			replies.set(index, text);
		} else if (args && definition) {
			description = definition.description;
			delta = {
				role: "assistant",
				tool_calls: [
					{
						index: 0,
						id: `lookup-${index}`,
						type: "function",
						function: { name: tool, arguments: JSON.stringify(args) },
					},
				],
			};
			finish = "tool_calls";
		}
		const chunk = (value: object, finishReason: string | null) => {
			const response = {
				id: `resource-${index}`,
				object: "chat.completion.chunk",
				created: 1,
				model,
				choices: [{ index: 0, delta: value, finish_reason: finishReason }],
			};
			return `data: ${JSON.stringify(response)}\n\n`;
		};
		res.writeHead(200, { "Content-Type": "text/event-stream" });
		res.end(`${chunk(delta, null)}${chunk({}, finish)}data: [DONE]\n\n`);
	});
	let app: ElectronApplication | undefined;
	try {
		await once(server.listen(0, "127.0.0.1"), "listening");
		const address = server.address();
		if (!address || typeof address === "string") throw new Error("Loopback provider did not bind a port");
		const activeDir = join(project, WISA_PROJECT_CONFIG_DIR, "skills", skill);
		const manualDir = join(project, WISA_PROJECT_CONFIG_DIR, "skills", "saffron-index");
		await Promise.all(
			[activeDir, manualDir, manifestDir, userData, agentDir].map(dir => mkdir(dir, { recursive: true })),
		);
		await Promise.all([
			writeFile(
				join(userData, "prefs.json"),
				JSON.stringify({
					language: "en",
					firstRunComplete: true,
					proxyDirect: true,
					onboarding: { tutorialCompleted: { v1: true } },
					[OFFERED_CATALOGS_PREF]: DEFAULT_CATALOGS.map(entry => entry.source),
				}),
			),
			writeFile(join(agentDir, "config.yml"), "models:\n  offline: true\n"),
			writeFile(
				join(agentDir, "models.yml"),
				`providers:\n  proof:\n    baseUrl: http://127.0.0.1:${address.port}/v1\n    api: openai-completions\n    apiKey: local-only\n    models:\n      - id: ${model}\n        contextWindow: 65536\n        maxTokens: 4096\n`,
			),
			writeFile(
				join(activeDir, "SKILL.md"),
				`---\nname: ${skill}\ndescription: Audit ceramic finishes for uniformity.\n---\nCompare the glazes.\n`,
			),
			writeFile(
				join(manualDir, "SKILL.md"),
				"---\nname: saffron-index\ndescription: Index saffron samples.\ndisable-model-invocation: true\n---\nRecord the color.\n",
			),
			writeFile(
				join(manifestDir, "marketplace.json"),
				JSON.stringify({
					name: catalog,
					owner: { name: "Local pottery fixture" },
					plugins: [{ name: pack, source: "./plugins/audit", description: "A checklist for ceramic audits." }],
				}),
			),
		]);
		const env = { ...process.env, WISA_PROFILE_ROOT: profile, PI_NO_TITLE: "1" };
		Reflect.deleteProperty(env, "ELECTRON_RUN_AS_NODE");
		Reflect.deleteProperty(env, "OMP_SIDECAR");
		Reflect.deleteProperty(env, "OMP_SIDECAR_CLI");
		app = await electron.launch({ args: [resolve("."), project], env });
		const page = await app.firstWindow();
		const waitReady = () =>
			expect
				.poll(async () => (await page.evaluate(() => window.omp.tabs.list())).find(tab => tab.active)?.status)
				.toBe("ready");
		await waitReady();
		await expect
			.poll(async () => {
				const reply = await page.evaluate(() => window.omp.rpc.getActiveTools());
				return (reply.data as RpcActiveToolsResult | undefined)?.tools.map(entry => entry.name);
			})
			.toContain(tool);
		expect(await page.evaluate(model => window.omp.rpc.setModel("proof", model), model)).toMatchObject({
			success: true,
		});
		expect(
			await page.evaluate(
				source => window.omp.rpc.marketplaceAction({ action: "add", source }),
				join(profile, "catalog"),
			),
		).toMatchObject({ success: true, data: { ok: true } });
		for (const [index] of cases.entries()) {
			if (index === 3 || index === 4) {
				// First simulate a default still awaiting setup, then an unreadable configured catalog.
				await page.evaluate(({ key, sources }) => window.omp.prefs.set(key, sources), {
					key: OFFERED_CATALOGS_PREF,
					sources: DEFAULT_CATALOGS.slice(index === 3 ? 1 : 0).map(entry => entry.source),
				});
			}
			if (index === 4) await rm(join(root, "plugins", "cache", "marketplaces", catalog, "marketplace.json"));
			const reply = await page.evaluate(
				message => window.omp.rpc.command({ type: "prompt", message }, 15_000),
				`Lookup case ${index}`,
			);
			expect(reply).toMatchObject({ success: true });
			await expect(
				page.locator(".omp-transcript-content").getByText(`Lookup done ${index}`, { exact: true }),
			).toBeVisible();
			await waitReady();
		}
		expect(description).toMatch(/Before using web search.*first search WISA/);
		const result = (index: number): unknown => {
			const text = replies.get(index);
			return typeof text === "string" ? JSON.parse(text) : text;
		};
		expect(result(0)).toEqual({
			status: "enabled-skill",
			skills: [
				{ name: skill, url: `skill://${skill}/SKILL.md`, description: "Audit ceramic finishes for uniformity." },
			],
		});
		expect(result(1)).toMatchObject({
			status: "complete",
			packs: [{ name: pack, marketplace: catalog, installed: false }],
		});
		expect(result(2)).toEqual({ status: "complete", packs: [] });
		expect(result(3)).toMatchObject({
			status: "incomplete",
			packs: [{ name: pack, marketplace: catalog, installed: false }],
		});
		expect(result(4)).toEqual({ status: "incomplete", packs: [] });
		expect(await page.evaluate(() => window.omp.rpc.command({ type: "get_plugins" }))).toMatchObject({
			success: true,
			data: { plugins: [] },
		});
	} finally {
		try {
			if (app) {
				await Promise.all([app.waitForEvent("close", { timeout: 10_000 }), app.evaluate(({ app }) => app.exit(0))]);
			}
		} finally {
			const closed = once(server, "close");
			server.close();
			server.closeAllConnections();
			await closed;
			await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		}
	}
});
