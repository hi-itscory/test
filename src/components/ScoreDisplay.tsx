import React from 'react';
import type { UserAnswer } from '../types/Question';

interface ScoreDisplayProps {
  userAnswers: UserAnswer[];
  totalQuestions: number;
  elapsedTime?: number;
  onRestart: () => void;
  onReviewBookmarked: () => void;
  onReviewIncorrect: () => void;
}

export const ScoreDisplay: React.FC<ScoreDisplayProps> = ({
  userAnswers,
  totalQuestions,
  elapsedTime,
  onRestart,
  onReviewBookmarked,
  onReviewIncorrect,
}) => {
  const correctCount = userAnswers.filter(a => a.isCorrect).length;
  const percentage = Math.round((correctCount / totalQuestions) * 100);
  const bookmarkedCount = userAnswers.filter(a => a.isBookmarked).length;
  const incorrectCount = userAnswers.filter(a => !a.isCorrect).length;

  const getPerformanceMessage = () => {
    if (percentage >= 90) return 'Excellent! Outstanding performance!';
    if (percentage >= 80) return 'Great job! You\'re well prepared!';
    if (percentage >= 70) return 'Good work! Keep studying!';
    if (percentage >= 60) return 'Fair performance. Review the topics you missed.';
    return 'Keep studying! Focus on your weak areas.';
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="score-display">
      <h2>Exam Results</h2>

      <div className="score-summary">
        <div className="score-circle">
          <div className="percentage">{percentage}%</div>
          <div className="score-fraction">{correctCount}/{totalQuestions}</div>
        </div>

        <p className="performance-message">{getPerformanceMessage()}</p>
      </div>

      {elapsedTime && (
        <div className="time-taken">
          Time taken: {formatTime(elapsedTime)}
        </div>
      )}

      <div className="score-breakdown">
        <div className="stat">
          <span className="stat-label">Correct:</span>
          <span className="stat-value correct">{correctCount}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Incorrect:</span>
          <span className="stat-value incorrect">{incorrectCount}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Bookmarked:</span>
          <span className="stat-value bookmarked">{bookmarkedCount}</span>
        </div>
      </div>

      <div className="action-buttons">
        <button onClick={onRestart} className="action-btn primary">
          Start New Exam
        </button>
        {incorrectCount > 0 && (
          <button onClick={onReviewIncorrect} className="action-btn">
            Review Incorrect ({incorrectCount})
          </button>
        )}
        {bookmarkedCount > 0 && (
          <button onClick={onReviewBookmarked} className="action-btn">
            Review Bookmarked ({bookmarkedCount})
          </button>
        )}
      </div>
    </div>
  );
};
