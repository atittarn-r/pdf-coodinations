// Left Sidebar Component
"use client";

import React from 'react';
import { TextAlign, FontWeight } from '../types/pdf-types';

interface SidebarProps {
    sampleText: string;
    fontSize: number;
    textAlign: TextAlign;
    fontWeight: FontWeight;
    showLabels: boolean;
    onTextChange: (text: string) => void;
    onFontSizeChange: (size: number) => void;
    onAlignChange: (align: TextAlign) => void;
    onWeightChange: (weight: FontWeight) => void;
    onLabelsToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
    sampleText,
    fontSize,
    textAlign,
    fontWeight,
    showLabels,
    onTextChange,
    onFontSizeChange,
    onAlignChange,
    onWeightChange,
    onLabelsToggle,
}) => {
    return (
        <div className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
            {/* Tools Header */}
            <div className="p-4 border-b border-gray-200 bg-white">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Text Tools
                </h3>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Text Content */}
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                        Text Content
                    </label>
                    <input
                        type="text"
                        value={sampleText}
                        onChange={(e) => onTextChange(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm text-gray-900 placeholder:text-gray-700"
                        placeholder="Enter text..."
                    />
                    <p className="mt-1.5 text-xs text-gray-500">
                        Click on PDF to place text
                    </p>
                </div>

                {/* Font Size */}
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                        Font Size
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="range"
                            min={6}
                            max={48}
                            step={1}
                            value={fontSize}
                            onChange={(e) => onFontSizeChange(Number(e.target.value))}
                            className="flex-1"
                        />
                        <input
                            type="number"
                            value={fontSize}
                            onChange={(e) => onFontSizeChange(Number(e.target.value))}
                            className="w-16 px-2 py-1.5 border border-gray-300 rounded text-sm text-center font-semibold text-gray-900"
                            min={6}
                            max={48}
                        />
                        <span className="text-xs text-gray-500 font-medium">pt</span>
                    </div>
                </div>

                {/* Text Alignment */}
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                        Alignment
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                        <button
                            onClick={() => onAlignChange('left')}
                            className={`px-3 py-2 rounded-lg border-2 transition-all flex items-center justify-center ${textAlign === 'left'
                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                    : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
                                }`}
                            title="Align Left"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h10M4 18h13" />
                            </svg>
                        </button>
                        <button
                            onClick={() => onAlignChange('center')}
                            className={`px-3 py-2 rounded-lg border-2 transition-all flex items-center justify-center ${textAlign === 'center'
                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                    : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
                                }`}
                            title="Align Center"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M7 12h10M9 18h6" />
                            </svg>
                        </button>
                        <button
                            onClick={() => onAlignChange('right')}
                            className={`px-3 py-2 rounded-lg border-2 transition-all flex items-center justify-center ${textAlign === 'right'
                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                    : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
                                }`}
                            title="Align Right"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M10 12h10M7 18h13" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Font Weight */}
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                        Font Style
                    </label>
                    <button
                        onClick={() => onWeightChange(fontWeight === 'bold' ? 'normal' : 'bold')}
                        className={`w-full px-4 py-2.5 rounded-lg border-2 transition-all flex items-center justify-center gap-2 font-bold ${fontWeight === 'bold'
                                ? 'border-blue-500 bg-blue-50 text-blue-700'
                                : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
                            }`}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={fontWeight === 'bold' ? 3 : 2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 4h8a4 4 0 014 4 4 4 0 01-4 4H6z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12h9a4 4 0 014 4 4 4 0 01-4 4H6z" />
                        </svg>
                        Bold
                    </button>
                </div>

                {/* Labels Toggle */}
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                        Display Options
                    </label>
                    <button
                        onClick={onLabelsToggle}
                        className={`w-full px-4 py-2.5 rounded-lg border-2 transition-all flex items-center justify-between ${showLabels
                                ? 'border-blue-500 bg-blue-50 text-blue-700'
                                : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                            </svg>
                            Show Labels
                        </span>
                        <div className={`w-10 h-6 rounded-full transition-colors ${showLabels ? 'bg-blue-600' : 'bg-gray-300'}`}>
                            <div className={`w-4 h-4 rounded-full bg-white m-1 transition-transform ${showLabels ? 'translate-x-4' : ''}`} />
                        </div>
                    </button>
                </div>

                {/* Help Section */}
                <div className="mt-auto pt-4 border-t border-gray-200">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <h4 className="text-xs font-semibold text-blue-900 mb-2 flex items-center gap-1">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            Quick Tips
                        </h4>
                        <ul className="text-xs text-blue-800 space-y-1">
                            <li>• Click on PDF to place text</li>
                            <li>• Drag text to reposition</li>
                            <li>• Arrow keys to move precisely</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};
