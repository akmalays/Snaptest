import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { useTracks } from '../hooks/useTracks';
import { Button, Input, Label, Badge } from '../components/ui';
import { Select } from '../components/ui/Select';
import { TrackIcon } from '../components/IconPicker';
import {
  Trash2,
  Type,
  ListOrdered,
  Loader2,
  Image as ImageIcon,
  X,
  Plus,
  Check,
  Upload,
  Info,
  Library,
  PackagePlus,
} from 'lucide-react';
import { Question, Quiz } from '../types';
import type { BankQuestion } from '../types';
import { supabase } from '../lib/supabase';
import { BankPickerModal } from '../components/BankPickerModal';

export function CustomTestBuilder({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, saveQuiz } = store;
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('20');
  const [rules, setRules] = useState('1. No cheating.\n2. System auto-submits.');
  const [proctorMode, setProctorMode] = useState(false);
  // School orgs are pure live-mode; public orgs (Career Prep) use catalog mode.
  const orgType = currentUser?.organizationType ?? 'school';
  // Track tagging is for public orgs only (Career Prep). Loaded from DB.
  const { tracks } = useTracks(currentUser?.organizationId);
  const [trackId, setTrackId] = useState<string | null>(null);
  // Public orgs run in catalog mode → publish quizzes by default so they show
  // up in the catalog immediately. School orgs use the live "Activate" flow
  // and don't need this flag.
  const [isPublished, setIsPublished] = useState(orgType === 'public');
  // Randomization config (Mode A: shuffle attached). Mode B (pool-from-bank)
  // is reserved in the schema but not exposed in the UI yet.
  const [randomize, setRandomize] = useState(false);
  const [poolSize, setPoolSize] = useState<string>(''); // empty string = "all"
  const [questions, setQuestions] = useState<Partial<Question>[]>([
    {
      id: '1',
      type: 'multiple-choice',
      text: '',
      options: ['', '', '', ''],
      correctAnswerIndex: 0,
      imageUrl: '',
      optionImages: ['', '', '', ''],
    },
  ]);
  // Bank-attached items live alongside `questions` but are rendered separately
  // (read-only here; admins edit the master copy in the Question Bank). On
  // save, these get written to the `quiz_bank_questions` junction.
  const [bankAttached, setBankAttached] = useState<BankQuestion[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  const addQuestion = (type: 'multiple-choice' | 'essay') => {
    const newQ: Partial<Question> = {
      id: Math.random().toString(36).substring(7),
      type,
      text: '',
      imageUrl: '',
      ...(type === 'multiple-choice'
        ? { options: ['', '', '', ''], correctAnswerIndex: 0, optionImages: ['', '', '', ''] }
        : { correctAnswerText: '' }),
    };
    setQuestions([...questions, newQ]);
  };

  const handleImageUpload = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (file.size > 500 * 1024) {
        toast({
          type: 'error',
          title: 'Image too large',
          description: 'Maximum 500KB per image. Compress and try again.',
        });
        reject(new Error('File too large'));
        return;
      }
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        toast({
          type: 'error',
          title: 'Unsupported format',
          description: 'Use JPG or PNG.',
        });
        reject(new Error('Invalid file type'));
        return;
      }
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const removeQuestion = (id: string) => {
    setQuestions(questions.filter((q) => q.id !== id));
  };

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions(questions.map((q) => (q.id === id ? { ...q, ...updates } : q)));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast({
        type: 'error',
        title: 'Missing title',
        description: 'Give your quiz a title before saving.',
      });
      return;
    }
    // Drop the auto-generated empty placeholder so a quiz built purely from
    // bank items doesn't fail the "no questions" check.
    const inlineFilled = questions.filter(
      (q) =>
        (q.text && q.text.trim().length > 0) ||
        (q.imageUrl && q.imageUrl.trim().length > 0),
    );
    if (inlineFilled.length === 0 && bankAttached.length === 0) {
      toast({
        type: 'error',
        title: 'No questions',
        description: 'Add at least one question or pick from the bank.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const userId = currentUser?.id && currentUser.id.includes('-') ? currentUser.id : null;

      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .insert({
          title,
          created_by: userId,
          description: 'Custom Created Quiz',
          organization_id: currentUser?.organizationId,
          proctor_mode: proctorMode,
          track_id: trackId,
          is_published: isPublished,
          randomize_questions: randomize,
          random_pool_size:
            randomize && poolSize.trim() && Number(poolSize) > 0
              ? Number(poolSize)
              : null,
        })
        .select()
        .single();

      if (quizError) throw quizError;

      if (inlineFilled.length > 0) {
        const questionsToInsert = inlineFilled.map((q) => ({
          quiz_id: quizData.id,
          type: q.type,
          text: q.text,
          options: q.options,
          correct_answer_index: q.correctAnswerIndex,
          correct_answer_text: q.correctAnswerText,
          image_url: q.imageUrl,
          option_images: q.optionImages,
        }));
        const { error: qError } = await supabase
          .from('questions')
          .insert(questionsToInsert);
        if (qError) throw qError;
      }

      // Bank-attached items go into the junction. Inline questions come first
      // (positions 0..N-1), bank items follow.
      if (bankAttached.length > 0) {
        const baseOffset = inlineFilled.length;
        const linkRows = bankAttached.map((b, i) => ({
          quiz_id: quizData.id,
          bank_question_id: b.id,
          position: baseOffset + i,
        }));
        const { error: linkError } = await supabase
          .from('quiz_bank_questions')
          .insert(linkRows);
        if (linkError) throw linkError;
      }

      const fullQuiz: Quiz = {
        id: quizData.id,
        title,
        questions: inlineFilled as Question[],
        durationSeconds: parseInt(duration) * 60,
        rules,
        proctorMode,
        trackId: trackId ?? undefined,
        isPublished,
        createdAt: Date.now(),
      };
      saveQuiz(fullQuiz);

      toast({
        type: 'success',
        title: 'Quiz saved',
        description: `"${title}" is ready to deploy.`,
      });

      setTitle('');
      setBankAttached([]);
      setRandomize(false);
      setPoolSize('');
      setQuestions([
        {
          id: '1',
          type: 'multiple-choice',
          text: '',
          options: ['', '', '', ''],
          correctAnswerIndex: 0,
          imageUrl: '',
          optionImages: ['', '', '', ''],
        },
      ]);
    } catch (error: any) {
      toast({ type: 'error', title: 'Save failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  const totalQuestions = questions.length;
  const mcqCount = questions.filter((q) => q.type === 'multiple-choice').length;
  const essayCount = questions.filter((q) => q.type === 'essay').length;

  return (
    <div className="space-y-6 fade-in pb-24 md:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Test builder
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Compose a custom quiz with multiple-choice and essay questions.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <Button variant="secondary" onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Save draft
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Publish
          </Button>
        </div>
      </div>

      {/* Stats strip */}
      <div className="flex items-center gap-4 text-xs text-[var(--color-text-muted)]">
        <span className="tabular-nums">
          <span className="text-[var(--color-text)] font-medium">{totalQuestions}</span>{' '}
          {totalQuestions === 1 ? 'question' : 'questions'}
        </span>
        <span className="text-[var(--color-text-subtle)]">·</span>
        <span className="tabular-nums">{mcqCount} MCQ</span>
        <span className="text-[var(--color-text-subtle)]">·</span>
        <span className="tabular-nums">{essayCount} essay</span>
      </div>

      {/* Quiz settings */}
      <section className="surface p-4 md:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_140px] gap-3">
          <div>
            <Label htmlFor="title">Quiz title</Label>
            <Input
              id="title"
              placeholder="e.g. Mid-term Mathematics"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="duration">Duration (min)</Label>
            <Input
              id="duration"
              type="number"
              min={1}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="font-mono"
            />
          </div>
        </div>
        <div>
          <Label htmlFor="rules">Rules &amp; instructions</Label>
          <textarea
            id="rules"
            className="input-field min-h-[80px] resize-y leading-relaxed"
            placeholder="What students should know before they start"
            value={rules}
            onChange={(e) => setRules(e.target.value)}
          />
        </div>

        {/* Track selector — for public orgs (Career Prep) */}
        {orgType !== 'school' && tracks.length > 0 && (
          <div>
            <Label htmlFor="track">Track</Label>
            <Select
              value={trackId ?? ''}
              onChange={(v) => setTrackId(v || null)}
              options={[
                { value: '', label: 'No track' },
                ...tracks
                  .filter((t) => t.isEnabled)
                  .map((t) => ({
                    value: t.id,
                    label: t.name,
                    icon: t.icon ? (
                      <TrackIcon
                        value={t.icon}
                        color={t.color}
                        className="w-3.5 h-3.5"
                      />
                    ) : undefined,
                  })),
              ]}
            />
            <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
              The quiz will appear in the catalog under this category filter.
            </p>
          </div>
        )}

        {/* Catalog publish toggle — only relevant for non-school orgs */}
        {orgType !== 'school' && (
          <label
            htmlFor="publish-toggle"
            className="flex items-start gap-3 p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 cursor-pointer hover:border-[var(--color-border-strong)] transition-colors"
          >
            <input
              id="publish-toggle"
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--color-text)]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-[var(--color-text)]">
                  Publish to catalog
                </span>
                <Badge variant={isPublished ? 'success' : 'muted'}>
                  {isPublished ? 'Live' : 'Draft'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                When on, this test appears in the catalog right away and users
                can take it any time.
              </p>
            </div>
          </label>
        )}

        {/* Proctor mode toggle */}
        <label
          htmlFor="proctor-toggle"
          className="flex items-start gap-3 p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 cursor-pointer hover:border-[var(--color-border-strong)] transition-colors"
        >
          <input
            id="proctor-toggle"
            type="checkbox"
            checked={proctorMode}
            onChange={(e) => setProctorMode(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[var(--color-text)]"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-[var(--color-text)]">
                Proctor mode
              </span>
              <Badge variant={proctorMode ? 'warning' : 'muted'}>
                {proctorMode ? 'On' : 'Off'}
              </Badge>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
              Track tab switching and suspicious activity. Auto-submits after repeated
              violations. Works on desktop and mobile (PWA recommended).
            </p>
          </div>
        </label>

        {/* Randomization */}
        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 p-3 space-y-3">
          <label
            htmlFor="randomize-toggle"
            className="flex items-start gap-3 cursor-pointer"
          >
            <input
              id="randomize-toggle"
              type="checkbox"
              checked={randomize}
              onChange={(e) => setRandomize(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--color-text)]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-[var(--color-text)]">
                  Randomize per attempt
                </span>
                <Badge variant={randomize ? 'info' : 'muted'}>
                  {randomize ? 'On' : 'Off'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                Each student sees the questions in a different order. Use the
                pool size to give them only a subset of all attached questions.
              </p>
            </div>
          </label>
          {randomize && (
            <div className="flex items-center gap-2 pl-7">
              <Label
                htmlFor="pool-size"
                className="!mb-0 shrink-0"
              >
                Pool size
              </Label>
              <Input
                id="pool-size"
                type="number"
                min={1}
                value={poolSize}
                onChange={(e) => setPoolSize(e.target.value)}
                placeholder="All"
                className="max-w-[120px]"
              />
              <span className="text-xs text-[var(--color-text-dim)]">
                Leave blank to shuffle without trimming.
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Tip */}
      <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-border)]">
        <Info className="w-3.5 h-3.5 text-[var(--color-text-dim)] mt-0.5 shrink-0" />
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
          Compress images before uploading. Maximum 500KB per image to keep tests
          loading fast.
        </p>
      </div>

      {/* From Question Bank */}
      {bankAttached.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Library className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
              <h3 className="text-sm font-medium text-[var(--color-text)]">
                From Question Bank
              </h3>
              <Badge variant="muted">{bankAttached.length}</Badge>
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              Add more
            </button>
          </div>
          <div className="space-y-1.5">
            {bankAttached.map((b, idx) => (
              <BankAttachedRow
                key={b.id}
                index={questions.filter((q) => (q.text || '').trim() || q.imageUrl).length + idx}
                item={b}
                onRemove={() =>
                  setBankAttached((prev) => prev.filter((x) => x.id !== b.id))
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Questions */}
      <div className="space-y-3">
        {questions.map((q, idx) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={idx}
            onUpdate={(updates) => updateQuestion(q.id!, updates)}
            onRemove={() => removeQuestion(q.id!)}
            onUpload={handleImageUpload}
            canRemove={questions.length > 1}
          />
        ))}
      </div>

      {/* Add buttons */}
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="secondary"
          onClick={() => addQuestion('multiple-choice')}
          className="w-full justify-center"
        >
          <Plus className="w-3.5 h-3.5" />
          MCQ
        </Button>
        <Button
          variant="secondary"
          onClick={() => addQuestion('essay')}
          className="w-full justify-center"
        >
          <Plus className="w-3.5 h-3.5" />
          Essay
        </Button>
        <Button
          variant="secondary"
          onClick={() => setPickerOpen(true)}
          className="w-full justify-center"
        >
          <PackagePlus className="w-3.5 h-3.5" />
          From Bank
        </Button>
      </div>

      {/* Bank picker modal */}
      {currentUser?.organizationId && (
        <BankPickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          organizationId={currentUser.organizationId}
          excludeIds={bankAttached.map((b) => b.id)}
          onConfirm={(picked) => {
            setBankAttached((prev) => {
              const seen = new Set(prev.map((p) => p.id));
              return [...prev, ...picked.filter((p) => !seen.has(p.id))];
            });
            setPickerOpen(false);
          }}
        />
      )}

      {/* Mobile sticky save bar */}
      <div className="sm:hidden fixed bottom-[60px] left-0 right-0 z-30 px-4 py-3 bg-[var(--color-bg)]/95 backdrop-blur border-t border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 justify-center"
          >
            Draft
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 justify-center"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Publish
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Question card ──────────────────────────────────────────────
function QuestionCard({
  question,
  index,
  onUpdate,
  onRemove,
  onUpload,
  canRemove,
}: {
  key?: string | number;
  question: Partial<Question>;
  index: number;
  onUpdate: (updates: Partial<Question>) => void;
  onRemove: () => void;
  onUpload: (file: File) => Promise<string>;
  canRemove: boolean;
}) {
  return (
    <article className="surface overflow-hidden">
      {/* Card header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface-2)]/30">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums">
            {String(index + 1).padStart(2, '0')}
          </span>
          <Badge variant="muted" className="capitalize">
            {question.type === 'multiple-choice' ? (
              <>
                <ListOrdered className="w-3 h-3" />
                MCQ
              </>
            ) : (
              <>
                <Type className="w-3 h-3" />
                Essay
              </>
            )}
          </Badge>
        </div>
        {canRemove && (
          <button
            onClick={onRemove}
            className="p-1.5 -mr-1 rounded text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-1)] transition-colors"
            aria-label="Remove question"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </header>

      <div className="p-4 md:p-5 space-y-4">
        {/* Question text */}
        <div>
          <Label htmlFor={`q-${question.id}-text`}>Question</Label>
          <textarea
            id={`q-${question.id}-text`}
            className="input-field min-h-[72px] resize-y leading-relaxed"
            placeholder="Type the question…"
            value={question.text || ''}
            onChange={(e) => onUpdate({ text: e.target.value })}
          />
        </div>

        {/* Question image */}
        <ImageField
          label="Question image"
          imageUrl={question.imageUrl}
          onChange={(url) => onUpdate({ imageUrl: url })}
          onUpload={onUpload}
        />

        {/* Type-specific */}
        {question.type === 'multiple-choice' ? (
          <div className="space-y-2">
            <Label>Options</Label>
            <div className="space-y-2">
              {question.options?.map((opt, oIdx) => (
                <OptionRow
                  key={oIdx}
                  letter={String.fromCharCode(65 + oIdx)}
                  value={opt}
                  imageUrl={question.optionImages?.[oIdx]}
                  isCorrect={question.correctAnswerIndex === oIdx}
                  onMarkCorrect={() => onUpdate({ correctAnswerIndex: oIdx })}
                  onChangeText={(text) => {
                    const newOpts = [...(question.options || ['', '', '', ''])];
                    newOpts[oIdx] = text;
                    onUpdate({ options: newOpts });
                  }}
                  onChangeImage={(url) => {
                    const newImg = [...(question.optionImages || ['', '', '', ''])];
                    newImg[oIdx] = url;
                    onUpdate({ optionImages: newImg });
                  }}
                  onUpload={onUpload}
                />
              ))}
            </div>
            <p className="text-xs text-[var(--color-text-dim)] mt-2">
              Tap the dot on the left to mark the correct answer.
            </p>
          </div>
        ) : (
          <div>
            <Label htmlFor={`q-${question.id}-key`}>Answer key / keywords</Label>
            <textarea
              id={`q-${question.id}-key`}
              className="input-field min-h-[80px] resize-y leading-relaxed"
              placeholder="Reference answer or keywords for grading"
              value={question.correctAnswerText || ''}
              onChange={(e) => onUpdate({ correctAnswerText: e.target.value })}
            />
          </div>
        )}
      </div>
    </article>
  );
}

// ─── Bank-attached row (read-only summary) ─────────────────────
function BankAttachedRow({
  index,
  item,
  onRemove,
}: {
  key?: string | number;
  index: number;
  item: BankQuestion;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)]">
      <span className="font-mono text-[10px] text-[var(--color-text-dim)] tabular-nums mt-0.5 w-6 shrink-0">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="info" className="text-[10px]">
            <Library className="w-2.5 h-2.5" />
            From bank
          </Badge>
          <Badge variant="muted" className="text-[10px] capitalize">
            {item.type === 'multiple-choice' ? 'MCQ' : 'Essay'}
          </Badge>
          {item.difficulty && (
            <Badge variant="outline" className="text-[10px] capitalize">
              {item.difficulty}
            </Badge>
          )}
          {item.topic && (
            <span className="text-[10px] text-[var(--color-text-dim)]">
              {item.topic}
            </span>
          )}
        </div>
        <p className="text-sm text-[var(--color-text)] leading-relaxed line-clamp-2">
          {item.text}
        </p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="shrink-0 p-1.5 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors"
        title="Detach from quiz"
        aria-label="Detach from quiz"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── Image field ────────────────────────────────────────────────
function ImageField({
  label,
  imageUrl,
  onChange,
  onUpload,
}: {
  label: string;
  imageUrl?: string;
  onChange: (url: string) => void;
  onUpload: (file: File) => Promise<string>;
}) {
  return (
    <div>
      <Label className="flex items-center gap-1.5">
        <ImageIcon className="w-3 h-3" />
        {label}
        <span className="text-[var(--color-text-subtle)] font-normal">· optional</span>
      </Label>

      {imageUrl ? (
        <div className="flex items-start gap-3">
          <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-2)] shrink-0">
            <img src={imageUrl} alt="Preview" className="w-full h-full object-contain" />
            <button
              onClick={() => onChange('')}
              className="absolute top-1 right-1 w-6 h-6 rounded-md bg-[var(--color-bg)]/80 hover:bg-[var(--color-danger)] hover:text-white text-[var(--color-text)] flex items-center justify-center transition-colors"
              aria-label="Remove image"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-[var(--color-text-dim)] truncate">
              {imageUrl.startsWith('data:') ? 'Uploaded image' : imageUrl}
            </p>
            <button
              onClick={() => onChange('')}
              className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors mt-1"
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            placeholder="Paste image URL"
            value={imageUrl || ''}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1"
          />
          <UploadButton onUpload={onUpload} onResult={onChange} />
        </div>
      )}
    </div>
  );
}

// ─── Option row (compact, mobile-first) ─────────────────────────
function OptionRow({
  letter,
  value,
  imageUrl,
  isCorrect,
  onMarkCorrect,
  onChangeText,
  onChangeImage,
  onUpload,
}: {
  key?: string | number;
  letter: string;
  value: string;
  imageUrl?: string;
  isCorrect: boolean;
  onMarkCorrect: () => void;
  onChangeText: (text: string) => void;
  onChangeImage: (url: string) => void;
  onUpload: (file: File) => Promise<string>;
}) {
  const [showImage, setShowImage] = useState<boolean>(!!imageUrl);

  return (
    <div
      className={`rounded-md border transition-colors ${
        isCorrect
          ? 'border-[var(--color-success)]/50 bg-[var(--color-success)]/5'
          : 'border-[var(--color-border)] bg-[var(--color-surface-1)]'
      }`}
    >
      <div className="flex items-stretch gap-2 p-2">
        <button
          onClick={onMarkCorrect}
          className={`shrink-0 w-9 h-9 rounded-md border flex items-center justify-center transition-colors ${
            isCorrect
              ? 'bg-[var(--color-success)] border-[var(--color-success)] text-white'
              : 'border-[var(--color-border-strong)] text-[var(--color-text-dim)] hover:border-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
          aria-label={`Mark option ${letter} as correct`}
          title={isCorrect ? 'Correct answer' : 'Mark as correct'}
        >
          {isCorrect ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <span className="text-xs font-medium">{letter}</span>
          )}
        </button>

        <input
          type="text"
          placeholder={`Option ${letter}`}
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          className="flex-1 min-w-0 h-9 px-3 rounded-md bg-transparent border border-transparent text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:bg-[var(--color-surface-2)] focus:border-[var(--color-border-strong)] focus:outline-none transition-colors"
        />

        {!showImage && !imageUrl && (
          <button
            onClick={() => setShowImage(true)}
            className="shrink-0 w-9 h-9 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors flex items-center justify-center"
            title="Add image to this option"
            aria-label={`Add image to option ${letter}`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {(showImage || imageUrl) && (
        <div className="px-2 pb-2 pl-13 sm:pl-13">
          <div className="ml-11 space-y-2">
            {imageUrl ? (
              <div className="flex items-start gap-2">
                <div className="relative w-16 h-16 rounded border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface-2)] shrink-0">
                  <img
                    src={imageUrl}
                    alt={`Option ${letter}`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <button
                  onClick={() => {
                    onChangeImage('');
                    setShowImage(false);
                  }}
                  className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors mt-1"
                >
                  Remove image
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Image URL"
                  value={imageUrl || ''}
                  onChange={(e) => onChangeImage(e.target.value)}
                  className="flex-1 h-8 px-2 rounded bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:outline-none focus:border-[var(--color-border-strong)]"
                />
                <UploadButton
                  onUpload={onUpload}
                  onResult={onChangeImage}
                  size="sm"
                />
                <button
                  onClick={() => setShowImage(false)}
                  className="text-xs text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Upload button ──────────────────────────────────────────────
function UploadButton({
  onUpload,
  onResult,
  size = 'md',
}: {
  onUpload: (file: File) => Promise<string>;
  onResult: (url: string) => void;
  size?: 'sm' | 'md';
}) {
  const [isUploading, setIsUploading] = useState(false);
  const isSm = size === 'sm';

  return (
    <label
      className={`shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] font-medium transition-colors ${
        isSm ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm'
      } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
    >
      {isUploading ? (
        <Loader2 className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} animate-spin`} />
      ) : (
        <Upload className={isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      )}
      {!isSm && <span>Upload</span>}
      <input
        type="file"
        className="hidden"
        accept="image/png, image/jpeg, image/jpg"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setIsUploading(true);
          try {
            const base64 = await onUpload(file);
            onResult(base64);
          } catch (_err) {
            /* toast handled in onUpload */
          } finally {
            setIsUploading(false);
            e.target.value = '';
          }
        }}
      />
    </label>
  );
}
