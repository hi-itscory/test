import React from 'react';
import type { Question } from '../types/Question';

interface QuestionCardProps {
  question: Question;
  selectedAnswer: number | null;
  onSelectAnswer: (answerIndex: number) => void;
  showExplanation: boolean;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  selectedAnswer,
  onSelectAnswer,
  showExplanation,
  isBookmarked,
  onToggleBookmark,
}) => {
  const getOptionStyle = (index: number): string => {
    if (!showExplanation) {
      return selectedAnswer === index ? 'selected' : '';
    }
    if (index === question.correctAnswer) {
      return 'correct';
    }
    if (selectedAnswer === index && index !== question.correctAnswer) {
      return 'incorrect';
    }
    return '';
  };

  return (
    <div className="question-card">
      <div className="question-header">
        <span className="topic-badge">{question.topic}</span>
        <span className={`difficulty-badge ${question.difficulty}`}>
          {question.difficulty}
        </span>
        <button
          className={`bookmark-btn ${isBookmarked ? 'bookmarked' : ''}`}
          onClick={onToggleBookmark}
          aria-label="Toggle bookmark"
        >
          {isBookmarked ? '★' : '☆'}
        </button>
      </div>

      <div className="question-text">
        <h2>Question {question.id}</h2>
        <p>{question.question}</p>
      </div>

      <div className="options">
        {question.options.map((option, index) => (
          <button
            key={index}
            className={`option ${getOptionStyle(index)}`}
            onClick={() => !showExplanation && onSelectAnswer(index)}
            disabled={showExplanation}
          >
            <span className="option-letter">
              {String.fromCharCode(65 + index)}.
            </span>
            <span className="option-text">{option}</span>
          </button>
        ))}
      </div>

      {showExplanation && (
        <div className="explanation">
          <h3>Explanation:</h3>
          <p>{question.explanation}</p>
          <p className="correct-answer">
            Correct Answer: {String.fromCharCode(65 + question.correctAnswer)}. {question.options[question.correctAnswer]}
          </p>
        </div>
      )}
    </div>
  );
};
