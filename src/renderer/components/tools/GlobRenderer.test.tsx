import { parseHTML } from "linkedom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "../../lib/i18n";
import { GlobRenderer } from "./GlobRenderer";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis, { document, window, Event, HTMLElement, Element, Node, IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;

async function render(result: unknown) {
	const container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(
			<I18nProvider>
				<GlobRenderer args={{ path: "*.missing *.absent" }} result={result} />
			</I18nProvider>,
		);
	});
	return container;
}

afterEach(async () => {
	await act(async () => root.unmount());
	document.body.replaceChildren();
});

const notice =
	"No files found matching pattern\n`path` was split into 2 entries: `*.missing`, `*.absent`; to match a space inside one name, use `?`";
const files = ["No files found matching pattern", "folder with spaces/note.txt", "file{tag}.md"];

it.each([{ content: [{ type: "text", text: notice }], details: { fileCount: 0, files: [] } }, notice])(
	"displays an empty glob's split notice without offering it as a file link",
	async result => {
		const container = await render(result);
		expect(container.textContent).toContain("`path` was split into 2 entries: `*.missing`, `*.absent`");
		expect(container.querySelector("button")).toBeNull();
	},
);

it.each([
	{
		content: [{ type: "text", text: "# folder with spaces/\nnote.txt" }],
		details: { fileCount: files.length, files },
	},
	files.join("\n"),
])("keeps spaced and braced paths as file links", async result => {
	const container = await render(result);
	expect(Array.from(container.querySelectorAll("button"), button => button.textContent)).toEqual(files);
});
