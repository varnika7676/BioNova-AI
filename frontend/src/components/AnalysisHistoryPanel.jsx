import React from 'react';
import { Clock } from 'lucide-react';

export default function AnalysisHistoryPanel({ title = 'Recent Module History', items = [], renderSummary, onSelect }) {
  return (
    <section className="bionova-card p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-[#102A43] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#159A9C]" />
          {title}
        </h2>
        <span className="text-xs text-[#627D98]">{items.length} record(s)</span>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-[#627D98] py-4 text-center">
          No saved runs in this module yet. Run your first analysis above.
        </p>
      ) : (
        <div className="divide-y divide-[#E6EEF5] max-h-72 overflow-y-auto">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelect && onSelect(item)}
              className={`py-2.5 flex items-center justify-between gap-3 text-sm ${
                onSelect ? 'cursor-pointer hover:bg-[#F5F9FD] px-2 rounded-lg transition-colors' : ''
              }`}
            >
              <div className="min-w-0 flex-1">{renderSummary(item)}</div>
              <span className="text-xs text-[#627D98] shrink-0">
                {new Date(item.created_at).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
