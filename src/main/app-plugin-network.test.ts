import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { describe, expect, it } from "vitest";
import { appPluginFetch } from "./app-plugin-network";

async function withServer(
	handler: (request: IncomingMessage, response: ServerResponse) => void,
	run: (origin: string) => Promise<void>,
): Promise<void> {
	const server = createServer(handler);
	const ready = Promise.withResolvers<void>();
	server.once("error", ready.reject);
	server.listen(0, "127.0.0.1", ready.resolve);
	await ready.promise;
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Missing test server address");
	try {
		await run(`http://127.0.0.1:${address.port}`);
	} finally {
		server.closeAllConnections();
		const closed = Promise.withResolvers<void>();
		server.close(error => (error ? closed.reject(error) : closed.resolve()));
		await closed.promise;
	}
}

describe("isolated Plugin network transport", () => {
	it("uses direct sockets despite credentialed proxy environment and never inherits cookies or auth", async () => {
		const previous = process.env.HTTP_PROXY;
		process.env.HTTP_PROXY = "http://secret:password@127.0.0.1:1";
		try {
			await withServer(
				(request, response) => {
					expect(request.headers.cookie).toBeUndefined();
					expect(request.headers.authorization).toBeUndefined();
					expect(request.headers["proxy-authorization"]).toBeUndefined();
					response.end("isolated");
				},
				async origin => {
					const result = await appPluginFetch(new URL(origin), {
						signal: AbortSignal.timeout(1000),
						method: "GET",
						credentials: "omit",
						redirect: "error",
					});
					expect(await result.text()).toBe("isolated");
				},
			);
		} finally {
			if (previous === undefined) delete process.env.HTTP_PROXY;
			else process.env.HTTP_PROXY = previous;
		}
	});
	it("rejects redirects instead of following them", async () => {
		await withServer(
			(_request, response) => {
				response.writeHead(302, { Location: "http://127.0.0.1:1/private" });
				response.end();
			},
			async origin => {
				await expect(
					appPluginFetch(new URL(origin), { signal: AbortSignal.timeout(1000), method: "GET" }),
				).rejects.toThrow("redirect");
			},
		);
	});
	it("propagates revocation while reading a response stream", async () => {
		await withServer(
			(_request, response) => {
				response.writeHead(200);
				response.write("first");
			},
			async origin => {
				const controller = new AbortController();
				const response = await appPluginFetch(new URL(origin), { signal: controller.signal, method: "GET" });
				const body = response.text();
				const rejection = expect(body).rejects.toThrow();
				controller.abort();
				await rejection;
			},
		);
	});
});
