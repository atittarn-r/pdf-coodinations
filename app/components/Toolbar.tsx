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
  saveStatus: 'idle' | 'saving' | 'saved';
  onClearCache: () => void;
  onClosePDF: () => void;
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
  saveStatus,
  onClearCache,
  onClosePDF,
}) => {
  return (
    <div className="h-14 bg-gradient-to-b from-gray-800 to-gray-900 border-b border-gray-700 flex items-center px-4 gap-2 shadow-lg">
      {/* App Title */}
      <div className="flex items-center gap-2 mr-4">
        <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <span className="text-white font-semibold text-sm">PDF Coordinate Editor</span>
      </div>

      {/* File Menu */}
      <div className="flex items-center gap-1">
        <label className="px-3 py-1.5 rounded hover:bg-gray-700 text-gray-200 text-sm cursor-pointer transition-colors flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          Open PDF
          <input type="file" accept="application/pdf" onChange={onUploadPDF} className="hidden" />
        </label>

        <label className="px-3 py-1.5 rounded hover:bg-gray-700 text-gray-200 text-sm cursor-pointer transition-colors flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Load Project
          <input type="file" accept="application/json" onChange={onLoadJSON} className="hidden" />
        </label>

        {hasPdf && (
          <>
            <div className="w-px h-6 bg-gray-600 mx-1" />
            
            <button
              type="button"
              className="px-3 py-1.5 rounded hover:bg-gray-700 text-gray-200 text-sm transition-colors flex items-center gap-2"
              onClick={() => onSaveJSON()}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              Save
            </button>

            <button
              type="button"
              className="px-3 py-1.5 rounded hover:bg-gray-700 text-gray-200 text-sm transition-colors flex items-center gap-2"
              onClick={() => onSaveAsJSON()}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Save As
            </button>

            <button
              type="button"
              className={`px-3 py-1.5 rounded text-sm transition-colors flex items-center gap-2 ${embedPdfInProject ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-gray-700 text-gray-200 hover:bg-gray-600'}`}
              onClick={() => onToggleEmbedPdf()}
            >
              <span className={`w-2 h-2 rounded-full ${embedPdfInProject ? 'bg-emerald-200' : 'bg-gray-400'}`}></span>
              Embed PDF
            </button>

            <button
              type="button"
              className={`px-3 py-1.5 rounded text-sm transition-colors flex items-center gap-2 ${autoSaveEnabled ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-gray-700 text-gray-200 hover:bg-gray-600'}`}
              onClick={() => onToggleAutoSave()}
            >
              <span className={`w-2 h-2 rounded-full ${autoSaveEnabled ? 'bg-emerald-300' : 'bg-gray-400'}`}></span>
              Auto Save
            </button>

            <button
              type="button"
              className="px-3 py-1.5 rounded hover:bg-gray-700 text-gray-200 text-sm transition-colors flex items-center gap-2"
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
              className="px-3 py-1.5 rounded hover:bg-red-700 bg-red-600 text-white text-sm transition-colors flex items-center gap-2"
              onClick={() => onClosePDF()}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              Close
            </button>
          </>
        )}
      </div>

      {/* File Info */}
      {hasPdf && pdfFileName && (
        <div className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded bg-gray-700/50 text-gray-200 text-sm">
          <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="font-medium truncate max-w-xs">{pdfFileName}</span>
          {hasUnsavedChanges && (
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" title="Unsaved changes" />
          )}
          {saveStatus !== 'idle' && (
            <span className="text-xs text-gray-300">{saveStatus === 'saving' ? 'Saving…' : 'Saved'}</span>
          )}
          <span className={`text-xs ${embedPdfInProject ? 'text-emerald-300' : 'text-gray-400'}`}>
            {embedPdfInProject ? 'PDF Embedded' : 'PDF External'}
          </span>
          {autoSaveEnabled && (
            <span className="text-xs text-emerald-300">Auto Save On</span>
          )}
        </div>
      )}
    </div>
  );
};
