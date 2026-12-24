import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import { Badge, Card, ProgressBar, SectionHeader, SetupNotice } from '@/components/ui';
import { RagSourcesPanel } from '@/components/ui/RagSourcesPanel';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { LearningTopic, QuizQuestion, RagSource } from '@/types';
import { formatShortDate } from '@/utils/format';

export function LearningCenterPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<'lessons' | 'quiz'>('lessons');
  const [selectedSlug, setSelectedSlug] = useState<string>('personal-finance-fundamentals');
  const [lessonChoice, setLessonChoice] = useState<number | null>(null);
  const [lessonChecked, setLessonChecked] = useState(false);

  // AI Quiz state
  const [quizTopic, setQuizTopic] = useState('Compound Interest');
  const [quizDifficulty, setQuizDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [aiQuizQuestions, setAiQuizQuestions] = useState<QuizQuestion[]>([]);
  const [aiQuizAnswers, setAiQuizAnswers] = useState<Record<number, number>>({});
  const [aiQuizResult, setAiQuizResult] = useState<{
    score_percentage: number;
    correct_answers: number;
    total_questions: number;
    results: Array<{
      id: number;
      question: string;
      options: string[];
      selected_index: number;
      correct_index: number;
      is_correct: boolean;
      explanation: string;
    }>;
  } | null>(null);
  const [aiQuizConfigured, setAiQuizConfigured] = useState<boolean | null>(null);
  const [quizRagSources, setQuizRagSources] = useState<RagSource[]>([]);
  const [quizLlmStatus, setQuizLlmStatus] = useState<string | null>(null);
  const [quizMessage, setQuizMessage] = useState<string | null>(null);

  const topicsQuery = useQuery({
    queryKey: ['learning-topics'],
    queryFn: async () =>
      (
        await api.get<{
          total_topics: number;
          completed_topics: number;
          progress_percentage: number;
          topics: LearningTopic[];
        }>('/learning/topics')
      ).data,
  });

  const progressQuery = useQuery({
    queryKey: ['learning-progress'],
    queryFn: async () =>
      (
        await api.get<{
          quiz_history: Array<{
            id: string;
            topic: string;
            difficulty: string;
            correct_answers: number;
            total_questions: number;
            score_percentage: number;
            created_at: string;
          }>;
        }>('/learning/progress')
      ).data,
  });

  const markCompleteMutation = useMutation({
    mutationFn: async (payload: { topic_slug: string; completed: boolean; quiz_score?: number }) =>
      (await api.post('/learning/progress', payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning-topics'] });
      queryClient.invalidateQueries({ queryKey: ['learning-progress'] });
      toast('Learning progress updated.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const generateQuizMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post<{
          ai_configured: boolean;
          llm_status?: string | null;
          questions: QuizQuestion[];
          rag_sources?: RagSource[];
          message?: string;
        }>('/learning/quiz', {
          topic: quizTopic,
          difficulty: quizDifficulty,
          num_questions: 5,
        })
      ).data,
    onSuccess: (data) => {
      setAiQuizConfigured(data.ai_configured);
      setQuizLlmStatus(data.llm_status || null);
      setQuizMessage(data.message || null);
      setQuizRagSources(data.rag_sources || []);
      setAiQuizResult(null);
      setAiQuizAnswers({});
      setAiQuizQuestions(data.questions || []);
      if (!data.ai_configured || data.llm_status === 'quota_exceeded') {
        toast('Generated a curriculum-grounded quiz (live LLM paused due to API key/quota).', 'info');
      } else if (data.questions.length === 0) {
        toast(data.message || 'Could not generate quiz right now.', 'error');
      }
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const submitQuizMutation = useMutation({
    mutationFn: async () => {
      const answers = aiQuizQuestions.map((_, i) => aiQuizAnswers[i] ?? -1);
      return (
        await api.post('/learning/quiz/submit', {
          topic: quizTopic,
          difficulty: quizDifficulty,
          questions: aiQuizQuestions,
          answers,
        })
      ).data;
    },
    onSuccess: (data) => {
      setAiQuizResult(data);
      queryClient.invalidateQueries({ queryKey: ['learning-progress'] });
      toast(`Quiz scored: ${data.score_percentage}%`, 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const topics = topicsQuery.data?.topics || [];
  const activeTopic = topics.find((t) => t.slug === selectedSlug) || topics[0];

  const handleSelectTopic = (slug: string) => {
    setSelectedSlug(slug);
    setLessonChoice(null);
    setLessonChecked(false);
  };

  const handleCheckLessonQuiz = () => {
    if (lessonChoice === null || !activeTopic) return;
    setLessonChecked(true);
    const isCorrect = lessonChoice === activeTopic.quiz.correct_index;
    markCompleteMutation.mutate({
      topic_slug: activeTopic.slug,
      completed: true,
      quiz_score: isCorrect ? 100 : 0,
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Financial Learning Center"
        subtitle="Master 14 essential money topics in simple English, then test yourself with AI-powered quizzes."
        action={
          <div className="inline-flex bg-white border border-line rounded-control p-1 gap-0.5">
            <button
              type="button"
              onClick={() => setTab('lessons')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                tab === 'lessons' ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
              }`}
            >
              14 Core Lessons
            </button>
            <button
              type="button"
              onClick={() => setTab('quiz')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
                tab === 'quiz' ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
              }`}
            >
              AI Quiz Studio
            </button>
          </div>
        }
      />

      {/* Overall Progress */}
      {topicsQuery.data && (
        <Card className="py-4 px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-forest-subtle text-forest flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-charcoal">
                {topicsQuery.data.completed_topics} of {topicsQuery.data.total_topics} lessons completed
              </p>
              <p className="text-xs text-muted">Consistent reading builds lasting financial intuition.</p>
            </div>
          </div>
          <div className="w-full sm:w-56 space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-muted">Progress</span>
              <span className="text-forest tabular-nums">{topicsQuery.data.progress_percentage}%</span>
            </div>
            <ProgressBar value={topicsQuery.data.progress_percentage} />
          </div>
        </Card>
      )}

      {tab === 'lessons' && (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Topic list */}
          <Card className="lg:col-span-4 p-3 max-h-[680px] overflow-y-auto space-y-1">
            {topics.map((topic, idx) => (
              <button
                key={topic.slug}
                type="button"
                onClick={() => handleSelectTopic(topic.slug)}
                className={`w-full text-left px-3.5 py-3 rounded-control transition-colors flex items-start justify-between gap-2 ${
                  activeTopic?.slug === topic.slug
                    ? 'bg-forest-subtle text-forest'
                    : 'hover:bg-ivory text-charcoal'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <span className="text-gold-dark tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="truncate">{topic.title}</span>
                  </p>
                  <p className="text-[11px] text-muted mt-0.5">{topic.category} · {topic.read_time}</p>
                </div>
                {topic.completed && <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />}
              </button>
            ))}
          </Card>

          {/* Active lesson reader */}
          {activeTopic && (
            <Card className="lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="gold">{activeTopic.category}</Badge>
                    <Badge>{activeTopic.difficulty}</Badge>
                    <span className="text-xs text-muted">{activeTopic.read_time}</span>
                  </div>
                  <h2 className="font-heading text-2xl font-bold text-charcoal">{activeTopic.title}</h2>
                  <p className="text-sm text-muted mt-1">{activeTopic.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    markCompleteMutation.mutate({ topic_slug: activeTopic.slug, completed: !activeTopic.completed })
                  }
                  className={activeTopic.completed ? 'btn-secondary text-xs py-2' : 'btn-primary text-xs py-2'}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {activeTopic.completed ? 'Completed' : 'Mark Complete'}
                </button>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading font-semibold text-sm text-charcoal uppercase tracking-wider">Simple Explanation</h3>
                <p className="text-sm text-charcoal/90 leading-relaxed">{activeTopic.explanation}</p>
              </div>

              <div className="rounded-control bg-ivory border border-line p-4 space-y-1.5">
                <h3 className="font-heading font-semibold text-xs text-forest uppercase tracking-wider">Real-World Example</h3>
                <p className="text-sm text-charcoal leading-relaxed">{activeTopic.example}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {activeTopic.terminology.map((term) => (
                  <div key={term.term} className="rounded-control border border-line p-3.5 bg-white">
                    <p className="font-heading font-semibold text-sm text-forest">{term.term}</p>
                    <p className="text-xs text-muted mt-1 leading-relaxed">{term.definition}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="font-heading font-semibold text-sm text-charcoal uppercase tracking-wider">Practical Scenario</h3>
                <p className="text-sm text-muted leading-relaxed">{activeTopic.scenario}</p>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading font-semibold text-sm text-charcoal uppercase tracking-wider">Key Takeaways</h3>
                <ul className="space-y-1.5 text-sm text-charcoal">
                  {activeTopic.key_takeaways.map((kt) => (
                    <li key={kt} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-gold mt-2 shrink-0" />
                      <span>{kt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Short knowledge quiz */}
              <div className="rounded-card bg-ivory/70 border border-line p-5 space-y-4">
                <h3 className="font-heading font-semibold text-base text-charcoal">Quick Knowledge Check</h3>
                <p className="text-sm font-medium text-charcoal">{activeTopic.quiz.question}</p>
                <div className="space-y-2">
                  {activeTopic.quiz.options.map((opt, idx) => {
                    const selected = lessonChoice === idx;
                    const isRight = idx === activeTopic.quiz.correct_index;
                    let cls = 'border-line bg-white hover:border-forest/40';
                    if (lessonChecked && isRight) cls = 'border-success bg-success-subtle text-success';
                    else if (lessonChecked && selected && !isRight) cls = 'border-danger bg-danger-subtle text-danger';
                    else if (selected) cls = 'border-forest bg-forest-subtle text-forest';
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          if (!lessonChecked) setLessonChoice(idx);
                        }}
                        className={`w-full text-left px-4 py-2.5 rounded-control border text-sm transition-colors ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {!lessonChecked ? (
                  <button
                    type="button"
                    onClick={handleCheckLessonQuiz}
                    disabled={lessonChoice === null}
                    className="btn-primary py-2 text-xs"
                  >
                    Check Answer
                  </button>
                ) : (
                  <p className="text-xs text-charcoal bg-white border border-line rounded-lg px-3.5 py-2.5">
                    <strong>Explanation:</strong> {activeTopic.quiz.explanation}
                  </p>
                )}
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === 'quiz' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-dark" />
                <h2 className="font-heading font-semibold text-base text-charcoal">Generate AI-Powered Quiz</h2>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <select
                  className="input-field sm:col-span-2"
                  value={quizTopic}
                  onChange={(e) => setQuizTopic(e.target.value)}
                >
                  {topics.map((t) => (
                    <option key={t.slug} value={t.title}>{t.title}</option>
                  ))}
                </select>
                <select
                  className="input-field"
                  value={quizDifficulty}
                  onChange={(e) => setQuizDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => generateQuizMutation.mutate()}
                disabled={generateQuizMutation.isPending}
                className="btn-primary"
              >
                <Sparkles className="w-4 h-4" />
                {generateQuizMutation.isPending ? 'Generating with AI...' : 'Generate 5-Question Quiz'}
              </button>

              {(aiQuizConfigured === false || quizLlmStatus === 'quota_exceeded') && (
                <SetupNotice
                  title={quizLlmStatus === 'quota_exceeded' ? 'Live LLM paused (429 quota) — showing curriculum-grounded quiz' : 'AI Provider Not Configured — showing curriculum-grounded quiz'}
                  description={
                    quizMessage ||
                    'Add OPENAI_API_KEY credits or a Gemini key in .env to switch to freshly generated dynamic AI MCQs.'
                  }
                />
              )}
              {quizRagSources.length > 0 && (
                <RagSourcesPanel sources={quizRagSources} title="Curriculum Chunks Used for Quiz Grounding (RAG)" defaultOpen />
              )}
            </Card>

            {aiQuizQuestions.length > 0 && !aiQuizResult && (
              <Card className="space-y-6">
                {aiQuizQuestions.map((q, qIdx) => (
                  <div key={q.id} className="space-y-2.5 border-b border-line pb-5 last:border-b-0 last:pb-0">
                    <p className="font-heading font-semibold text-sm text-charcoal">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAiQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`text-left px-3.5 py-2.5 rounded-control border text-xs transition-colors ${
                            aiQuizAnswers[qIdx] === optIdx
                              ? 'border-forest bg-forest-subtle text-forest font-medium'
                              : 'border-line bg-white hover:border-forest/40'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => submitQuizMutation.mutate()}
                  disabled={Object.keys(aiQuizAnswers).length < aiQuizQuestions.length || submitQuizMutation.isPending}
                  className="btn-primary"
                >
                  {submitQuizMutation.isPending ? 'Scoring...' : 'Submit Quiz'}
                </button>
              </Card>
            )}

            {aiQuizResult && (
              <Card className="space-y-5">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div>
                    <h3 className="font-heading text-xl font-bold text-charcoal">
                      Score: {aiQuizResult.score_percentage}%
                    </h3>
                    <p className="text-xs text-muted">
                      {aiQuizResult.correct_answers} of {aiQuizResult.total_questions} correct
                    </p>
                  </div>
                  <Badge variant={aiQuizResult.score_percentage >= 70 ? 'success' : 'warning'}>
                    {aiQuizResult.score_percentage >= 70 ? 'Strong grasp' : 'Keep reviewing'}
                  </Badge>
                </div>
                {aiQuizResult.results.map((r, i) => (
                  <div key={r.id} className="rounded-control border border-line p-4 space-y-1.5 bg-ivory/50">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-charcoal">{i + 1}. {r.question}</p>
                      <Badge variant={r.is_correct ? 'success' : 'danger'}>{r.is_correct ? 'Correct' : 'Incorrect'}</Badge>
                    </div>
                    <p className="text-xs text-muted">
                      Correct answer: <strong className="text-charcoal">{r.options[r.correct_index]}</strong>
                    </p>
                    <p className="text-xs text-charcoal/85">{r.explanation}</p>
                  </div>
                ))}
              </Card>
            )}
          </div>

          <Card className="lg:col-span-4 h-fit">
            <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Quiz History</h2>
            {(progressQuery.data?.quiz_history || []).length === 0 ? (
              <p className="text-xs text-muted py-6 text-center">Completed AI quizzes will appear here.</p>
            ) : (
              <div className="space-y-2.5">
                {(progressQuery.data?.quiz_history || []).map((q) => (
                  <div key={q.id} className="rounded-control border border-line bg-ivory/50 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-charcoal truncate">{q.topic}</span>
                      <span className="font-bold text-forest tabular-nums">{q.score_percentage}%</span>
                    </div>
                    <p className="text-muted mt-0.5 capitalize">
                      {q.difficulty} · {q.correct_answers}/{q.total_questions} · {formatShortDate(q.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
