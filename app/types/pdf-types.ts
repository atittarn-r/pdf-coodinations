// PDF Coordinate Viewer Types

export interface Point {
  id: string;
  page: number;
  xPt: number;
  yPt: number;
  xMm: number;
  yMm: number;
  text: string;
  fontSize: number;
  textAlign: 'left' | 'center' | 'right';
  fontWeight: 'normal' | 'bold';
  label?: string;
}

export interface Coords {
  xCss: number;
  yCss: number;
  xMm: number;
  yMm: number;
}

export interface PDFCache {
  pdfData: string; // base64 encoded PDF
  fileName: string;
  pageNumber: number;
  scale: number;
}

export interface SavedProject {
  pdfData?: string | number[];
  pdfDataEncoding?: 'base64' | 'array';
  pdfIncluded?: boolean;
  fileName: string;
  pageNumber?: number;
  scale?: number;
  points?: Point[];
}

export type TextAlign = 'left' | 'center' | 'right';
export type FontWeight = 'normal' | 'bold';
