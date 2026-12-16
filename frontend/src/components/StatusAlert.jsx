import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export function StatusAlert({ type = 'info', title, message }) {
  if (!message) return null;

  const styles = {
    error: 'bg-red-50 border-red-200 text-red-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    info: 'bg-sky-50 border-sky-200 text-[#102A43]',
  };

  const Icon =
    type === 'error'
      ? AlertCircle
      : type === 'success'
      ? CheckCircle2
      : Info;

  return (
    <div className={`flex items-start gap-3 p-3.5 rounded-xl border text-sm ${styles[type] || styles.info}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <div>
        {title && <div className="font-semibold mb-0.5">{title}</div>}
        <div>{message}</div>
      </div>
    </div>
  );
}

export function DisclaimerBanner({ text }) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#EEF5FB] border border-[#CBD9E6] text-xs text-[#334E68]">
      <Info className="w-4 h-4 text-[#1261A0] shrink-0 mt-0.5" />
      <span>
        <strong>Research Use Only:</strong>{' '}
        {text ||
          'Computational outputs and ML predictions are for biomedical research support and require experimental/clinical validation.'}
      </span>
    </div>
  );
}
