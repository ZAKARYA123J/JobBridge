import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Briefcase,
  MessageCircle,
  Plus,
  Search,
  Send,
  UserRound,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import {
  useChatContacts,
  useConversationMessages,
  useConversations,
  useMarkConversationRead,
  useSendMessage,
  useStartConversation,
} from '../hooks/useChat'
import { useAuthStore } from '../stores/authStore'
import { cn, initials, timeAgo } from '../lib/format'
import { roleLabel } from '../lib/enums'

/* Soft, consistent avatar tones. Classes are written out in full so Tailwind keeps them. */
const AVATAR_TONES = [
  'bg-brand-100 text-brand-700',
  'bg-sky-100 text-sky-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-violet-100 text-violet-700',
  'bg-rose-100 text-rose-700',
]

function avatarTone(name = '') {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

function Avatar({ name, src, size = 'md', className }) {
  const sizes = {
    sm: 'h-8 w-8 text-[11px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-11 w-11 text-sm',
  }

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('shrink-0 rounded-full object-cover ring-1 ring-inset ring-black/5', sizes[size], className)}
      />
    )
  }

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset ring-black/5',
        sizes[size],
        avatarTone(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}

function sameDay(a, b) {
  return new Date(a).toDateString() === new Date(b).toDateString()
}

function dayLabel(value, locale) {
  const date = new Date(value)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return locale === 'fr-FR' ? "Aujourd'hui" : 'Today'
  if (date.toDateString() === yesterday.toDateString()) return locale === 'fr-FR' ? 'Hier' : 'Yesterday'
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}

function SearchField({ value, onChange, placeholder, label }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={label}
        className="h-10 w-full rounded-xl border border-transparent bg-slate-100 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100"
      />
    </div>
  )
}

