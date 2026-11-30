import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useT } from "../../lib/i18n";
import { Button } from "./Button";

const PAGE_SIZE = 50;
const PAGE_KEY = "omp.catalogPage.";
const PAGE_CHANGED = "omp:catalog-page-changed";

function readPage(key: string): number {
	try {
		const page = Number(localStorage.getItem(PAGE_KEY + key));
		return Number.isSafeInteger(page) && page > 0 ? page : 1;
	} catch {
		return 1;
	}
}

function subscribeToPages(update: () => void): () => void {
	window.addEventListener(PAGE_CHANGED, update);
	window.addEventListener("storage", update);
	return () => {
		window.removeEventListener(PAGE_CHANGED, update);
		window.removeEventListener("storage", update);
	};
}

export function useCatalogPagination(key: string, count: number, filtered = false) {
	const [filterPage, setFilterPage] = useState({ key, page: 1 });
	const [fallback, setFallback] = useState<{ key: string; page: number }>();
	const savedPage = useSyncExternalStore(subscribeToPages, () => readPage(key));
	const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
	const temporaryPage = filterPage.key === key ? filterPage.page : 1;
	const browsingPage = fallback?.key === key ? fallback.page : savedPage;
	const page = Math.min(filtered ? temporaryPage : browsingPage, pageCount);
	const start = (page - 1) * PAGE_SIZE;
	return {
		page,
		pageCount,
		start,
		end: Math.min(start + PAGE_SIZE, count),
		setPage: (next: number) => {
			if (!Number.isSafeInteger(next)) return;
			const page = Math.min(Math.max(next, 1), pageCount);
			if (filtered) {
				setFilterPage({ key, page });
				return;
			}
			try {
				localStorage.setItem(PAGE_KEY + key, String(page));
			} catch {
				setFallback({ key, page });
				return;
			}
			setFallback(undefined);
			window.dispatchEvent(new Event(PAGE_CHANGED));
		},
		resetFilterPage: () =>
			setFilterPage(current => (current.key === key && current.page === 1 ? current : { key, page: 1 })),
	};
}

interface PaginationProps {
	count: number;
	page: number;
	pageCount: number;
	start: number;
	end: number;
	setPage: (page: number) => void;
}

function pageNumbers(page: number, last: number): number[] {
	const width = 7;
	const start = Math.min(Math.max(1, page - 3), Math.max(1, last - width + 1));
	const end = Math.min(last, start + width - 1);
	const pages = Array.from({ length: end - start + 1 }, (_, index) => start + index);
	if (start > 1) pages.unshift(1);
	if (end < last) pages.push(last);
	return pages;
}

export function CatalogPagination({ count, page, pageCount, start, end, setPage }: PaginationProps) {
	const t = useT();
	if (!count) return null;
	const numbers = pageNumbers(page, pageCount);
	return (
		<nav
			aria-label={t("catalog.pagination.label")}
			className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-(--omp-border-muted) px-4 py-2 text-omp-xs"
		>
			<span className="tabular-nums text-(--omp-muted)">
				{t("catalog.pagination.range", { start: start + 1, end, total: count })}
			</span>
			{pageCount > 1 && (
				<>
					<div className="flex flex-wrap items-center gap-0.5 tabular-nums">
						<Button
							aria-label={t("catalog.pagination.previous")}
							disabled={page === 1}
							onClick={() => setPage(page - 1)}
							size="sm"
							variant="ghost"
						>
							<ChevronLeft aria-hidden="true" size={14} />
						</Button>
						{numbers.map((number, index) => (
							<span className="inline-flex items-center gap-0.5" key={number}>
								{index > 0 && number - numbers[index - 1] > 1 && (
									<span aria-hidden="true" className="px-1 text-(--omp-dim)">
										…
									</span>
								)}
								<Button
									aria-current={number === page ? "page" : undefined}
									aria-label={t("catalog.pagination.page", { page: number })}
									className="min-w-7"
									onClick={() => {
										if (number !== page) setPage(number);
									}}
									size="sm"
									variant={number === page ? "secondary" : "ghost"}
								>
									{number}
								</Button>
							</span>
						))}
						<Button
							aria-label={t("catalog.pagination.next")}
							disabled={page === pageCount}
							onClick={() => setPage(page + 1)}
							size="sm"
							variant="ghost"
						>
							<ChevronRight aria-hidden="true" size={14} />
						</Button>
					</div>
					<label className="flex shrink-0 items-center gap-2 text-(--omp-muted)">
						{t("catalog.pagination.jump")}
						<input
							className="h-7 w-14 rounded-md border border-(--omp-input-border) bg-(--omp-input-bg) px-1.5 text-center tabular-nums text-(--omp-text) placeholder:text-(--omp-dim) focus:border-(--omp-input-focus-border) focus:outline-none"
							inputMode="numeric"
							onKeyDown={event => {
								if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
								event.preventDefault();
								const value = event.currentTarget.value.trim();
								if (!/^\d+$/.test(value)) return;
								setPage(Number(value));
								event.currentTarget.value = "";
							}}
							placeholder={String(page)}
							type="text"
						/>
					</label>
				</>
			)}
		</nav>
	);
}
