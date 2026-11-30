import { MessageCircleQuestion, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useApp } from '../state/store'

/** Questions the patient wants to raise at their next visit. Optionally scoped to one topic. */
export function Questions({ topicId, placeholder }: { topicId?: string; placeholder?: string }) {
  const { user, model, actions } = useApp()
  const [text, setText] = useState('')
  const list = topicId ? user.questions.filter((q) => q.topicId === topicId) : user.questions
  const topicName = (id?: string) => model.topics.find((t) => t.id === id)?.name

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    actions.addQuestion(value, topicId)
    setText('')
  }

  return (
    <div className="card flush">
      {list.length > 0 && (
        <div className="rows">
          {list.map((q) => (
            <div className="q" key={q.id}>
              <MessageCircleQuestion size={18} className="faint" style={{ marginTop: 2, flex: 'none' }} aria-hidden="true" />
              <p>
                {q.text}
                {!topicId && topicName(q.topicId) && <span className="term"> · {topicName(q.topicId)}</span>}
              </p>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => actions.removeQuestion(q.id)} aria-label={`Remove question: ${q.text}`}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      <form className="inline-form" onSubmit={submit} style={{ padding: 14, borderTop: list.length ? '1px solid var(--line)' : undefined }}>
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder ?? 'Write a question to bring to your visit'}
          aria-label="New question"
        />
        <button type="submit" className="btn" disabled={!text.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}
