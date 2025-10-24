// Status Bar Component - Bottom bar with keyboard shortcuts and save status context
"use client";

import React, { useMemo, useState } from "react";

type SaveState = "idle" | "saving" | "saved";

type StatusTone = "neutral" | "positive" | "warning" | "danger";

type Shortcut = {
	keys: string;
	description: string;
};

interface StatusBarProps {
	pdfFileName: string;
	hasPdf: boolean;
	hasUnsavedChanges: boolean;
	saveStatus: SaveState;
	autoSaveEnabled: boolean;
	embedPdfInProject: boolean;
}

const shortcuts: Shortcut[] = [
	{ keys: "⌘ + O", description: "Open PDF" },
	{ keys: "⌘ + L", description: "Load project" },
	{ keys: "⌘ + S", description: "Save project" },
	{ keys: "⌘ + ⇧ + S", description: "Save As" },
	{ keys: "⌘ + ,", description: "Toggle text tools" },
];

const toneClasses: Record<StatusTone, string> = {
	neutral: "border-white/10 bg-white/[0.03] text-slate-300",
	positive: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
	warning: "border-amber-400/30 bg-amber-500/15 text-amber-200",
	danger: "border-rose-400/30 bg-rose-500/15 text-rose-200",
};

const StatusBadge: React.FC<{ tone: StatusTone; label: string; icon?: React.ReactNode }> = ({ tone, label, icon }) => (
	<span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${toneClasses[tone]}`}>
		{icon}
		{label}
	</span>
);

const SaveStateBadge: React.FC<{ status: SaveState; hasUnsavedChanges: boolean }> = ({ status, hasUnsavedChanges }) => {
	if (status === "saving") {
		return (
			<StatusBadge
				tone="warning"
				label="Saving…"
				icon={
					<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
						<path
							d="M12 3v3m6 6h3m-3 0a6 6 0 11-6-6V3m0 18v-3m-6-6H3"
							strokeWidth={1.8}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				}
			/>
		);
	}

	if (hasUnsavedChanges) {
		return (
			<StatusBadge
				tone="warning"
				label="Unsaved changes"
				icon={
					<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
						<path
							d="M12 9v4m0 3h.01M5.3 19h13.4a1 1 0 00.89-1.45L12.89 5.86a1 1 0 00-1.78 0L4.41 17.55A1 1 0 005.3 19z"
							strokeWidth={1.8}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				}
			/>
		);
	}

	return (
		<StatusBadge
			tone={status === "saved" ? "positive" : "neutral"}
			label={status === "saved" ? "All changes saved" : "Ready"}
			icon={
				<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
					<path d="M5 13l4 4L19 7" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
				</svg>
			}
		/>
	);
};

const DocumentBadge: React.FC<{ hasPdf: boolean; pdfFileName: string }> = ({ hasPdf, pdfFileName }) => {
	if (!hasPdf) {
		return (
			<StatusBadge
				tone="neutral"
				label="No PDF loaded"
				icon={
					<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
						<path d="M12 6v6l4 2" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
					</svg>
				}
			/>
		);
	}

	return (
		<StatusBadge
			tone="neutral"
			label={pdfFileName}
			icon={
				<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
					<path d="M7 3h7l6 6v12H7a1 1 0 01-1-1V4a1 1 0 011-1z" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
				</svg>
			}
		/>
	);
};

const SummaryLine: React.FC<{ embedPdfInProject: boolean; autoSaveEnabled: boolean }> = ({ embedPdfInProject, autoSaveEnabled }) => {
	const items = [
		embedPdfInProject ? "PDF embedded" : "PDF referenced",
		autoSaveEnabled ? "Auto save on" : "Auto save off",
	];

	return <span className="text-xs text-slate-400">{items.join(" • ")}</span>;
};

export const StatusBar: React.FC<StatusBarProps> = ({
	pdfFileName,
	hasPdf,
	hasUnsavedChanges,
	saveStatus,
	autoSaveEnabled,
	embedPdfInProject,
}) => {
	const [showShortcuts, setShowShortcuts] = useState(false);

	const displayName = useMemo(() => {
		if (!hasPdf || !pdfFileName) {
			return "Untitled";
		}
		if (pdfFileName.length <= 32) {
			return pdfFileName;
		}
		const start = pdfFileName.slice(0, 20);
		const end = pdfFileName.slice(-9);
		return `${start}…${end}`;
	}, [hasPdf, pdfFileName]);

	return (
		<footer className="relative border-t border-white/10 bg-[#05070c] px-6 py-3 backdrop-blur">
			<div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
				<div className="flex items-center gap-3 min-w-0">
					<div className="flex items-center gap-2 min-w-0">
						<div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-blue-200">
							<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
								<path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
								<path d="M19.4 15A4 4 0 0115 19.4M4.6 15A4 4 0 019 19.4M12 5v.01" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
							</svg>
						</div>
						<div className="flex flex-col min-w-0">
							<span className="text-[11px] uppercase tracking-[0.3em] text-slate-500">Workspace</span>
							<span className="truncate text-slate-200">{displayName}</span>
						</div>
					</div>
					<SummaryLine embedPdfInProject={embedPdfInProject} autoSaveEnabled={autoSaveEnabled} />
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<DocumentBadge hasPdf={hasPdf} pdfFileName={displayName} />
					<SaveStateBadge status={saveStatus} hasUnsavedChanges={hasUnsavedChanges} />
					<button
						type="button"
						onClick={() => setShowShortcuts((prev) => !prev)}
						className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 text-[11px] font-medium text-slate-300 hover:border-blue-400/40 hover:text-blue-100"
					>
						<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
							<path d="M12 6v6m0 6h.01" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
						</svg>
						Shortcuts
					</button>
				</div>
			</div>

			{showShortcuts && (
				<div className="absolute bottom-12 right-6 w-64 rounded-2xl border border-white/10 bg-[#090d15] p-4 shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
					<div className="mb-3 flex items-center justify-between text-[11px] uppercase tracking-[0.24em] text-slate-500">
						<span>Keyboard</span>
						<button type="button" onClick={() => setShowShortcuts(false)} className="text-slate-500 hover:text-slate-200">
							✕
						</button>
					</div>
					<ul className="flex flex-col gap-2 text-xs text-slate-300">
						{shortcuts.map((item) => (
							<li key={item.keys} className="flex items-center justify-between gap-2">
								<span className="text-slate-400">{item.description}</span>
								<span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-medium text-slate-100">{item.keys}</span>
							</li>
						))}
					</ul>
				</div>
			)}
		</footer>
	);
};
