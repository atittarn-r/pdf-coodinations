"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

// Import types
import { Point, Coords, PDFCache, SavedProject, TextAlign, FontWeight } from './types/pdf-types';

// Import utils
import { PT_TO_MM, STORAGE_KEY, PDF_CACHE_KEY, clamp, bytesToBase64, base64ToBytes } from './utils/pdf-utils';

// Import components
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { PDFCanvas } from './components/PDFCanvas';
import { PropertiesPanel } from './components/PropertiesPanel';
import { SaveDialog } from './components/SaveDialog';
import { NotificationDialog } from './components/NotificationDialog';
import { StatusBar } from './components/StatusBar';

type NotificationTone = 'info' | 'warning' | 'error';

interface NotificationConfig {
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: NotificationTone;
  onConfirm?: () => void;
}

interface NotificationState {
  title: string;
  message: string;
  confirmLabel: string;
  tone: NotificationTone;
  onConfirm?: () => void;
}

const DEFAULT_PROJECT_FILENAME = 'document.pdf';

const resolveFileName = (name?: string): string =>
  name && name.trim().length > 0 ? name : DEFAULT_PROJECT_FILENAME;

const decodePdfBytes = (data: SavedProject): Uint8Array | null => {
  const { pdfData, pdfDataEncoding } = data;

  if (Array.isArray(pdfData)) {
    return pdfData.length > 0 ? new Uint8Array(pdfData) : null;
  }

  if (typeof pdfData === 'string') {
    const trimmed = pdfData.trim();
    if (!trimmed) return null;

    try {
      return base64ToBytes(trimmed);
    } catch (error) {
      console.warn('Failed to decode base64 pdfData:', error);
      return null;
    }
  }

  if (pdfDataEncoding === 'array') {
    const arrayData = data.pdfData;
    if (Array.isArray(arrayData)) {
      return arrayData.length > 0 ? new Uint8Array(arrayData) : null;
    }
  }

  return null;
};

