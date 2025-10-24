// PDF Canvas Component with Viewer Controls
"use client";

import React from 'react';
import { Coords } from '../types/pdf-types';

interface PDFCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  hovering: boolean;
  coords: Coords;
  scale: number;
  pageNumber: number;
  numPages: number;
  onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onPointerUp: () => void;
  onClick: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onWheel: (e: React.WheelEvent<HTMLDivElement>) => void;
  onScaleChange: (scale: number) => void;
  onPageChange: (page: number) => void;
  hasPdf: boolean;
}

export const PDFCanvas: React.FC<PDFCanvasProps> = ({
  canvasRef,
  scrollContainerRef,
  hovering,
  coords,
  scale,
  pageNumber,
  numPages,
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onClick,
  onWheel,
  onScaleChange,
  onPageChange,
  hasPdf,
}) => {
  const zoomLevels = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6];
  
  const handleZoomIn = () => {
    const currentIndex = zoomLevels.findIndex(z => z >= scale);
    const nextIndex = Math.min(currentIndex + 1, zoomLevels.length - 1);
    onScaleChange(zoomLevels[nextIndex]);
  };

  const handleZoomOut = () => {
    const currentIndex = zoomLevels.findIndex(z => z >= scale);
    const prevIndex = Math.max(currentIndex - 1, 0);
    onScaleChange(zoomLevels[prevIndex]);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-gray-100">
      {/* Viewer Controls */}
      {hasPdf && (
        <div className="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-4 shadow-sm">
          {/* Page Navigation */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
              disabled={pageNumber <= 1}
              className="p-2 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Previous Page"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={pageNumber}
                onChange={(e) => onPageChange(Number(e.target.value))}
                className="w-14 px-2 py-1 border border-gray-300 rounded text-center text-sm font-semibold"
                min={1}
                max={numPages}
              />
              <span className="text-sm text-gray-600">/ {numPages}</span>
            </div>

            <button
              onClick={() => onPageChange(Math.min(numPages, pageNumber + 1))}
              disabled={pageNumber >= numPages}
              className="p-2 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Next Page"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleZoomOut}
              disabled={scale <= 0.25}
              className="p-2 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Zoom Out"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
              </svg>
            </button>

            <select
              value={scale}
              onChange={(e) => onScaleChange(Number(e.target.value))}
              className="px-3 py-1.5 border border-gray-300 rounded text-sm font-semibold bg-white"
            >
              {zoomLevels.map(z => (
                <option key={z} value={z}>{Math.round(z * 100)}%</option>
              ))}
            </select>

            <button
              onClick={handleZoomIn}
              disabled={scale >= 6}
              className="p-2 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Zoom In"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
              </svg>
            </button>

            <button
              onClick={() => onScaleChange(1)}
              className="px-3 py-1.5 rounded hover:bg-gray-100 text-sm font-medium text-gray-700 transition-colors"
              title="Fit to Width"
            >
              Fit
            </button>
          </div>

          {/* Coordinate Display */}
          {hovering && (
            <div className="flex items-center gap-3 px-3 py-1.5 bg-gray-50 rounded border border-gray-200">
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500 font-medium">X:</span>
                <span className="text-sm font-mono font-semibold text-gray-900">{coords.xMm.toFixed(2)}</span>
                <span className="text-xs text-gray-500">mm</span>
              </div>
              <div className="w-px h-4 bg-gray-300" />
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500 font-medium">Y:</span>
                <span className="text-sm font-mono font-semibold text-gray-900">{coords.yMm.toFixed(2)}</span>
                <span className="text-xs text-gray-500">mm</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Canvas Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-w-0 overflow-auto p-8"
        onWheel={onWheel}
      >
        {!hasPdf ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <svg className="w-24 h-24 mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-lg font-medium mb-2">No PDF Loaded</p>
            <p className="text-sm">Open a PDF file to get started</p>
          </div>
        ) : (
          <div className="min-w-fit mx-auto">
            <div className="relative shadow-2xl">
              <canvas
                ref={canvasRef}
                className="cursor-crosshair select-none bg-white"
                onPointerMove={onPointerMove}
                onPointerEnter={onPointerEnter}
                onPointerLeave={onPointerLeave}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onClick={onClick}
              />

              {/* Crosshair */}
              {hovering && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    width: canvasRef.current?.style.width || undefined,
                    height: canvasRef.current?.style.height || undefined,
                  }}
                >
                  <div className="absolute top-0 bottom-0 border-l border-blue-500" style={{ left: `${coords.xCss}px` }} />
                  <div className="absolute left-0 right-0 border-t border-blue-500" style={{ top: `${coords.yCss}px` }} />
                  <div
                    className="absolute w-3 h-3 rounded-full border-2 border-blue-500 bg-white shadow-lg"
                    style={{ left: `${coords.xCss - 6}px`, top: `${coords.yCss - 6}px` }}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
