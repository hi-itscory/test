import type { PlanQuestion } from '../types/Plan';

type Props = {
  questions: PlanQuestion[];
  currentIndex: number;
  answers: Record<string, string>;
  onJump: (index: number) => void;
};

export function Sidebar({ questions, currentIndex, answers, onJump }: Props) {
  const grouped: Record<string, { q: PlanQuestion; index: number }[]> = {};
  questions.forEach((q, i) => {
    if (!grouped[q.section]) grouped[q.section] = [];
    grouped[q.section].push({ q, index: i });
  });

  return (
    <aside className="sidebar">
      <div className="sidebar-title">Photography Project Planner</div>
      {Object.entries(grouped).map(([section, items]) => (
        <div key={section} className="sidebar-section">
          <div className="sidebar-section-title">{section}</div>
          <ul className="sidebar-list">
            {items.map(({ q, index }) => {
              const answered = (answers[q.id] ?? '').trim().length > 0;
              const isCurrent = index === currentIndex;
              return (
                <li key={q.id}>
                  <button
                    className={`sidebar-item${isCurrent ? ' current' : ''}${answered ? ' answered' : ''}`}
                    onClick={() => onJump(index)}
                  >
                    <span className="sidebar-dot" aria-hidden />
                    <span>{q.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </aside>
  );
}
