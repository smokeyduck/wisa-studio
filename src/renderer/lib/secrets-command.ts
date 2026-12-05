import { parseQueueShorthand, QUEUE_LIST_MARKER_RE } from "./queue-input";

const SECRETS_COMMAND = "/secrets";
const SECRETS_PREFIX = /^\/secrets(?=[:\s]|$)/i;
const QUEUE_COMMAND_PREFIX = /^\/queue[:\s]/i;

export function isSecretsCommand(message: string): boolean {
	return SECRETS_PREFIX.test(message.trimStart());
}

export function hasQueuedSecretsCommand(body: string): boolean {
	for (const line of body.split("\n")) {
		if (isSecretsCommand(line)) return true;
		const marker = QUEUE_LIST_MARKER_RE.exec(line);
		if (marker && isSecretsCommand(line.slice(marker[0].length))) return true;
	}
	return false;
}

/** Include old shorthand entries, even when a malformed list was sent as one message. */
export function hasSecretsCommand(message: string): boolean {
	const text = message.trimStart();
	if (isSecretsCommand(text)) return true;
	const queue = QUEUE_COMMAND_PREFIX.exec(text);
	const body = queue ? text.slice(queue[0].length) : parseQueueShorthand(text);
	return body !== undefined && hasQueuedSecretsCommand(body);
}

/** Only fixed operation names cross the prompt boundary. Never pass user arguments through. */
export function canonicalSecretsCommand(message: string): string | undefined {
	if (!isSecretsCommand(message)) return undefined;
	const args = message
		.trimStart()
		.slice(SECRETS_COMMAND.length + 1)
		.trim()
		.toLowerCase();
	switch (args) {
		case "":
		case "list":
			return "/secrets list";
		case "add":
			return "/secrets add";
		case "rm":
			return "/secrets rm";
		default:
			return undefined;
	}
}
