import { useEffect, useMemo, useRef, useState } from 'react'
import { MessageSquare, Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn, initials } from '../../lib/format'

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function InterviewChat({ messages = [], selfRole = '', onSend, disabled = false, className = '' }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const listRef = useRef(null)

  const sorted = useMemo(
    () => [...messages].sort((a, b) => (a.sequence || 0) - (b.sequence || 0)),
    [messages],
  )

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    list.scrollTop = list.scrollHeight
  }, [sorted.length])

  function handleSubmit(event) {
    event.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    const sent = onSend?.(trimmed)
    if (sent !== false) setText('')
  }

  return (
    <section className={cn('flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80', className)}>
      <div className="flex items-center gap-2 border-b border-white/10 px-3.5 py-3">
        <MessageSquare className="h-4 w-4 text-brand-300" />
        <h2 className="text-sm font-semibold text-white">{t('videoInterview.chat.title', { defaultValue: 'In-call chat' })}</h2>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3" aria-live="polite">
        {sorted.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            {t('videoInterview.chat.empty', { defaultValue: 'Messages are visible only to interview participants during this call.' })}
          </p>
        ) : (
          sorted.map((message) => {
            const isSelf = message.from?.role === selfRole
            return (
              <div key={message.id || `${message.sequence}-${message.sentAt}`} className={cn('flex gap-2', isSelf && 'flex-row-reverse')}>
                {!isSelf ? (
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-700 text-[10px] font-semibold text-slate-200">
                    {initials(message.from?.name || '') || '?'}
                  </span>
                ) : null}
                <div className={cn('max-w-[82%]', isSelf && 'text-right')}>
                  <div
                    className={cn(
                      'rounded-2xl px-3 py-2 text-xs leading-5 shadow-sm',
                      isSelf ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-slate-800 text-slate-100',
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {!isSelf ? `${message.from?.name || t('videoInterview.chat.participant', { defaultValue: 'Participant' })} · ` : ''}
                    {formatTime(message.sentAt)}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-white/10 bg-slate-950/50 p-3">
        <label htmlFor="interview-chat-input" className="sr-only">
          {t('videoInterview.chat.inputLabel', { defaultValue: 'Chat message' })}
        </label>
        <textarea
          id="interview-chat-input"
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              handleSubmit(event)
            }
          }}
          maxLength={2000}
          disabled={disabled}
          placeholder={t('videoInterview.chat.placeholder', { defaultValue: 'Write a message…' })}
          className="max-h-24 min-h-9 flex-1 resize-none rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500 focus:border-brand-400 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          aria-label={t('videoInterview.chat.send', { defaultValue: 'Send message' })}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  )
}
