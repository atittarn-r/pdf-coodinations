"use client";

import React, { useEffect, useRef, useState } from "react";

// You'll need: npm i pdfjs-dist
// This component lets you upload a PDF, render it, and see X/Y coordinates in millimeters
// anywhere you move/click on the page. Conversion: 1 PDF point = 1/72 inch = 25.4/72 mm.

import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import type { PDFDocumentProxy } from "pdfjs-dist";

// Point → mm
const PT_TO_MM = 25.4 / 72; // ≈ 0.3527777778

interface Point {
  id: string;
  page: number;
  xPt: number;
  yPt: number;
  xMm: number;
  yMm: number;
  text: string;
  fontSize: number; // Font size in points
  textAlign: 'left' | 'center' | 'right'; // Text alignment
  fontWeight: 'normal' | 'bold'; // Font weight
  label?: string; // Custom label name (optional, defaults to order number)
}

interface Coords {
  xCss: number;
  yCss: number;
  xMm: number;
  yMm: number;
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

const STORAGE_KEY = 'pdf-coordinate-viewer-points';

export default function PdfCoordinateViewer() {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [scale, setScale] = useState<number>(1);
  const [coords, setCoords] = useState<Coords>({ xCss: 0, yCss: 0, xMm: 0, yMm: 0 });
  const [hovering, setHovering] = useState<boolean>(false);
  const [points, setPoints] = useState<Point[]>([]); // {id, page, xPt, yPt, xMm, yMm, text}
  const [sampleText, setSampleText] = useState<string>("ตัวอย่างข้อความ");
  const [fontSize, setFontSize] = useState<number>(10); // Font size in points
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left'); // Text alignment for new texts
  const [fontWeight, setFontWeight] = useState<'normal' | 'bold'>('normal'); // Font weight for new texts
  const [dragging, setDragging] = useState<string | null>(null); // ID of point being dragged
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggedItem, setDraggedItem] = useState<string | null>(null); // ID of list item being dragged
  const [dragOverItem, setDragOverItem] = useState<string | null>(null); // ID of item being dragged over
  const [isLoaded, setIsLoaded] = useState<boolean>(false); // Track if localStorage has been loaded
  const [editingPositions, setEditingPositions] = useState<{ [key: string]: { x: string; y: string } }>({}); // Track editing state for position inputs
  const [showLabels, setShowLabels] = useState<boolean>(true); // Toggle to show/hide order number labels
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null); // Track which label is being hovered
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null); // Track selected point for keyboard operations
  const [history, setHistory] = useState<Point[][]>([]); // History for undo
  const [historyIndex, setHistoryIndex] = useState<number>(-1); // Current position in history
  const [clipboard, setClipboard] = useState<Point | null>(null); // Clipboard for copy/paste

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfImageRef = useRef<ImageData | null>(null); // Store PDF image data

  // Load points from localStorage on mount (client-side only)
  useEffect(() => {
    if (typeof window !== 'undefined' && !isLoaded) {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          setPoints(JSON.parse(saved));
        }
      } catch (error) {
        console.error('Failed to load points from localStorage:', error);
      }
      setIsLoaded(true);
    }
  }, [isLoaded]);

  // Save points to localStorage whenever they change (but only after initial load)
  useEffect(() => {
    if (typeof window !== 'undefined' && isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(points));
      } catch (error) {
        console.error('Failed to save points to localStorage:', error);
      }
    }
  }, [points, isLoaded]);

  useEffect(() => {
    // Configure worker for Next.js environment using legacy build
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }, []);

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

      // Render PDF first
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      
      // Store the PDF-only image data
      pdfImageRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);

      // Then render text overlays for current page
      renderTextOverlays();
    };
    render();
  }, [pdf, pageNumber, scale]); // Remove points from dependencies to prevent re-rendering PDF

  // Optimized function to render text overlays only
  const renderTextOverlays = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pdfImageRef.current) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Restore the PDF background first
    ctx.putImageData(pdfImageRef.current, 0, 0);
    
    // Apply the transform for high DPI
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Render text overlays
    const currentPagePoints = points.filter((p) => p.page === pageNumber);
    
    currentPagePoints.forEach((point, index) => {
      const xCanvas = point.xPt * scale;
      const yCanvas = point.yPt * scale;
      
      // Find the global index (order number) of this point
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
      
      // Set text style
      ctx.save();
      const fontStyle = point.fontWeight === 'bold' ? 'bold' : 'normal';
      ctx.font = `${fontStyle} ${point.fontSize * scale}px "Angsana New", Arial, sans-serif`;
      
      // Set text alignment
      ctx.textAlign = point.textAlign;
      
      // Different colors for dragging vs selected vs normal state
      if (dragging === point.id) {
        ctx.fillStyle = '#3b82f6'; // Blue when being dragged
        ctx.strokeStyle = '#ffffff'; 
      } else if (selectedPoint === point.id) {
        ctx.fillStyle = '#3b82f6'; // Blue when selected
        ctx.strokeStyle = '#ffffff'; 
      } else {
        ctx.fillStyle = '#1f2937'; // Dark gray normal color
        ctx.strokeStyle = '#ffffff'; 
      }
      ctx.lineWidth = 2;
      
      // Calculate actual x position based on alignment
      let actualX = xCanvas;
      if (point.textAlign === 'center') {
        // For center alignment, x position stays as is (text centers around this point)
        actualX = xCanvas;
      } else if (point.textAlign === 'right') {
        // For right alignment, x position stays as is (text ends at this point)
        actualX = xCanvas;
      }
      // For left alignment, x position stays as is (text starts at this point)
      
      // Draw text with white outline first, then filled text
      ctx.strokeText(point.text || '(text)', actualX, yCanvas);
      ctx.fillText(point.text || '(text)', actualX, yCanvas);
      
      // Draw order number label above the text (only if showLabels is true)
      if (showLabels) {
        ctx.save();
        ctx.font = `bold ${Math.max(10, point.fontSize * scale * 0.6)}px Arial, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ef4444'; // Red background for label
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        
        const labelText = `#${orderNumber}`;
        const labelY = yCanvas - point.fontSize * scale - 2;
        
        // Draw label with background
        const labelMetrics = ctx.measureText(labelText);
        const labelWidth = labelMetrics.width;
        const labelHeight = Math.max(10, point.fontSize * scale * 0.6);
        const padding = 3;
        
        // Draw background rectangle for label
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(
          actualX - padding, 
          labelY - labelHeight - padding, 
          labelWidth + padding * 2, 
          labelHeight + padding * 2
        );
        
        // Draw label text
        ctx.fillStyle = '#ffffff';
        ctx.fillText(labelText, actualX, labelY);
        
        // Show tooltip with coordinates when hovering over this label
        if (hoveredLabel === point.id) {
          ctx.save();
          ctx.font = `12px Arial, sans-serif`;
          ctx.textAlign = 'left';
          
          const tooltipText = `X: ${point.xMm.toFixed(2)}mm, Y: ${point.yMm.toFixed(2)}mm`;
          const tooltipMetrics = ctx.measureText(tooltipText);
          const tooltipWidth = tooltipMetrics.width;
          const tooltipHeight = 14;
          const tooltipPadding = 6;
          const tooltipX = actualX + labelWidth + padding * 2 + 5;
          const tooltipY = labelY - labelHeight - padding;
          
          // Draw tooltip background
          ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
          ctx.fillRect(
            tooltipX - tooltipPadding,
            tooltipY - tooltipHeight - tooltipPadding,
            tooltipWidth + tooltipPadding * 2,
            tooltipHeight + tooltipPadding * 2
          );
          
          // Draw tooltip border
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.strokeRect(
            tooltipX - tooltipPadding,
            tooltipY - tooltipHeight - tooltipPadding,
            tooltipWidth + tooltipPadding * 2,
            tooltipHeight + tooltipPadding * 2
          );
          
          // Draw tooltip text
          ctx.fillStyle = '#ffffff';
          ctx.fillText(tooltipText, tooltipX, tooltipY - 2);
          
          ctx.restore();
        }
        
        ctx.restore();
      }
      
      ctx.restore();
    });
  }, [points, pageNumber, scale, dragging, showLabels, hoveredLabel, selectedPoint]);

  // Effect to handle text re-rendering without PDF re-rendering
  useEffect(() => {
    if (!pdf || !pdfImageRef.current) return;
    
    // Throttle updates during dragging for better performance
    if (dragging) {
      const timeoutId = setTimeout(() => {
        renderTextOverlays();
      }, 16); // ~60fps
      return () => clearTimeout(timeoutId);
    } else {
      // When not dragging, render immediately
      renderTextOverlays();
    }
  }, [pdf, dragging, renderTextOverlays]); // This effect only handles text rendering

  // Save to history when points change
  const saveToHistory = React.useCallback((newPoints: Point[]) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(newPoints)));
      return newHistory.slice(-50); // Keep last 50 states
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [historyIndex]);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if user is typing in an input field
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const ctrlKey = isMac ? e.metaKey : e.ctrlKey;

      // Copy (Cmd/Ctrl + C)
      if (ctrlKey && e.key === 'c' && selectedPoint) {
        e.preventDefault();
        const point = points.find(p => p.id === selectedPoint);
        if (point) {
          setClipboard(JSON.parse(JSON.stringify(point)));
          console.log('Copied point:', point);
        }
      }

      // Paste (Cmd/Ctrl + V)
      if (ctrlKey && e.key === 'v' && clipboard) {
        e.preventDefault();
        const newPoint = {
          ...clipboard,
          id: crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
          xMm: clipboard.xMm + 5, // Offset slightly
          yMm: clipboard.yMm + 5,
          xPt: (clipboard.xMm + 5) / PT_TO_MM,
          yPt: (clipboard.yMm + 5) / PT_TO_MM,
        };
        const newPoints = [...points, newPoint];
        setPoints(newPoints);
        saveToHistory(newPoints);
        setSelectedPoint(newPoint.id);
      }

      // Undo (Cmd/Ctrl + Z)
      if (ctrlKey && e.key === 'z' && !e.shiftKey && historyIndex > 0) {
        e.preventDefault();
        setHistoryIndex(prev => prev - 1);
        setPoints(history[historyIndex - 1]);
      }

      // Redo (Cmd/Ctrl + Shift + Z or Cmd/Ctrl + Y)
      if ((ctrlKey && e.shiftKey && e.key === 'z') || (ctrlKey && e.key === 'y')) {
        if (historyIndex < history.length - 1) {
          e.preventDefault();
          setHistoryIndex(prev => prev + 1);
          setPoints(history[historyIndex + 1]);
        }
      }

      // Arrow keys to move selected point
      if (selectedPoint && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const point = points.find(p => p.id === selectedPoint);
        if (!point) return;

        const step = e.shiftKey ? 10 : 1; // Hold Shift for larger steps
        let newXMm = point.xMm;
        let newYMm = point.yMm;

        switch (e.key) {
          case 'ArrowLeft':
            newXMm -= step;
            break;
          case 'ArrowRight':
            newXMm += step;
            break;
          case 'ArrowUp':
            newYMm -= step;
            break;
          case 'ArrowDown':
            newYMm += step;
            break;
        }

        const newXPt = newXMm / PT_TO_MM;
        const newYPt = newYMm / PT_TO_MM;

        const newPoints = points.map(p =>
          p.id === selectedPoint
            ? { ...p, xPt: newXPt, yPt: newYPt, xMm: newXMm, yMm: newYMm }
            : p
        );
        setPoints(newPoints);
        saveToHistory(newPoints);
      }

      // Delete selected point (Delete or Backspace)
      if (selectedPoint && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        const newPoints = points.filter(p => p.id !== selectedPoint);
        setPoints(newPoints);
        saveToHistory(newPoints);
        setSelectedPoint(null);
      }

      // Escape to deselect
      if (e.key === 'Escape') {
        setSelectedPoint(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPoint, points, clipboard, history, historyIndex, saveToHistory]);

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const arr = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arr });
    const _pdf = await loadingTask.promise;
    setPdf(_pdf);
    setNumPages(_pdf.numPages);
    setPageNumber(1);
    setPoints([]); // reset saved points on new file
  };

  // CSS pixel → mm using current viewport scale
  const cssToMm = (xCss: number, yCss: number): { xMm: number; yMm: number } => ({
    xMm: (xCss / scale) * PT_TO_MM,
    yMm: (yCss / scale) * PT_TO_MM,
  });

  // Function to check if mouse is over a text point
  const getPointAtPosition = (x: number, y: number): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const currentPagePoints = points.filter((p) => p.page === pageNumber);
    
    for (const point of currentPagePoints) {
      const xCanvas = point.xPt * scale;
      const yCanvas = point.yPt * scale;
      
      // Create temporary canvas context to measure text
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      
      const fontStyle = point.fontWeight === 'bold' ? 'bold' : 'normal';
      ctx.font = `${fontStyle} ${point.fontSize * scale}px "Angsana New", Arial, sans-serif`;
      ctx.textAlign = point.textAlign;
      
      const textMetrics = ctx.measureText(point.text || '(text)');
      const textWidth = textMetrics.width;
      const textHeight = point.fontSize * scale;
      
      // Calculate text bounds based on alignment
      let textStartX = xCanvas;
      let textEndX = xCanvas + textWidth;
      
      if (point.textAlign === 'center') {
        textStartX = xCanvas - textWidth / 2;
        textEndX = xCanvas + textWidth / 2;
      } else if (point.textAlign === 'right') {
        textStartX = xCanvas - textWidth;
        textEndX = xCanvas;
      }
      
      // Check if mouse is within text bounds
      if (x >= textStartX && x <= textEndX && 
          y >= yCanvas - textHeight && y <= yCanvas) {
        return point;
      }
    }
    
    return null;
  };

  // Function to check if mouse is over a label
  const getLabelAtPosition = (x: number, y: number): Point | null => {
    if (!showLabels) return null;
    
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const currentPagePoints = points.filter((p) => p.page === pageNumber);
    
    for (const point of currentPagePoints) {
      const xCanvas = point.xPt * scale;
      const yCanvas = point.yPt * scale;
      
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      
      ctx.font = `bold ${Math.max(10, point.fontSize * scale * 0.6)}px Arial, sans-serif`;
      const globalIndex = points.findIndex(p => p.id === point.id);
      const labelText = `#${globalIndex + 1}`;
      const labelMetrics = ctx.measureText(labelText);
      const labelWidth = labelMetrics.width;
      const labelHeight = Math.max(10, point.fontSize * scale * 0.6);
      const padding = 3;
      const labelY = yCanvas - point.fontSize * scale - 2;
      
      // Check if mouse is within label bounds
      if (x >= xCanvas - padding && 
          x <= xCanvas - padding + labelWidth + padding * 2 &&
          y >= labelY - labelHeight - padding &&
          y <= labelY - labelHeight - padding + labelHeight + padding * 2) {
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
    
    // If dragging, update point position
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
      // Check if hovering over label first
      const labelAtMouse = getLabelAtPosition(xCss, yCss);
      if (labelAtMouse) {
        setHoveredLabel(labelAtMouse.id);
        canvas.style.cursor = 'help';
      } else {
        setHoveredLabel(null);
        // Check if hovering over text and change cursor
        const pointAtMouse = getPointAtPosition(xCss, yCss);
        canvas.style.cursor = pointAtMouse ? 'move' : 'crosshair';
      }
    }
    
    const { xMm, yMm } = cssToMm(xCss, yCss);
    setCoords({ xCss, yCss, xMm, yMm });
  };

  const handlePointerEnter = () => setHovering(true);
  const handlePointerLeave = () => {
    setHovering(false);
    setDragging(null); // Stop dragging when leaving canvas
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xCss = clamp(e.clientX - rect.left, 0, rect.width);
    const yCss = clamp(e.clientY - rect.top, 0, rect.height);
    
    const pointAtMouse = getPointAtPosition(xCss, yCss);
    if (pointAtMouse) {
      // Select and start dragging
      setSelectedPoint(pointAtMouse.id);
      setDragging(pointAtMouse.id);
      const pointXCss = pointAtMouse.xPt * scale;
      const pointYCss = pointAtMouse.yPt * scale;
      setDragOffset({ x: xCss - pointXCss, y: yCss - pointYCss });
      e.preventDefault(); // Prevent text selection
    } else {
      // Deselect if clicking on empty area
      setSelectedPoint(null);
    }
  };

  const handlePointerUp = () => {
    if (dragging) {
      // Save to history after dragging
      saveToHistory(points);
    }
    setDragging(null);
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey) return; // pinch/trackpad zoom only
    e.preventDefault();
    const next = clamp(scale * (e.deltaY < 0 ? 1.1 : 0.9), 0.25, 6);
    setScale(Number(next.toFixed(3)));
  };

  // Save a point WITH text. Store coordinates in PDF points (scale-invariant)
  const handleClickSavePoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // Don't add new point if we were dragging
    if (dragging) return;
    
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xCss = clamp(e.clientX - rect.left, 0, rect.width);
    const yCss = clamp(e.clientY - rect.top, 0, rect.height);

    // Don't add new point if clicking on existing text
    const pointAtMouse = getPointAtPosition(xCss, yCss);
    if (pointAtMouse) return;

    // Convert CSS → PDF points using current scale; then to mm for display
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

  const resetPoints = () => {
    setPoints([]);
    setHistory([]);
    setHistoryIndex(-1);
    setSelectedPoint(null);
    // Clear localStorage when resetting
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        console.error('Failed to clear localStorage:', error);
      }
    }
  };
  const removePoint = (id: string) => {
    const newPoints = points.filter((p) => p.id !== id);
    setPoints(newPoints);
    saveToHistory(newPoints);
    if (selectedPoint === id) setSelectedPoint(null);
  };
  const updatePointText = (id: string, text: string) => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, text } : p)));
  const updatePointFontSize = (id: string, newFontSize: number) => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, fontSize: newFontSize } : p)));
  const updatePointTextAlign = (id: string, newTextAlign: 'left' | 'center' | 'right') => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, textAlign: newTextAlign } : p)));
  const updatePointFontWeight = (id: string, newFontWeight: 'normal' | 'bold') => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, fontWeight: newFontWeight } : p)));
  const updatePointLabel = (id: string, label: string) => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, label: label || undefined } : p)));
  
  // Functions to reorder points
  const movePointUp = (id: string) => {
    setPoints((prev) => {
      const index = prev.findIndex(p => p.id === id);
      if (index <= 0) return prev; // Already at top or not found
      
      const newArray = [...prev];
      [newArray[index - 1], newArray[index]] = [newArray[index], newArray[index - 1]];
      return newArray;
    });
  };

  const movePointDown = (id: string) => {
    setPoints((prev) => {
      const index = prev.findIndex(p => p.id === id);
      if (index < 0 || index >= prev.length - 1) return prev; // At bottom or not found
      
      const newArray = [...prev];
      [newArray[index], newArray[index + 1]] = [newArray[index + 1], newArray[index]];
      return newArray;
    });
  };

  // Drag and drop functions for list reordering
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedItem(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', (e.currentTarget as HTMLElement).outerHTML);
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

  const handleDragLeave = () => {
    setDragOverItem(null);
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
  
  // Function to sort points by different criteria
  const sortPointsBy = (criteria: 'order' | 'page' | 'x' | 'y') => {
    setPoints((prev) => {
      const sorted = [...prev];
      switch (criteria) {
        case 'page':
          return sorted.sort((a, b) => a.page - b.page);
        case 'x':
          return sorted.sort((a, b) => a.xMm - b.xMm);
        case 'y':
          return sorted.sort((a, b) => a.yMm - b.yMm);
        case 'order':
        default:
          return sorted; // Keep original order
      }
    });
  };

  // Function to update point position by mm coordinates
  const updatePointPosition = (id: string, xMm: number, yMm: number) => {
    const xPt = xMm / PT_TO_MM;
    const yPt = yMm / PT_TO_MM;
    setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, xPt, yPt, xMm, yMm } : p)));
  };

  return (
    <div className="w-full min-h-screen bg-slate-50 p-4">
      <div className="mx-auto max-w-7xl">
        {/* Top controls */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-2xl border bg-white px-4 py-2 shadow-sm hover:bg-gray-50 cursor-pointer">
            <span className="text-sm font-semibold text-slate-800">Upload PDF</span>
            <input type="file" accept="application/pdf" onChange={onUpload} className="hidden" />
          </label>

          <div className="flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 shadow-sm">
            <span className="text-sm font-medium text-slate-700">Font Size</span>
            <input
              type="number"
              className="w-16 rounded-md border px-2 py-1 text-slate-800 font-medium"
              min={6}
              max={48}
              step={1}
              value={fontSize}
              onChange={(e) => setFontSize(clamp(Number(e.target.value) || 12, 6, 48))}
            />
            <span className="text-xs text-slate-600">pt</span>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 shadow-sm">
            <span className="text-sm font-medium text-slate-700">Align</span>
            <div className="flex gap-1">
              <button
                className={`px-2 py-1 rounded text-xs ${textAlign === 'left' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                onClick={() => setTextAlign('left')}
                title="Align Left"
              >
                ◀
              </button>
              <button
                className={`px-2 py-1 rounded text-xs ${textAlign === 'center' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                onClick={() => setTextAlign('center')}
                title="Align Center"
              >
                ◆
              </button>
              <button
                className={`px-2 py-1 rounded text-xs ${textAlign === 'right' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                onClick={() => setTextAlign('right')}
                title="Align Right"
              >
                ▶
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 shadow-sm">
            <button
              className={`px-3 py-1 rounded text-sm font-medium ${fontWeight === 'bold' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
              onClick={() => setFontWeight(fontWeight === 'bold' ? 'normal' : 'bold')}
              title="Toggle Bold"
            >
              <strong>B</strong>
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 shadow-sm">
            <button
              className={`px-3 py-1 rounded text-sm font-medium ${showLabels ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
              onClick={() => setShowLabels(!showLabels)}
              title="Toggle Order Number Labels"
            >
              #
            </button>
            <span className="text-xs text-slate-600">{showLabels ? 'Labels On' : 'Labels Off'}</span>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 shadow-sm">
            <span className="text-sm font-medium text-slate-700">Scale</span>
            <input
              type="number"
              className="w-20 rounded-md border px-2 py-1 text-slate-800 font-medium"
              min={0.25}
              max={6}
              step={0.05}
              value={scale}
              onChange={(e) => setScale(clamp(Number(e.target.value) || 1, 0.25, 6))}
            />
          </div>

          {pdf && (
            <div className="flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 shadow-sm">
              <span className="text-sm font-medium text-slate-700">Page</span>
              <input
                type="number"
                className="w-20 rounded-md border px-2 py-1 text-slate-800 font-medium"
                min={1}
                max={numPages}
                value={pageNumber}
                onChange={(e) => setPageNumber(clamp(parseInt(e.target.value || "1", 10), 1, numPages))}
              />
              <span className="text-xs text-slate-600 font-medium">/ {numPages}</span>
            </div>
          )}
        </div>

        {/* Main split layout: canvas left, points panel right */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_380px]">
          {/* Left: PDF viewer + overlay */}
          <div
            className="relative overflow-auto rounded-2xl border bg-white p-4 shadow"
            onWheel={handleWheelZoom}
          >
            {!pdf ? (
              <div className="grid h-[70vh] place-items-center text-slate-400">
                <p className="text-sm">Upload a PDF to get started</p>
              </div>
            ) : (
              <div className="relative inline-block">
                <canvas
                  ref={canvasRef}
                  className="cursor-crosshair select-none rounded-md"
                  onPointerMove={handlePointerMove}
                  onPointerEnter={handlePointerEnter}
                  onPointerLeave={handlePointerLeave}
                  onPointerDown={handlePointerDown}
                  onPointerUp={handlePointerUp}
                  onClick={handleClickSavePoint}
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
                    <div className="absolute top-0 bottom-0 border-l" style={{ left: `${coords.xCss}px` }} />
                    <div className="absolute left-0 right-0 border-t" style={{ top: `${coords.yCss}px` }} />
                    <div
                      className="absolute -ml-1 -mt-1 h-2 w-2 rounded-full border bg-white"
                      style={{ left: `${coords.xCss}px`, top: `${coords.yCss}px` }}
                    />
                    
                    {/* Coordinate tooltip following cursor */}
                    <div
                      className="absolute bg-gray-900/90 text-white text-xs px-3 py-2 rounded-lg shadow-lg backdrop-blur-sm"
                      style={{
                        left: `${coords.xCss + 15}px`,
                        top: `${coords.yCss + 15}px`,
                        transform: coords.xCss > (canvasRef.current?.clientWidth || 0) - 150 ? 'translateX(-100%) translateX(-30px)' : 'none'
                      }}
                    >
                      <div className="flex gap-3 font-mono">
                        <div>
                          <span className="text-gray-400">X:</span> <span className="font-semibold">{coords.xMm.toFixed(2)}</span> mm
                        </div>
                        <div>
                          <span className="text-gray-400">Y:</span> <span className="font-semibold">{coords.yMm.toFixed(2)}</span> mm
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Saved points & text input */}
          <aside className="flex h-full min-h-[60vh] flex-col rounded-2xl border bg-white shadow">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-sm font-semibold">Saved Lines / Points</h2>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-slate-600">Sort:</span>
                  <button
                    className="rounded border px-2 py-1 text-xs text-slate-600 hover:bg-gray-50"
                    onClick={() => sortPointsBy('page')}
                    title="Sort by Page"
                  >
                    Page
                  </button>
                  <button
                    className="rounded border px-2 py-1 text-xs text-slate-600 hover:bg-gray-50"
                    onClick={() => sortPointsBy('x')}
                    title="Sort by X position"
                  >
                    X
                  </button>
                  <button
                    className="rounded border px-2 py-1 text-xs text-slate-600 hover:bg-gray-50"
                    onClick={() => sortPointsBy('y')}
                    title="Sort by Y position"
                  >
                    Y
                  </button>
                </div>
                <button
                  className="rounded-md border px-3 py-1 text-sm disabled:opacity-40 text-slate-800 font-medium hover:bg-gray-50"
                  onClick={resetPoints}
                  disabled={points.length === 0}
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Text to place */}
            <div className="border-b p-3">
              <label className="block text-xs text-slate-700 font-medium">Sample text to place</label>
              <input
                className="mt-1 w-full rounded-md border px-2 py-1 text-sm text-slate-800"
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                placeholder="ใส่ข้อความ แล้วคลิกบน PDF เพื่อปักข้อความ"
              />
              <p className="mt-1 text-[11px] text-slate-600">คลิกบน PDF เพื่อเพิ่มบรรทัดข้อความพร้อมตำแหน่ง X,Y (หน่วยมม.) ปรับขนาดฟอนต์ด้านบนก่อนเพิ่มข้อความใหม่ ลากข้อความในรายการเพื่อเปลี่ยนลำดับ</p>
            </div>

            <div className="flex-1 overflow-auto p-2">
              {points.length === 0 ? (
                <p className="px-2 py-4 text-sm text-slate-500">ยังไม่มีจุด กรอกข้อความด้านบนแล้วคลิกบน PDF เพื่อเพิ่ม</p>
              ) : (
                <ul className="space-y-2">
                  {points.map((p, i) => (
                    <li 
                      key={p.id} 
                      className={`rounded-xl border p-3 cursor-move transition-all ${
                        draggedItem === p.id ? 'opacity-50 scale-95' : ''
                      } ${
                        dragOverItem === p.id ? 'border-blue-400 bg-blue-50' : ''
                      } ${
                        selectedPoint === p.id ? 'border-blue-500 bg-blue-50 shadow-md' : ''
                      }`}
                      draggable
                      onClick={() => setSelectedPoint(p.id)}
                      onDragStart={(e) => handleDragStart(e, p.id)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleDragOver(e, p.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, p.id)}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg cursor-grab active:cursor-grabbing" title="Drag to reorder">⋮⋮</span>
                          <div className="font-mono text-[11px] text-slate-700 font-medium">#{i + 1} • Page {p.page}</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button className="rounded-md border px-2 py-1 text-xs text-slate-800 font-medium hover:bg-gray-50" onClick={() => removePoint(p.id)}>Remove</button>
                        </div>
                      </div>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="text-xs text-slate-700 font-medium">Label:</span>
                        <input
                          className="flex-1 rounded-md border px-2 py-1 text-xs text-slate-800"
                          value={p.label || ''}
                          onChange={(e) => updatePointLabel(p.id, e.target.value)}
                          placeholder={`#${i + 1}`}
                        />
                      </div>
                      <input
                        className="mb-2 w-full rounded-md border px-2 py-1 text-sm text-slate-800"
                        value={p.text}
                        onChange={(e) => updatePointText(p.id, e.target.value)}
                        placeholder="Text content"
                      />
                      <div className="mb-2 flex items-center gap-2">
                        <span className="text-xs text-slate-700 font-medium">Font Size:</span>
                        <input
                          type="number"
                          className="w-16 rounded-md border px-2 py-1 text-xs text-slate-800"
                          min={6}
                          max={48}
                          value={p.fontSize}
                          onChange={(e) => updatePointFontSize(p.id, clamp(Number(e.target.value) || 12, 6, 48))}
                        />
                        <span className="text-xs text-slate-600">pt</span>
                      </div>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="text-xs text-slate-700 font-medium">Align:</span>
                        <div className="flex gap-1">
                          <button
                            className={`px-2 py-1 rounded text-xs ${p.textAlign === 'left' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                            onClick={() => updatePointTextAlign(p.id, 'left')}
                          >
                            ◀
                          </button>
                          <button
                            className={`px-2 py-1 rounded text-xs ${p.textAlign === 'center' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                            onClick={() => updatePointTextAlign(p.id, 'center')}
                          >
                            ◆
                          </button>
                          <button
                            className={`px-2 py-1 rounded text-xs ${p.textAlign === 'right' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                            onClick={() => updatePointTextAlign(p.id, 'right')}
                          >
                            ▶
                          </button>
                        </div>
                        <button
                          className={`px-2 py-1 rounded text-xs font-bold ${p.fontWeight === 'bold' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                          onClick={() => updatePointFontWeight(p.id, p.fontWeight === 'bold' ? 'normal' : 'bold')}
                        >
                          B
                        </button>
                      </div>
                      <div className="mb-2 grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-slate-700 font-medium">X:</span>
                          <input
                            type="number"
                            className="w-full rounded-md border px-2 py-1 text-xs text-slate-800"
                            value={editingPositions[p.id]?.x ?? p.xMm.toFixed(2)}
                            onChange={(e) => setEditingPositions(prev => ({
                              ...prev,
                              [p.id]: { x: e.target.value, y: editingPositions[p.id]?.y ?? p.yMm.toFixed(2) }
                            }))}
                            onBlur={(e) => {
                              const value = Number(e.target.value);
                              if (!isNaN(value)) {
                                updatePointPosition(p.id, value, p.yMm);
                              }
                              setEditingPositions(prev => {
                                const { [p.id]: _, ...rest } = prev;
                                return rest;
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const value = Number((e.target as HTMLInputElement).value);
                                if (!isNaN(value)) {
                                  updatePointPosition(p.id, value, p.yMm);
                                }
                                setEditingPositions(prev => {
                                  const { [p.id]: _, ...rest } = prev;
                                  return rest;
                                });
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            step={0.1}
                          />
                          <span className="text-xs text-slate-600">mm</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-slate-700 font-medium">Y:</span>
                          <input
                            type="number"
                            className="w-full rounded-md border px-2 py-1 text-xs text-slate-800"
                            value={editingPositions[p.id]?.y ?? p.yMm.toFixed(2)}
                            onChange={(e) => setEditingPositions(prev => ({
                              ...prev,
                              [p.id]: { x: editingPositions[p.id]?.x ?? p.xMm.toFixed(2), y: e.target.value }
                            }))}
                            onBlur={(e) => {
                              const value = Number(e.target.value);
                              if (!isNaN(value)) {
                                updatePointPosition(p.id, p.xMm, value);
                              }
                              setEditingPositions(prev => {
                                const { [p.id]: _, ...rest } = prev;
                                return rest;
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const value = Number((e.target as HTMLInputElement).value);
                                if (!isNaN(value)) {
                                  updatePointPosition(p.id, p.xMm, value);
                                }
                                setEditingPositions(prev => {
                                  const { [p.id]: _, ...rest } = prev;
                                  return rest;
                                });
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            step={0.1}
                          />
                          <span className="text-xs text-slate-600">mm</span>
                        </div>
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        Position: {p.xMm.toFixed(2)}mm, {p.yMm.toFixed(2)}mm
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {points.length > 0 && (
              <div className="border-t p-3 text-right">
                <button
                  className="rounded-md border px-3 py-1 text-sm text-slate-800 font-medium hover:bg-gray-50"
                  onClick={() => {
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
                  }}
                >
                  Export CSV
                </button>
              </div>
            )}
          </aside>
        </div>

        <div className="mt-3 space-y-2">
          <p className="text-xs text-slate-500">
            Hint: Hold <kbd className="rounded border px-1">Ctrl</kbd> + scroll to zoom. Coordinates start from the top-left of the page. ข้อความที่บันทึกไว้จะสเกลตามหน้าปัจจุบันอัตโนมัติ. ลากไอคอน ⋮⋮ เพื่อเปลี่ยนลำดับรายการ.
          </p>
          <div className="text-xs text-slate-600 bg-slate-100 rounded-lg p-3">
            <div className="font-semibold mb-2">Keyboard Shortcuts:</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <div><kbd className="rounded border px-1 bg-white">Cmd/Ctrl+C</kbd> Copy selected</div>
              <div><kbd className="rounded border px-1 bg-white">Cmd/Ctrl+V</kbd> Paste</div>
              <div><kbd className="rounded border px-1 bg-white">Cmd/Ctrl+Z</kbd> Undo</div>
              <div><kbd className="rounded border px-1 bg-white">Cmd/Ctrl+Shift+Z</kbd> Redo</div>
              <div><kbd className="rounded border px-1 bg-white">Arrow Keys</kbd> Move selected (hold Shift for 10mm)</div>
              <div><kbd className="rounded border px-1 bg-white">Delete/Backspace</kbd> Delete selected</div>
              <div><kbd className="rounded border px-1 bg-white">Esc</kbd> Deselect</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
