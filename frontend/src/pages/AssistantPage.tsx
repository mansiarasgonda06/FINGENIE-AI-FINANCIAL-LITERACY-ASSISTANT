import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import {
  Check,
  Copy,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Card, SetupNotice } from '@/components/ui';
import { RagSourcesPanel } from '@/components/ui/RagSourcesPanel';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { ChatConversation, ChatMessage } from '@/types';
import { formatShortDate } from '@/utils/format';

const SUGGESTED_PROMPTS = [
  'Explain compound interest.',
  'How can I save ₹5,000 monthly?',
  'What is an emergency fund?',
  'Explain SIP for beginners.',
  'What is the difference between FD and mutual funds?',
  'Help me understand my monthly expenses.',
];

export function AssistantPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const statusQuery = useQuery({
    queryKey: ['ai-status'],
    queryFn: async () =>
      (await api.get<{ ai_configured: boolean; provider?: string | null; model: string | null }>('/ai/status')).data,
  });

  const convosQuery = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: async () => (await api.get<ChatConversation[]>('/ai/conversations')).data,
  });

  const activeConvoQuery = useQuery({
    queryKey: ['ai-conversation', activeId],
    queryFn: async () => (await api.get<ChatConversation>(`/ai/conversations/${activeId}`)).data,
    enabled: Boolean(activeId),
  });

  const messages: ChatMessage[] = activeConvoQuery.data?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      const { data } = await api.post('/ai/chat', {
        message,
        conversation_id: activeId || undefined,
      });
      return data;
    },
    onSuccess: (data) => {
      setInput('');
      setActiveId(data.conversation_id);
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['ai-conversation', data.conversation_id] });
    },
    onError: (err) => {
      toast(getApiErrorMessage(err), 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/ai/conversations/${id}`);
      return id;
    },
    onSuccess: (deletedId) => {
      if (activeId === deletedId) setActiveId(null);
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      toast('Conversation cleared.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const handleSend = (text?: string) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || sendMutation.isPending) return;
    sendMutation.mutate(trimmed);
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast('Could not copy text.', 'error');
    }
  };

  return (
    <div className="min-h-[620px] lg:h-[calc(100vh-5rem)] flex flex-col lg:flex-row gap-5">
      {/* Conversations sidebar */}
      <Card className="lg:w-72 shrink-0 flex flex-col p-4 max-h-56 lg:max-h-none">
        <button
          type="button"
          onClick={() => setActiveId(null)}
          className="btn-primary w-full justify-center py-2.5 text-xs mb-4"
        >
          <MessageSquarePlus className="w-4 h-4" />
          New Conversation
        </button>

        <p className="text-[11px] uppercase tracking-wider font-semibold text-muted px-2 mb-2">History</p>
        <div className="flex-1 overflow-y-auto space-y-1">
          {(convosQuery.data || []).length === 0 ? (
            <p className="text-xs text-muted px-2 py-4">Your conversations will appear here.</p>
          ) : (
            (convosQuery.data || []).map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-control cursor-pointer transition-colors ${
                  activeId === c.id ? 'bg-forest-subtle text-forest' : 'hover:bg-ivory text-charcoal'
                }`}
                onClick={() => setActiveId(c.id)}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{c.title}</p>
                  <p className="text-[10px] text-muted">{formatShortDate(c.updated_at)}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteMutation.mutate(c.id);
                  }}
                  className="opacity-60 group-hover:opacity-100 text-muted hover:text-danger p-1"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Main Chat Panel */}
      <Card className="flex-1 flex flex-col p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-forest text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-gold" />
            </div>
            <div>
              <h1 className="font-heading font-semibold text-base text-charcoal">AI Financial Assistant</h1>
              <p className="text-[11px] text-muted">
                Educational guidance grounded in personal finance fundamentals
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={statusQuery.data?.ai_configured ? 'success' : 'gold'}>
              {statusQuery.data?.ai_configured
                ? `${(statusQuery.data.provider || 'AI').toUpperCase()} Connected`
                : 'Setup Needed'}
            </Badge>
            {activeId && (
              <button
                type="button"
                onClick={() => deleteMutation.mutate(activeId)}
                className="text-xs text-muted hover:text-danger flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-ivory"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {statusQuery.data && !statusQuery.data.ai_configured && (
            <SetupNotice
              title="Live AI provider is not configured yet"
              description="Add OPENAI_API_KEY or GEMINI_API_KEY in .env and restart the backend server. Conversations are still persisted so you can verify your setup cleanly."
            />
          )}

          {messages.length === 0 && !sendMutation.isPending && (
            <div className="py-8 max-w-2xl mx-auto text-center space-y-6">
              <div>
                <h2 className="font-heading text-xl font-bold text-charcoal">
                  Ask anything about personal finance
                </h2>
                <p className="text-sm text-muted mt-1.5">
                  I explain concepts in plain English, use Indian examples where helpful, and never recommend specific buy/sell trades.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 text-left">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="px-4 py-3 rounded-control border border-line bg-ivory/60 hover:bg-white hover:border-forest/40 text-xs font-medium text-charcoal transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3.5 text-sm ${
                  msg.role === 'user'
                    ? 'bg-forest text-white rounded-tr-sm'
                    : 'bg-ivory border border-line text-charcoal rounded-tl-sm'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <>
                    <div className="fg-prose">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-line/80 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.metadata_json?.llm_status === 'ok' && (
                            <Badge variant="success">LLM + RAG</Badge>
                          )}
                          {msg.metadata_json?.llm_status === 'quota_exceeded' && (
                            <Badge variant="warning">RAG Only (LLM Quota 429)</Badge>
                          )}
                          {msg.metadata_json?.llm_status === 'not_configured' && (
                            <Badge variant="gold">RAG Only (No API Key)</Badge>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-forest"
                        >
                          {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      {msg.metadata_json?.sources && msg.metadata_json.sources.length > 0 && (
                        <RagSourcesPanel sources={msg.metadata_json.sources} title="Retrieved RAG Context" />
                      )}
                    </div>
                  </>
                ) : (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                )}
              </div>
            </div>
          ))}

          {sendMutation.isPending && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-sm bg-ivory border border-line px-4 py-3 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-forest animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-forest animate-bounce [animation-delay:120ms]" />
                <span className="w-2 h-2 rounded-full bg-forest animate-bounce [animation-delay:240ms]" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="px-4 sm:px-6 py-4 border-t border-line bg-white"
        >
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              className="input-field flex-1"
              placeholder="Ask about compounding, budgets, emergency funds, SIP, or FD..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sendMutation.isPending}
            />
            <button type="submit" disabled={!input.trim() || sendMutation.isPending} className="btn-primary h-11 px-4">
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
          <p className="text-[10px] text-muted mt-2 text-center">
            Educational tool only. Verify tax and regulatory details on official sources (RBI, SEBI, Income Tax India).
          </p>
        </form>
      </Card>
    </div>
  );
}
