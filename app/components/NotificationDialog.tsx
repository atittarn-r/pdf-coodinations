// Generic notification dialog component for user feedback
"use client";

import React from 'react';

type NotificationTone = 'info' | 'warning' | 'error';

export interface NotificationDialogProps {
  show: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: NotificationTone;
  onConfirm: () => void;
}

const toneStyles: Record<NotificationTone, { iconBg: string; iconColor: string; iconPath: string }> = {
  info: {
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
    iconPath: 'M13 16h-1v-4h-1m1-4h.01M12 20c4.418 0 8-3.582 8-8s-3.582-8-8-8-8 3.582-8 8 3.582 8 8 8z',
  },
  warning: {
    iconBg: 'bg-orange-100',
    iconColor: 'text-orange-600',
    iconPath: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4m0 4h.01',
  },
  error: {
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
    iconPath: 'M12 9v4m0 4h.01M21 12A9 9 0 113 12a9 9 0 0118 0z',
  },
};

export const NotificationDialog: React.FC<NotificationDialogProps> = ({
  show,
  title,
  message,
  confirmLabel = 'ตกลง',
  tone = 'info',
  onConfirm,
}) => {
  if (!show) return null;

  const { iconBg, iconColor, iconPath } = toneStyles[tone];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="max-w-md rounded-xl border border-gray-200 bg-white p-7 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className={`flex h-12 w-12 items-center justify-center rounded-full ${iconBg}`}>
            <svg className={`h-6 w-6 ${iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={iconPath} />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        </div>
        <p className="mb-6 text-sm leading-relaxed text-gray-600">{message}</p>
        <div className="flex justify-end">
          <button
            onClick={onConfirm}
            className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white transition-colors hover:bg-blue-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
