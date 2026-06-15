import type { PlanQuestion } from '../types/Plan';

type Props = {
  questions: PlanQuestion[];
  answers: Record<string, string>;
  onEdit: (index: number) => void;
  onReset: () => void;
};

function buildMarkdown(questions: PlanQuestion[], answers: Record<string, string>) {
  const sections: Record<string, string[]> = {};
  questions.forEach((q) => {
    if (!sections[q.section]) sections[q.section] = [];
    const a = (answers[q.id] ?? '').trim();
    sections[q.section].push(`### ${q.title}\n\n${a.length > 0 ? a : '_(no answer yet)_'}\n`);
  });

  let md = `# Photography Project Plan\n\n`;
  md += `_Drafted ${new Date().toLocaleDateString()}_\n\n`;
  Object.entries(sections).forEach(([section, items]) => {
    md += `## ${section}\n\n`;
    md += items.join('\n');
    md += '\n';
  });
  return md;
}

export function Summary({ questions, answers, onEdit, onReset }: Props) {
  const grouped: Record<string, { q: PlanQuestion; index: number }[]> = {};
  questions.forEach((q, i) => {
    if (!grouped[q.section]) grouped[q.section] = [];
    grouped[q.section].push({ q, index: i });
  });

  const handleCopy = async () => {
    const md = buildMarkdown(questions, answers);
    try {
      await navigator.clipboard.writeText(md);
      alert('Plan copied to clipboard as Markdown.');
    } catch {
      alert('Copy failed — your browser may have blocked clipboard access.');
    }
  };

  const handleDownload = () => {
    const md = buildMarkdown(questions, answers);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `photography-plan-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;

  return (
    <div className="summary">
      <header className="summary-header">
        <h1>Your project plan</h1>
        <p className="summary-meta">
          {answeredCount} of {questions.length} questions answered
        </p>
        <div className="summary-actions">
          <button className="primary-btn" onClick={handleCopy}>
            Copy as Markdown
          </button>
          <button className="ghost-btn" onClick={handleDownload}>
            Download .md
          </button>
          <button className="ghost-btn" onClick={onReset}>
            Start a new plan
          </button>
        </div>
      </header>

      {Object.entries(grouped).map(([section, items]) => (
        <section key={section} className="summary-section">
          <h2>{section}</h2>
          {items.map(({ q, index }) => {
            const a = (answers[q.id] ?? '').trim();
            return (
              <div key={q.id} className="summary-item">
                <div className="summary-item-header">
                  <h3>{q.title}</h3>
                  <button className="summary-edit" onClick={() => onEdit(index)}>
                    Edit
                  </button>
                </div>
                <p className={`summary-answer${a.length === 0 ? ' empty' : ''}`}>
                  {a.length > 0 ? a : '— left blank —'}
                </p>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
