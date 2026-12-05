import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { createInterface } from "node:readline";
import { beforeAll, describe, expect, it } from "vitest";
import { stringify } from "yaml";
import corePin from "../../sidecar-source.json";
import type { RpcCommand, RpcResponse, ThinkingLevel } from "../shared/rpc-types";

const coreRoot = process.env.WISA_CORE_ROOT ?? "";
const coreCli = path.join(coreRoot, "packages", "coding-agent", "src", "cli.ts");
const deepseek = "deepseek-ai/DeepSeek-V4.1-Flash";
const kimi = "kimi-k2.7-code";
const day = 86_400_000;
const answer = "Reply from the loopback provider.";
const reasoning = "The loopback provider is still reasoning.";
const frameDeadline = 5_000;
const readyDeadline = 20_000;
const startupBudget = (launches: number) => launches * (readyDeadline - frameDeadline);

type Body = Record<string, unknown>;
interface Request {
	method: string;
	path: string;
	authorization?: string;
	fixtureHeader?: string | string[];
	body: Body;
}

function json(response: ServerResponse, body: unknown, status = 200): void {
	response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function chat(response: ServerResponse, request: Request, thinks = false): void {
	const frames = [
		...(thinks ? [{ choices: [{ index: 0, delta: { reasoning_content: reasoning } }] }] : []),
		{ choices: [{ index: 0, delta: { role: "assistant", content: answer } }] },
		{
			choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
			usage: {
				prompt_tokens: 12,
				completion_tokens: 6,
				completion_tokens_details: { reasoning_tokens: thinks ? 3 : 0 },
			},
		},
	];
	response.writeHead(200, { "Content-Type": "text/event-stream" });
	for (const frame of frames) {
		response.write(`data: ${JSON.stringify({ id: "loopback", model: request.body.model, ...frame })}\n\n`);
	}
	response.end("data: [DONE]\n\n");
}

async function gateway(handle: (request: Request, response: ServerResponse) => void) {
	const requests: Request[] = [];
	const server = createServer(async (incoming, response) => {
		try {
			let body = "";
			incoming.setEncoding("utf8");
			for await (const chunk of incoming) body += chunk;
			const request = {
				method: incoming.method ?? "",
				path: incoming.url ?? "",
				authorization: incoming.headers.authorization,
				fixtureHeader: incoming.headers["x-discovery-fixture"],
				body: body ? JSON.parse(body) : {},
			};
			requests.push(request);
			handle(request, response);
		} catch (error) {
			response.destroy(error instanceof Error ? error : new Error(String(error)));
		}
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Expected a loopback TCP port");
	return {
		origin: `http://127.0.0.1:${address.port}`,
		requests,
		async [Symbol.asyncDispose]() {
			const closed = once(server, "close");
			server.close();
			server.closeAllConnections();
			await closed;
		},
	};
}

interface Frame {
	type: string;
	id?: string;
	status?: string;
	error?: unknown;
}

async function profile() {
	const home = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-core-discovery-"));
	const agent = path.join(home, ".wisa", "studio", "agent");
	const cwd = path.join(home, "workspace");
	const tmp = path.join(home, "tmp");
	const preload = path.join(home, "loopback.mjs");
	await Promise.all([agent, cwd, tmp].map(dir => fs.mkdir(dir, { recursive: true })));
	await fs.writeFile(
		preload,
		`
const fetchImpl = globalThis.fetch;
globalThis.fetch = (input, init) => {
	const url = new URL(input instanceof Request ? input.url : input);
	const ollamaOrigin = process.env.WISA_FIXTURE_OLLAMA_ORIGIN;
	if (ollamaOrigin && url.origin === "http://127.0.0.1:11434") {
		return Bun.file(process.env.WISA_FIXTURE_OLLAMA_READY).exists().then(ready => {
			if (!ready) throw Object.assign(new TypeError("Connection refused"), { code: "ECONNREFUSED" });
			return fetchImpl(new URL(url.pathname + url.search, ollamaOrigin), { ...init, redirect: "error" });
		});
	}
	if (url.hostname !== "127.0.0.1" || !process.env.WISA_FIXTURE_ORIGINS.split(",").includes(url.origin)) {
		return Promise.reject(new TypeError("Network is not part of this fixture: " + url.origin));
	}
	return fetchImpl(input, { ...init, redirect: "error" });
};
const now = Date.now;
Date.now = () => now() + Number(process.env.WISA_FIXTURE_CLOCK_OFFSET);
`,
	);
	return {
		writeProviders: (providers: Body) => fs.writeFile(path.join(agent, "models.yml"), stringify({ providers })),
		startOllama: () => fs.writeFile(path.join(home, "ollama-ready"), ""),
		async launch(origins: string[], offset = 0, ollamaOrigin?: string) {
			const inherited = Object.fromEntries(
				["PATH", "SystemRoot", "WINDIR", "COMSPEC", "PATHEXT", "LD_LIBRARY_PATH"].map(key => [
					key,
					process.env[key],
				]),
			);
			const args = [
				"--no-env-file",
				"--preload",
				preload,
				coreCli,
				"--mode",
				"rpc-ui",
				"--no-tools",
				"--no-auto-resume",
				"--no-judge",
				"--no-spotlight",
				"--no-prewalk",
				"--no-session",
				"--no-title",
			];
			const child = spawn("bun", args, {
				cwd,
				env: {
					...inherited,
					HOME: home,
					USERPROFILE: home,
					APPDATA: path.join(home, "appData"),
					LOCALAPPDATA: path.join(home, "localAppData"),
					XDG_CACHE_HOME: path.join(home, "cache"),
					XDG_CONFIG_HOME: path.join(home, "config"),
					XDG_DATA_HOME: path.join(home, "data"),
					XDG_STATE_HOME: path.join(home, "state"),
					TMPDIR: tmp,
					TMP: tmp,
					TEMP: tmp,
					PI_CONFIG_DIR: ".wisa/studio",
					PI_PROJECT_CONFIG_DIR: ".wisa",
					PI_CODING_AGENT_DIR: agent,
					PI_NATIVES_DIR: path.join(home, "natives"),
					PI_CONFIG_SOURCES: "native",
					PI_NOTIFICATIONS: "off",
					PI_DEBUG_STARTUP: "1",
					WISA_STUDIO_DEFAULTS: "1",
					WISA_FIXTURE_ORIGINS: origins.join(","),
					WISA_FIXTURE_CLOCK_OFFSET: String(offset),
					WISA_FIXTURE_OLLAMA_ORIGIN: ollamaOrigin,
					WISA_FIXTURE_OLLAMA_READY: path.join(home, "ollama-ready"),
				},
			});
			const reader = createInterface({ input: child.stdout });
			let stderr = "";
			let sequence = 0;
			let exit: string | undefined;
			const pending = new Map<string, (value: Frame | Error) => void>();
			child.stderr.setEncoding("utf8").on("data", (text: string) => {
				stderr = (stderr + text).slice(-4000);
			});
			const failed = (message: string) => {
				exit = message;
				for (const resolve of pending.values()) resolve(new Error(`${message}\n${stderr}`));
			};
			const closed = once(child, "close");
			child.on("close", (code, signal) => failed(`Core exited (${code ?? signal})`));
			// Handle early spawn errors on the RPC path; cleanup still waits for close.
			void closed.catch(() => {});
			child.on("error", error => failed(error.message));
			child.stdin.on("error", error => failed(error.message));
			reader.on("line", line => {
				if (!line.startsWith("{")) return;
				const frame = JSON.parse(line) as Frame;
				pending.get(`${frame.type}:${frame.id ?? ""}`)?.(frame);
			});
			function receive(type: string, id = ""): Promise<Frame | Error> {
				if (exit) return Promise.resolve(new Error(`${exit}\n${stderr}`));
				const key = `${type}:${id}`;
				const { promise, resolve } = Promise.withResolvers<Frame | Error>();
				// Wait for the real frame; the deadline only bounds failure.
				const deadline = AbortSignal.timeout(type === "ready" ? readyDeadline : frameDeadline);
				const timeout = () => finish(new Error(`Core timed out waiting for ${key}\n${stderr}`));
				function finish(value: Frame | Error) {
					deadline.removeEventListener("abort", timeout);
					pending.delete(key);
					resolve(value);
				}
				pending.set(key, finish);
				deadline.addEventListener("abort", timeout, { once: true });
				return promise;
			}
			function checked<T>(value: T | Error): T {
				if (value instanceof Error) throw value;
				return value;
			}
			async function command(command: RpcCommand) {
				const id = command.id ?? `discovery-${++sequence}`;
				const received = receive("response", id);
				child.stdin.write(`${JSON.stringify({ ...command, id })}\n`);
				const reply = checked(await received) as RpcResponse;
				if (!reply.success) throw new Error(`${reply.command}: ${reply.error}`);
				return reply.data;
			}
			async function close() {
				child.stdin.end();
				const deadline = AbortSignal.timeout(1000);
				const kill = () => child.kill("SIGKILL");
				deadline.addEventListener("abort", kill, { once: true });
				try {
					await closed;
				} finally {
					deadline.removeEventListener("abort", kill);
				}
			}
			try {
				checked(await receive("ready"));
				await command({ type: "negotiate_protocol", protocolVersion: 2 });
			} catch (error) {
				await close();
				throw error;
			}
			return {
				command,
				select: (provider: string, modelId: string) => command({ type: "set_model", provider, modelId }),
				async turn(level: ThinkingLevel) {
					await command({ type: "set_thinking_level", level });
					const id = `prompt-${++sequence}`;
					const completion = receive("prompt_result", id);
					await command({ type: "prompt", message: `Run the gateway contract turn ${id}.`, id });
					const result = checked(await completion);
					expect(result.error, JSON.stringify(result)).toBeUndefined();
					expect(result.status).toBe("completed");
					const history = (await command({ type: "get_messages" })) as {
						messages: { role: string; content: unknown }[];
					};
					return history.messages.findLast(item => item.role === "assistant")?.content;
				},
				[Symbol.asyncDispose]: close,
			};
		},
		[Symbol.asyncDispose]: () => fs.rm(home, { recursive: true, force: true, maxRetries: 2 }),
	};
}

function provider(baseUrl: string, extra: Body = {}) {
	return { baseUrl, api: "openai-completions", apiKey: "contract-key", ...extra };
}

function inferRequests(requests: Request[]): Request[] {
	return requests.filter(request => request.method === "POST" && request.path.endsWith("/chat/completions"));
}

function payloads(requests: Request[]): Body[] {
	return inferRequests(requests).map(request => request.body);
}

function offEncoding(body: Body): string {
	const kwargs = body.chat_template_kwargs as Body | undefined;
	if (kwargs?.thinking === false && kwargs.enable_thinking === false) return "template";
	if (body.enable_thinking === false) return "toggle";
	if ((body.reasoning as Body | undefined)?.enabled === false) return "nested";
	if (body.reasoning_effort === "none" || body.reasoning_effort === "low") return body.reasoning_effort;
	return "omitted";
}

function isProbe(body: Body): boolean {
	const messages = body.messages;
	return Array.isArray(messages) && messages.length === 1 && messages[0]?.role === "user";
}

function expectReply(content: unknown, thinks: boolean): void {
	expect(content).toEqual(expect.arrayContaining([{ type: "text", text: answer }]));
	const thought = expect.arrayContaining([expect.objectContaining({ type: "thinking" })]);
	if (!thinks) {
		expect(content).not.toEqual(thought);
		return;
	}
	expect(content).toEqual(
		expect.arrayContaining([expect.objectContaining({ type: "thinking", thinking: reasoning })]),
	);
}

describe.skipIf(!coreRoot && !process.env.WISA_RELEASE_CORE_SHA)("pinned Core gateway discovery via rpc-ui", () => {
	beforeAll(() => {
		if (!path.isAbsolute(coreRoot)) throw new Error("WISA_CORE_ROOT must be absolute");
		const head = execFileSync("git", ["-C", coreRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
		expect(head, "This contract must run against the pinned Core source checkout").toBe(
			process.env.WISA_RELEASE_CORE_SHA ?? corePin.commit,
		);
	});

	it(
		"rediscovers a newly started optional local model on a forced catalog read",
		async () => {
			const id = "just-started:latest";
			await using server = await gateway((request, response) => {
				if (request.path === "/api/tags") return json(response, { models: [{ name: id }] });
				json(response, {}, 404);
			});
			await using fixture = await profile();
			await using rpc = await fixture.launch([server.origin], 0, server.origin);
			const read = () => rpc.command({ type: "get_available_models" });
			const unavailable = expect.objectContaining({ provider: "ollama", optional: true, status: "unavailable" });
			await expect.poll(read).toMatchObject({
				refreshPending: false,
				discoveryStates: expect.arrayContaining([unavailable]),
			});
			await fixture.startOllama();
			expect(await read()).toMatchObject({ discoveryStates: expect.arrayContaining([unavailable]) });
			expect(server.requests).toEqual([]);
			expect(await rpc.command({ type: "get_available_models", forceRefresh: true })).toMatchObject({
				models: expect.arrayContaining([expect.objectContaining({ provider: "ollama", id })]),
			});
			expect(server.requests.filter(request => request.path === "/api/tags")).toHaveLength(1);
		},
		15_000 + startupBudget(1),
	);

	it(
		"keeps the gateway's effort dial for a catalog ID from an unrelated host across all discovery protocols",
		async () => {
			const types = ["openai-models-list", "proxy", "litellm"] as const;
			await using server = await gateway((request, response) => {
				if (request.path === "/litellm/model_group/info") return json(response, { data: [{ model_group: kimi }] });
				if (request.path === "/openai-models-list/v1/models" || request.path === "/proxy/v1/models") {
					return json(response, { data: [{ id: kimi }] });
				}
				if (request.path.endsWith("/chat/completions")) return chat(response, request);
				json(response, {}, 404);
			});
			await using fixture = await profile();
			await fixture.writeProviders(
				Object.fromEntries(
					types.map(type => [
						`gateway-${type}-test`,
						provider(`${server.origin}/${type}/v1`, {
							discovery: { type },
							compat: { thinkingFormat: "openai" },
						}),
					]),
				),
			);
			await using rpc = await fixture.launch([server.origin]);
			for (const type of types) {
				const name = `gateway-${type}-test`;
				const roster = await rpc.command({ type: "get_available_models", provider: name, forceRefresh: true });
				expect(roster).toMatchObject({
					models: expect.arrayContaining([expect.objectContaining({ id: kimi, reasoning: true })]),
				});
				await rpc.select(name, kimi);
				const start = server.requests.length;
				expectReply(await rpc.turn("high"), false);
				const sent = inferRequests(server.requests.slice(start));
				expect(sent.map(request => [request.path, request.body.model, request.body.reasoning_effort])).toEqual([
					[`/${type}/v1/chat/completions`, kimi, "high"],
				]);
			}
		},
		15_000 + startupBudget(1),
	);

	it(
		"keeps the selected effort on a foreign gateway and the catalog mapping on its own host",
		async () => {
			// The Abliteration route maps xhigh to max, unlike the model on a generic relay.
			const id = "abliterated-model-large-v2";
			await using server = await gateway((request, response) => {
				if (request.path.endsWith("/models")) return json(response, { data: [{ id }] });
				if (request.path.endsWith("/chat/completions")) return chat(response, request);
				json(response, {}, 404);
			});
			await using fixture = await profile();
			await fixture.writeProviders({
				"gateway-map-test": provider(`${server.origin}/unrelated/v1`, {
					discovery: { type: "openai-models-list" },
					compat: { thinkingFormat: "openai" },
				}),
				abliteration: provider(`${server.origin}/same-owner/v1`, {
					discovery: { type: "openai-models-list" },
					compat: { thinkingFormat: "openai" },
				}),
			});
			await using rpc = await fixture.launch([server.origin]);
			const cases = [
				["gateway-map-test", "unrelated", "xhigh"],
				["abliteration", "same-owner", "max"],
			] as const;
			for (const [name, route, expected] of cases) {
				await rpc.command({ type: "get_available_models", provider: name, forceRefresh: true });
				await rpc.select(name, id);
				const start = server.requests.length;
				expectReply(await rpc.turn("xhigh"), false);
				const sent = inferRequests(server.requests.slice(start));
				expect(sent.map(request => [request.path, request.body.reasoning_effort])).toEqual([
					[`/${route}/v1/chat/completions`, expected],
				]);
			}
		},
		15_000 + startupBudget(1),
	);

	it(
		"sends the selected effort for a hand-listed model without inheriting a foreign provider's opt-out",
		async () => {
			await using server = await gateway((request, response) => {
				if (request.path.endsWith("/chat/completions")) return chat(response, request);
				json(response, {}, 404);
			});
			await using fixture = await profile();
			await fixture.writeProviders({
				"handlisted-test": provider(`${server.origin}/v1`, {
					compat: { thinkingFormat: "openai" },
					models: [{ id: kimi, reasoning: true }],
				}),
			});
			await using rpc = await fixture.launch([server.origin]);
			await rpc.select("handlisted-test", kimi);
			expectReply(await rpc.turn("high"), false);
			const sent = inferRequests(server.requests);
			expect(sent.map(request => [request.path, request.body.model, request.body.reasoning_effort])).toEqual([
				["/v1/chat/completions", kimi, "high"],
			]);
		},
		15_000 + startupBudget(1),
	);

	it(
		"fingerprints endpoints with authenticated GETs, respects overrides, and expires positive and negative cache entries independently",
		async () => {
			await using positive = await gateway((request, response) => {
				if (request.method === "POST") return chat(response, request);
				const data = [
					{ id: deepseek, object: "model", created: 1, owned_by: "vllm", root: deepseek, max_model_len: 131072 },
				];
				json(response, { object: "list", data });
			});
			await using unknown = await gateway((_request, response) => json(response, { detail: "Not Found" }, 404));
			await using fixture = await profile();
			const write = (positiveSuffix = "") =>
				fixture.writeProviders({
					"gpu-box": provider(`${positive.origin}${positiveSuffix}/v1`, {
						apiKey: "alpha-credential",
						headers: { "x-discovery-fixture": "alpha-header" },
						models: [{ id: deepseek }],
					}),
					"relay-box": provider(`${unknown.origin}/v1`, {
						apiKey: "beta-credential",
						headers: { "x-discovery-fixture": "beta-header" },
						models: [{ id: deepseek }],
					}),
					"explicit-box": provider(`${unknown.origin}/typed/v1`, {
						api: undefined,
						type: "sglang",
						apiKey: "unused-credential",
						models: [{ id: deepseek }],
					}),
				});
			const refresh = async (offset: number, turn = false) => {
				await using rpc = await fixture.launch([positive.origin, unknown.origin], offset);
				expect(await rpc.command({ type: "get_available_models", forceRefresh: true })).toMatchObject({
					refreshPending: false,
				});
				expect(await rpc.select("gpu-box", deepseek)).toMatchObject({
					api: "openai-completions",
					providerType: "vllm",
				});
				expect(await rpc.select("relay-box", deepseek)).not.toHaveProperty("providerType");
				expect(await rpc.select("explicit-box", deepseek)).toMatchObject({
					api: "openai-completions",
					providerType: "sglang",
				});
				if (turn) {
					await rpc.select("gpu-box", deepseek);
					expectReply(await rpc.turn("off"), false);
				}
			};
			await write();
			await refresh(0, true);
			const initialPositive = positive.requests.filter(request => request.method === "GET");
			const initialNegative = [...unknown.requests];
			expect(initialPositive).toEqual([
				expect.objectContaining({
					path: "/v1/models",
					authorization: "Bearer alpha-credential",
					fixtureHeader: "alpha-header",
				}),
			]);
			expect(initialNegative[0]?.path).toBe("/v1/models");
			expect(initialNegative.some(request => request.path === "/live")).toBe(true);
			for (const request of initialNegative) {
				expect(request).toMatchObject({
					method: "GET",
					authorization: "Bearer beta-credential",
					fixtureHeader: "beta-header",
				});
			}
			expect(payloads(positive.requests).map(offEncoding)).toEqual(["template"]);
			positive.requests.length = 0;
			unknown.requests.length = 0;
			const hour = day / 24;
			await refresh(day - hour);
			expect(positive.requests).toEqual([]);
			expect(unknown.requests).toEqual([]);
			await refresh(day + hour);
			expect(positive.requests).toEqual([]);
			expect(unknown.requests.map(request => request.path).sort()).toEqual(
				initialNegative.map(request => request.path).sort(),
			);
			await refresh(7 * day - hour);
			expect(positive.requests).toEqual([]);
			await refresh(7 * day + hour);
			expect(positive.requests.map(request => request.path)).toEqual(["/v1/models"]);
			await write("/moved");
			await refresh(7 * day + hour);
			expect(positive.requests.map(request => request.path)).toEqual(["/v1/models", "/moved/v1/models"]);
		},
		25_000 + startupBudget(6),
	);

	it(
		"learns both thinking directions for an untyped hosted model and uses cached controls on the wire",
		async () => {
			const otherModel = "deepseek-ai/DeepSeek-V4-Pro";
			const serveThinking = (disableMode: string) =>
				gateway((request, response) => {
					if (!request.path.endsWith("/chat/completions")) return json(response, { detail: "Not Found" }, 404);
					const body = request.body;
					const effort =
						body.reasoning_effort ?? (body.chat_template_kwargs as Body | undefined)?.reasoning_effort;
					if (effort === "medium" || effort === "max") {
						return json(
							response,
							{
								error: {
									type: "invalid_request_error",
									message: "reasoning effort not supported; allowed levels: low, high",
								},
							},
							400,
						);
					}
					chat(response, request, offEncoding(body) !== disableMode);
				});
			await using hosted = await serveThinking("template");
			await using another = await serveThinking("none");
			const origins = [hosted.origin, another.origin];
			await using fixture = await profile();
			const write = (origin: string) =>
				fixture.writeProviders({
					"contract-host": provider(`${origin}/v1`, { models: [{ id: deepseek }, { id: otherModel }] }),
					"contract-explicit": provider(`${hosted.origin}/explicit/v1`, {
						type: "sglang",
						models: [{ id: deepseek }],
					}),
					"contract-compat": provider(`${another.origin}/compat/v1`, {
						compat: { reasoningDisableMode: "none-effort" },
						models: [{ id: deepseek }],
					}),
				});
			await write(hosted.origin);
			{
				await using rpc = await fixture.launch(origins);
				expect(await rpc.select("contract-host", deepseek)).not.toHaveProperty("providerType");
				expectReply(await rpc.turn("off"), false);
				const off = payloads(hosted.requests);
				expect(off.slice(0, -1).every(isProbe)).toBe(true);
				expect(off.slice(0, -1).map(offEncoding).sort()).toEqual(["low", "nested", "none", "template", "toggle"]);
				expect(off.slice(0, -1).every(body => body.model === deepseek)).toBe(true);
				expect(offEncoding(off.at(-1) ?? {})).toBe("template");
				expect(off.at(-1)?.reasoning_effort).toBeUndefined();
				const start = hosted.requests.length;
				expectReply(await rpc.turn("max"), true);
				const enabled = payloads(hosted.requests.slice(start));
				expect(new Set(enabled.slice(0, -1).map(body => body.reasoning_effort))).toEqual(
					new Set([undefined, "low", "high", "max"]),
				);
				expect(enabled.slice(0, -1).every(isProbe)).toBe(true);
				expect(enabled.at(-1)).toMatchObject({
					chat_template_kwargs: { thinking: true, enable_thinking: true, reasoning_effort: "high" },
				});
				const repeat = hosted.requests.length;
				expectReply(await rpc.turn("off"), false);
				expect(payloads(hosted.requests.slice(repeat)).map(offEncoding)).toEqual(["template"]);
				const configured = [
					["contract-explicit", hosted, "template"],
					["contract-compat", another, "none"],
				] as const;
				for (const [name, server, mode] of configured) {
					await rpc.select(name, deepseek);
					const skip = server.requests.length;
					expectReply(await rpc.turn("off"), false);
					expect(payloads(server.requests.slice(skip)).map(offEncoding)).toEqual([mode]);
				}
			}
			{
				const start = hosted.requests.length;
				await using rpc = await fixture.launch(origins, 29 * day);
				await rpc.select("contract-host", deepseek);
				expectReply(await rpc.turn("off"), false);
				expectReply(await rpc.turn("max"), true);
				const cached = payloads(hosted.requests.slice(start));
				expect(cached.map(offEncoding)).toEqual(["template", "omitted"]);
				expect(cached[1]).toMatchObject({ chat_template_kwargs: { reasoning_effort: "high" } });
				const nextModel = hosted.requests.length;
				await rpc.select("contract-host", otherModel);
				expectReply(await rpc.turn("off"), false);
				expect(payloads(hosted.requests.slice(nextModel)).filter(isProbe)).toHaveLength(5);
			}
			{
				const start = hosted.requests.length;
				await using rpc = await fixture.launch(origins, 31 * day);
				await rpc.select("contract-host", deepseek);
				expectReply(await rpc.turn("off"), false);
				const expired = payloads(hosted.requests.slice(start));
				expect(expired.filter(isProbe)).toHaveLength(5);
				expect(offEncoding(expired.at(-1) ?? {})).toBe("template");
				const startEnable = hosted.requests.length;
				expectReply(await rpc.turn("max"), true);
				const expiredEnable = payloads(hosted.requests.slice(startEnable));
				expect(expiredEnable.slice(0, -1).every(isProbe)).toBe(true);
				expect(new Set(expiredEnable.slice(0, -1).map(body => body.reasoning_effort))).toEqual(
					new Set([undefined, "low", "high", "max"]),
				);
			}
			await write(another.origin);
			const start = another.requests.length;
			await using rpc = await fixture.launch(origins);
			await rpc.select("contract-host", deepseek);
			expectReply(await rpc.turn("off"), false);
			const changed = payloads(another.requests.slice(start));
			expect(changed.filter(isProbe).map(offEncoding)).toContain("template");
			expect(offEncoding(changed.at(-1) ?? {})).toBe("none");
		},
		25_000 + startupBudget(5),
	);
});
