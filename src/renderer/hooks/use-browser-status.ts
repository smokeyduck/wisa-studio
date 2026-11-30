import { useEffect, useRef, useState } from "react";
import type { BrowserCommand, BrowserState } from "../../shared/browser";
import { describeError } from "../lib/errors";

export function useBrowserStatus(enabled = true) {
	const browser = enabled ? window.omp?.browser : undefined;
	const revision = useRef(0);
	const inFlight = useRef(false);
	const [pending, setPending] = useState(false);
	const [state, setState] = useState<BrowserState | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!browser) return;
		const snapshot = revision.current;
		const unsubscribe = browser.onChanged(next => {
			revision.current++;
			setState(next);
			setError(null);
		});
		void browser.getState().then(
			next => {
				if (revision.current === snapshot) setState(next);
			},
			failure => {
				if (revision.current === snapshot) setError(describeError(failure));
			},
		);
		return () => {
			revision.current++;
			unsubscribe();
		};
	}, [browser]);

	const command = async (action: BrowserCommand["action"]): Promise<string | null> => {
		if (!browser || inFlight.current) return null;
		inFlight.current = true;
		const snapshot = revision.current;
		setPending(true);
		setError(null);
		try {
			const next = await browser.command({ action });
			if (revision.current === snapshot) setState(next);
			return next.error;
		} catch (failure) {
			const message = describeError(failure);
			if (revision.current === snapshot) setError(message);
			return message;
		} finally {
			inFlight.current = false;
			setPending(false);
		}
	};

	return { available: Boolean(browser), state, error: error ?? state?.error, command, pending };
}
