import { useMemo } from 'react';
import type { PlanQuestion } from '../types/Plan';

type Props = {
  question: PlanQuestion;
  answer: string;
  onChange: (value: string) => void;
  onNext: () => void;
  onPrevious: () => void;
  onFinish: () => void;
  isFirst: boolean;
  isLast: boolean;
  dismissedKeys: string[];
  onDismissSuggestion: (key: string) => void;
};

export function QuestionStep({
  question,
  answer,
  onChange,
  onNext,
  onPrevious,
  onFinish,
  isFirst,
  isLast,
  dismissedKeys,
  onDismissSuggestion,
}: Props) {
  const activeSuggestions = useMemo(() => {
    if (!question.suggestions) return [];
    return question.suggestions
      .map((s, i) => ({ ...s, key: `${question.id}:${i}` }))
      .filter((s) => s.trigger(answer) && !dismissedKeys.includes(s.key));
  }, [question, answer, dismissedKeys]);

  return (
    <div className="step">
      <div className="step-section">{question.section}</div>
      <h2 className="step-title">{question.title}</h2>
      <p className="step-prompt">{question.prompt}</p>

      {question.multiline ? (
        <textarea
          className="step-input"
          value={answer}
          onChange={(e) => onChange(e.target.value)}
          placeholder={question.placeholder}
          rows={6}
        />
      ) : (
        <input
          className="step-input"
          type="text"
          value={answer}
          onChange={(e) => onChange(e.target.value)}
          placeholder={question.placeholder}
        />
      )}

      {activeSuggestions.length > 0 && (
        <div className="suggestions">
          {activeSuggestions.map((s) => (
            <div className="suggestion" key={s.key}>
              <div className="suggestion-label">A thought</div>
              <div className="suggestion-message">{s.message}</div>
              <div className="suggestion-actions">
                <button
                  className="suggestion-dismiss"
                  onClick={() => onDismissSuggestion(s.key)}
                >
                  Got it — keeping my answer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="step-nav">
        <button onClick={onPrevious} disabled={isFirst} className="ghost-btn">
          ← Back
        </button>
        <div className="step-nav-right">
          {!isLast && (
            <button onClick={onNext} className="primary-btn">
              Next →
            </button>
          )}
          {isLast && (
            <button onClick={onFinish} className="primary-btn">
              Finish & review plan
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
