import { useEffect, useState } from 'react';
import { planQuestions } from './data/planQuestions';
import { Sidebar } from './components/Sidebar';
import { QuestionStep } from './components/QuestionStep';
import { Summary } from './components/Summary';
import './App.css';

type Mode = 'intro' | 'planning' | 'summary';

const STORAGE_KEY = 'photo-planner:v1';

type Persisted = {
  mode: Mode;
  currentIndex: number;
  answers: Record<string, string>;
  dismissed: string[];
};

function loadState(): Persisted | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Persisted;
  } catch {
    return null;
  }
}

function App() {
  const initial = loadState();
  const [mode, setMode] = useState<Mode>(initial?.mode ?? 'intro');
  const [currentIndex, setCurrentIndex] = useState(initial?.currentIndex ?? 0);
  const [answers, setAnswers] = useState<Record<string, string>>(initial?.answers ?? {});
  const [dismissed, setDismissed] = useState<string[]>(initial?.dismissed ?? []);

  useEffect(() => {
    const data: Persisted = { mode, currentIndex, answers, dismissed };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [mode, currentIndex, answers, dismissed]);

  const handleStart = () => {
    setMode('planning');
    setCurrentIndex(0);
  };

  const handleChangeAnswer = (value: string) => {
    const q = planQuestions[currentIndex];
    setAnswers((prev) => ({ ...prev, [q.id]: value }));
  };

  const handleNext = () => {
    if (currentIndex < planQuestions.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  const handleFinish = () => setMode('summary');

  const handleJump = (index: number) => setCurrentIndex(index);

  const handleEditFromSummary = (index: number) => {
    setCurrentIndex(index);
    setMode('planning');
  };

  const handleReset = () => {
    if (!window.confirm('Start a fresh plan? Your current answers will be cleared.')) return;
    setMode('intro');
    setCurrentIndex(0);
    setAnswers({});
    setDismissed([]);
  };

  const handleDismissSuggestion = (key: string) => {
    setDismissed((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  if (mode === 'intro') {
    const hasProgress = Object.values(answers).some((v) => v.trim().length > 0);
    return (
      <div className="intro">
        <div className="intro-card">
          <div className="intro-eyebrow">Photography Project Planner</div>
          <h1>Let's plan your next project.</h1>
          <p>
            I'll walk you through a series of questions about your concept, logistics, craft,
            and constraints. Along the way, I may flag things that seem worth a second look —
            but your artistic view wins. You can skip, revise, or ignore me at any point.
          </p>
          <ul className="intro-points">
            <li>~14 questions across Vision, Output, Logistics, Craft, and Constraints.</li>
            <li>Your answers save automatically in this browser.</li>
            <li>At the end, you'll get a single-page plan you can copy or download.</li>
          </ul>
          <div className="intro-actions">
            <button className="primary-btn" onClick={handleStart}>
              {hasProgress ? 'Continue planning' : 'Begin'}
            </button>
            {hasProgress && (
              <button className="ghost-btn" onClick={handleReset}>
                Start over
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'summary') {
    return (
      <Summary
        questions={planQuestions}
        answers={answers}
        onEdit={handleEditFromSummary}
        onReset={handleReset}
      />
    );
  }

  const currentQuestion = planQuestions[currentIndex];

  return (
    <div className="layout">
      <Sidebar
        questions={planQuestions}
        currentIndex={currentIndex}
        answers={answers}
        onJump={handleJump}
      />
      <main className="main">
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${((currentIndex + 1) / planQuestions.length) * 100}%` }}
          />
        </div>
        <div className="progress-meta">
          Question {currentIndex + 1} of {planQuestions.length}
        </div>

        <QuestionStep
          question={currentQuestion}
          answer={answers[currentQuestion.id] ?? ''}
          onChange={handleChangeAnswer}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onFinish={handleFinish}
          isFirst={currentIndex === 0}
          isLast={currentIndex === planQuestions.length - 1}
          dismissedKeys={dismissed}
          onDismissSuggestion={handleDismissSuggestion}
        />

        <button className="link-btn" onClick={handleFinish}>
          Skip to plan summary →
        </button>
      </main>
    </div>
  );
}

export default App;
