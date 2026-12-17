import { useTranslation } from 'react-i18next'
import {
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  ScreenShare,
  ScreenShareOff,
  Settings,
  Video,
  VideoOff,
} from 'lucide-react'
import { cn } from '../../lib/format'

function ControlButton({ active = true, danger = false, label, onClick, disabled = false, children, badge = null, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        'relative inline-flex h-11 w-11 items-center justify-center rounded-full border text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:opacity-50 sm:h-12 sm:w-12',
        danger
          ? 'border-rose-500/50 bg-rose-600 hover:bg-rose-700'
          : active
            ? 'border-white/15 bg-slate-800 hover:bg-slate-700'
            : 'border-rose-500/50 bg-rose-600 hover:bg-rose-700',
        className,
      )}
    >
      {children}
      {badge ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-bold text-white">
          {badge}
        </span>
      ) : null}
    </button>
  )
}

export function InterviewControls({
  isRecruiter = false,
  micEnabled,
  cameraEnabled,
  screenShareActive = false,
  screenShareSupported = true,
  devicesOpen = false,
  chatOpen = false,
  chatUnread = 0,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
  onToggleDevices,
  onToggleChat,
  onFullscreen,
  onLeave,
  onEnd,
  disabled = false,
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-slate-950/85 px-4 py-3 shadow-2xl backdrop-blur">
      <ControlButton
        active={micEnabled}
        danger={!micEnabled}
        label={micEnabled ? t('videoInterview.controls.mute', { defaultValue: 'Mute microphone' }) : t('videoInterview.controls.unmute', { defaultValue: 'Unmute microphone' })}
        onClick={onToggleMic}
        disabled={disabled}
      >
        {micEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
      </ControlButton>

      <ControlButton
        active={cameraEnabled}
        danger={!cameraEnabled}
        label={cameraEnabled ? t('videoInterview.controls.cameraOff', { defaultValue: 'Turn camera off' }) : t('videoInterview.controls.cameraOn', { defaultValue: 'Turn camera on' })}
        onClick={onToggleCamera}
        disabled={disabled}
      >
        {cameraEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
      </ControlButton>

      <ControlButton
        active={screenShareActive}
        danger={screenShareActive}
        label={screenShareActive ? t('videoInterview.controls.stopShare', { defaultValue: 'Stop screen sharing' }) : t('videoInterview.controls.share', { defaultValue: 'Share screen' })}
        onClick={onToggleScreenShare}
        disabled={disabled || (!screenShareSupported && !screenShareActive)}
      >
        {screenShareActive ? <ScreenShareOff className="h-5 w-5" /> : <ScreenShare className="h-5 w-5" />}
      </ControlButton>

      <ControlButton
        active={devicesOpen}
        label={t('videoInterview.controls.devices', { defaultValue: 'Devices' })}
        onClick={onToggleDevices}
        disabled={disabled}
      >
        <Settings className="h-5 w-5" />
      </ControlButton>

      <ControlButton
        active={chatOpen}
        label={t('videoInterview.controls.chat', { defaultValue: 'Chat' })}
        onClick={onToggleChat}
        disabled={disabled}
        badge={chatUnread > 0 ? chatUnread : null}
      >
        <MessageSquare className="h-5 w-5" />
      </ControlButton>

      <ControlButton
        label={t('videoInterview.controls.fullscreen', { defaultValue: 'Fullscreen' })}
        onClick={onFullscreen}
        disabled={disabled}
        className="hidden sm:inline-flex"
      >
        <Maximize2 className="h-5 w-5" />
      </ControlButton>

      {isRecruiter ? (
        <ControlButton danger label={t('videoInterview.controls.end', { defaultValue: 'End interview' })} onClick={onEnd} disabled={disabled}>
          <PhoneOff className="h-5 w-5" />
        </ControlButton>
      ) : (
        <ControlButton danger label={t('videoInterview.controls.leave', { defaultValue: 'Leave interview' })} onClick={onLeave} disabled={disabled}>
          <PhoneOff className="h-5 w-5" />
        </ControlButton>
      )}
    </div>
  )
}