export default function PdfCoordinateViewer() {
  // PDF State
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1);
  const [pdfFileName, setPdfFileName] = useState<string>('');
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null);

  // UI State
  const [showSaveDialog, setShowSaveDialog] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [coords, setCoords] = useState<Coords>({ xCss: 0, yCss: 0, xMm: 0, yMm: 0 });
  const [hovering, setHovering] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [notification, setNotification] = useState<NotificationState | null>(null);

  // Text Tools State
  const [sampleText, setSampleText] = useState<string>("ตัวอย่างข้อความ");
  const [fontSize, setFontSize] = useState<number>(10);
  const [textAlign, setTextAlign] = useState<TextAlign>('left');
  const [fontWeight, setFontWeight] = useState<FontWeight>('normal');
  const [showLabels, setShowLabels] = useState<boolean>(true);

  // Points State
  const [points, setPoints] = useState<Point[]>([]);
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null);
  const [selectionOrigin, setSelectionOrigin] = useState<'list' | 'canvas' | null>(null);
  const [editingPositions, setEditingPositions] = useState<{ [key: string]: { x: string; y: string } }>({});
  const [pendingJsonData, setPendingJsonData] = useState<SavedProject | null>(null);
  const [isAwaitingPdfLink, setIsAwaitingPdfLink] = useState<boolean>(false);
  const [projectFileName, setProjectFileName] = useState<string | null>(null);
  const [projectFileHandle, setProjectFileHandle] = useState<FileSystemFileHandle | null>(null);
  const [isAutoSaveEnabled, setIsAutoSaveEnabled] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [hasEverSavedProject, setHasEverSavedProject] = useState<boolean>(false);
  const [embedPdfInProject, setEmbedPdfInProject] = useState<boolean>(true);
  const [showTextTools, setShowTextTools] = useState<boolean>(true);

  // Drag State
  const [dragging, setDragging] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [dragOverItem, setDragOverItem] = useState<string | null>(null);

  // History State
  const [history, setHistory] = useState<Point[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [clipboard, setClipboard] = useState<Point | null>(null);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasScrollRef = useRef<HTMLDivElement>(null);
  const pdfImageRef = useRef<ImageData | null>(null);
  const renderTextOverlaysRef = useRef<() => void>(() => {});
  const externalPdfInputRef = useRef<HTMLInputElement>(null);
  const panStart = useRef({ left: 0, top: 0 });
  const downPosition = useRef({ x: 0, y: 0 });
  const shouldCenterCanvasRef = useRef(false);
  const renderTaskRef = useRef<ReturnType<PDFPageProxy['render']> | null>(null);
  const triggerExternalPdfPicker = useCallback(() => {
    externalPdfInputRef.current?.click();
  }, []);

  const openNotification = useCallback((config: NotificationConfig) => {
    setNotification({
      title: config.title,
      message: config.message,
      confirmLabel: config.confirmLabel ?? 'ตกลง',
      tone: config.tone ?? 'info',
      onConfirm: config.onConfirm,
    });
  }, []);

  const handleNotificationConfirm = useCallback(() => {
    setNotification((prev) => {
      prev?.onConfirm?.();
      return null;
    });
  }, []);

  const getSuggestedJsonName = useCallback(() => {
    if (projectFileName && projectFileName.trim().length > 0) {
      return projectFileName;
    }
    const base = pdfFileName.replace(/\.pdf$/i, '') || 'project';
    return `${base}_coordinates.json`;
  }, [projectFileName, pdfFileName]);

  const buildProjectJSON = useCallback(() => {
    if (!pdf) {
      throw new Error('No PDF data available to save.');
    }
    if (embedPdfInProject && !pdfData) {
      throw new Error('No PDF binary data available for embedding.');
    }

    const data: SavedProject = {
      pdfIncluded: embedPdfInProject,
      fileName: pdfFileName,
      pageNumber,
      scale,
      points,
    };

    if (embedPdfInProject && pdfData) {
      data.pdfData = bytesToBase64(pdfData);
      data.pdfDataEncoding = 'base64';
    }

    return JSON.stringify(data, null, 2);
  }, [pdf, pdfData, pdfFileName, pageNumber, scale, points, embedPdfInProject]);

  const downloadProjectJson = useCallback((fileName: string, json: string) => {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  type JsonFilePickerOptions = {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  };

  type SaveOptions = {
    saveAs?: boolean;
    triggeredByAutoSave?: boolean;
  };

  const saveProjectToFile = useCallback(
    async ({ saveAs = false, triggeredByAutoSave = false }: SaveOptions = {}) => {
      if (!pdf || !pdfData) {
        openNotification({
          title: 'ไม่มีข้อมูล PDF',
          message: 'กรุณาเปิดไฟล์ PDF ก่อนบันทึกโปรเจ็กต์',
          tone: 'warning',
        });
        return false;
      }

      try {
        if (!triggeredByAutoSave) {
          setSaveStatus('saving');
        }
        const json = buildProjectJSON();
        const suggestedName = getSuggestedJsonName();
        const supportsFilePicker =
          typeof window !== 'undefined' && 'showSaveFilePicker' in window;

        if (supportsFilePicker) {
          let handle = projectFileHandle;
          if (saveAs || !handle) {
          const picker = await (window as unknown as {
            showSaveFilePicker: (options?: JsonFilePickerOptions) => Promise<FileSystemFileHandle>;
          }).showSaveFilePicker({
              suggestedName,
              types: [
                {
                  description: 'JSON',
                  accept: { 'application/json': ['.json'] },
                },
              ],
            });
            handle = picker;
            setProjectFileHandle(picker);
            setProjectFileName(picker.name);
          }

          if (handle) {
            const writable = await handle.createWritable();
            await writable.write(json);
            await writable.close();
          }
        } else {
          setProjectFileHandle(null);
          let fileName = suggestedName;
          if (saveAs || !projectFileName) {
            if (triggeredByAutoSave) {
              return false;
            }
            const userInput = window.prompt('Enter project file name', suggestedName);
            if (!userInput) {
              setSaveStatus('idle');
              return false;
            }
            fileName = userInput.endsWith('.json') ? userInput : `${userInput}.json`;
            setProjectFileName(fileName);
          }

          downloadProjectJson(fileName, json);
        }

        setHasUnsavedChanges(false);
        setHasEverSavedProject(true);
        setSaveStatus('saved');
        if (!triggeredByAutoSave) {
          setTimeout(() => setSaveStatus('idle'), 2000);
        }
        return true;
      } catch (error: unknown) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          console.error('Failed to save project:', error);
          if (!triggeredByAutoSave) {
            openNotification({
              title: 'บันทึกโปรเจ็กต์ไม่สำเร็จ',
              message: 'ไม่สามารถบันทึกไฟล์ JSON ได้ กรุณาลองใหม่อีกครั้ง',
              tone: 'error',
            });
          }
        }
        setSaveStatus('idle');
        return false;
      }
    },
    [
      pdf,
      pdfData,
      buildProjectJSON,
      getSuggestedJsonName,
      projectFileHandle,
      projectFileName,
      downloadProjectJson,
      openNotification,
    ]
  );

  // Initialize PDF.js worker
  useEffect(() => {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }, []);

  // Load cached data on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && !isLoaded) {
      const loadCachedData = async () => {
        try {
          // Load points
          const saved = localStorage.getItem(STORAGE_KEY);
          if (saved) {
            setPoints(JSON.parse(saved));
          }

          // Load cached PDF
          const cachedPDF = localStorage.getItem(PDF_CACHE_KEY);
          if (cachedPDF) {
            try {
              const cache: PDFCache = JSON.parse(cachedPDF);
              const bytes = base64ToBytes(cache.pdfData);
              const arrayBuffer = bytes.buffer;
              await loadPDFFromArrayBuffer(arrayBuffer, cache.fileName, cache.pageNumber, cache.scale);
            } catch (pdfError) {
              console.error('Failed to load cached PDF, clearing cache:', pdfError);
              localStorage.removeItem(PDF_CACHE_KEY);
            }
          }
        } catch (error) {
          console.error('Failed to load from localStorage:', error);
        }
      };

      loadCachedData();
      setIsLoaded(true);
    }
  }, [isLoaded]);

  // Save points to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(points));
        if (pdf && pdfData) {
          setHasUnsavedChanges(true);
        }
      } catch (error) {
        console.error('Failed to save points to localStorage:', error);
      }
    }
  }, [points, isLoaded, pdf, pdfData]);

  // Save PDF cache
  useEffect(() => {
    if (typeof window !== 'undefined' && isLoaded && pdf && pdfData) {
      try {
        const cache: PDFCache = {
          pdfData: bytesToBase64(pdfData),
          fileName: pdfFileName,
          pageNumber: pageNumber,
          scale: scale
        };
        localStorage.setItem(PDF_CACHE_KEY, JSON.stringify(cache));
      } catch (error) {
        console.error('Failed to cache PDF:', error);
      }
    }
  }, [pdf, pdfData, pdfFileName, pageNumber, scale, isLoaded]);

  // Reset save status when changes occur
  useEffect(() => {
    if (hasUnsavedChanges) {
      setSaveStatus('idle');
    }
  }, [hasUnsavedChanges]);

  // Auto save when enabled and possible
  useEffect(() => {
    if (
      !isAutoSaveEnabled ||
      !hasUnsavedChanges ||
      !pdf ||
      !pdfData ||
      !projectFileHandle
    ) {
      return;
    }

    if (typeof window === 'undefined' || !('showSaveFilePicker' in window)) {
      return;
    }

    setSaveStatus('saving');
    const timeoutId = window.setTimeout(() => {
      void saveProjectToFile({ triggeredByAutoSave: true });
    }, 1500);

    return () => window.clearTimeout(timeoutId);
  }, [isAutoSaveEnabled, hasUnsavedChanges, pdf, pdfData, projectFileHandle, saveProjectToFile]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      const hasWork = hasUnsavedChanges || points.length > 0 || pdf !== null;
      if (!hasEverSavedProject && hasWork) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasEverSavedProject, hasUnsavedChanges, points, pdf]);

  // Load PDF from ArrayBuffer
  const loadPDFFromArrayBuffer = async (
    arrayBuffer: ArrayBufferLike,
    fileName: string,
    restorePageNumber?: number,
    restoreScale?: number
  ) => {
    try {
      const pdfBytes = new Uint8Array(arrayBuffer);

      const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
      const _pdf = await loadingTask.promise;
      setPdf(_pdf);
      setNumPages(_pdf.numPages);
      setPdfFileName(fileName);
      setPdfData(pdfBytes);
    shouldCenterCanvasRef.current = true;

      if (restorePageNumber && restorePageNumber <= _pdf.numPages) {
        setPageNumber(restorePageNumber);
      } else {
        setPageNumber(1);
      }

      if (restoreScale) {
        setScale(restoreScale);
      }

      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Failed to load PDF:', error);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(PDF_CACHE_KEY);
      }
      throw error;
    }
  };
  // Render text overlays
  renderTextOverlaysRef.current = () => {
    const canvas = canvasRef.current;
    if (!canvas || !pdfImageRef.current) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.putImageData(pdfImageRef.current, 0, 0);

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const currentPagePoints = points.filter((p) => p.page === pageNumber);

    currentPagePoints.forEach((point) => {
      const xCanvas = point.xPt * scale;
      const yCanvas = point.yPt * scale;

      const globalIndex = points.findIndex(p => p.id === point.id);
      const orderNumber = globalIndex + 1;

      // Draw selection highlight
      if (selectedPoint === point.id) {
        ctx.save();
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);

        const fontStyle = point.fontWeight === 'bold' ? 'bold' : 'normal';
        ctx.font = `${fontStyle} ${point.fontSize * scale}px "Angsana New", Arial, sans-serif`;
        ctx.textAlign = point.textAlign;
        const metrics = ctx.measureText(point.text || '(text)');
        const textWidth = metrics.width;
        const textHeight = point.fontSize * scale;

        let rectX = xCanvas;
        if (point.textAlign === 'center') {
          rectX = xCanvas - textWidth / 2;
        } else if (point.textAlign === 'right') {
          rectX = xCanvas - textWidth;
        }

        ctx.strokeRect(rectX - 5, yCanvas - textHeight - 5, textWidth + 10, textHeight + 10);
        ctx.restore();
      }

      // Draw text
      ctx.save();
      const fontStyle = point.fontWeight === 'bold' ? 'bold' : 'normal';
      ctx.font = `${fontStyle} ${point.fontSize * scale}px "Angsana New", Arial, sans-serif`;
      ctx.textAlign = point.textAlign;

      if (dragging === point.id || selectedPoint === point.id) {
        ctx.fillStyle = '#3b82f6';
        ctx.strokeStyle = '#ffffff';
      } else {
        ctx.fillStyle = '#1f2937';
        ctx.strokeStyle = '#ffffff';
      }
      ctx.lineWidth = 2;

      ctx.strokeText(point.text || '(text)', xCanvas, yCanvas);
      ctx.fillText(point.text || '(text)', xCanvas, yCanvas);

      // Draw label
      if (showLabels) {
        ctx.save();
        ctx.font = `bold ${Math.max(10, point.fontSize * scale * 0.6)}px Arial, sans-serif`;
        ctx.textAlign = 'left';
        
        const labelText =
          point.label && point.label.trim().length > 0
            ? point.label.trim()
            : `#${orderNumber}`;
        const labelY = yCanvas - point.fontSize * scale - 2;
        const labelMetrics = ctx.measureText(labelText);
        const labelWidth = labelMetrics.width;
        const labelHeight = Math.max(10, point.fontSize * scale * 0.6);
        const padding = 3;

        ctx.fillStyle = '#ef4444';
        ctx.fillRect(
          xCanvas - padding,
          labelY - labelHeight - padding,
          labelWidth + padding * 2,
          labelHeight + padding * 2
        );

        ctx.fillStyle = '#ffffff';
        ctx.fillText(labelText, xCanvas, labelY);
        ctx.restore();
      }

      ctx.restore();
    });
  };
  
  // Render PDF
  useEffect(() => {
    const render = async () => {
      const canvas = canvasRef.current;
      if (!canvas || !pdf) return;

      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale });

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }

      const renderTask = page.render({ canvasContext: ctx, viewport, canvas });
      renderTaskRef.current = renderTask;

      try {
        await renderTask.promise;
      } catch (error) {
        if ((error as { name?: string })?.name === 'RenderingCancelledException') {
          return;
        }
        throw error;
      } finally {
        if (renderTaskRef.current === renderTask) {
          renderTaskRef.current = null;
        }
      }

      pdfImageRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      renderTextOverlaysRef.current();
    };
    render();

    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pdf, pageNumber, scale]);

  // Re-render text overlays
  useEffect(() => {
    if (!pdf || !pdfImageRef.current) return;

    if (dragging) {
      const timeoutId = setTimeout(() => renderTextOverlaysRef.current(), 16);
      return () => clearTimeout(timeoutId);
    } else {
      renderTextOverlaysRef.current();
    }
  }, [pdf, dragging, points, pageNumber, scale, showLabels, selectedPoint]);

  useEffect(() => {
    if (!shouldCenterCanvasRef.current) return;
    if (typeof window === 'undefined') return;

    const container = canvasScrollRef.current;
    if (!container) return;

    const rafId = window.requestAnimationFrame(() => {
      const targetLeft = Math.max(0, (container.scrollWidth - container.clientWidth) / 2);
      const targetTop = Math.max(0, (container.scrollHeight - container.clientHeight) / 2);
      container.scrollTo({ left: targetLeft, top: targetTop });
      shouldCenterCanvasRef.current = false;
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [pdf, pageNumber, scale, showTextTools]);

  // Save to history
  const saveToHistory = useCallback((newPoints: Point[]) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(newPoints)));
      return newHistory.slice(-50);
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [historyIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const ctrlKey = isMac ? e.metaKey : e.ctrlKey;

      // Copy
      if (ctrlKey && e.key === 'c' && selectedPoint) {
        e.preventDefault();
        const point = points.find(p => p.id === selectedPoint);
        if (point) setClipboard(JSON.parse(JSON.stringify(point)));
      }

      // Paste
      if (ctrlKey && e.key === 'v' && clipboard) {
        e.preventDefault();
        const newPoint = {
          ...clipboard,
          id: crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
          xMm: clipboard.xMm + 5,
          yMm: clipboard.yMm + 5,
          xPt: (clipboard.xMm + 5) / PT_TO_MM,
          yPt: (clipboard.yMm + 5) / PT_TO_MM,
        };
        const newPoints = [...points, newPoint];
        setPoints(newPoints);
        saveToHistory(newPoints);
        setSelectionOrigin('canvas');
        setSelectedPoint(newPoint.id);
      }

      // Undo
      if (ctrlKey && e.key === 'z' && !e.shiftKey && historyIndex > 0) {
        e.preventDefault();
        setHistoryIndex(prev => prev - 1);
        setPoints(history[historyIndex - 1]);
      }

      // Redo
      if ((ctrlKey && e.shiftKey && e.key === 'z') || (ctrlKey && e.key === 'y')) {
        if (historyIndex < history.length - 1) {
          e.preventDefault();
          setHistoryIndex(prev => prev + 1);
          setPoints(history[historyIndex + 1]);
        }
      }

      // Arrow keys
      if (selectedPoint && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const point = points.find(p => p.id === selectedPoint);
        if (!point) return;

        const step = e.shiftKey ? 10 : 0.25;
        let newXMm = point.xMm;
        let newYMm = point.yMm;

        switch (e.key) {
          case 'ArrowLeft': newXMm -= step; break;
          case 'ArrowRight': newXMm += step; break;
          case 'ArrowUp': newYMm -= step; break;
          case 'ArrowDown': newYMm += step; break;
        }

        const newPoints = points.map(p =>
          p.id === selectedPoint
            ? { ...p, xPt: newXMm / PT_TO_MM, yPt: newYMm / PT_TO_MM, xMm: newXMm, yMm: newYMm }
            : p
        );
        setPoints(newPoints);
        saveToHistory(newPoints);
      }

      // Delete
      if (selectedPoint && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        const newPoints = points.filter(p => p.id !== selectedPoint);
        setPoints(newPoints);
        saveToHistory(newPoints);
        setSelectionOrigin(null);
        setSelectedPoint(null);
      }

      // Escape
      if (e.key === 'Escape') {
        setSelectionOrigin(null);
        setSelectedPoint(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPoint, points, clipboard, history, historyIndex, saveToHistory]);

  // File handlers
  const handleUploadPDF = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const arr = await file.arrayBuffer();
      await loadPDFFromArrayBuffer(arr, file.name);
      setPoints([]);
      setHistory([]);
      setHistoryIndex(-1);
      setSelectionOrigin(null);
      setSelectedPoint(null);
      setProjectFileName(null);
      setProjectFileHandle(null);
      setHasEverSavedProject(false);
      setIsAutoSaveEnabled(false);
      setEmbedPdfInProject(true);
      setSaveStatus('idle');
    } catch (error) {
      console.error('Failed to upload PDF:', error);
      openNotification({
        title: 'โหลดไฟล์ PDF ไม่สำเร็จ',
        message: 'Failed to load PDF file. Please make sure it is a valid PDF.',
        tone: 'error',
      });
    }
  };

  const handleLoadJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data: SavedProject = JSON.parse(text);
      const loadedFileName = file.name.endsWith('.json') ? file.name : `${file.name}.json`;
      setProjectFileName(loadedFileName);
      setProjectFileHandle(null);
      setIsAutoSaveEnabled(false);
      setSaveStatus('idle');

      const embeddedPdfPresent =
        (Array.isArray(data.pdfData) && data.pdfData.length > 0) ||
        (typeof data.pdfData === 'string' && data.pdfData.trim().length > 0);
      const embedFlag = Boolean(data.pdfIncluded ?? embeddedPdfPresent);

      const pdfBytes = decodePdfBytes(data);

      if (!pdfBytes || pdfBytes.length === 0) {
        const fallbackName = resolveFileName(data.fileName);
        setPendingJsonData({
          ...data,
          pdfData: undefined,
          fileName: fallbackName,
        });
        setIsAwaitingPdfLink(true);
        setEmbedPdfInProject(false);
        triggerExternalPdfPicker();
        inputEl.value = '';
        return;
      }

      const targetFileName = resolveFileName(data.fileName ?? file.name);
      await loadPDFFromArrayBuffer(
        pdfBytes.buffer,
        targetFileName,
        data.pageNumber,
        data.scale
      );

      const restoredPoints = data.points || [];
      setPoints(restoredPoints);
      setHistory([]);
      setHistoryIndex(-1);
      setSelectionOrigin(null);
      setSelectedPoint(null);
      setHasUnsavedChanges(false);
      setHasEverSavedProject(true);
      setEmbedPdfInProject(embedFlag);
      setPendingJsonData(null);
      setIsAwaitingPdfLink(false);
    } catch (error) {
      console.error('Failed to load JSON:', error);
      openNotification({
        title: 'โหลด JSON ไม่สำเร็จ',
        message: 'Failed to load JSON file. The file may be corrupted or invalid.',
        tone: 'error',
      });
    } finally {
      inputEl.value = '';
    }
  };

  const handleExternalPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];

    if (!file) {
      inputEl.value = '';
      return;
    }

    if (!pendingJsonData) {
      inputEl.value = '';
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const targetFileName = pendingJsonData.fileName || file.name;

      await loadPDFFromArrayBuffer(
        arrayBuffer,
        targetFileName,
        pendingJsonData.pageNumber,
        pendingJsonData.scale
      );

      const restoredPoints = pendingJsonData.points || [];
      setPoints(restoredPoints);
      setHistory([]);
      setHistoryIndex(-1);
      setSelectionOrigin(null);
      setSelectedPoint(null);
      setHasUnsavedChanges(false);
      setProjectFileHandle(null);
      setHasEverSavedProject(true);
      setIsAutoSaveEnabled(false);
      setEmbedPdfInProject(false);
      setSaveStatus('idle');
      setPendingJsonData(null);
      setIsAwaitingPdfLink(false);
    } catch (error) {
      console.error('Failed to load external PDF:', error);
      openNotification({
        title: 'ไม่สามารถเปิดไฟล์ PDF ได้',
        message: 'ไม่สามารถเปิดไฟล์ PDF นี้ได้ กรุณาลองใหม่อีกครั้ง',
        tone: 'error',
      });
    } finally {
      inputEl.value = '';
    }
  };

  const cancelPendingJsonLoad = () => {
    setPendingJsonData(null);
    setIsAwaitingPdfLink(false);
    if (externalPdfInputRef.current) {
      externalPdfInputRef.current.value = '';
    }
  };

  const handleSaveJSON = useCallback(async () => {
    const success = await saveProjectToFile();
    return success;
  }, [saveProjectToFile]);

  const handleSaveAsJSON = useCallback(async () => {
    const success = await saveProjectToFile({ saveAs: true });
    return success;
  }, [saveProjectToFile]);

  const handleToggleAutoSave = useCallback(async () => {
    const supportsFilePicker =
      typeof window !== 'undefined' && 'showSaveFilePicker' in window;

    if (isAutoSaveEnabled) {
      setIsAutoSaveEnabled(false);
      setSaveStatus('idle');
      return;
    }

    if (!supportsFilePicker) {
      openNotification({
        title: 'Auto Save ไม่รองรับ',
        message: 'Auto Save ใช้ได้เฉพาะบนเบราว์เซอร์ที่รองรับ File System Access API (เช่น Chrome หรือ Edge)',
        tone: 'warning',
      });
      return;
    }

    if (!projectFileHandle) {
      const success = await saveProjectToFile({ saveAs: true });
      if (!success) {
        return;
      }
    }

    setIsAutoSaveEnabled(true);
    if (!hasUnsavedChanges) {
      setSaveStatus('saved');
    }
  }, [isAutoSaveEnabled, projectFileHandle, saveProjectToFile, openNotification, hasUnsavedChanges]);

  const handleSaveProjectClick = useCallback(() => {
    void handleSaveJSON();
  }, [handleSaveJSON]);

  const handleSaveAsProjectClick = useCallback(() => {
    void handleSaveAsJSON();
  }, [handleSaveAsJSON]);

  const handleToggleAutoSaveClick = useCallback(() => {
    void handleToggleAutoSave();
  }, [handleToggleAutoSave]);

  const handleToggleEmbedPdf = useCallback(() => {
    setEmbedPdfInProject((prev) => {
      const next = !prev;
      if (next !== prev) {
        setHasUnsavedChanges(true);
        setSaveStatus('idle');
      }
      return next;
    });
  }, [setHasUnsavedChanges, setSaveStatus]);

  const handleToggleEmbedPdfClick = useCallback(() => {
    handleToggleEmbedPdf();
  }, [handleToggleEmbedPdf]);

  const handleToggleTextTools = useCallback(() => {
    setShowTextTools((prev) => !prev);
  }, []);

  const handleClearCache = () => {
    setPdf(null);
    setNumPages(0);
    setPageNumber(1);
    setPdfFileName('');
    setPdfData(null);
    shouldCenterCanvasRef.current = false;
    setHasUnsavedChanges(false);
    setPoints([]);
    setHistory([]);
    setHistoryIndex(-1);
    setSelectedPoint(null);
    setSelectionOrigin(null);
    setProjectFileName(null);
    setProjectFileHandle(null);
    setHasEverSavedProject(false);
    setIsAutoSaveEnabled(false);
    setEmbedPdfInProject(true);
    setSaveStatus('idle');

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(PDF_CACHE_KEY);
        localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        console.error('Failed to clear cache:', error);
      }
    }
  };

  const handleClosePDF = () => {
    if (hasUnsavedChanges) {
      setShowSaveDialog(true);
    } else {
      handleClearCache();
    }
  };

  // Canvas handlers
  const cssToMm = (xCss: number, yCss: number): { xMm: number; yMm: number } => ({
    xMm: (xCss / scale) * PT_TO_MM,
    yMm: (yCss / scale) * PT_TO_MM,
  });

  const getPointAtPosition = (x: number, y: number): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const currentPagePoints = points.filter((p) => p.page === pageNumber);

    for (const point of currentPagePoints) {
      const xCanvas = point.xPt * scale;
      const yCanvas = point.yPt * scale;

      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      const fontStyle = point.fontWeight === 'bold' ? 'bold' : 'normal';
      ctx.font = `${fontStyle} ${point.fontSize * scale}px "Angsana New", Arial, sans-serif`;
      ctx.textAlign = point.textAlign;

      const textMetrics = ctx.measureText(point.text || '(text)');
      const textWidth = textMetrics.width;
      const textHeight = point.fontSize * scale;

      let textStartX = xCanvas;
      let textEndX = xCanvas + textWidth;

      if (point.textAlign === 'center') {
        textStartX = xCanvas - textWidth / 2;
        textEndX = xCanvas + textWidth / 2;
      } else if (point.textAlign === 'right') {
        textStartX = xCanvas - textWidth;
        textEndX = xCanvas;
      }

      if (x >= textStartX && x <= textEndX && y >= yCanvas - textHeight && y <= yCanvas) {
        return point;
      }
    }

    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xCss = clamp(e.clientX - rect.left, 0, rect.width);
    const yCss = clamp(e.clientY - rect.top, 0, rect.height);

    if (panning) {
      const container = canvasScrollRef.current;
      if (container) {
        canvas.style.cursor = 'grabbing';
        const deltaX = downPosition.current.x - e.clientX;
        const deltaY = downPosition.current.y - e.clientY;
        const maxLeft = Math.max(container.scrollWidth - container.clientWidth, 0);
        const maxTop = Math.max(container.scrollHeight - container.clientHeight, 0);
        container.scrollLeft = clamp(panStart.current.left + deltaX, 0, maxLeft);
        container.scrollTop = clamp(panStart.current.top + deltaY, 0, maxTop);
      }
      return;
    }

    if (dragging) {
      const newXPt = (xCss - dragOffset.x) / scale;
      const newYPt = (yCss - dragOffset.y) / scale;
      const newXMm = newXPt * PT_TO_MM;
      const newYMm = newYPt * PT_TO_MM;

      setPoints((prev) => prev.map((p) =>
        p.id === dragging
          ? { ...p, xPt: newXPt, yPt: newYPt, xMm: newXMm, yMm: newYMm }
          : p
      ));
    } else {
      const pointAtMouse = getPointAtPosition(xCss, yCss);
      canvas.style.cursor = pointAtMouse ? 'move' : 'crosshair';
    }

    const { xMm, yMm } = cssToMm(xCss, yCss);
    setCoords({ xCss, yCss, xMm, yMm });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 1) {
      const container = canvasScrollRef.current;
      if (container) {
        e.preventDefault();
        panStart.current = { left: container.scrollLeft, top: container.scrollTop };
        downPosition.current = { x: e.clientX, y: e.clientY };
        setPanning(true);
        if (canvasRef.current) {
          canvasRef.current.style.cursor = 'grabbing';
        }
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xCss = clamp(e.clientX - rect.left, 0, rect.width);
    const yCss = clamp(e.clientY - rect.top, 0, rect.height);

    const pointAtMouse = getPointAtPosition(xCss, yCss);
    if (pointAtMouse) {
      setSelectionOrigin('canvas');
      setSelectedPoint(pointAtMouse.id);
      setDragging(pointAtMouse.id);
      const pointXCss = pointAtMouse.xPt * scale;
      const pointYCss = pointAtMouse.yPt * scale;
      setDragOffset({ x: xCss - pointXCss, y: yCss - pointYCss });
      e.preventDefault();
    } else {
      setSelectionOrigin(null);
      setSelectedPoint(null);
    }
  };

  const handlePointerUp = () => {
    if (panning) {
      setPanning(false);
      if (canvasRef.current) {
        canvasRef.current.style.cursor = 'crosshair';
      }
      return;
    }

    if (dragging) {
      saveToHistory(points);
    }
    setDragging(null);
    if (canvasRef.current) {
      canvasRef.current.style.cursor = 'crosshair';
    }
  };

  const handleClickSavePoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragging) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xCss = clamp(e.clientX - rect.left, 0, rect.width);
    const yCss = clamp(e.clientY - rect.top, 0, rect.height);

    const pointAtMouse = getPointAtPosition(xCss, yCss);
    if (pointAtMouse) return;

    const xPt = xCss / scale;
    const yPt = yCss / scale;
    const xMm = xPt * PT_TO_MM;
    const yMm = yPt * PT_TO_MM;

    const newPoints = [
      ...points,
      {
        id: crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        page: pageNumber,
        xPt,
        yPt,
        xMm,
        yMm,
        text: sampleText || "",
        fontSize: fontSize,
        textAlign: textAlign,
        fontWeight: fontWeight
      },
    ];
    setPoints(newPoints);
    saveToHistory(newPoints);
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const next = clamp(scale * (e.deltaY < 0 ? 1.1 : 0.9), 0.25, 6);
    setScale(Number(next.toFixed(3)));
  };

  // Points handlers
  const handlePointTextChange = (id: string, text: string) => {
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, text } : p)));
  };

  const handlePointFontSizeChange = (id: string, newFontSize: number) => {
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, fontSize: newFontSize } : p)));
  };

  const handlePointAlignChange = (id: string, newTextAlign: TextAlign) => {
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, textAlign: newTextAlign } : p)));
  };

  const handlePointWeightChange = (id: string, newFontWeight: FontWeight) => {
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, fontWeight: newFontWeight } : p)));
  };

  const handleSelectPointFromList = (id: string) => {
    setSelectionOrigin('list');
    setSelectedPoint(id);
  };

  const handlePointLabelChange = (id: string, label: string) => {
    const normalized = label.trim();
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, label: normalized || undefined } : p)));
  };

  useEffect(() => {
    if (selectionOrigin !== 'list' || !selectedPoint || dragging) return;
    const point = points.find((p) => p.id === selectedPoint);
    if (!point) return;

    if (pageNumber !== point.page) {
      setPageNumber(point.page);
      return;
    }

    const container = canvasScrollRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const requestId = requestAnimationFrame(() => {
      const canvasRect = canvas.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();

      const canvasOffsetLeft = canvasRect.left - containerRect.left + container.scrollLeft;
      const canvasOffsetTop = canvasRect.top - containerRect.top + container.scrollTop;

      const xCss = point.xPt * scale;
      const yCss = point.yPt * scale;

      const targetLeft = canvasOffsetLeft + xCss - container.clientWidth / 2;
      const targetTop = canvasOffsetTop + yCss - container.clientHeight / 2;

      const maxLeft = Math.max(0, container.scrollWidth - container.clientWidth);
      const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);

      container.scrollTo({
        left: Math.max(0, Math.min(targetLeft, maxLeft)),
        top: Math.max(0, Math.min(targetTop, maxTop)),
        behavior: 'smooth',
      });

      setSelectionOrigin(null);
    });

    return () => cancelAnimationFrame(requestId);
  }, [selectionOrigin, selectedPoint, points, pageNumber, scale, dragging]);

  const handlePointPositionChange = (id: string, xMm: number, yMm: number) => {
    const xPt = xMm / PT_TO_MM;
    const yPt = yMm / PT_TO_MM;
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, xPt, yPt, xMm, yMm } : p)));
  };

  const handleSortBy = (criteria: 'order' | 'page' | 'x' | 'y') => {
    setPoints((prev) => {
      const sorted = [...prev];
      switch (criteria) {
        case 'page': return sorted.sort((a, b) => a.page - b.page);
        case 'x': return sorted.sort((a, b) => a.xMm - b.xMm);
        case 'y': return sorted.sort((a, b) => a.yMm - b.yMm);
        default: return sorted;
      }
    });
  };

  const handleExportCSV = () => {
    const csv = ["order,page,label,text,font_size,text_align,font_weight,x_mm,y_mm"].concat(
      points.map((p, i) => `${i + 1},${p.page},"${(p.label || `#${i + 1}`).replaceAll('"', '""')}","${(p.text || "").replaceAll('"', '""')}",${p.fontSize},${p.textAlign},${p.fontWeight},${p.xMm.toFixed(3)},${p.yMm.toFixed(3)}`)
    ).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "points.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Drag handlers for list
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedItem(id);
    e.dataTransfer.effectAllowed = 'move';
    (e.currentTarget as HTMLElement).style.opacity = '0.5';
  };

  const handleDragEnd = (e: React.DragEvent) => {
    (e.currentTarget as HTMLElement).style.opacity = '1';
    setDraggedItem(null);
    setDragOverItem(null);
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverItem(id);
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();

    if (!draggedItem || draggedItem === targetId) return;

    setPoints((prev) => {
      const draggedIndex = prev.findIndex(p => p.id === draggedItem);
      const targetIndex = prev.findIndex(p => p.id === targetId);

      if (draggedIndex === -1 || targetIndex === -1) return prev;

      const newArray = [...prev];
      const [draggedPoint] = newArray.splice(draggedIndex, 1);
      newArray.splice(targetIndex, 0, draggedPoint);

      return newArray;
    });

    setDraggedItem(null);
    setDragOverItem(null);
  };

  return (
    <div className="h-screen flex flex-col bg-gray-900 overflow-hidden">
      {/* Save Dialog */}
      <SaveDialog
        show={showSaveDialog}
        onSave={async () => {
          const success = await handleSaveJSON();
          if (success) {
            setShowSaveDialog(false);
            handleClearCache();
          }
        }}
        onDontSave={() => {
          setShowSaveDialog(false);
          handleClearCache();
        }}
        onCancel={() => setShowSaveDialog(false)}
      />

      <NotificationDialog
        show={Boolean(notification)}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        confirmLabel={notification?.confirmLabel}
        tone={notification?.tone}
        onConfirm={handleNotificationConfirm}
      />

      <input
        ref={externalPdfInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleExternalPdfUpload}
      />

      {isAwaitingPdfLink && pendingJsonData && (
        <div className="bg-blue-900/40 border-b border-blue-700 text-blue-100 px-4 py-2 text-sm flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium">
            JSON ที่โหลดไม่มีไฟล์ PDF กรุณาเลือกไฟล์ที่ตรงกับ{' '}
            <span className="text-blue-50 underline decoration-dotted">
              {pendingJsonData.fileName || 'document.pdf'}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={triggerExternalPdfPicker}
              className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
            >
              เลือกไฟล์ PDF
            </button>
            <button
              onClick={cancelPendingJsonLoad}
              className="px-3 py-1.5 rounded border border-blue-300 text-blue-100 hover:bg-blue-800/40 text-xs font-semibold transition-colors"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* Top Toolbar */}
      <Toolbar
        pdfFileName={pdfFileName}
        hasUnsavedChanges={hasUnsavedChanges}
        hasPdf={!!pdf}
        onUploadPDF={handleUploadPDF}
        onLoadJSON={handleLoadJSON}
        onSaveJSON={handleSaveProjectClick}
        onSaveAsJSON={handleSaveAsProjectClick}
        embedPdfInProject={embedPdfInProject}
        onToggleEmbedPdf={handleToggleEmbedPdfClick}
        autoSaveEnabled={isAutoSaveEnabled}
        onToggleAutoSave={handleToggleAutoSaveClick}
        onClearCache={handleClearCache}
        onClosePDF={handleClosePDF}
        showTextTools={showTextTools}
        onToggleTextTools={handleToggleTextTools}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        {showTextTools && (
          <Sidebar
            sampleText={sampleText}
            fontSize={fontSize}
            textAlign={textAlign}
            fontWeight={fontWeight}
            showLabels={showLabels}
            onTextChange={setSampleText}
            onFontSizeChange={setFontSize}
            onAlignChange={setTextAlign}
            onWeightChange={setFontWeight}
            onLabelsToggle={() => setShowLabels(!showLabels)}
          />
        )}

        {/* PDF Canvas */}
        <PDFCanvas
          canvasRef={canvasRef}
          scrollContainerRef={canvasScrollRef}
          hovering={hovering}
          coords={coords}
          scale={scale}
          pageNumber={pageNumber}
          numPages={numPages}
          onPointerMove={handlePointerMove}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => {
            setHovering(false);
            setDragging(null);
            setPanning(false);
            if (canvasRef.current) {
              canvasRef.current.style.cursor = 'crosshair';
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onClick={handleClickSavePoint}
          onWheel={handleWheelZoom}
          onScaleChange={setScale}
          onPageChange={(page) => setPageNumber(clamp(page, 1, numPages))}
          hasPdf={!!pdf}
        />

        {/* Right Properties Panel */}
        <PropertiesPanel
          points={points}
          selectedPoint={selectedPoint}
          draggedItem={draggedItem}
          dragOverItem={dragOverItem}
          editingPositions={editingPositions}
          onPointSelect={handleSelectPointFromList}
          onPointRemove={(id) => {
            const newPoints = points.filter((p) => p.id !== id);
            setPoints(newPoints);
            saveToHistory(newPoints);
            if (selectedPoint === id) {
              setSelectionOrigin(null);
              setSelectedPoint(null);
            }
          }}
          onPointTextChange={handlePointTextChange}
          onPointFontSizeChange={handlePointFontSizeChange}
          onPointAlignChange={handlePointAlignChange}
          onPointWeightChange={handlePointWeightChange}
          onPointLabelChange={handlePointLabelChange}
          onPointPositionChange={handlePointPositionChange}
          onEditingPositionChange={(id, x, y) => {
            setEditingPositions(prev => ({ ...prev, [id]: { x, y } }));
          }}
          onClearEditingPosition={(id) => {
            setEditingPositions(prev => {
              const next = { ...prev };
              delete next[id];
              return next;
            });
          }}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragOver={handleDragOver}
          onDragLeave={() => setDragOverItem(null)}
          onDrop={handleDrop}
          onSortBy={handleSortBy}
          onResetPoints={() => {
            setPoints([]);
            setHistory([]);
            setHistoryIndex(-1);
            setSelectedPoint(null);
            if (typeof window !== 'undefined') {
              localStorage.removeItem(STORAGE_KEY);
            }
          }}
          onExportCSV={handleExportCSV}
        />
      </div>

      {/* Bottom Status Bar */}
      <StatusBar
        pdfFileName={pdfFileName}
        hasPdf={!!pdf}
        hasUnsavedChanges={hasUnsavedChanges}
        saveStatus={saveStatus}
        autoSaveEnabled={isAutoSaveEnabled}
        embedPdfInProject={embedPdfInProject}
      />
    </div>
  );
}
