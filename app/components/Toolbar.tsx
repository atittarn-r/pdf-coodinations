// Top Toolbar Component
"use client";

import React from 'react';

interface ToolbarProps {
  pdfFileName: string;
  hasUnsavedChanges: boolean;
  hasPdf: boolean;
  onUploadPDF: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadJSON: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveJSON: () => void;
  onSaveAsJSON: () => void;
  embedPdfInProject: boolean;
  onToggleEmbedPdf: () => void;
  autoSaveEnabled: boolean;
  onToggleAutoSave: () => void;
  onClearCache: () => void;
  onClosePDF: () => void;
  showTextTools: boolean;
  onToggleTextTools: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  pdfFileName,
  hasUnsavedChanges,
  hasPdf,
  onUploadPDF,
  onLoadJSON,
  onSaveJSON,
  onSaveAsJSON,
  embedPdfInProject,
  onToggleEmbedPdf,
  autoSaveEnabled,
  onToggleAutoSave,
  onClearCache,
  onClosePDF,
  showTextTools,
  onToggleTextTools,
}) => {
  const actionButton =
    "inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 hover:border-blue-400/50 hover:bg-blue-500/10 transition-all backdrop-blur-sm";

  const primaryButton = `${actionButton} bg-blue-500 text-white border-blue-400 hover:bg-blue-400/90`;

  const subtleButton = `${actionButton} text-slate-300`;

  const toggleButton = (active: boolean) =>
    `${actionButton} ${active ? 'bg-blue-500/20 border-blue-400 text-blue-100 shadow-[0_0_0_1px_rgba(59,130,246,0.45)]' : 'text-slate-400 hover:text-slate-200'}`;

  return (
    <header className="bg-[#080b13] border-b border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.35)]">
      <div className="px-6 py-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 rounded-2xl border border-blue-400/40 bg-blue-500/15 text-blue-200 flex items-center justify-center shadow-inner">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] uppercase tracking-[0.32em] text-blue-200/80 font-semibold">PDF Coordinate Studio</span>
              <div className="flex items-center gap-2 text-sm text-slate-300 min-w-0">
                {hasPdf && pdfFileName ? (
                  <>
                    <span className="truncate max-w-[240px] text-slate-200">{pdfFileName}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${hasUnsavedChanges ? 'bg-amber-500/15 text-amber-200 border border-amber-400/30' : 'bg-emerald-500/10 text-emerald-200 border border-emerald-400/30'}`}>
                      {hasUnsavedChanges ? 'Unsaved' : 'Synced'}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-500">Open a PDF to get started</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <label className={`${subtleButton} cursor-pointer`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              Open PDF
              <input type="file" accept="application/pdf" onChange={onUploadPDF} className="hidden" />
            </label>

            <label className={`${subtleButton} cursor-pointer`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Load Project
              <input type="file" accept="application/json" onChange={onLoadJSON} className="hidden" />
            </label>
          </div>
        </div>

        {hasPdf && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                className={primaryButton}
                onClick={() => onSaveJSON()}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                Save
              </button>

              <button
                type="button"
                className={actionButton}
                onClick={() => onSaveAsJSON()}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Save As
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                className={toggleButton(embedPdfInProject)}
                onClick={() => onToggleEmbedPdf()}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${embedPdfInProject ? 'bg-emerald-300' : 'bg-slate-500'}`} />
                Embed PDF
              </button>

              <button
                type="button"
                className={toggleButton(autoSaveEnabled)}
                onClick={() => onToggleAutoSave()}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${autoSaveEnabled ? 'bg-emerald-300' : 'bg-slate-500'}`} />
                Auto Save
              </button>

              <button
                type="button"
                className={toggleButton(showTextTools)}
                onClick={() => onToggleTextTools()}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Text Tools
              </button>

              <button
                type="button"
                className={subtleButton}
                onClick={() => onClearCache()}
                title="Clear browser cache"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Clear Cache
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 hover:bg-red-500/20 transition-all backdrop-blur-sm"
                onClick={() => onClosePDF()}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
