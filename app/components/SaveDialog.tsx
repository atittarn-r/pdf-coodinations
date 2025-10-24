// Save Dialog Component
"use client";

import React from 'react';

interface SaveDialogProps {
  show: boolean;
  onSave: () => void | Promise<void>;
  onDontSave: () => void;
  onCancel: () => void;
}

export const SaveDialog: React.FC<SaveDialogProps> = ({ show, onSave, onDontSave, onCancel }) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-white rounded-xl p-8 max-w-md shadow-2xl border border-gray-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
            <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900">บันทึกการเปลี่ยนแปลง?</h3>
        </div>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          คุณมีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก ต้องการบันทึกเป็นไฟล์ JSON ก่อนปิดหรือไม่?
        </p>
        <div className="flex gap-3 justify-end">
          <button
            className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium transition-colors"
            onClick={() => onDontSave()}
          >
            ไม่บันทึก
          </button>
          <button
            className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium transition-colors"
            onClick={() => onCancel()}
          >
            ยกเลิก
          </button>
          <button
            className="px-5 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-medium transition-colors shadow-sm"
            onClick={() => { void onSave(); }}
          >
            บันทึก
          </button>
        </div>
      </div>
    </div>
  );
};
