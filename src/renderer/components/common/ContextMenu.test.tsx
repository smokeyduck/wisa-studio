/**
 * ContextMenu contract tests: items render, arrows navigate, Enter selects,
 * Escape closes, disabled items never fire. Same linkedom + react-dom harness
 * as LangSwitcher.test.tsx.
 */

import { parseHTML } from "linkedom";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContextMenu, type ContextMenuItem } from "./ContextMenu";

const { document, window, Event, HTMLElement, Node } = parseHTML("<html><body></body></html>");

const globals = globalThis as Record<string, unknown>;
globals.document = document;
globals.window = window;
globals.Event = Event;
globals.HTMLElement = HTMLElement;
globals.Node = Node;
globals.IS_REACT_ACT_ENVIRONMENT = true;
globals.requestAnimationFrame = (callback: () => void) => setTimeout(callback, 0);

interface TestElement {
	textContent: string | null;
	remove: () => void;
}

let container: TestElement;
let root: Root;

async function flush(): Promise<void> {
	await act(async () => {
		const { promise, resolve } = Promise.withResolvers<void>();
		setTimeout(resolve, 0);
		await promise;
	});
}

async function mount(element: ReactElement): Promise<void> {
	container = document.createElement("div") as unknown as TestElement;
	document.body.appendChild(container as never);
	root = createRoot(container as unknown as Element);
	await act(async () => {
		root.render(element);
	});
	await flush();
}

/** Drive the menu's own keydown and report what the handler claimed. */
async function menuKeyDown(key: string): Promise<{ prevented: boolean; stopped: boolean }> {
	const outcome = { prevented: false, stopped: false };
	const menu = document.body.querySelector('[role="menu"]') as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(menu).find(name => name.startsWith("__reactProps$"));
	const props = propsKey
		? (menu[propsKey] as
				| { onKeyDown?: (event: { key: string; preventDefault(): void; stopPropagation(): void }) => void }
				| undefined)
		: undefined;
	if (!props?.onKeyDown) throw new Error("menu onKeyDown not found");
	await act(async () =>
		props.onKeyDown?.({
			key,
			preventDefault: () => {
				outcome.prevented = true;
			},
			stopPropagation: () => {
				outcome.stopped = true;
			},
		}),
	);
	await flush();
	return outcome;
}

async function clickItem(label: string): Promise<void> {
	const button = [...document.body.querySelectorAll("button")].find(b => b.textContent?.includes(label));
	const record = button as unknown as Record<string, unknown>;
	const propsKey = Object.getOwnPropertyNames(record).find(name => name.startsWith("__reactProps$"));
	const props = propsKey
		? (record[propsKey] as { onClick?: (event: { preventDefault(): void }) => void } | undefined)
		: undefined;
	if (!props?.onClick) throw new Error(`item onClick not found: ${label}`);
	await act(async () => props.onClick?.({ preventDefault: () => {} }));
	await flush();
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root.unmount();
		});
	}
	container?.remove();
	document.body.innerHTML = "";
});

