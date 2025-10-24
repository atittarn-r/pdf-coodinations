// Properties Panel Component - Right Panel for managing text points
"use client";

import React, { useEffect, useMemo, useRef } from 'react';
import { Point } from '../types/pdf-types';
import { clamp } from '../utils/pdf-utils';

interface PropertiesPanelProps {
  points: Point[];
  selectedPoint: string | null;
  draggedItem: string | null;
  dragOverItem: string | null;
  editingPositions: { [key: string]: { x: string; y: string } };
  onPointSelect: (id: string) => void;
  onPointRemove: (id: string) => void;
  onPointTextChange: (id: string, text: string) => void;
  onPointFontSizeChange: (id: string, size: number) => void;
  onPointAlignChange: (id: string, align: 'left' | 'center' | 'right') => void;
  onPointWeightChange: (id: string, weight: 'normal' | 'bold') => void;
  onPointLabelChange: (id: string, label: string) => void;
  onPointPositionChange: (id: string, xMm: number, yMm: number) => void;
  onEditingPositionChange: (id: string, x: string, y: string) => void;
  onClearEditingPosition: (id: string) => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDragEnd: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent, id: string) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, id: string) => void;
  onSortBy: (criteria: 'order' | 'page' | 'x' | 'y') => void;
  onResetPoints: () => void;
  onExportCSV: () => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  points,
  selectedPoint,
  draggedItem,
  dragOverItem,
  editingPositions,
  onPointSelect,
  onPointRemove,
  onPointTextChange,
  onPointFontSizeChange,
  onPointAlignChange,
  onPointWeightChange,
  onPointLabelChange,
  onPointPositionChange,
  onEditingPositionChange,
  onClearEditingPosition,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onSortBy,
  onResetPoints,
  onExportCSV,
}) => {
  const listContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pointRefsSignature = useMemo(
    () => points.map((p) => p.id).join('|'),
    [points]
  );

  useEffect(() => {
    if (!selectedPoint) return;
    const container = listContainerRef.current;
    const item = itemRefs.current[selectedPoint];
    if (!container || !item) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const currentScrollTop = container.scrollTop;
    const offsetWithinContainer = itemRect.top - containerRect.top;
    const targetScrollTop =
      currentScrollTop +
      offsetWithinContainer -
      (container.clientHeight - itemRect.height) / 2;

    const boundedScrollTop = Math.max(
      0,
      Math.min(targetScrollTop, container.scrollHeight - container.clientHeight)
    );

    container.scrollTo({
      top: boundedScrollTop,
      behavior: 'smooth',
    });
  }, [selectedPoint, pointRefsSignature]);

  return (
    <div className="w-96 bg-white border-l border-gray-200 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            Text Points
            <span className="ml-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">
              {points.length}
            </span>
          </h3>
        </div>

        {/* Sort and Actions */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-1">
            <span className="text-xs text-gray-600 font-medium">Sort:</span>
            <button
              onClick={() => onSortBy('page')}
              className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100 transition-colors"
              title="Sort by Page"
            >
              Page
            </button>
            <button
              onClick={() => onSortBy('x')}
              className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100 transition-colors"
              title="Sort by X"
            >
              X
            </button>
            <button
              onClick={() => onSortBy('y')}
              className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100 transition-colors"
              title="Sort by Y"
            >
              Y
            </button>
          </div>
          <button
            onClick={onResetPoints}
            disabled={points.length === 0}
            className="px-3 py-1 text-xs rounded bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors"
          >
            Reset All
          </button>
        </div>
      </div>

      {/* Points List */}
      <div ref={listContainerRef} className="flex-1 overflow-y-auto p-3">
        {points.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 py-12">
            <svg className="w-16 h-16 mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
            <p className="text-sm font-medium">No text points yet</p>
            <p className="text-xs mt-1">Click on PDF to add text</p>
          </div>
        ) : (
          <div className="space-y-2">
            {points.map((point, index) => (
              <div
                key={point.id}
                ref={(el) => {
                  if (el) {
                    itemRefs.current[point.id] = el;
                  } else {
                    delete itemRefs.current[point.id];
                  }
                }}
                className={`rounded-lg border-2 p-3 cursor-move transition-all ${
                  draggedItem === point.id ? 'opacity-50 scale-95' : ''
                } ${
                  dragOverItem === point.id ? 'border-blue-400 bg-blue-50' : ''
                } ${
                  selectedPoint === point.id
                    ? 'border-blue-500 bg-blue-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
                draggable
                onClick={() => onPointSelect(point.id)}
                onDragStart={(e) => onDragStart(e, point.id)}
                onDragEnd={onDragEnd}
                onDragOver={(e) => onDragOver(e, point.id)}
                onDragLeave={onDragLeave}
                onDrop={(e) => onDrop(e, point.id)}
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400 cursor-grab active:cursor-grabbing">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <circle cx="9" cy="5" r="1.5" />
                        <circle cx="9" cy="12" r="1.5" />
                        <circle cx="9" cy="19" r="1.5" />
                        <circle cx="15" cy="5" r="1.5" />
                        <circle cx="15" cy="12" r="1.5" />
                        <circle cx="15" cy="19" r="1.5" />
                      </svg>
                    </span>
                    <span className="font-mono text-xs font-semibold text-gray-700">
                      #{index + 1}
                    </span>
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                      Page {point.page}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onPointRemove(point.id);
                    }}
                    className="p-1 rounded hover:bg-red-50 text-red-500 transition-colors"
                    title="Remove"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>

                {/* Label */}
                <div className="mb-2">
                  <label className="block text-xs text-gray-600 mb-1">Label</label>
                  <input
                    type="text"
                    value={point.label ?? ''}
                    onChange={(e) => {
                      e.stopPropagation();
                      onPointLabelChange(point.id, e.target.value);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    placeholder={`#${index + 1}`}
                    className="w-full px-2 py-1 border border-gray-300 rounded text-xs text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                {/* Text Content */}
                <input
                  type="text"
                  value={point.text}
                  onChange={(e) => {
                    e.stopPropagation();
                    onPointTextChange(point.id, e.target.value);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full mb-2 px-2 py-1.5 border border-gray-300 rounded text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-700"
                  placeholder="Text content"
                />

                {/* Font Controls */}
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Font Size</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={point.fontSize}
                        onChange={(e) => {
                          e.stopPropagation();
                          onPointFontSizeChange(point.id, clamp(Number(e.target.value) || 12, 6, 48));
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-xs text-gray-900"
                        min={6}
                        max={48}
                      />
                      <span className="text-xs text-gray-500">pt</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Style</label>
                    <div className="flex gap-1">
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          onClick={(e) => {
                            e.stopPropagation();
                            onPointAlignChange(point.id, align);
                          }}
                          className={`flex-1 px-2 py-1 rounded text-xs transition-colors ${
                            point.textAlign === align
                              ? 'bg-blue-500 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                          title={`Align ${align}`}
                        >
                          {align[0].toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mb-2">
                  <label className="block text-xs text-gray-600 mb-1">Font Weight</label>
                  <div className="flex gap-1">
                    {(['normal', 'bold'] as const).map((weight) => (
                      <button
                        key={weight}
                        onClick={(e) => {
                          e.stopPropagation();
                          onPointWeightChange(point.id, weight);
                        }}
                        className={`flex-1 px-2 py-1 rounded text-xs transition-colors ${
                          point.fontWeight === weight
                            ? 'bg-blue-500 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                        title={weight === 'bold' ? 'Bold' : 'Normal'}
                      >
                        {weight === 'bold' ? 'B' : 'R'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Position */}
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">X Position</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={editingPositions[point.id]?.x ?? point.xMm.toFixed(2)}
                        onChange={(e) => {
                          e.stopPropagation();
                          onEditingPositionChange(
                            point.id,
                            e.target.value,
                            editingPositions[point.id]?.y ?? point.yMm.toFixed(2)
                          );
                        }}
                        onBlur={(e) => {
                          const value = Number(e.target.value);
                          if (!isNaN(value)) {
                            onPointPositionChange(point.id, value, point.yMm);
                          }
                          onClearEditingPosition(point.id);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-xs font-mono text-gray-900"
                        step={0.1}
                      />
                      <span className="text-xs text-gray-500">mm</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Y Position</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={editingPositions[point.id]?.y ?? point.yMm.toFixed(2)}
                        onChange={(e) => {
                          e.stopPropagation();
                          onEditingPositionChange(
                            point.id,
                            editingPositions[point.id]?.x ?? point.xMm.toFixed(2),
                            e.target.value
                          );
                        }}
                        onBlur={(e) => {
                          const value = Number(e.target.value);
                          if (!isNaN(value)) {
                            onPointPositionChange(point.id, point.xMm, value);
                          }
                          onClearEditingPosition(point.id);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-xs font-mono text-gray-900"
                        step={0.1}
                      />
                      <span className="text-xs text-gray-500">mm</span>
                    </div>
                  </div>
                </div>

                {/* Coordinate Display */}
                <div className="text-xs text-gray-500 font-mono">
                  ({point.xMm.toFixed(2)}, {point.yMm.toFixed(2)}) mm
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      {points.length > 0 && (
        <div className="p-3 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onExportCSV}
            className="w-full px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Export to CSV
          </button>
        </div>
      )}
    </div>
  );
};
