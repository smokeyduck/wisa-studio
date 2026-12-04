import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";

/** Keep the combobox target and any actually focused disclosure/login control mounted offscreen. */
export function pickerVirtualRange(range: Range, activeIndex: number, focusedIndex = -1): number[] {
	const indices = defaultRangeExtractor(range);
	for (const index of [activeIndex, focusedIndex]) {
		if (index < 0 || index >= range.count) continue;
		const next = indices.findIndex(candidate => candidate >= index);
		if (next === -1) indices.push(index);
		else if (indices[next] !== index) indices.splice(next, 0, index);
	}
	return indices;
}
