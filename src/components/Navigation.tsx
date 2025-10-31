import React from 'react';

interface NavigationProps {
  currentIndex: number;
  totalQuestions: number;
  onPrevious: () => void;
  onNext: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentIndex,
  totalQuestions,
  onPrevious,
  onNext,
  onSubmit,
  canSubmit,
}) => {
  return (
    <div className="navigation">
      <button
        onClick={onPrevious}
        disabled={currentIndex === 0}
        className="nav-btn"
      >
        ← Previous
      </button>

      <span className="progress-indicator">
        Question {currentIndex + 1} of {totalQuestions}
      </span>

      {currentIndex < totalQuestions - 1 ? (
        <button onClick={onNext} className="nav-btn">
          Next →
        </button>
      ) : (
        <button
          onClick={onSubmit}
          disabled={!canSubmit}
          className="nav-btn submit-btn"
        >
          Submit Answers
        </button>
      )}
    </div>
  );
};
