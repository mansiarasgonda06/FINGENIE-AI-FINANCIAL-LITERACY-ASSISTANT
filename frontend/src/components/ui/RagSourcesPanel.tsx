import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Database } from 'lucide-react';
import { Badge } from '@/components/ui';
import type { RagSource } from '@/types';

export function RagSourcesPanel({
  sources,
  title = 'RAG Grounding Sources',
  defaultOpen = false,
}: {
  sources?: RagSource[];
  title?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (!sources || sources.length === 0) return null;

  return (
    <div className="rounded-control border border-line bg-ivory/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/60 transition-colors"
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-forest">
          <Database className="w-3.5 h-3.5 text-gold-dark" />
          {title} ({sources.length})
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted" /> : <ChevronDown className="w-3.5 h-3.5 text-muted" />}
      </button>

      {open && (
        <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-line/70">
          {sources.map((src) => (
            <div key={src.id} className="rounded-lg bg-white border border-line p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-charcoal">{src.title}</p>
                <div className="flex items-center gap-1.5">
                  {src.is_custom && <Badge variant="gold">Custom Doc</Badge>}
                  {typeof src.similarity_pct === 'number' && src.similarity_pct > 0 && (
                    <Badge variant="forest">{src.similarity_pct}% match</Badge>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted">
                {src.source}
                {src.retrieval_mode ? ` · ${src.retrieval_mode}` : ''}
              </p>
              {src.snippet && <p className="text-xs text-charcoal/85 leading-relaxed pt-1">{src.snippet}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
