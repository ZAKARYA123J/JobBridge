import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Loader2,
  Maximize2,
  ShieldCheck,
  Video,
} from 'lucide-react'
import { ConnectionStatus } from '../components/interview/ConnectionStatus'
import { DeviceSelector } from '../components/interview/DeviceSelector'
import { InterviewChat } from '../components/interview/InterviewChat'
import { InterviewControls } from '../components/interview/InterviewControls'
import { InterviewTimer } from '../components/interview/InterviewTimer'
import { LocalVideo } from '../components/interview/LocalVideo'
import { ParticipantInfo } from '../components/interview/ParticipantInfo'
import { RemoteVideo } from '../components/interview/RemoteVideo'
import { ScreenShareView } from '../components/interview/ScreenShareView'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import { requestVideoToken, useInterview } from '../hooks/useInterviews'
import { VideoInterviewClient } from '../lib/videoInterviewClient'
import { cn, formatDateTime } from '../lib/format'
import { useAuthStore } from '../stores/authStore'

const INITIAL_CALL_STATE = {
  status: 'idle',
  signaling: 'new',
  connection: 'new',
  iceConnection: 'new',
  quality: 'unknown',
  rttMs: null,
  packetLoss: null,
  cameraEnabled: true,
  micEnabled: true,
  screenShareActive: false,
  remoteScreenShare: false,
  remoteConnectionState: 'new',
  remoteIceState: 'new',
  reconnectAttempt: 0,
  audioOutputId: null,
}

function errorMessage(t, error) {
  const key = error?.code ? `videoInterview.errors.${error.code}` : ''
  if (key) {
    const translated = t(key, { defaultValue: '' })
    if (translated) return translated
  }
  return error?.message || t('videoInterview.errors.generic')
}

