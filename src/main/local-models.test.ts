import { afterEach, expect, it, vi } from "vitest";
import { LocalModels } from "./local-models";

const origin = "http://127.0.0.1:16400";
const model = (id: string) => ({ provider: "wisa-local", id, baseUrl: `${origin}/v1` });
const isCurrent = () => true;
const digest = (char: string) => `sha256:${char.repeat(64)}`;
const registered = vi.hoisted(() => new Map<string, number>());

vi.mock("./local-model-runtime", () => ({
	createLocalModelRuntime: () => ({
		supported: true,
		origin,
		setupDiskBytes: 0,
		installed: () => true,
		appliedGpu: () => undefined,
		discoverGpus: async () => [],
		start: async () => origin,
		dispose() {},
	}),
}));
vi.mock("./models-config", () => ({
	listModelsProviders: () => [],
	listRegisteredLocalModelIds: () => [...registered.keys()],
	ensureLocalModelProvider: (_url: string, model: { id: string; contextWindow: number }) => {
		registered.set(model.id, model.contextWindow);
	},
}));
vi.mock("./runtime-log", () => ({ writeRuntimeLog: vi.fn() }));

let models: LocalModels | undefined;

afterEach(() => {
	models?.dispose();
	models = undefined;
	registered.clear();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function fixture() {
	const saves: boolean[] = [];
	const fastSaves: string[][] = [];
	const chat: unknown[] = [];
	const active = new Map<string, ReadableStreamDefaultController<Uint8Array>>();
	const cancelled: string[] = [];
	const installed = new Set<string>();
	let running: string[] = [];
	let rejectRemoval = false;
	const encoder = new TextEncoder();
	vi.stubGlobal("fetch", async (input: URL | string, init?: RequestInit) => {
		const url = new URL(input);
		if (url.hostname === "registry.ollama.ai") {
			return Response.json({
				config: { mediaType: "config", size: 10, digest: digest("c") },
				layers: [
					{ mediaType: "weights", size: 80, digest: digest("a") },
					{ mediaType: "metadata", size: 10, digest: digest("b") },
				],
			});
		}
		if (url.pathname === "/api/tags")
			return Response.json({ models: [...installed].map(model => ({ model, size: 100 })) });
		if (url.pathname === "/api/ps") {
			return Response.json({
				models: running.map(model => ({ model, expires_at: new Date(Date.now() + 14 * 60_000).toISOString() })),
			});
		}
		const body = JSON.parse(String(init?.body));
		if (url.pathname === "/api/delete" && init?.method === "DELETE") {
			if (rejectRemoval) return Response.json({ error: "injected failure" }, { status: 500 });
			return new Response(null, { status: installed.delete(body.model) ? 200 : 404 });
		}
		if (url.pathname === "/api/chat") {
			chat.push(body);
			return Response.json({ done: true });
		}
		if (url.pathname === "/api/show") {
			return Response.json({
				capabilities: ["completion"],
				serving_context_length: 49152,
				model_info: { "general.architecture": "fixture", "fixture.context_length": 262144 },
			});
		}
		if (url.pathname !== "/api/pull") throw new Error(`Unexpected fixture request: ${url}`);
		const id: string = body.model;
		return new Response(
			new ReadableStream({
				start(controller) {
					active.set(id, controller);
					init?.signal?.addEventListener(
						"abort",
						() => {
							if (active.delete(id)) {
								cancelled.push(id);
								controller.error(init.signal?.reason);
							}
						},
						{ once: true },
					);
				},
			}),
		);
	});
	models = new LocalModels(
		".",
		false,
		enabled => saves.push(enabled),
		() => {},
		{ ids: [], save: ids => fastSaves.push(ids) },
		{ value: "auto", save: () => {} },
	);
	return {
		models,
		saves,
		fastSaves,
		active,
		cancelled,
		chat,
		setRejectRemoval(value: boolean) {
			rejectRemoval = value;
		},
		setRunning(next: string[]) {
			running = next;
		},
		send(id: string, ...items: Record<string, unknown>[]) {
			active.get(id)!.enqueue(encoder.encode(`${items.map(item => JSON.stringify(item)).join("\n")}\n`));
		},
		finish(id: string) {
			this.send(id, { status: "success" });
			active.get(id)!.close();
			active.delete(id);
			installed.add(id);
		},
	};
}

it("bounds parallel downloads, starts more in turbo, and cancels just the selected transfer", async () => {
	const f = fixture();
	const ids = ["one:v1", "two:v1", "three:v1", "four:v1", "five:v1", "six:v1"];
	for (const id of ids) f.models.enqueue(id);
	f.models.enqueue(ids[0]);
	await vi.waitFor(() => expect([...f.active.keys()].sort()).toEqual(ids.slice(0, 2).sort()), { interval: 5 });
	f.models.cancel(ids[5]);
	f.models.setTurbo(true);
	await vi.waitFor(() => expect([...f.active.keys()].sort()).toEqual(ids.slice(0, 4).sort()), { interval: 5 });
	expect(f.saves).toEqual([true]);
	f.models.cancel(ids[0]);
	await vi.waitFor(() => expect([...f.active.keys()].sort()).toEqual(ids.slice(1, 5).sort()), { interval: 5 });
	expect(f.cancelled).toEqual([ids[0]]);
	expect(
		f.models
			.downloads()
			.jobs.filter(job => job.phase === "stopped")
			.map(job => job.id),
	).toEqual([ids[0], ids[5]]);
	f.models.setTurbo(false);
	f.models.enqueue(ids[0]);
	f.finish(ids[1]);
	f.finish(ids[2]);
	await vi.waitFor(() => expect(f.models.downloads().jobs.find(job => job.id === ids[2])?.phase).toBe("complete"), {
		interval: 5,
	});
	expect(f.models.downloads().jobs.find(job => job.id === ids[0])?.phase).toBe("queued");
	f.finish(ids[3]);
	await vi.waitFor(() => expect(f.active.has(ids[0])).toBe(true), { interval: 5 });
});

it("keeps aggregate bytes across layers and registers the runtime's actual context after verification", async () => {
	let now = 0;
	vi.spyOn(performance, "now").mockImplementation(() => now);
	const f = fixture();
	const id = "one:v1";
	f.models.enqueue(id);
	await vi.waitFor(() => expect(f.active.has(id)).toBe(true), { interval: 5 });
	const blob = (char: string, total: number, completed: number) => ({
		status: "pulling digest",
		digest: digest(char),
		total,
		completed,
	});
	const latest = () => f.models.downloads().jobs[0];
	f.send(id, blob("a", 80, 75));
	await vi.waitFor(() => expect(latest()).toMatchObject({ phase: "pulling", completed: 75, total: 100 }), {
		interval: 5,
	});
	now += 210;
	f.send(id, blob("a", 80, 80), blob("b", 10, 1), blob("a", 80, 70));
	await vi.waitFor(() => expect(latest().completed).toBe(80), { interval: 5 });
	now += 210;
	f.send(id, blob("b", 10, 3));
	await vi.waitFor(() => expect(latest().completed).toBe(83), { interval: 5 });
	f.send(id, { status: "verifying sha256 digest" });
	await vi.waitFor(() => expect(latest()).toMatchObject({ phase: "verifying", completed: 100 }), { interval: 5 });
	expect(registered.has(id)).toBe(false);
	f.finish(id);
	await vi.waitFor(() => expect(latest().phase).toBe("complete"), { interval: 5 });
	expect(registered.get(id)).toBe(49152);
	f.setRunning(["another:v1"]);
	await f.models.preloadModel(model(id), isCurrent);
	expect(f.chat).toEqual([]);
	f.setRunning([]);
	await f.models.preloadModel(model(id), isCurrent);
	expect(f.chat).toEqual([{ model: id, messages: [], stream: false }]);
});

it("preloads the selected managed model and extends cache residency only for the opted-in tag", async () => {
	const f = fixture();
	const id = "one:v1";
	const other = "one:v2";
	f.models.enqueue(id);
	await vi.waitFor(() => expect(f.active.has(id)).toBe(true), { interval: 5 });
	f.finish(id);
	await vi.waitFor(() => expect(registered.has(id)).toBe(true), { interval: 5 });
	registered.set(other, 49152);

	f.setRunning([other]);
	await f.models.setFastResponse(id, true);
	expect(f.fastSaves).toEqual([[id]]);
	expect(f.chat).toEqual([]);

	f.setRunning([]);
	await f.models.preloadModel({ ...model(other), baseUrl: "http://localhost:11434/v1" }, isCurrent);
	await f.models.preloadModel(model(other), () => false);
	expect(f.chat).toEqual([]);
	await f.models.preloadModel(model(other), isCurrent);
	await f.models.preloadModel(model(id), isCurrent);
	expect(f.chat).toEqual([
		{ model: other, messages: [], stream: false },
		{ model: id, messages: [], stream: false, keep_alive: 1800 },
	]);

	f.setRunning([id]);
	await f.models.setFastResponse(id, false);
	expect(f.chat.at(-1)).toEqual({ model: id, messages: [], stream: false, keep_alive: 900 });
	expect((await f.models.inspect()).fastResponseModelIds).toEqual([]);
	await f.models.setFastResponse(id, true);
	expect(f.chat.at(-1)).toEqual({ model: id, messages: [], stream: false, keep_alive: 1800 });
});

it("only removes the selected tag and lets it be downloaded again", async () => {
	const f = fixture();
	const id = "one:v1";
	const other = "one:v2";
	const unused = async () => false;
	for (const tag of [id, other]) f.models.enqueue(tag);
	await vi.waitFor(() => expect([...f.active.keys()]).toEqual(expect.arrayContaining([id, other])), { interval: 5 });
	f.finish(id);
	f.finish(other);
	await vi.waitFor(() => expect(f.models.downloads().jobs.map(job => job.phase)).toEqual(["complete", "complete"]), {
		interval: 5,
	});
	await f.models.setFastResponse(id, true);
	await expect(f.models.remove(id, async () => true)).resolves.toBe("inUse");
	f.setRejectRemoval(true);
	await expect(f.models.remove(id, unused)).rejects.toThrow("HTTP 500");
	expect(await f.models.inspect()).toMatchObject({
		registeredModelIds: expect.arrayContaining([id, other]),
		fastResponseModelIds: [id],
	});
	f.setRejectRemoval(false);
	await expect(f.models.remove(id, unused)).resolves.toBe("removed");
	expect(await f.models.inspect()).toMatchObject({
		installedModels: [{ id: other }],
		registeredModelIds: [other],
		fastResponseModelIds: [],
	});
	expect(f.models.downloads().jobs.map(job => job.id)).toEqual([other]);

	f.models.enqueue(id);
	await vi.waitFor(() => expect(f.active.has(id)).toBe(true), { interval: 5 });
	await expect(f.models.remove(id, unused)).resolves.toBe("downloading");
	f.finish(id);
	await vi.waitFor(() => expect(f.models.downloads().jobs.find(job => job.id === id)?.phase).toBe("complete"), {
		interval: 5,
	});
	expect((await f.models.inspect()).installedModels.map(model => model.id)).toEqual([other, id]);
});