describe("ContextMenu", () => {
	it("renders all items and fires onSelect on click", async () => {
		const onA = vi.fn();
		const onB = vi.fn();
		const items: ContextMenuItem[] = [
			{ id: "a", label: "Action A", onSelect: onA },
			{ id: "b", label: "Action B", onSelect: onB },
		];
		await mount(<ContextMenu items={items} x={10} y={10} onClose={() => {}} />);

		expect(document.body.textContent).toContain("Action A");
		expect(document.body.textContent).toContain("Action B");
		await clickItem("Action B");
		expect(onB).toHaveBeenCalledTimes(1);
		expect(onA).not.toHaveBeenCalled();
	});

	it("arrows navigate, Enter selects the active item", async () => {
		const onA = vi.fn();
		const onB = vi.fn();
		await mount(
			<ContextMenu
				items={[
					{ id: "a", label: "Action A", onSelect: onA },
					{ id: "b", label: "Action B", onSelect: onB },
				]}
				x={10}
				y={10}
				onClose={() => {}}
			/>,
		);

		await menuKeyDown("ArrowDown");
		await menuKeyDown("Enter");
		expect(onB).toHaveBeenCalledTimes(1);

		// Wrap-around: ArrowUp from the last item cycles back and selects A.
		await menuKeyDown("ArrowUp");
		await menuKeyDown("Enter");
		expect(onA).toHaveBeenCalledTimes(1);
	});

	it("Escape closes without selecting, and is claimed so the dialog behind stays open", async () => {
		const onClose = vi.fn();
		const onA = vi.fn();
		await mount(
			<ContextMenu items={[{ id: "a", label: "Action A", onSelect: onA }]} x={10} y={10} onClose={onClose} />,
		);

		const outcome = await menuKeyDown("Escape");
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(onA).not.toHaveBeenCalled();
		// A settings window behind this menu listens for Escape on the same
		// document; without the claim one press closes both.
		expect(outcome.stopped).toBe(true);
	});

	it("stays open through clicks inside and closes on the next outside pointer press", async () => {
		const onClose = vi.fn();
		await mount(
			<ContextMenu items={[{ id: "a", label: "Action A", onSelect: () => {} }]} x={10} y={10} onClose={onClose} />,
		);

		const item = document.body.querySelector('[role="menu"] button');
		await act(async () => {
			item?.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
		});
		expect(onClose).not.toHaveBeenCalled();

		await act(async () => {
			document.body.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
		});
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("disabled items are skipped by navigation and never fire", async () => {
		const onA = vi.fn();
		const onB = vi.fn();
		await mount(
			<ContextMenu
				items={[
					{ id: "a", label: "Disabled A", disabled: true, disabledReason: "nope", onSelect: onA },
					{ id: "b", label: "Action B", onSelect: onB },
				]}
				x={10}
				y={10}
				onClose={() => {}}
			/>,
		);

		// Initial active index skips the disabled first item; Enter hits B.
		await menuKeyDown("Enter");
		expect(onB).toHaveBeenCalledTimes(1);
		expect(onA).not.toHaveBeenCalled();
	});

	/**
	 * A menu opened from a trigger against the bottom edge — the sidebar footer
	 * language switcher is the real one — used to be positioned at
	 * `y = trigger.bottom`, leaving no room below. It rendered below the
	 * viewport, so the user saw a dropdown that "opens" with nothing visible.
	 */
	it("keeps a menu anchored to a bottom-edge trigger fully inside the viewport", async () => {
		// linkedom has no layout, so state the box the menu would occupy and the
		// viewport it must fit into.
		const VIEWPORT_HEIGHT = 900;
		Object.assign(window, { innerWidth: 1280, innerHeight: VIEWPORT_HEIGHT });
		const originalProto = Object.getPrototypeOf(document.createElement("div")) as object;
		Object.defineProperties(originalProto, {
			offsetWidth: { configurable: true, get: () => 200 },
			offsetHeight: { configurable: true, get: () => 240 },
		});
		try {
			// Trigger sits 4px above the bottom edge; anchor passed as its top edge.
			const triggerTop = VIEWPORT_HEIGHT - 36;
			await mount(
				<ContextMenu
					items={[{ id: "a", label: "Action A", onSelect: () => {} }]}
					x={20}
					y={triggerTop - 4}
					placement="above"
					onClose={() => {}}
				/>,
			);

			const menu = document.body.querySelector('[role="menu"]') as unknown as {
				style: { top: string; left: string };
			};
			const top = Number.parseFloat(menu.style.top);
			expect(Number.isFinite(top)).toBe(true);
			// Grows upward from the trigger, and the whole box fits on screen.
			expect(top).toBeLessThan(triggerTop);
			expect(top + 240).toBeLessThanOrEqual(VIEWPORT_HEIGHT);
			expect(top).toBeGreaterThanOrEqual(0);
		} finally {
			Reflect.deleteProperty(originalProto, "offsetWidth");
			Reflect.deleteProperty(originalProto, "offsetHeight");
		}
	});

	/** A `below` menu with no room underneath must flip up rather than clip. */
	it("flips a below-menu upward when the trigger is near the bottom edge", async () => {
		const VIEWPORT_HEIGHT = 900;
		Object.assign(window, { innerWidth: 1280, innerHeight: VIEWPORT_HEIGHT });
		const originalProto = Object.getPrototypeOf(document.createElement("div")) as object;
		Object.defineProperties(originalProto, {
			offsetWidth: { configurable: true, get: () => 200 },
			offsetHeight: { configurable: true, get: () => 240 },
		});
		try {
			const y = VIEWPORT_HEIGHT - 60;
			await mount(
				<ContextMenu
					items={[{ id: "a", label: "Action A", onSelect: () => {} }]}
					x={20}
					y={y}
					onClose={() => {}}
				/>,
			);

			const menu = document.body.querySelector('[role="menu"]') as unknown as { style: { top: string } };
			const top = Number.parseFloat(menu.style.top);
			expect(Number.isFinite(top)).toBe(true);
			expect(top + 240).toBeLessThanOrEqual(VIEWPORT_HEIGHT);
			// Flipped above the anchor instead of being pinned below it.
			expect(top).toBeLessThan(y);
		} finally {
			Reflect.deleteProperty(originalProto, "offsetWidth");
			Reflect.deleteProperty(originalProto, "offsetHeight");
		}
	});

	it("keeps a tall menu below its header trigger while making the last action reachable", async () => {
		const viewportHeight = 600;
		const anchor = 50;
		Object.assign(window, { innerWidth: 800, innerHeight: viewportHeight });
		const prototype = Object.getPrototypeOf(document.createElement("div")) as object;
		Object.defineProperty(prototype, "scrollHeight", { configurable: true, get: () => 680 });
		try {
			const onLast = vi.fn();
			await mount(
				<ContextMenu
					items={[
						{ id: "files", label: "Files", onSelect: () => {} },
						{ id: "logs", label: "Logs", onSelect: onLast },
					]}
					x={750}
					y={anchor}
					onClose={() => {}}
				/>,
			);
			const menu = document.body.querySelector('[role="menu"]') as unknown as HTMLElement;
			const top = Number.parseFloat(menu.style.top);
			const maxHeight = Number.parseFloat(menu.style.maxHeight);
			expect(top).toBeGreaterThanOrEqual(anchor);
			expect(maxHeight).toBeGreaterThan(0);
			expect(top + maxHeight).toBeLessThanOrEqual(viewportHeight);
			await menuKeyDown("ArrowUp");
			await menuKeyDown("Enter");
			expect(onLast).toHaveBeenCalledTimes(1);
		} finally {
			Reflect.deleteProperty(prototype, "scrollHeight");
			Reflect.deleteProperty(window, "innerWidth");
			Reflect.deleteProperty(window, "innerHeight");
		}
	});
});
