import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, FileText, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { Badge, Card, SectionHeader } from '@/components/ui';
import { RagSourcesPanel } from '@/components/ui/RagSourcesPanel';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { RagSource } from '@/types';
import { formatShortDate } from '@/utils/format';

interface RagStatus {
  total_documents: number;
  builtin_documents: number;
  custom_documents_count: number;
  total_chunks: number;
  embedding_backend: string;
  dense_vectors_active: boolean;
  last_rebuilt: string | null;
  last_embedding_error: string | null;
  ai_configured: boolean;
  ai_provider: string | null;
  ai_model: string | null;
  custom_documents: Array<{
    doc_id: string;
    title: string;
    category: string;
    source: string;
    created_at: string;
    word_count: number;
    chunk_count: number;
  }>;
  builtin_catalog: Array<{
    doc_id: string;
    title: string;
    category: string;
    source: string;
  }>;
}

export function KnowledgeBasePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [queryText, setQueryText] = useState('How does compound interest work with SIP?');
  const [searchResults, setSearchResults] = useState<RagSource[]>([]);
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Personal Notes');

  const statusQuery = useQuery({
    queryKey: ['rag-status'],
    queryFn: async () => (await api.get<RagStatus>('/rag/status')).data,
  });

  const searchMutation = useMutation({
    mutationFn: async () =>
      (await api.post<{ results: RagSource[] }>('/rag/search', { query: queryText, top_k: 4 })).data,
    onSuccess: (data) => {
      setSearchResults(data.results || []);
      if (data.results.length === 0) toast('No matching chunks found for that query.', 'info');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      if (customTitle.trim()) fd.append('title', customTitle.trim());
      if (customCategory.trim()) fd.append('category', customCategory.trim());
      return (await api.post('/rag/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
    },
    onSuccess: (data) => {
      setCustomTitle('');
      if (fileRef.current) fileRef.current.value = '';
      queryClient.invalidateQueries({ queryKey: ['rag-status'] });
      toast(`Indexed "${data.document.title}" (${data.document.chunk_count} chunks).`, 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (docId: string) => api.delete(`/rag/documents/${encodeURIComponent(docId)}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rag-status'] });
      toast('Document removed and RAG index rebuilt.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const rebuildMutation = useMutation({
    mutationFn: async (attemptNeural: boolean) =>
      (await api.post<RagStatus>('/rag/rebuild', { attempt_neural_embeddings: attemptNeural })).data,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['rag-status'] });
      if (data.last_embedding_error) {
        toast('Rebuilt local TF-IDF vector index (neural embeddings unavailable: check API quota).', 'info');
      } else {
        toast(`Index rebuilt (${data.total_chunks} chunks · ${data.embedding_backend}).`, 'success');
      }
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const status = statusQuery.data;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Knowledge Base & RAG Inspector"
        subtitle="Inspect how FinGenie retrieves grounded context for Chat, Budgets, Expenses, Savings, and Quizzes."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => rebuildMutation.mutate(false)}
              disabled={rebuildMutation.isPending}
              className="btn-secondary py-2 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rebuildMutation.isPending ? 'animate-spin' : ''}`} />
              Rebuild Index
            </button>
            <button
              type="button"
              onClick={() => rebuildMutation.mutate(true)}
              disabled={rebuildMutation.isPending}
              className="btn-primary py-2 text-xs"
            >
              Try Neural Embeddings
            </button>
          </div>
        }
      />

      {/* Index Stats */}
      {status && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card>
            <p className="text-xs text-muted uppercase tracking-wider">Indexed Documents</p>
            <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-2">{status.total_documents}</p>
            <p className="text-xs text-muted mt-1">
              {status.builtin_documents} built-in · {status.custom_documents_count} custom
            </p>
          </Card>
          <Card>
            <p className="text-xs text-muted uppercase tracking-wider">Vector Chunks</p>
            <p className="font-heading text-2xl font-bold text-forest tabular-nums mt-2">{status.total_chunks}</p>
            <p className="text-xs text-muted mt-1">Sliding window (130 words, 25 overlap)</p>
          </Card>
          <Card>
            <p className="text-xs text-muted uppercase tracking-wider">Retrieval Backend</p>
            <p className="font-heading text-sm font-bold text-charcoal mt-3 break-words">{status.embedding_backend}</p>
            <p className="text-xs text-muted mt-1">
              {status.dense_vectors_active ? 'Dense + sparse hybrid' : 'Sublinear TF-IDF cosine'}
            </p>
          </Card>
          <Card className="bg-obsidian text-white border-white/10">
            <p className="text-xs text-white/70 uppercase tracking-wider">Connected LLM</p>
            <p className="font-heading text-lg font-bold text-gold mt-2 uppercase">
              {status.ai_provider || 'Not configured'}
            </p>
            <p className="text-xs text-white/60 mt-1">{status.ai_model || 'Set API key in .env'}</p>
          </Card>
        </div>
      )}

      {/* Interactive RAG Search Tester */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-forest" />
          <h2 className="font-heading font-semibold text-base text-charcoal">Live Retrieval Sandbox</h2>
        </div>
        <p className="text-xs text-muted">
          Test any finance question to see the exact chunks and similarity scores injected into FinGenie&apos;s LLM prompt.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            searchMutation.mutate();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              className="input-field pl-10"
              placeholder="Ask a test retrieval query..."
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
            />
          </div>
          <button type="submit" disabled={searchMutation.isPending} className="btn-primary">
            {searchMutation.isPending ? 'Searching...' : 'Retrieve Chunks'}
          </button>
        </form>

        {searchResults.length > 0 && (
          <RagSourcesPanel sources={searchResults} title="Top Retrieved Context Chunks" defaultOpen />
        )}
      </Card>

      {/* Upload Custom PDF/TXT/MD */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-forest" />
            <h2 className="font-heading font-semibold text-base text-charcoal">Add Custom Study Document</h2>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            Upload your own PDF, TXT, or MD financial notes, college handouts, or guides. FinGenie chunks and indexes
            them privately for your account&apos;s RAG queries.
          </p>
          <div className="space-y-3">
            <input
              type="text"
              className="input-field"
              placeholder="Document title (optional)"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
            <input
              type="text"
              className="input-field"
              placeholder="Category (e.g. Tax Notes)"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
            />
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadMutation.mutate(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="btn-primary w-full"
            >
              <Upload className="w-4 h-4" />
              {uploadMutation.isPending ? 'Chunking & Indexing...' : 'Upload PDF / TXT / MD'}
            </button>
          </div>
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <h2 className="font-heading font-semibold text-base text-charcoal">Your Custom Indexed Documents</h2>
          {(status?.custom_documents || []).length === 0 ? (
            <p className="text-xs text-muted py-6">
              No custom documents uploaded yet. Built-in curriculum guides and all 14 lessons are already indexed.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(status?.custom_documents || []).map((doc) => (
                <div
                  key={doc.doc_id}
                  className="flex items-center justify-between gap-3 rounded-control border border-line bg-ivory/50 px-4 py-3 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-forest shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-charcoal truncate">{doc.title}</p>
                      <p className="text-muted">
                        {doc.category} · {doc.chunk_count} chunks · {doc.word_count} words · {formatShortDate(doc.created_at)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(doc.doc_id)}
                    className="text-muted hover:text-danger p-1"
                    aria-label="Remove document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Built-in Corpus Catalog */}
      <Card>
        <h2 className="font-heading font-semibold text-base text-charcoal mb-3">
          Built-in Indexed Corpus ({status?.builtin_documents || 0} Documents)
        </h2>
        <div className="flex flex-wrap gap-2">
          {(status?.builtin_catalog || []).map((item) => (
            <Badge key={item.doc_id} variant={item.doc_id.startsWith('lesson:') ? 'forest' : 'gold'}>
              {item.title}
            </Badge>
          ))}
        </div>
      </Card>
    </div>
  );
}
