import { useState, useEffect } from 'react';
import { questionBank, topics } from './data/questionBank';
import type { Question, UserAnswer } from './types/Question';
import { QuestionCard } from './components/QuestionCard';
import { Navigation } from './components/Navigation';
import { ScoreDisplay } from './components/ScoreDisplay';
import { TopicFilter } from './components/TopicFilter';
import { Timer } from './components/Timer';
import './App.css';

type AppMode = 'setup' | 'exam' | 'results';
type ExamMode = 'study' | 'timed';

function App() {
  const [mode, setMode] = useState<AppMode>('setup');
  const [examMode, setExamMode] = useState<ExamMode>('study');
  const [selectedTopics, setSelectedTopics] = useState<string[]>(topics);
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Map<number, UserAnswer>>(new Map());
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<Set<number>>(new Set());
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  useEffect(() => {
    const filtered = questionBank.filter(q => selectedTopics.includes(q.topic));
    setFilteredQuestions(filtered);
  }, [selectedTopics]);

  const handleStartExam = () => {
    if (filteredQuestions.length === 0) {
      alert('Please select at least one topic!');
      return;
    }
    setMode('exam');
    setStartTime(new Date());
    setUserAnswers(new Map());
    setBookmarkedQuestions(new Set());
    setCurrentIndex(0);
    setShowExplanation(false);
  };

  const handleToggleTopic = (topic: string) => {
    setSelectedTopics(prev =>
      prev.includes(topic)
        ? prev.filter(t => t !== topic)
        : [...prev, topic]
    );
  };

  const handleSelectAllTopics = () => setSelectedTopics(topics);
  const handleDeselectAllTopics = () => setSelectedTopics([]);

  const handleSelectAnswer = (answerIndex: number) => {
    const question = filteredQuestions[currentIndex];
    const isCorrect = answerIndex === question.correctAnswer;

    setUserAnswers(prev => {
      const newAnswers = new Map(prev);
      newAnswers.set(question.id, {
        questionId: question.id,
        selectedAnswer: answerIndex,
        isCorrect,
        isBookmarked: bookmarkedQuestions.has(question.id),
      });
      return newAnswers;
    });

    if (examMode === 'study') {
      setShowExplanation(true);
    }
  };

  const handleToggleBookmark = () => {
    const questionId = filteredQuestions[currentIndex].id;
    setBookmarkedQuestions(prev => {
      const newBookmarks = new Set(prev);
      if (newBookmarks.has(questionId)) {
        newBookmarks.delete(questionId);
      } else {
        newBookmarks.add(questionId);
      }
      return newBookmarks;
    });

    // Update user answer if it exists
    const currentAnswer = userAnswers.get(questionId);
    if (currentAnswer) {
      setUserAnswers(prev => {
        const newAnswers = new Map(prev);
        newAnswers.set(questionId, {
          ...currentAnswer,
          isBookmarked: !bookmarkedQuestions.has(questionId),
        });
        return newAnswers;
      });
    }
  };

  const handleNext = () => {
    if (currentIndex < filteredQuestions.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setShowExplanation(false);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setShowExplanation(false);
    }
  };

  const handleSubmit = () => {
    if (userAnswers.size < filteredQuestions.length) {
      const confirmed = window.confirm(
        `You have only answered ${userAnswers.size} of ${filteredQuestions.length} questions. Submit anyway?`
      );
      if (!confirmed) return;
    }
    setMode('results');
  };

  const handleRestart = () => {
    setMode('setup');
    setCurrentIndex(0);
    setUserAnswers(new Map());
    setBookmarkedQuestions(new Set());
    setStartTime(null);
    setShowExplanation(false);
  };

  const handleReviewBookmarked = () => {
    const bookmarkedQs = filteredQuestions.filter(q => bookmarkedQuestions.has(q.id));
    setFilteredQuestions(bookmarkedQs);
    setMode('exam');
    setExamMode('study');
    setCurrentIndex(0);
    setShowExplanation(false);
  };

  const handleReviewIncorrect = () => {
    const incorrectQs = filteredQuestions.filter(q => {
      const answer = userAnswers.get(q.id);
      return answer && !answer.isCorrect;
    });
    setFilteredQuestions(incorrectQs);
    setMode('exam');
    setExamMode('study');
    setCurrentIndex(0);
    setShowExplanation(false);
  };

  const getElapsedTime = () => {
    if (!startTime) return 0;
    return Math.floor((Date.now() - startTime.getTime()) / 1000);
  };

  if (mode === 'setup') {
    return (
      <div className="app">
        <header className="app-header">
          <h1>Family Medicine Board Exam</h1>
          <p className="subtitle">Question Bank & Practice Exam</p>
        </header>

        <div className="setup-container">
          <TopicFilter
            topics={topics}
            selectedTopics={selectedTopics}
            onToggleTopic={handleToggleTopic}
            onSelectAll={handleSelectAllTopics}
            onDeselectAll={handleDeselectAllTopics}
          />

          <div className="exam-mode-selector">
            <h3>Exam Mode</h3>
            <label className="mode-option">
              <input
                type="radio"
                name="examMode"
                value="study"
                checked={examMode === 'study'}
                onChange={() => setExamMode('study')}
              />
              <span>
                <strong>Study Mode</strong> - See explanations immediately after answering
              </span>
            </label>
            <label className="mode-option">
              <input
                type="radio"
                name="examMode"
                value="timed"
                checked={examMode === 'timed'}
                onChange={() => setExamMode('timed')}
              />
              <span>
                <strong>Timed Exam</strong> - {filteredQuestions.length} questions, 90 minutes
              </span>
            </label>
          </div>

          <div className="start-exam">
            <button onClick={handleStartExam} className="start-btn">
              Start Exam ({filteredQuestions.length} questions)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'results') {
    return (
      <div className="app">
        <header className="app-header">
          <h1>Family Medicine Board Exam</h1>
        </header>

        <ScoreDisplay
          userAnswers={Array.from(userAnswers.values())}
          totalQuestions={filteredQuestions.length}
          elapsedTime={getElapsedTime()}
          onRestart={handleRestart}
          onReviewBookmarked={handleReviewBookmarked}
          onReviewIncorrect={handleReviewIncorrect}
        />
      </div>
    );
  }

  const currentQuestion = filteredQuestions[currentIndex];
  const currentAnswer = userAnswers.get(currentQuestion.id);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1>Family Medicine Board Exam</h1>
          {startTime && examMode === 'timed' && (
            <Timer
              startTime={startTime}
              timeLimit={90}
              onTimeUp={handleSubmit}
            />
          )}
          {startTime && examMode === 'study' && (
            <Timer startTime={startTime} />
          )}
        </div>
      </header>

      <div className="exam-container">
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{
              width: `${((currentIndex + 1) / filteredQuestions.length) * 100}%`,
            }}
          />
        </div>

        <QuestionCard
          question={currentQuestion}
          selectedAnswer={currentAnswer?.selectedAnswer ?? null}
          onSelectAnswer={handleSelectAnswer}
          showExplanation={showExplanation}
          isBookmarked={bookmarkedQuestions.has(currentQuestion.id)}
          onToggleBookmark={handleToggleBookmark}
        />

        <Navigation
          currentIndex={currentIndex}
          totalQuestions={filteredQuestions.length}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onSubmit={handleSubmit}
          canSubmit={userAnswers.size > 0}
        />
      </div>
    </div>
  );
}

export default App;