export function VideoInterviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const interviewQuery = useInterview(id)
  const interview = interviewQuery.data
  const isRecruiterRole = user?.role === 'RECRUITER' || user?.role === 'ADMIN'

  const clientRef = useRef(null)
  const stageRef = useRef(null)
  const tRef = useRef(t)
  const identityRef = useRef(null)
  const chatOpenRef = useRef(true)

  const [callState, setCallState] = useState(INITIAL_CALL_STATE)
  const [identity, setIdentity] = useState(null)
  const [participants, setParticipants] = useState([])
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [screenStream, setScreenStream] = useState(null)
  const [devices, setDevices] = useState({ cameras: [], microphones: [], speakers: [] })
  const [selectedCamera, setSelectedCamera] = useState('')
  const [selectedMicrophone, setSelectedMicrophone] = useState('')
  const [selectedSpeaker, setSelectedSpeaker] = useState('')
  const [joinedAt, setJoinedAt] = useState(null)
  const [endedAt, setEndedAt] = useState(null)
  const [roomClosed, setRoomClosed] = useState(null)
  const [fatalError, setFatalError] = useState(null)
  const [joinError, setJoinError] = useState(null)
  const [joining, setJoining] = useState(false)
  const [chatMessages, setChatMessages] = useState([])
  const [chatOpen, setChatOpen] = useState(true)
  const [chatUnread, setChatUnread] = useState(0)
  const [devicesOpen, setDevicesOpen] = useState(false)
  const [confirmEndOpen, setConfirmEndOpen] = useState(false)
  const [ending, setEnding] = useState(false)

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(() => {
    identityRef.current = identity
  }, [identity])

  useEffect(() => {
    chatOpenRef.current = chatOpen
  }, [chatOpen])

  useEffect(() => {
    const client = new VideoInterviewClient({
      getToken: () => requestVideoToken(id),
      websocketUrl: import.meta.env.VITE_VIDEO_WS_URL || '',
      onStateChange: (next) => {
        setCallState(next)
        if (next.status === 'joined') {
          setJoinedAt((current) => current || Date.now())
        }
      },
      onIdentity: setIdentity,
      onParticipants: setParticipants,
      onLocalStream: setLocalStream,
      onRemoteStream: setRemoteStream,
      onScreenStream: setScreenStream,
      onDevicesChange: setDevices,
      onChatMessage: (message) => {
        setChatMessages((current) => {
          if (current.some((item) => item.id === message.id)) return current
          return [...current, message].sort((a, b) => (a.sequence || 0) - (b.sequence || 0))
        })
        if (message.from?.role !== identityRef.current?.role && !chatOpenRef.current) {
          setChatUnread((count) => count + 1)
        }
      },
      onRoomClosed: (payload) => {
        setRoomClosed(payload)
        setEndedAt(Date.now())
        setEnding(false)
        setConfirmEndOpen(false)
      },
      onError: (error) => {
        if (error?.code === 'peer_unavailable' || error?.code === 'unauthorized') return
        if (error?.fatal) {
          setFatalError(error)
        }
        if (error?.code === 'connection_replaced' || error?.code === 'token_revoked' || error?.code === 'reconnect_failed' || error?.fatal) {
          setJoining(false)
          toast.error(errorMessage(tRef.current, error), { id: error.code || 'video-error' })
        } else if (error?.code === 'rate_limited') {
          toast.error(errorMessage(tRef.current, error), { id: 'video-rate-limited' })
        } else if (!error?.nonfatal) {
          toast.error(errorMessage(tRef.current, error), { id: error?.code || 'video-error' })
        }
      },
    })
    clientRef.current = client
    client.refreshDevices()
    return () => {
      client.destroy()
      clientRef.current = null
    }
  }, [id])

  const selfRole = identity?.role || (isRecruiterRole ? 'recruiter' : 'candidate')
  const isRecruiter = selfRole === 'recruiter'
  const otherRole = isRecruiter ? 'candidate' : 'recruiter'

  const selfParticipant = useMemo(() => {
    const found = participants.find((participant) => participant.role === selfRole)
    return (
      found || {
        user_id: identity?.user_id ?? user?.id,
        name: identity?.name || user?.name || '',
        role: selfRole,
        connected: true,
      }
    )
  }, [participants, selfRole, identity, user])

  const remoteParticipant = useMemo(() => {
    const found = participants.find((participant) => participant.role === otherRole)
    if (found) return found
    if (!interview) return { role: otherRole, name: '', connected: false }
    if (isRecruiter) {
      return {
        role: 'candidate',
        name: interview.application?.user?.name || t('videoInterview.roles.candidate', { defaultValue: 'Candidate' }),
        connected: false,
      }
    }
    return {
      role: 'recruiter',
      name:
        interview.application?.offer?.organization?.name ||
        t('videoInterview.roles.recruiter', { defaultValue: 'Recruiter' }),
      connected: false,
    }
  }, [participants, otherRole, interview, isRecruiter, t])

  const supportsSpeakerOutput =
    typeof HTMLMediaElement !== 'undefined' && typeof HTMLMediaElement.prototype.setSinkId === 'function'
  const screenShareSupported =
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function'

  async function handleJoin() {
    const client = clientRef.current
    if (!client || joining) return
    setJoinError(null)
    setFatalError(null)
    setRoomClosed(null)
    setEndedAt(null)
    setJoining(true)
    try {
      await client.startLocalMedia({
        videoDeviceId: selectedCamera || undefined,
        audioDeviceId: selectedMicrophone || undefined,
      })
      await client.connect()
    } catch (error) {
      setJoinError(errorMessage(t, error))
      await client.leave().catch(() => {})
    } finally {
      setJoining(false)
    }
  }

  async function handleLeave() {
    await clientRef.current?.leave().catch(() => {})
    navigate('/interviews')
  }

  async function handleEndInterview() {
    const client = clientRef.current
    if (!client) return
    setEnding(true)
    const sent = client.sendEndInterview('ended')
    if (!sent) {
      setEnding(false)
      toast.error(t('videoInterview.errors.end_failed', { defaultValue: 'Could not end the interview. Please try again.' }))
      return
    }
    setConfirmEndOpen(false)
    // The server emits room_closed; keep a local fallback so the UI is never stuck.
    setTimeout(() => {
      setEnding(false)
      if (!client.roomClosed && clientRef.current) {
        handleLeave()
      }
    }, 2500)
  }

  async function handleToggleScreenShare() {
    const client = clientRef.current
    if (!client) return
    if (callState.screenShareActive) {
      await client.stopScreenShare()
    } else {
      await client.startScreenShare()
    }
  }

  function handleCameraChange(deviceId) {
    setSelectedCamera(deviceId)
    clientRef.current?.switchCamera(deviceId)
  }

  function handleMicrophoneChange(deviceId) {
    setSelectedMicrophone(deviceId)
    clientRef.current?.switchMicrophone(deviceId)
  }

  function handleSpeakerChange(deviceId) {
    setSelectedSpeaker(deviceId)
    clientRef.current?.setAudioOutput(deviceId)
  }

  function handleSendChat(text) {
    return clientRef.current?.send('chat_message', { text }) ?? false
  }

  function toggleFullscreen() {
    const element = stageRef.current
    if (!element) return
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
    } else {
      element.requestFullscreen?.().catch(() => {})
    }
  }

  if (interviewQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <PageLoader />
      </div>
    )
  }

  if (interviewQuery.isError || !interview) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-4 text-center text-white">
        <QueryErrorState onRetry={() => interviewQuery.refetch()} />
        <Link to="/interviews" className="text-sm font-semibold text-brand-300 hover:text-brand-200">
          {t('videoInterview.backToInterviews', { defaultValue: 'Back to interviews' })}
        </Link>
      </div>
    )
  }

  const interviewUnavailable =
    interview.type !== 'ONLINE' ||
    interview.video_ended_at ||
    ['CANCELLED', 'DECLINED', 'COMPLETED'].includes(interview.status)

  if (interviewUnavailable) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-white">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-slate-400 ring-1 ring-white/10">
          <Video className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">{t('videoInterview.unavailableTitle', { defaultValue: 'Interview unavailable' })}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {interview.type !== 'ONLINE'
            ? t('videoInterview.onlineOnly', { defaultValue: 'Video calls are only available for online interviews.' })
            : t('videoInterview.unavailableDesc', { defaultValue: 'This interview has ended, been cancelled, or is no longer accepting participants.' })}
        </p>
        <Link
          to="/interviews"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('videoInterview.backToInterviews', { defaultValue: 'Back to interviews' })}
        </Link>
      </div>
    )
  }

  if (roomClosed || callState.status === 'ended') {
    const reason = roomClosed?.reason || 'ended'
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-white">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
          <ShieldCheck className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">{t('videoInterview.endedTitle', { defaultValue: 'Interview ended' })}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {reason === 'ended'
            ? t('videoInterview.endedByRecruiter', { defaultValue: 'The recruiter ended this interview.' })
            : t('videoInterview.endedDesc', { defaultValue: 'This interview call has ended.' })}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/interviews"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('videoInterview.backToInterviews', { defaultValue: 'Back to interviews' })}
          </Link>
        </div>
      </div>
    )
  }

  if (callState.status === 'replaced' || (fatalError?.fatal && callState.status !== 'reconnecting')) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-white">
        <h1 className="text-xl font-semibold">{t('videoInterview.connectionClosedTitle', { defaultValue: 'Call disconnected' })}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">{errorMessage(t, fatalError || { code: 'reconnect_failed' })}</p>
        <Link
          to="/interviews"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('videoInterview.backToInterviews', { defaultValue: 'Back to interviews' })}
        </Link>
      </div>
    )
  }

  const inCall = Boolean(joinedAt) || ['joined', 'reconnecting'].includes(callState.status)

  if (!inCall) {
    const offer = interview.application?.offer
    const candidateName = interview.application?.user?.name
    const recruiterName = offer?.organization?.name
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <div className="mx-auto flex max-w-4xl flex-col px-4 py-6 sm:px-6">
          <Link to="/interviews" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-slate-400 transition hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            {t('videoInterview.backToInterviews', { defaultValue: 'Back to interviews' })}
          </Link>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <section className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 to-slate-950 p-6 sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-200 ring-1 ring-brand-400/30">
                <Video className="h-3.5 w-3.5" />
                {t('videoInterview.videoInterview', { defaultValue: 'Video interview' })}
              </span>
              <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                {offer?.title || t('videoInterview.lobbyTitle', { defaultValue: 'Interview call' })}
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                {isRecruiter ? candidateName : recruiterName}
                {!isRecruiter && candidateName ? ` · ${t('videoInterview.roles.candidate', { defaultValue: 'Candidate' })}` : ''}
              </p>

              <dl className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <CalendarClock className="mt-0.5 h-4 w-4 text-brand-300" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-slate-500">{t('videoInterview.scheduled', { defaultValue: 'Scheduled' })}</dt>
                    <dd className="mt-0.5 font-medium text-slate-200">{formatDateTime(interview.scheduled_at)}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 text-brand-300" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-slate-500">{t('videoInterview.duration', { defaultValue: 'Duration' })}</dt>
                    <dd className="mt-0.5 font-medium text-slate-200">
                      {t('videoInterview.minutes', { count: interview.duration_minutes, defaultValue: '{{count}} min' })}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 text-emerald-300" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-slate-500">{t('videoInterview.privateTitle', { defaultValue: 'Private & secure' })}</dt>
                    <dd className="mt-0.5 text-xs leading-5 text-slate-300">
                      {t('videoInterview.privateDesc', {
                        defaultValue: 'Only the recruiter and candidate can join. Audio and video travel directly between participants and are never recorded.',
                      })}
                    </dd>
                  </div>
                </div>
              </dl>

              {interview.instructions ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {t('videoInterview.instructions', { defaultValue: 'Instructions' })}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-300">{interview.instructions}</p>
                </div>
              ) : null}

              {joinError ? (
                <div role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {joinError}
                </div>
              ) : null}

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={handleJoin}
                  disabled={joining || ['connecting', 'reconnecting'].includes(callState.status)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-900/40 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {joining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
                  {joining
                    ? t('videoInterview.joining', { defaultValue: 'Connecting…' })
                    : t('videoInterview.joinInterview', { defaultValue: 'Join interview' })}
                </button>
                <p className="text-xs leading-5 text-slate-500">
                  {t('videoInterview.permissionHint', {
                    defaultValue: 'Your browser will ask for camera and microphone permission when you join.',
                  })}
                </p>
              </div>
            </section>

            <aside className="space-y-4">
              <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-5">
                <h2 className="text-sm font-semibold">{t('videoInterview.participants', { defaultValue: 'Participants' })}</h2>
                <div className="mt-3 space-y-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">
                      {t('videoInterview.roles.recruiter', { defaultValue: 'Recruiter' })}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-200">{recruiterName || '—'}</p>
                  </div>
                  <div className="h-px bg-white/10" />
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">
                      {t('videoInterview.roles.candidate', { defaultValue: 'Candidate' })}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-200">{candidateName || '—'}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-5 text-xs leading-6 text-slate-400">
                <p className="font-semibold text-slate-200">{t('videoInterview.tipsTitle', { defaultValue: 'Before you join' })}</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  <li>{t('videoInterview.tipQuiet', { defaultValue: 'Find a quiet place with a stable internet connection.' })}</li>
                  <li>{t('videoInterview.tipBrowser', { defaultValue: 'Use a recent Chrome, Edge, Firefox or Safari browser.' })}</li>
                  <li>{t('videoInterview.tipPermission', { defaultValue: 'Allow camera and microphone access when prompted.' })}</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-200">
            <Video className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {interview.application?.offer?.title || t('videoInterview.videoInterview', { defaultValue: 'Video interview' })}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {interview.application?.offer?.organization?.name || ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ConnectionStatus
            status={callState.status}
            quality={callState.quality}
            reconnectAttempt={callState.reconnectAttempt}
            rttMs={callState.rttMs}
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-200 ring-1 ring-white/10">
            <Clock className="h-3.5 w-3.5 text-brand-300" />
            <InterviewTimer startedAt={joinedAt} endedAt={endedAt} />
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={t('videoInterview.controls.fullscreen', { defaultValue: 'Fullscreen' })}
            aria-label={t('videoInterview.controls.fullscreen', { defaultValue: 'Fullscreen' })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-4 lg:flex-row">
        <section
          ref={stageRef}
          className="relative flex min-h-[46vh] flex-1 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10 lg:min-h-0"
        >
          <RemoteVideo
            stream={remoteStream}
            participant={remoteParticipant}
            screenShare={callState.remoteScreenShare}
            audioOutputId={callState.audioOutputId}
            status={callState.status}
            className="h-full w-full"
          />

          <div className="pointer-events-none absolute left-3 top-3 max-w-[50%]">
            <div className="pointer-events-auto rounded-xl bg-slate-950/70 p-2 backdrop-blur">
              <ParticipantInfo participant={remoteParticipant} compact />
            </div>
          </div>

          <div className="absolute bottom-3 right-3 aspect-video w-28 overflow-hidden rounded-xl border border-white/20 bg-black shadow-xl sm:w-40 lg:w-52">
            <LocalVideo
              stream={localStream}
              cameraEnabled={callState.cameraEnabled}
              label={selfParticipant.name}
              className="h-full w-full"
            />
          </div>

          {callState.status === 'reconnecting' ? (
            <div className="absolute inset-x-3 top-3 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-100 backdrop-blur">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t('videoInterview.reconnectingBanner', {
                attempt: callState.reconnectAttempt,
                defaultValue: 'Connection lost. Reconnecting… (attempt {{attempt}})',
              })}
            </div>
          ) : null}

          {['failed', 'disconnected'].includes(callState.connection) && callState.status === 'joined' ? (
            <div className="pointer-events-none absolute inset-x-3 top-14 mx-auto max-w-md rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-center text-xs text-rose-100 backdrop-blur">
              {t('videoInterview.networkUnstable', { defaultValue: 'Network connection is unstable. Trying to recover…' })}
            </div>
          ) : null}
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-3 lg:min-h-0 lg:w-80">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-900/80 px-3.5 py-2.5">
            <ParticipantInfo participant={selfParticipant} isSelf compact />
            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-500">
              {t('videoInterview.localLabel', { defaultValue: 'You' })}
            </span>
          </div>

          {devicesOpen ? (
            <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-3.5">
              <p className="mb-2.5 text-xs font-semibold text-white">
                {t('videoInterview.devices.title', { defaultValue: 'Camera, microphone & speaker' })}
              </p>
              <DeviceSelector
                devices={devices}
                selectedCamera={selectedCamera}
                selectedMicrophone={selectedMicrophone}
                selectedSpeaker={selectedSpeaker}
                onCameraChange={handleCameraChange}
                onMicrophoneChange={handleMicrophoneChange}
                onSpeakerChange={handleSpeakerChange}
                supportsSpeakerOutput={supportsSpeakerOutput}
              />
            </div>
          ) : null}

          <ScreenShareView
            active={callState.screenShareActive}
            stream={screenStream}
            isLocal
            onStop={() => clientRef.current?.stopScreenShare()}
          />
          {callState.remoteScreenShare ? (
            <ScreenShareView active isLocal={false} participantName={remoteParticipant.name} />
          ) : null}

          <InterviewChat
            messages={chatMessages}
            selfRole={selfRole}
            onSend={handleSendChat}
            disabled={callState.status !== 'joined'}
            className={cn('min-h-[240px] flex-1 lg:min-h-0', !chatOpen && 'hidden')}
          />
        </aside>
      </main>

      <footer className="flex justify-center px-4 pb-4">
        <InterviewControls
          isRecruiter={isRecruiter}
          micEnabled={callState.micEnabled}
          cameraEnabled={callState.cameraEnabled}
          screenShareActive={callState.screenShareActive}
          screenShareSupported={screenShareSupported}
          devicesOpen={devicesOpen}
          chatOpen={chatOpen}
          chatUnread={chatUnread}
          onToggleMic={() => clientRef.current?.toggleMicrophone()}
          onToggleCamera={() => clientRef.current?.toggleCamera()}
          onToggleScreenShare={handleToggleScreenShare}
          onToggleDevices={() => setDevicesOpen((open) => !open)}
          onToggleChat={() =>
            setChatOpen((open) => {
              const next = !open
              if (next) setChatUnread(0)
              return next
            })
          }
          onFullscreen={toggleFullscreen}
          onLeave={handleLeave}
          onEnd={() => setConfirmEndOpen(true)}
          disabled={callState.status === 'ended'}
        />
      </footer>

      <ConfirmDialog
        open={confirmEndOpen}
        onClose={() => {
          if (!ending) setConfirmEndOpen(false)
        }}
        onConfirm={handleEndInterview}
        title={t('videoInterview.endConfirmTitle', { defaultValue: 'End this interview?' })}
        description={t('videoInterview.endConfirmDesc', {
          defaultValue: 'This will end the video call for both participants and mark the interview as completed.',
        })}
        confirmLabel={t('videoInterview.controls.end', { defaultValue: 'End interview' })}
        loading={ending}
      />
    </div>
  )
}
