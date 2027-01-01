import { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { StoryQuizQuestion } from '../data/prophetStories';

interface StoryQuizProps {
  questions: StoryQuizQuestion[];
  bestScore?: number | null;
  onComplete: (score: number, total: number) => void;
}

export function StoryQuiz({ questions, bestScore, onComplete }: StoryQuizProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const answeredCount = Object.keys(answers).length;
  const total = questions.length;
  const currentScore = questions.reduce(
    (sum, q, idx) => sum + (answers[idx] === q.correctIndex ? 1 : 0),
    0,
  );

  const handleSelect = (qIdx: number, optIdx: number) => {
    if (answers[qIdx] !== undefined) return; // Instant feedback locks answer per attempt
    const next = { ...answers, [qIdx]: optIdx };
    setAnswers(next);

    if (Object.keys(next).length === total) {
      const score = questions.reduce(
        (sum, q, idx) => sum + (next[idx] === q.correctIndex ? 1 : 0),
        0,
      );
      setSubmitted(true);
      onComplete(score, total);
    }
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div
      className="rounded-2xl border p-4"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">Knowledge Check Quiz</h3>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {answeredCount}/{total} answered
            {bestScore !== null && bestScore !== undefined
              ? ` · Best: ${bestScore}/${total}`
              : ''}
          </p>
        </div>

        {(answeredCount > 0 || submitted) && (
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
            }}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Retry</span>
          </button>
        )}
      </div>

      <div className="space-y-4">
        {questions.map((q, qIdx) => {
          const picked = answers[qIdx];
          const isAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <div
              key={q.question}
              className="rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
              }}
            >
              <p className="mb-2.5 text-xs font-semibold leading-snug">
                {qIdx + 1}. {q.question}
              </p>

              <div className="space-y-1.5">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRightOpt = optIdx === q.correctIndex;

                  let bg = 'var(--surface)';
                  let border = 'var(--border)';
                  let color = 'var(--text)';

                  if (isAnswered && isRightOpt) {
                    bg = 'var(--accent-soft)';
                    border = 'var(--accent)';
                    color = 'var(--accent)';
                  } else if (isAnswered && isPicked && !isRightOpt) {
                    bg = 'var(--danger-soft)';
                    border = 'var(--danger)';
                    color = 'var(--danger)';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelect(qIdx, optIdx)}
                      className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors"
                      style={{ backgroundColor: bg, borderColor: border, color }}
                    >
                      <span>{opt}</span>
                      {isAnswered && isRightOpt && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {isAnswered && isPicked && !isRightOpt && (
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <p
                  className="mt-2 rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: isCorrect ? 'var(--accent-soft)' : 'var(--danger-soft)',
                    color: isCorrect ? 'var(--accent)' : 'var(--danger)',
                  }}
                >
                  <strong>{isCorrect ? 'Correct! ' : 'Note: '}</strong>
                  {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {submitted && (
        <div
          className="mt-4 rounded-xl border p-3 text-center"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <p className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
            Score: {currentScore} / {total}
          </p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text)' }}>
            {currentScore === total
              ? 'MashaAllah — perfect reflection score! Progress saved offline.'
              : 'Best score saved offline. Tap Retry anytime to review.'}
          </p>
        </div>
      )}
    </div>
  );
}
