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

export function MessagesPage() {
  const { t, i18n } = useTranslation()
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const activeId = conversationId ? Number(conversationId) : null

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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('messages.eyebrow')}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t('messages.title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {t('messages.description')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setContactsOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          {t('messages.newMessage')}
        </button>
      </div>

      <div className="mt-6 grid h-[calc(100vh-11rem)] min-h-[34rem] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[340px_1fr]">
        <aside
          className={cn(
            'flex min-h-0 flex-col border-slate-200 bg-white',
            activeId ? 'hidden lg:flex lg:border-r' : 'flex',
          )}
        >
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('messages.searchPlaceholder')}
                className="field-input pl-9"
                aria-label={t('messages.searchAria')}
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {conversationsQuery.isLoading ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">{t('messages.loadingChats')}</p>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <MessageCircle className="h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">
                  {search ? t('messages.noMatching') : t('messages.noConversations')}
                </p>
                <p className="text-xs text-slate-500">
                  {search ? t('messages.noMatchingDesc') : t('messages.noConversationsDesc')}
                </p>
                {!search ? (
                  <button
                    type="button"
                    onClick={() => setContactsOpen(true)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('messages.startConversation')}
                  </button>
                ) : null}
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const isActive = conversation.id === activeId
                return (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => {
                      setBody('')
                      navigate(`/messages/${conversation.id}`)
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0',
                      isActive ? 'bg-brand-50/70' : 'hover:bg-slate-50',
                    )}
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                      {initials(conversation.participant?.name)}
                      {conversation.unread_count > 0 ? (
                        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-brand-600" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-800">
                          {conversation.participant?.name || t('messages.conversation')}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {timeAgo(conversation.last_message_at || conversation.created_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'truncate text-xs',
                            conversation.unread_count > 0
                              ? 'font-semibold text-slate-700'
                              : 'text-slate-500',
                          )}
                        >
                          {conversation.latest_message?.body || t('messages.noMessagesYet')}
                        </span>
                        {conversation.unread_count > 0 ? (
                          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                            {conversation.unread_count}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        <section className={cn('min-h-0 min-w-0 flex-col', activeId ? 'flex' : 'hidden lg:flex')}>
          {activeId ? (
            <>
              <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    setBody('')
                    navigate('/messages')
                  }}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 lg:hidden"
                  aria-label={t('messages.backToConversations')}
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                  {initials(activeConversation?.participant?.name)}
                </span>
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
                    className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 sm:inline-flex"
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    <span className="max-w-[12rem] truncate">{activeConversation.offer.title}</span>
                  </Link>
                ) : null}
              </header>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-slate-50 px-4 py-4">
                {messagesQuery.isLoading ? (
                  <p className="py-8 text-center text-sm text-slate-500">{t('messages.loadingMessages')}</p>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <MessageCircle className="h-8 w-8 text-slate-300" />
                    <p className="text-sm font-medium text-slate-700">{t('messages.sayHello')}</p>
                    <p className="text-xs text-slate-500">
                      {t('messages.conversationStart')}
                    </p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const mine = message.sender?.id === user?.id
                    return (
                      <div
                        key={message.id}
                        className={cn('flex', mine ? 'justify-end' : 'justify-start')}
                      >
                        <div
                          className={cn(
                            'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-6 shadow-sm',
                            mine
                              ? 'rounded-br-md bg-brand-600 text-white'
                              : 'rounded-bl-md bg-white text-slate-700',
                          )}
                        >
                          <p className="whitespace-pre-line break-words">{message.body}</p>
                          <p
                            className={cn(
                              'mt-1 text-[10px]',
                              mine ? 'text-brand-100' : 'text-slate-400',
                            )}
                          >
                            {new Date(message.created_at).toLocaleTimeString(i18n.language === 'fr' ? 'fr-FR' : 'en-GB', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-slate-100 p-3"
              >
                <input
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder={t('messages.messagePlaceholder')}
                  maxLength={2000}
                  className="field-input"
                  aria-label={t('messages.messageAria')}
                />
                <button
                  type="submit"
                  disabled={!body.trim() || sendMessage.isPending}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={t('messages.sendMessage')}
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <MessageCircle className="h-7 w-7" />
              </span>
              <div>
                <p className="text-base font-semibold text-slate-800">{t('messages.selectConversation')}</p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {t('messages.selectConversationDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" />
                {t('messages.newMessage')}
              </button>
            </div>
          )}
        </section>
      </div>

      {contactsOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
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
            className="relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t('messages.newMessage')}</h2>
                <p className="mt-0.5 text-sm text-slate-500">{t('messages.chooseSomeone')}</p>
              </div>
              <button
                type="button"
                onClick={() => setContactsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label={t('messages.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-slate-100 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={contactSearch}
                  onChange={(event) => setContactSearch(event.target.value)}
                  placeholder={t('messages.searchContacts')}
                  className="field-input pl-9"
                  aria-label={t('messages.searchContactsAria')}
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {contactsQuery.isLoading ? (
                <p className="px-4 py-10 text-center text-sm text-slate-500">{t('messages.loadingContacts')}</p>
              ) : filteredContacts.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <UserRound className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">{t('messages.noContacts')}</p>
                  <p className="text-xs text-slate-500">
                    {t('messages.noContactsDesc')}
                  </p>
                </div>
              ) : (
                filteredContacts.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => handleStartConversation(contact)}
                    disabled={startConversation.isPending}
                    className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                      {initials(contact.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-800">
                        {contact.name}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {roleLabel(t, contact) || contact.email}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
