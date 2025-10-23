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
}

interface Coords {
  xCss: number;
  yCss: number;
  xMm: number;
  yMm: number;
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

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

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfImageRef = useRef<ImageData | null>(null); // Store PDF image data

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
  const renderTextOverlays = () => {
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
    
    currentPagePoints.forEach((point) => {
      const xCanvas = point.xPt * scale;
      const yCanvas = point.yPt * scale;
      
      // Set text style
      ctx.save();
      const fontStyle = point.fontWeight === 'bold' ? 'bold' : 'normal';
      ctx.font = `${fontStyle} ${point.fontSize * scale}px Arial, sans-serif`;
      
      // Set text alignment
      ctx.textAlign = point.textAlign;
      
      // Different colors for dragging vs normal state
      if (dragging === point.id) {
        ctx.fillStyle = '#3b82f6'; // Blue when being dragged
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
      
      ctx.restore();
    });
  };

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
  }, [points, dragging, pageNumber, scale]); // This effect only handles text rendering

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
      ctx.font = `${fontStyle} ${point.fontSize * scale}px Arial, sans-serif`;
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
      // Check if hovering over text and change cursor
      const pointAtMouse = getPointAtPosition(xCss, yCss);
      canvas.style.cursor = pointAtMouse ? 'move' : 'crosshair';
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
      // Start dragging
      setDragging(pointAtMouse.id);
      const pointXCss = pointAtMouse.xPt * scale;
      const pointYCss = pointAtMouse.yPt * scale;
      setDragOffset({ x: xCss - pointXCss, y: yCss - pointYCss });
      e.preventDefault(); // Prevent text selection
    }
  };

  const handlePointerUp = () => {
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

    setPoints((prev) => [
      ...prev,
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
    ]);
  };

  const resetPoints = () => setPoints([]);
  const removePoint = (id: string) => setPoints((prev) => prev.filter((p) => p.id !== id));
  const updatePointText = (id: string, text: string) => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, text } : p)));
  const updatePointFontSize = (id: string, newFontSize: number) => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, fontSize: newFontSize } : p)));
  const updatePointTextAlign = (id: string, newTextAlign: 'left' | 'center' | 'right') => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, textAlign: newTextAlign } : p)));
  const updatePointFontWeight = (id: string, newFontWeight: 'normal' | 'bold') => setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, fontWeight: newFontWeight } : p)));
  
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

          <div className="ml-auto grid grid-cols-2 gap-3 rounded-2xl border bg-white px-4 py-2 shadow-sm">
            <div className="text-xs text-slate-700 font-medium">X (mm)</div>
            <div className="text-right font-mono text-slate-900 font-semibold">{coords.xMm.toFixed(2)}</div>
            <div className="text-xs text-slate-700 font-medium">Y (mm)</div>
            <div className="text-right font-mono text-slate-900 font-semibold">{coords.yMm.toFixed(2)}</div>
          </div>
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
                      }`}
                      draggable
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
                      <input
                        className="mb-2 w-full rounded-md border px-2 py-1 text-sm text-slate-800"
                        value={p.text}
                        onChange={(e) => updatePointText(p.id, e.target.value)}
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
                            value={p.xMm.toFixed(2)}
                            onChange={(e) => updatePointPosition(p.id, Number(e.target.value) || 0, p.yMm)}
                            step={0.1}
                          />
                          <span className="text-xs text-slate-600">mm</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-slate-700 font-medium">Y:</span>
                          <input
                            type="number"
                            className="w-full rounded-md border px-2 py-1 text-xs text-slate-800"
                            value={p.yMm.toFixed(2)}
                            onChange={(e) => updatePointPosition(p.id, p.xMm, Number(e.target.value) || 0)}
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
                    const csv = ["order,page,text,font_size,text_align,font_weight,x_mm,y_mm"].concat(
                      points.map((p, i) => `${i + 1},${p.page},"${(p.text || "").replaceAll('"', '""')}",${p.fontSize},${p.textAlign},${p.fontWeight},${p.xMm.toFixed(3)},${p.yMm.toFixed(3)}`)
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

        <p className="mt-3 text-xs text-slate-500">
          Hint: Hold <kbd className="rounded border px-1">Ctrl</kbd> + scroll to zoom. Coordinates start from the top-left of the page. ข้อความที่บันทึกไว้จะสเกลตามหน้าปัจจุบันอัตโนมัติ. ลากไอคอน ⋮⋮ เพื่อเปลี่ยนลำดับรายการ.
        </p>
      </div>
    </div>
  );
}
