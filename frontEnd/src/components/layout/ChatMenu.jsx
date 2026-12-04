import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  MessageCircle,
  Plus,
  Send,
  UserRound,
} from 'lucide-react'
import toast from 'react-hot-toast'
import {
  useChatContacts,
  useConversationMessages,
  useConversations,
  useMarkConversationRead,
  useSendMessage,
  useStartConversation,
} from '../../hooks/useChat'
import { useAuthStore } from '../../stores/authStore'
import { useUiStore } from '../../stores/uiStore'
import { cn, initials, timeAgo } from '../../lib/format'

export function ChatMenu() {
  const user = useAuthStore((state) => state.user)
  const open = useUiStore((state) => state.chatOpen)
  const setOpen = useUiStore((state) => state.setChatOpen)
  const activeId = useUiStore((state) => state.chatTarget)
  const setActiveId = useUiStore((state) => state.setChatTarget)

  const [contactsOpen, setContactsOpen] = useState(false)
  const [body, setBody] = useState('')
  const wrapperRef = useRef(null)
  const bottomRef = useRef(null)

  const conversationsQuery = useConversations()
  const messagesQuery = useConversationMessages(activeId, { enabled: open })
  const contactsQuery = useChatContacts({ enabled: open && contactsOpen })
  const markConversationRead = useMarkConversationRead()
  const sendMessage = useSendMessage()
  const startConversation = useStartConversation()

  const conversations = conversationsQuery.data?.data || []
  const contacts = contactsQuery.data?.data || []
  const messages = messagesQuery.data?.data || []
  const activeConversation = conversations.find((item) => item.id === activeId)
  const unreadTotal = conversations.reduce((total, item) => total + (item.unread_count || 0), 0)

  useEffect(() => {
    if (!open) return undefined

    const handler = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, setOpen])

  const { mutate: markRead } = markConversationRead

  useEffect(() => {
    if (open && activeId) markRead(activeId)
  }, [open, activeId, messages.length, markRead])

  useEffect(() => {
    if (open && activeId) bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [open, activeId, messages.length])

  function handleOpenConversation(conversation) {
    setActiveId(conversation.id)
    setContactsOpen(false)
    setBody('')
  }

  function handleBack() {
    setActiveId(null)
    setContactsOpen(false)
    setBody('')
  }

  async function handleSend(event) {
    event.preventDefault()
    const text = body.trim()
    if (!text || !activeId) return

    try {
      await sendMessage.mutateAsync({ conversationId: activeId, body: text })
      setBody('')
    } catch {
      toast.error('Could not send your message.')
    }
  }

  async function handleStartConversation(contact) {
    try {
      const conversation = await startConversation.mutateAsync({ participantId: contact.id })
      setActiveId(conversation.id)
      setContactsOpen(false)
    } catch {
      toast.error('Could not start this conversation.')
    }
  }

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        aria-label="Messages"
        aria-expanded={open}
      >
        <MessageCircle className="h-5 w-5" />
        {unreadTotal > 0 ? (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadTotal > 99 ? '99+' : unreadTotal}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-x-3 top-16 z-50 flex h-[32rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            {activeId || contactsOpen ? (
              <button
                type="button"
                onClick={handleBack}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100"
                aria-label="Back to conversations"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : null}

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">
                {activeConversation?.participant?.name ||
                  (contactsOpen ? 'New message' : 'Messages')}
              </p>
              <p className="truncate text-xs text-slate-500">
                {activeConversation?.offer?.title ||
                  (activeConversation
                    ? activeConversation.participant?.role_label
                    : contactsOpen
                      ? 'Choose someone to message'
                      : `${conversations.length} conversation${conversations.length === 1 ? '' : 's'}`)}
              </p>
            </div>

            {!activeId && !contactsOpen ? (
              <button
                type="button"
                onClick={() => setContactsOpen(true)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 transition hover:bg-brand-100"
                aria-label="Start a new conversation"
              >
                <Plus className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {contactsOpen ? (
            <div className="flex-1 overflow-y-auto">
              {contactsQuery.isLoading ? (
                <p className="px-4 py-10 text-center text-sm text-slate-500">Loading contacts…</p>
              ) : contacts.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <UserRound className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">No contacts yet</p>
                  <p className="text-xs text-slate-500">
                    Contacts appear once you have applied to an offer or received an application.
                  </p>
                </div>
              ) : (
                contacts.map((contact) => (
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
                        {contact.role_label || contact.email}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                ))
              )}
            </div>
          ) : activeId ? (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto bg-slate-50 px-4 py-4">
                {messagesQuery.isLoading ? (
                  <p className="py-8 text-center text-sm text-slate-500">Loading messages…</p>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <MessageCircle className="h-8 w-8 text-slate-300" />
                    <p className="text-sm font-medium text-slate-700">Say hello 👋</p>
                    <p className="text-xs text-slate-500">
                      This is the start of your conversation.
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
                            {new Date(message.created_at).toLocaleTimeString([], {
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

              <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 p-3">
                <input
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="Write a message…"
                  maxLength={2000}
                  className="field-input"
                  aria-label="Message"
                />
                <button
                  type="submit"
                  disabled={!body.trim() || sendMessage.isPending}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto">
              {conversationsQuery.isLoading ? (
                <p className="px-4 py-10 text-center text-sm text-slate-500">Loading chats…</p>
              ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <MessageCircle className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">No conversations yet</p>
                  <p className="text-xs text-slate-500">
                    Start chatting with candidates or recruiters from your offers and applications.
                  </p>
                  <button
                    type="button"
                    onClick={() => setContactsOpen(true)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Start a conversation
                  </button>
                </div>
              ) : (
                conversations.map((conversation) => (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => handleOpenConversation(conversation)}
                    className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50"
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
                          {conversation.participant?.name || 'Conversation'}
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
                          {conversation.latest_message?.body || 'No messages yet'}
                        </span>
                        {conversation.unread_count > 0 ? (
                          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                            {conversation.unread_count}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
