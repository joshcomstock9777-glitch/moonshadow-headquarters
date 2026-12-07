Failed to connect to bus: Operation not permitted
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import type { RoundtableMessage } from '../../lib/hqTypes'
import { timeAgo } from '../../lib/hq'

export default function ProjectConversation({ projectId }: { projectId: string }) {
  const [messages, setMessages] = useState<RoundtableMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [readError, setReadError] = useState('')
  const [writeError, setWriteError] = useState('')

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('roundtable_messages')
      .select('*').eq('project_id', projectId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100)
    setReadError(error?.message ?? '')
    if (data) setMessages([...data].reverse())
    setLoading(false)
  }, [projectId])

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), 5000)
    return () => window.clearInterval(timer)
  }, [refresh])

  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = input.trim()
    if (!message || saving) return
    setSaving(true)
    setWriteError('')
    const { error } = await supabase.from('roundtable_messages').insert({
      project_id: projectId,
      role: 'creator',
      message,
      addressed_to: 'everybody',
      kind: 'message',
    })
    if (error) setWriteError(error.message)
    else {
      setInput('')
      await refresh()
    }
    setSaving(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-ink-100">Project conversation</h2>
        <button type="button" className="btn-ghost" onClick={() => void refresh()}>Refresh</button>
      </div>
      <div className="card max-h-96 space-y-4 overflow-y-auto p-4">
        {loading && <p>Loading messages…</p>}
        {readError && <p role="alert">{readError}</p>}
        {!loading && !readError && !messages.length && <p>No messages yet.</p>}
        {messages.map((row) => (
          <article key={row.id}>
            <time dateTime={row.created_at} className="text-xs text-ink-400">{timeAgo(row.created_at)}</time>
            <p className="whitespace-pre-wrap break-words">{row.message}</p>
          </article>
        ))}
      </div>
      <form onSubmit={post} className="space-y-2">
        <label htmlFor="project-message" className="field-label">Message</label>
        <textarea id="project-message" className="field-textarea" rows={3} value={input}
          disabled={saving} onChange={(event) => setInput(event.target.value)}
          placeholder="Start with your name, then jump in…" />
        {writeError && <p role="alert">{writeError}</p>}
        <button type="submit" className="btn-primary" disabled={saving || !input.trim()}>
          {saving ? 'Posting…' : 'Post message'}
        </button>
      </form>
    </div>
  )
}