export function MessagesPage() {
  const { t, i18n } = useTranslation()
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const activeId = conversationId ? Number(conversationId) : null
  const locale = i18n.language === 'fr' ? 'fr-FR' : 'en-GB'

  const [body, setBody] = useState('')
  const [search, setSearch] = useState('')
  const [contactsOpen, setContactsOpen] = useState(false)
  const [contactSearch, setContactSearch] = useState('')
  const bottomRef = useRef(null)

  const conversationsQuery = useConversations()
  const messagesQuery = useConversationMessages(activeId)
  const contactsQuery = useChatContacts({ enabled: contactsOpen })
  const markConversationRead = useMarkConversationRead()
  const sendMessage = useSendMessage()
  const startConversation = useStartConversation()

  const conversations = conversationsQuery.data?.data || []
  const contacts = contactsQuery.data?.data || []
  const messages = messagesQuery.data?.data || []

  const activeConversation = conversations.find((item) => item.id === activeId)

  const filteredConversations = conversations.filter((conversation) => {
    const query = search.trim().toLowerCase()
    if (!query) return true
    return (
      conversation.participant?.name?.toLowerCase().includes(query) ||
      conversation.offer?.title?.toLowerCase().includes(query) ||
      conversation.latest_message?.body?.toLowerCase().includes(query)
    )
  })

  const filteredContacts = contacts.filter((contact) => {
    const query = contactSearch.trim().toLowerCase()
    if (!query) return true
    return contact.name?.toLowerCase().includes(query) || contact.email?.toLowerCase().includes(query)
  })

  const { mutate: markRead } = markConversationRead

  useEffect(() => {
    if (activeId) markRead(activeId)
  }, [activeId, messages.length, markRead])

  useEffect(() => {
    if (activeId) bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [activeId, messages.length])

  useEffect(() => {
    if (!contactsOpen) return undefined
    function onKeyDown(event) {
      if (event.key === 'Escape') setContactsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [contactsOpen])

  async function handleSend(event) {
    event.preventDefault()
    const text = body.trim()
    if (!text || !activeId) return

    try {
      await sendMessage.mutateAsync({ conversationId: activeId, body: text })
      setBody('')
    } catch {
      toast.error(t('messages.sendError'))
    }
  }

  async function handleStartConversation(contact) {
    try {
      const conversation = await startConversation.mutateAsync({ participantId: contact.id })
      setContactsOpen(false)
      setContactSearch('')
      navigate(`/messages/${conversation.id}`)
    } catch {
      toast.error(t('messages.startError'))
    }
  }

  return (
    <div className="container-page max-w-6xl py-6">
      {/* Page header */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{t('messages.title')}</h1>
          <p className="mt-1 hidden max-w-xl text-sm text-slate-500 sm:block">{t('messages.description')}</p>
        </div>
        <button
          type="button"
          onClick={() => setContactsOpen(true)}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
        >
          <Plus className="h-4 w-4" />
          {t('messages.newMessage')}
        </button>
      </div>

      {/* Messenger shell */}
      <div className="mt-5 grid h-[calc(100vh-11rem)] min-h-[34rem] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.12)] lg:grid-cols-[360px_1fr]">
        {/* Conversation list */}
        <aside
          className={cn(
            'flex min-h-0 flex-col border-slate-200 bg-white',
            activeId ? 'hidden lg:flex lg:border-r' : 'flex',
          )}
        >
          <div className="p-3">
            <SearchField
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('messages.searchPlaceholder')}
              label={t('messages.searchAria')}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100">
            {conversationsQuery.isLoading ? (
              <div className="space-y-1 p-3" aria-label={t('messages.loadingChats')}>
                {[0, 1, 2, 3, 4].map((item) => (
                  <div key={item} className="flex animate-pulse items-center gap-3 rounded-lg px-2 py-3">
                    <span className="h-10 w-10 rounded-full bg-slate-100" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3 w-1/2 rounded bg-slate-100" />
                      <span className="block h-3 w-4/5 rounded bg-slate-100" />
                    </span>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <MessageCircle className="h-6 w-6" />
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {search ? t('messages.noMatching') : t('messages.noConversations')}
                </p>
                <p className="max-w-[16rem] text-xs leading-5 text-slate-500">
                  {search ? t('messages.noMatchingDesc') : t('messages.noConversationsDesc')}
                </p>
                {!search ? (
                  <button
                    type="button"
                    onClick={() => setContactsOpen(true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('messages.startConversation')}
                  </button>
                ) : null}
              </div>
            ) : (
              <ul>
                {filteredConversations.map((conversation) => {
                  const isActive = conversation.id === activeId
                  const unread = conversation.unread_count > 0
                  const name = conversation.participant?.name
                  return (
                    <li key={conversation.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setBody('')
                          navigate(`/messages/${conversation.id}`)
                        }}
                        aria-current={isActive ? 'true' : undefined}
                        className={cn(
                          'relative flex w-full items-center gap-3 px-4 py-3.5 text-left transition focus:outline-none focus-visible:bg-slate-50',
                          isActive ? 'bg-brand-50' : 'hover:bg-slate-50',
                        )}
                      >
                        {isActive ? (
                          <span className="absolute inset-y-0 left-0 w-[3px] bg-brand-600" aria-hidden="true" />
                        ) : null}
                        <Avatar name={name} src={conversation.participant?.avatar_url} size="lg" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span
                              className={cn(
                                'truncate text-sm text-slate-900',
                                unread ? 'font-semibold' : 'font-medium',
                              )}
                            >
                              {name || t('messages.conversation')}
                            </span>
                            <span
                              className={cn(
                                'shrink-0 text-[11px] tabular-nums',
                                unread ? 'font-semibold text-brand-700' : 'text-slate-400',
                              )}
                            >
                              {timeAgo(conversation.last_message_at || conversation.created_at)}
                            </span>
                          </span>
                          {conversation.offer?.title ? (
                            <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                              <Briefcase className="h-3 w-3 shrink-0" />
                              <span className="truncate">{conversation.offer.title}</span>
                            </span>
                          ) : null}
                          <span className="mt-1 flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                'truncate text-[13px]',
                                unread ? 'font-medium text-slate-800' : 'text-slate-500',
                              )}
                            >
                              {conversation.latest_message?.body || t('messages.noMessagesYet')}
                            </span>
                            {unread ? (
                              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">
                                {conversation.unread_count}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Conversation thread */}
        <section className={cn('min-h-0 min-w-0 flex-col bg-slate-50/60', activeId ? 'flex' : 'hidden lg:flex')}>
          {activeId ? (
            <>
              <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    setBody('')
                    navigate('/messages')
                  }}
                  className="-ml-1 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden"
                  aria-label={t('messages.backToConversations')}
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <Avatar
                  name={activeConversation?.participant?.name}
                  src={activeConversation?.participant?.avatar_url}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {activeConversation?.participant?.name || t('messages.conversation')}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {roleLabel(t, activeConversation?.participant) || t('messages.message')}
                  </p>
                </div>
                {activeConversation?.offer ? (
                  <Link
                    to={`/offers/${activeConversation.offer.id}`}
                    className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:inline-flex"
                  >
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    <span className="max-w-[14rem] truncate">{activeConversation.offer.title}</span>
                  </Link>
                ) : null}
              </header>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                {messagesQuery.isLoading ? (
                  <p className="py-10 text-center text-sm text-slate-500">{t('messages.loadingMessages')}</p>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
                      <MessageCircle className="h-6 w-6" />
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{t('messages.sayHello')}</p>
                    <p className="max-w-xs text-xs leading-5 text-slate-500">{t('messages.conversationStart')}</p>
                  </div>
                ) : (
                  <div className="mx-auto flex max-w-3xl flex-col">
                    {messages.map((message, index) => {
                      const previous = messages[index - 1]
                      const next = messages[index + 1]
                      const mine = message.sender?.id === user?.id
                      const newDay = !previous || !sameDay(previous.created_at, message.created_at)
                      const startsGroup =
                        newDay ||
                        previous.sender?.id !== message.sender?.id ||
                        new Date(message.created_at) - new Date(previous.created_at) > 5 * 60 * 1000
                      const endsGroup =
                        !next ||
                        !sameDay(next.created_at, message.created_at) ||
                        next.sender?.id !== message.sender?.id ||
                        new Date(next.created_at) - new Date(message.created_at) > 5 * 60 * 1000

                      return (
                        <div key={message.id}>
                          {newDay ? (
                            <div className={cn('flex justify-center', index === 0 ? 'pb-4' : 'py-4')}>
                              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-slate-500 shadow-sm ring-1 ring-slate-200">
                                {dayLabel(message.created_at, locale)}
                              </span>
                            </div>
                          ) : null}
                          <div
                            className={cn(
                              'flex items-end gap-2',
                              mine ? 'justify-end' : 'justify-start',
                              startsGroup && !newDay ? 'mt-3' : 'mt-0.5',
                            )}
                          >
                            {!mine ? (
                              endsGroup ? (
                                <Avatar
                                  name={message.sender?.name || activeConversation?.participant?.name}
                                  src={message.sender?.avatar_url || activeConversation?.participant?.avatar_url}
                                  size="sm"
                                />
                              ) : (
                                <span className="w-8 shrink-0" aria-hidden="true" />
                              )
                            ) : null}
                            <div
                              className={cn(
                                'max-w-[78%] px-3.5 py-2 text-sm leading-6 sm:max-w-[70%]',
                                mine
                                  ? 'bg-brand-600 text-white shadow-sm'
                                  : 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200',
                                'rounded-2xl',
                                mine && endsGroup && 'rounded-br-md',
                                !mine && endsGroup && 'rounded-bl-md',
                              )}
                            >
                              <p className="whitespace-pre-line break-words">{message.body}</p>
                              {endsGroup ? (
                                <p
                                  className={cn(
                                    'mt-0.5 text-right text-[10px] tabular-nums',
                                    mine ? 'text-brand-100' : 'text-slate-400',
                                  )}
                                >
                                  {new Date(message.created_at).toLocaleTimeString(locale, {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} className="border-t border-slate-200 bg-white p-3 sm:px-4">
                <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-4 pr-1.5 transition focus-within:border-brand-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100">
                  <input
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    placeholder={t('messages.messagePlaceholder')}
                    maxLength={2000}
                    aria-label={t('messages.messageAria')}
                    className="h-9 min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!body.trim() || sendMessage.isPending}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                    aria-label={t('messages.sendMessage')}
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                <MessageCircle className="h-8 w-8" />
              </span>
              <div>
                <p className="text-base font-semibold text-slate-900">{t('messages.selectConversation')}</p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-500">
                  {t('messages.selectConversationDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactsOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" />
                {t('messages.newMessage')}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* New conversation dialog */}
      {contactsOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label={t('messages.closeContacts')}
            onClick={() => setContactsOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('messages.newConversationAria')}
            className="relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl ring-1 ring-slate-900/5 sm:max-w-md sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t('messages.newMessage')}</h2>
                <p className="mt-0.5 text-sm text-slate-500">{t('messages.chooseSomeone')}</p>
              </div>
              <button
                type="button"
                onClick={() => setContactsOpen(false)}
                className="-mr-1.5 -mt-1 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label={t('messages.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-5 pb-3">
              <SearchField
                value={contactSearch}
                onChange={(event) => setContactSearch(event.target.value)}
                placeholder={t('messages.searchContacts')}
                label={t('messages.searchContactsAria')}
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100">
              {contactsQuery.isLoading ? (
                <p className="px-4 py-10 text-center text-sm text-slate-500">{t('messages.loadingContacts')}</p>
              ) : filteredContacts.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <UserRound className="h-6 w-6" />
                  </span>
                  <p className="mt-1 text-sm font-semibold text-slate-800">{t('messages.noContacts')}</p>
                  <p className="text-xs leading-5 text-slate-500">{t('messages.noContactsDesc')}</p>
                </div>
              ) : (
                <ul>
                  {filteredContacts.map((contact) => (
                    <li key={contact.id}>
                      <button
                        type="button"
                        onClick={() => handleStartConversation(contact)}
                        disabled={startConversation.isPending}
                        className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50 disabled:opacity-60"
                      >
                        <Avatar name={contact.name} src={contact.avatar_url} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-900">{contact.name}</span>
                          <span className="block truncate text-xs text-slate-500">
                            {roleLabel(t, contact) || contact.email}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}