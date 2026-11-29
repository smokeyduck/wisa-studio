import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { Readable } from "node:stream";

export type AppPluginTransport = (input: URL, options: RequestInit & { signal: AbortSignal }) => Promise<Response>;

/** Direct sockets deliberately bypass Electron sessions, global fetch dispatchers and proxy credential/environment state. */
export const appPluginFetch: AppPluginTransport = async (input, options) => {
	if (!(input instanceof URL) || !options?.signal) throw new Error("Invalid Plugin transport request");
	const { promise, resolve, reject } = Promise.withResolvers<Response>();
	const request = (input.protocol === "https:" ? httpsRequest : httpRequest)(
		input,
		{
			method: options.method,
			headers: Object.fromEntries(new Headers(options.headers)),
			// Never share a connection pool, cookie jar, HTTP auth or proxy agent with Studio.
			agent: false,
			signal: options.signal,
			maxHeaderSize: 64 * 1024,
		},
		response => {
			const status = response.statusCode ?? 0;
			if (status < 200 || status > 599 || [301, 302, 303, 307, 308].includes(status)) {
				response.destroy();
				reject(new Error("Plugin network redirect/invalid response"));
				return;
			}
			const headers = new Headers();
			for (const [name, values] of Object.entries(response.headers)) {
				if (Array.isArray(values)) for (const value of values) headers.append(name, value);
				else if (values !== undefined) headers.set(name, values);
			}
			try {
				// Node's Web stream is runtime-compatible with the DOM Response body type.
				const stream = Readable.toWeb(response) as unknown as ReadableStream<Uint8Array>;
				const body = [204, 205, 304].includes(status) || options.method === "HEAD" ? null : stream;
				if (body === null) response.resume();
				resolve(new Response(body, { status, statusText: response.statusMessage, headers }));
			} catch (error) {
				response.destroy();
				reject(error);
			}
		},
	);
	request.on("error", reject);
	if (typeof options.body === "string") request.end(options.body);
	else request.end();
	return promise;
};
