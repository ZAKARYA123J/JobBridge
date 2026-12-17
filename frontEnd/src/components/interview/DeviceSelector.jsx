import { useTranslation } from 'react-i18next'
import { Camera, Mic, Volume2 } from 'lucide-react'

const selectClass =
  'w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-brand-400 disabled:opacity-50'

export function DeviceSelector({
  devices,
  selectedCamera = '',
  selectedMicrophone = '',
  selectedSpeaker = '',
  onCameraChange,
  onMicrophoneChange,
  onSpeakerChange,
  supportsSpeakerOutput = false,
  disabled = false,
}) {
  const { t } = useTranslation()
  const cameras = devices?.cameras || []
  const microphones = devices?.microphones || []
  const speakers = devices?.speakers || []

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="video-device-camera" className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
          <Camera className="h-3.5 w-3.5" />
          {t('videoInterview.devices.camera', { defaultValue: 'Camera' })}
        </label>
        <select
          id="video-device-camera"
          value={selectedCamera}
          onChange={(event) => onCameraChange?.(event.target.value)}
          disabled={disabled || !cameras.length}
          className={selectClass}
        >
          <option value="">{t('videoInterview.devices.default', { defaultValue: 'System default' })}</option>
          {cameras.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || t('videoInterview.devices.cameraN', { n: index + 1, defaultValue: 'Camera {{n}}' })}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="video-device-microphone" className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
          <Mic className="h-3.5 w-3.5" />
          {t('videoInterview.devices.microphone', { defaultValue: 'Microphone' })}
        </label>
        <select
          id="video-device-microphone"
          value={selectedMicrophone}
          onChange={(event) => onMicrophoneChange?.(event.target.value)}
          disabled={disabled || !microphones.length}
          className={selectClass}
        >
          <option value="">{t('videoInterview.devices.default', { defaultValue: 'System default' })}</option>
          {microphones.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || t('videoInterview.devices.microphoneN', { n: index + 1, defaultValue: 'Microphone {{n}}' })}
            </option>
          ))}
        </select>
      </div>
      {supportsSpeakerOutput && speakers.length ? (
        <div>
          <label htmlFor="video-device-speaker" className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <Volume2 className="h-3.5 w-3.5" />
            {t('videoInterview.devices.speaker', { defaultValue: 'Speaker' })}
          </label>
          <select
            id="video-device-speaker"
            value={selectedSpeaker}
            onChange={(event) => onSpeakerChange?.(event.target.value)}
            disabled={disabled}
            className={selectClass}
          >
            <option value="">{t('videoInterview.devices.default', { defaultValue: 'System default' })}</option>
            {speakers.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || t('videoInterview.devices.speakerN', { n: index + 1, defaultValue: 'Speaker {{n}}' })}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  )
}
