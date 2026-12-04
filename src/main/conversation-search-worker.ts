import { parentPort, workerData } from "node:worker_threads";
import { openConversationIndex } from "./conversation-index";
import type {
	ConversationSearchReply,
	ConversationSearchRequest,
	ConversationSearchWorkerData,
} from "./conversation-search";

const port = parentPort;
if (!port) throw new Error("Conversation search requires a worker message port");
const { dbPath, sessionsDir } = workerData as ConversationSearchWorkerData;
const send = (message: ConversationSearchReply) => port.postMessage(message);
const index = openConversationIndex(dbPath, sessionsDir, error => send({ type: "diagnostic", error: String(error) }));
port.on("message", async ({ id, query, cwd }: ConversationSearchRequest) => {
	if (!index) {
		send({ type: "unavailable", id });
		return;
	}
	try {
		send({ type: "result", id, response: await index.searchFresh(query, { cwd }) });
	} catch (error) {
		send({ type: "error", id, error: error instanceof Error ? error.message : String(error) });
	}
});
