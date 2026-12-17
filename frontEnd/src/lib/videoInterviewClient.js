const MESSAGE_TYPES = {
  CONNECT: 'connect',
  AUTHENTICATE: 'authenticate',
  AUTHENTICATED: 'authenticated',
  AUTHENTICATION_FAILED: 'authentication_failed',
  DISCONNECT: 'disconnect',
  HEARTBEAT: 'heartbeat',
  HEARTBEAT_ACK: 'heartbeat_ack',
  JOIN_ROOM: 'join_room',
  ROOM_JOINED: 'room_joined',
  ROOM_PARTICIPANT_JOINED: 'room_participant_joined',
  ROOM_PARTICIPANT_LEFT: 'room_participant_left',
  LEAVE_ROOM: 'leave_room',
  ROOM_CLOSED: 'room_closed',
  OFFER: 'offer',
  ANSWER: 'answer',
  ICE_CANDIDATE: 'ice_candidate',
  RENEGOTIATION: 'renegotiation',
  CONNECTION_STATE_CHANGED: 'connection_state_changed',
  ICE_CONNECTION_STATE_CHANGED: 'ice_connection_state_changed',
  CHAT_MESSAGE: 'chat_message',
  END_INTERVIEW: 'end_interview',
  ERROR: 'error',
}

const DEFAULT_ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302'] }]
const MAX_RECONNECT_ATTEMPTS = 8

function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function normalizeIceServers(servers) {
  if (!Array.isArray(servers) || !servers.length) return DEFAULT_ICE_SERVERS
  return servers.map((server) => ({
    urls: server.urls,
    ...(server.username ? { username: server.username } : {}),
    ...(server.credential ? { credential: server.credential } : {}),
  }))
}

function mediaErrorMessage(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return { code: 'permission_denied', message: 'Camera or microphone permission was denied.' }
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return { code: 'no_device', message: 'No camera or microphone was found.' }
    case 'NotReadableError':
    case 'TrackStartError':
      return { code: 'device_busy', message: 'Your camera or microphone is already in use.' }
    case 'OverconstrainedError':
      return { code: 'device_unavailable', message: 'The selected media device is not available.' }
    default:
      return { code: 'media_error', message: error?.message || 'Could not access your camera or microphone.' }
  }
}

const INITIAL_STATE = {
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

/**
 * Browser-native WebRTC service for one-to-one JobBridge video interviews.
 * Owns the signaling WebSocket, RTCPeerConnection, media devices, screen share,
 * chat relay and automatic reconnection. It never sends media through WebSockets.
 */
export class VideoInterviewClient {
  constructor({
    getToken,
    websocketUrl = '',
    onStateChange,
    onIdentity,
    onParticipants,
    onLocalStream,
    onRemoteStream,
    onScreenStream,
    onChatMessage,
    onRoomClosed,
    onError,
    onDevicesChange,
  }) {
    this.getToken = getToken
    this.websocketUrl = websocketUrl
    this.callbacks = {
      onStateChange,
      onIdentity,
      onParticipants,
      onLocalStream,
      onRemoteStream,
      onScreenStream,
      onChatMessage,
      onRoomClosed,
      onError,
      onDevicesChange,
    }
    this.state = { ...INITIAL_STATE }
    this.ws = null
    this.pc = null
    this.videoSender = null
    this.audioSender = null
    this.localStream = null
    this.cameraTrack = null
    this.micTrack = null
    this.screenStream = null
    this.remoteStream = null
    this.identity = null
    this.roomId = null
    this.role = null
    this.iceServers = DEFAULT_ICE_SERVERS
    this.participants = []
    this.joined = false
    this.intentionalClose = false
    this.roomClosed = false
    this.credentials = null
    this.pendingRemoteCandidates = []
    this.offerPending = false
    this.reconnectAttempt = 0
    this.reconnectTimer = null
    this.connectTimeout = null
    this.heartbeatTimer = null
    this.heartbeatIntervalMs = 20000
    this.lastHeartbeatAck = 0
    this.statsTimer = null
    this.iceRecoveryTimer = null
    this.disconnectedTimer = null
    this.connectResolve = null
    this.connectReject = null
    this.ignoreNextClose = false
    this.deviceChangeHandler = () => {
      this.refreshDevices()
    }
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler)
    }
  }

  getState() {
    return { ...this.state }
  }

  emitState(patch) {
    this.state = { ...this.state, ...patch }
    this.callbacks.onStateChange?.({ ...this.state })
  }

  emitError(error) {
    this.callbacks.onError?.(error)
  }

  async refreshDevices() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      this.callbacks.onDevicesChange?.({ cameras: [], microphones: [], speakers: [] })
      return
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const list = {
        cameras: devices.filter((device) => device.kind === 'videoinput' && device.deviceId),
        microphones: devices.filter((device) => device.kind === 'audioinput' && device.deviceId),
        speakers: devices.filter((device) => device.kind === 'audiooutput' && device.deviceId),
      }
      this.callbacks.onDevicesChange?.(list)
    } catch {
      // Device labels may be unavailable until permission is granted.
    }
  }

  async startLocalMedia({ videoDeviceId, audioDeviceId } = {}) {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const error = Object.assign(new Error('WebRTC media devices are not supported in this browser.'), { code: 'unsupported' })
      throw error
    }
    const videoConstraints = videoDeviceId
      ? { deviceId: { exact: videoDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
      : { width: { ideal: 1280 }, height: { ideal: 720 } }
    const audioConstraints = audioDeviceId
      ? { deviceId: { exact: audioDeviceId }, echoCancellation: true, noiseSuppression: true }
      : { echoCancellation: true, noiseSuppression: true }

    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: audioConstraints })
    } catch (error) {
      const mapped = mediaErrorMessage(error)
      const failure = Object.assign(new Error(mapped.message), { code: mapped.code, cause: error })
      throw failure
    }

    this.stopLocalMedia()
    this.localStream = stream
    this.cameraTrack = stream.getVideoTracks()[0] || null
    this.micTrack = stream.getAudioTracks()[0] || null
    if (this.cameraTrack) this.cameraTrack.enabled = this.state.cameraEnabled
    if (this.micTrack) this.micTrack.enabled = this.state.micEnabled
    this.callbacks.onLocalStream?.(stream)
    this.emitState({
      cameraEnabled: Boolean(this.cameraTrack?.enabled),
      micEnabled: Boolean(this.micTrack?.enabled),
    })
    if (this.pc) {
      await this.attachLocalTracksToPeer()
    }
    await this.refreshDevices()
    return stream
  }

  stopLocalMedia() {
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop()
      }
    }
    this.localStream = null
    this.cameraTrack = null
    this.micTrack = null
    this.callbacks.onLocalStream?.(null)
  }

  async attachLocalTracksToPeer() {
    if (!this.pc || !this.localStream) return
    for (const track of this.localStream.getTracks()) {
      const alreadyAdded = this.pc.getSenders().some((sender) => sender.track === track)
      if (alreadyAdded) continue
      const sender = this.pc.addTrack(track, this.localStream)
      if (track.kind === 'video') this.videoSender = sender
      if (track.kind === 'audio') this.audioSender = sender
    }
  }

  setCameraEnabled(enabled) {
    if (this.cameraTrack) {
      this.cameraTrack.enabled = enabled
    }
    this.emitState({ cameraEnabled: enabled })
  }

  toggleCamera() {
    this.setCameraEnabled(!this.state.cameraEnabled)
  }

  setMicEnabled(enabled) {
    if (this.micTrack) {
      this.micTrack.enabled = enabled
    }
    this.emitState({ micEnabled: enabled })
  }

  toggleMicrophone() {
    this.setMicEnabled(!this.state.micEnabled)
  }

  async switchCamera(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) return
    const previous = this.cameraTrack
    try {
      const videoConstraints = deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { width: { ideal: 1280 }, height: { ideal: 720 } }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      })
      const track = stream.getVideoTracks()[0]
      if (!track) {
        stream.getTracks().forEach((item) => item.stop())
        return
      }
      track.enabled = this.state.cameraEnabled
      this.cameraTrack = track
      if (this.localStream && previous) {
        this.localStream.removeTrack(previous)
      }
      if (this.localStream) {
        this.localStream.addTrack(track)
        this.localStream = new MediaStream(this.localStream.getTracks())
      } else {
        this.localStream = new MediaStream([track, ...(this.micTrack ? [this.micTrack] : [])])
      }
      if (this.pc && !this.state.screenShareActive) {
        if (this.videoSender) {
          await this.videoSender.replaceTrack(track)
        } else {
          this.videoSender = this.pc.addTrack(track, this.localStream)
        }
      }
      if (previous) previous.stop()
      this.callbacks.onLocalStream?.(this.localStream)
      await this.refreshDevices()
    } catch (error) {
      const mapped = mediaErrorMessage(error)
      this.emitError({ code: mapped.code, message: mapped.message, nonfatal: true })
    }
  }

  async switchMicrophone(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) return
    const previous = this.micTrack
    try {
      const audioConstraints = deviceId
        ? { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true }
        : { echoCancellation: true, noiseSuppression: true }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: false,
      })
      const track = stream.getAudioTracks()[0]
      if (!track) {
        stream.getTracks().forEach((item) => item.stop())
        return
      }
      track.enabled = this.state.micEnabled
      this.micTrack = track
      if (this.localStream && previous) {
        this.localStream.removeTrack(previous)
      }
      if (this.localStream) {
        this.localStream.addTrack(track)
        this.localStream = new MediaStream(this.localStream.getTracks())
      } else {
        this.localStream = new MediaStream([track, ...(this.cameraTrack ? [this.cameraTrack] : [])])
      }
      if (this.pc) {
        if (this.audioSender) {
          await this.audioSender.replaceTrack(track)
        } else {
          this.audioSender = this.pc.addTrack(track, this.localStream)
        }
      }
      if (previous) previous.stop()
      this.callbacks.onLocalStream?.(this.localStream)
      await this.refreshDevices()
    } catch (error) {
      const mapped = mediaErrorMessage(error)
      this.emitError({ code: mapped.code, message: mapped.message, nonfatal: true })
    }
  }

  setAudioOutput(deviceId) {
    this.emitState({ audioOutputId: deviceId || null })
  }

  async startScreenShare() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      this.emitError({ code: 'screen_share_unsupported', message: 'Screen sharing is not supported in this browser.', nonfatal: true })
      return false
    }
    if (this.state.screenShareActive) return true
    let stream
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15 } },
        audio: false,
      })
    } catch (error) {
      if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
        return false
      }
      this.emitError({ code: 'screen_share_error', message: 'Could not start screen sharing.', nonfatal: true })
      return false
    }
    const screenTrack = stream.getVideoTracks()[0]
    if (!screenTrack) {
      stream.getTracks().forEach((track) => track.stop())
      return false
    }
    this.screenStream = stream
    screenTrack.addEventListener('ended', () => {
      if (this.screenStream === stream) {
        this.stopScreenShare()
      }
    })
    if (this.pc) {
      if (this.videoSender) {
        await this.videoSender.replaceTrack(screenTrack)
      } else {
        this.videoSender = this.pc.addTrack(screenTrack, stream)
      }
    }
    this.emitState({ screenShareActive: true })
    this.callbacks.onScreenStream?.(stream)
    this.send(MESSAGE_TYPES.RENEGOTIATION, { reason: 'screen_share_started' })
    return true
  }

  async stopScreenShare() {
    if (!this.screenStream && !this.state.screenShareActive) return
    const stream = this.screenStream
    this.screenStream = null
    if (stream) {
      stream.getTracks().forEach((track) => track.stop())
    }
    this.callbacks.onScreenStream?.(null)
    if (this.pc && this.videoSender) {
      try {
        await this.videoSender.replaceTrack(this.cameraTrack || null)
      } catch {
        // Peer connection may already be closed.
      }
    }
    const wasActive = this.state.screenShareActive
    this.emitState({ screenShareActive: false })
    if (wasActive && this.joined && !this.intentionalClose && !this.roomClosed) {
      this.send(MESSAGE_TYPES.RENEGOTIATION, { reason: 'screen_share_stopped' })
    }
  }

  async connect() {
    this.intentionalClose = false
    this.roomClosed = false
    this.reconnectAttempt = 0
    this.clearReconnectTimer()
    return this.openConnection(true)
  }

  async openConnection(initial) {
    this.emitState({ status: initial ? 'connecting' : 'reconnecting' })
    let credentials
    try {
      credentials = await this.getToken()
    } catch (error) {
      const status = error?.response?.status
      const failure = Object.assign(new Error(error?.response?.data?.message || error?.message || 'Could not get an interview access token.'), {
        status,
        fatal: status === 403 || status === 404 || status === 422,
        code: status === 403 ? 'access_denied' : 'token_error',
      })
      throw failure
    }
    if (!credentials?.token) {
      throw Object.assign(new Error('Invalid interview token response.'), { code: 'token_error', fatal: true })
    }
    this.credentials = credentials
    const wsUrl = credentials.websocket_url || this.websocketUrl
    if (!wsUrl) {
      throw Object.assign(new Error('Video server URL is not configured.'), { code: 'config_error', fatal: true })
    }

    return new Promise((resolve, reject) => {
      this.connectResolve = resolve
      this.connectReject = reject
      const timeout = setTimeout(() => {
        if (!this.joined) {
          this.failConnection(Object.assign(new Error('The video server did not respond in time.'), { code: 'connect_timeout', fatal: initial }))
        }
      }, 15000)
      this.connectTimeout = timeout

      let ws
      try {
        ws = new WebSocket(wsUrl)
      } catch {
        clearTimeout(timeout)
        this.connectTimeout = null
        this.connectResolve = null
        this.connectReject = null
        reject(Object.assign(new Error('Could not connect to the video server.'), { code: 'network_error', fatal: initial }))
        return
      }
      this.ws = ws
      ws.onopen = () => {
        if (this.ws !== ws) return
        this.send(MESSAGE_TYPES.AUTHENTICATE, { token: credentials.token })
      }
      ws.onmessage = (event) => {
        if (this.ws !== ws) return
        this.handleRawMessage(event.data)
      }
      ws.onerror = () => {
        // onclose handles cleanup and retries.
      }
      ws.onclose = (event) => {
        if (this.ws !== ws) return
        this.clearConnectTimeout()
        if (this.ignoreNextClose) {
          this.ignoreNextClose = false
          return
        }
        this.handleSocketClosed(event, initial)
      }
    })
  }

  clearConnectTimeout() {
    if (this.connectTimeout) {
      clearTimeout(this.connectTimeout)
      this.connectTimeout = null
    }
  }

  clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  failConnection(error) {
    const reject = this.connectReject
    const ws = this.ws
    this.connectResolve = null
    this.connectReject = null
    this.clearConnectTimeout()
    if (ws) {
      try {
        ws.close()
      } catch {
        // Ignore socket close errors.
      }
      if (this.ws === ws) this.ws = null
    }
    if (reject) reject(error)
  }

  resolveConnection() {
    const resolve = this.connectResolve
    this.connectResolve = null
    this.connectReject = null
    this.clearConnectTimeout()
    resolve?.()
  }

  send(type, payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false
    try {
      this.ws.send(JSON.stringify({ type, id: makeId(), timestamp: new Date().toISOString(), payload }))
      return true
    } catch {
      return false
    }
  }

  handleRawMessage(raw) {
    let message
    try {
      message = JSON.parse(raw)
    } catch {
      return
    }
    if (!message || typeof message.type !== 'string') return
    this.handleMessage(message)
  }

  handleMessage(message) {
    const payload = message.payload || {}
    switch (message.type) {
      case MESSAGE_TYPES.CONNECT:
        break
      case MESSAGE_TYPES.AUTHENTICATED: {
        this.identity = payload.user || { user_id: null, name: '', role: payload.role }
        this.role = this.identity.role
        this.roomId = payload.room_id || this.credentials?.room_id
        this.iceServers = normalizeIceServers(payload.ice_servers)
        this.heartbeatIntervalMs = Math.max(5000, Number(payload.heartbeat_interval_ms) || 20000)
        this.callbacks.onIdentity?.(this.identity)
        this.send(MESSAGE_TYPES.JOIN_ROOM, {})
        break
      }
      case MESSAGE_TYPES.AUTHENTICATION_FAILED: {
        const error = Object.assign(new Error(payload.message || 'Authentication failed.'), {
          code: payload.code || 'authentication_failed',
          fatal: true,
        })
        this.emitError(error)
        this.failConnection(error)
        break
      }
      case MESSAGE_TYPES.ROOM_JOINED: {
        this.joined = true
        this.reconnectAttempt = 0
        this.clearReconnectTimer()
        this.roomId = payload.room?.id || this.roomId
        this.updateParticipants(payload.participants || [], payload.participant)
        this.emitState({ status: 'joined', reconnectAttempt: 0, signaling: 'stable' })
        this.ensurePeerConnection()
        this.startHeartbeat()
        this.startStatsMonitoring()
        const peer = this.otherParticipant()
        if (this.role === 'recruiter' && peer?.connected) {
          this.negotiateOffer().catch(() => {})
        }
        this.resolveConnection()
        break
      }
      case MESSAGE_TYPES.ROOM_PARTICIPANT_JOINED: {
        const participant = payload.participant
        if (participant) {
          const exists = this.participants.some((item) => item.role === participant.role)
          this.participants = exists
            ? this.participants.map((item) => (item.role === participant.role ? participant : item))
            : [...this.participants, participant]
          this.emitParticipants()
          if (participant.role !== this.role) {
            if (payload.reconnected) {
              this.closePeerConnection()
            }
            if (this.role === 'recruiter' && participant.connected) {
              this.negotiateOffer().catch(() => {})
            }
          }
        }
        break
      }
      case MESSAGE_TYPES.ROOM_PARTICIPANT_LEFT: {
        const participant = payload.participant
        if (participant) {
          this.participants = this.participants.map((item) =>
            item.role === participant.role ? { ...item, connected: false } : item,
          )
          this.emitParticipants()
          if (participant.role !== this.role) {
            this.closePeerConnection()
            this.emitState({ remoteConnectionState: 'disconnected', remoteIceState: 'disconnected', remoteScreenShare: false })
          }
        }
        break
      }
      case MESSAGE_TYPES.ROOM_CLOSED: {
        this.roomClosed = true
        this.intentionalClose = true
        this.joined = false
        this.stopTimers()
        this.closePeerConnection()
        this.stopScreenShare().catch(() => {})
        this.stopLocalMedia()
        this.emitState({ status: 'ended' })
        this.closeSocket()
        this.callbacks.onRoomClosed?.(payload)
        break
      }
      case MESSAGE_TYPES.DISCONNECT: {
        this.intentionalClose = true
        this.stopTimers()
        if (payload.reason === 'superseded') {
          this.emitState({ status: 'replaced' })
          this.emitError({ code: 'connection_replaced', message: 'You joined this interview from another tab or device.', fatal: true })
        } else if (payload.reason === 'token_revoked') {
          this.emitState({ status: 'disconnected' })
          this.emitError({ code: 'token_revoked', message: 'Your interview access was revoked.', fatal: true })
        } else if (payload.reason === 'server_shutdown') {
          this.emitState({ status: 'disconnected' })
        }
        break
      }
      case MESSAGE_TYPES.OFFER:
        this.handleOffer(payload).catch(() => {})
        break
      case MESSAGE_TYPES.ANSWER:
        this.handleAnswer(payload).catch(() => {})
        break
      case MESSAGE_TYPES.ICE_CANDIDATE:
        this.handleRemoteIceCandidate(payload).catch(() => {})
        break
      case MESSAGE_TYPES.RENEGOTIATION:
        this.handleRenegotiation(payload)
        break
      case MESSAGE_TYPES.CONNECTION_STATE_CHANGED:
        if (payload.from?.role !== this.role) {
          this.emitState({ remoteConnectionState: payload.state || 'unknown' })
        }
        break
      case MESSAGE_TYPES.ICE_CONNECTION_STATE_CHANGED:
        if (payload.from?.role !== this.role) {
          this.emitState({ remoteIceState: payload.state || 'unknown' })
        }
        break
      case MESSAGE_TYPES.CHAT_MESSAGE:
        this.callbacks.onChatMessage?.({
          id: payload.message_id,
          from: payload.from,
          text: payload.text,
          sequence: payload.sequence,
          sentAt: payload.sent_at || message.timestamp,
        })
        break
      case MESSAGE_TYPES.HEARTBEAT_ACK:
        this.lastHeartbeatAck = Date.now()
        break
      case MESSAGE_TYPES.ERROR:
        this.emitError({
          code: payload.code || 'signaling_error',
          message: payload.message || 'Video signaling error.',
          nonfatal: true,
        })
        break
      default:
        break
    }
  }

  handleSocketClosed(event, initial) {
    this.joined = false
    this.stopHeartbeat()
    this.stopStatsMonitoring()
    this.closePeerConnection()
    if (this.intentionalClose || this.roomClosed) return

    const fatalClose = event.code === 4002 || event.code === 4003
    if (fatalClose) {
      this.intentionalClose = true
      this.emitState({ status: 'disconnected' })
      return
    }

    const error = Object.assign(new Error('Connection to the video server was lost.'), {
      code: 'signaling_closed',
      fatal: initial && this.reconnectAttempt === 0,
    })
    if (this.connectReject) {
      this.failConnection(error)
      return
    }
    this.scheduleReconnect()
  }

  scheduleReconnect() {
    if (this.intentionalClose || this.roomClosed || this.reconnectTimer) return
    if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
      this.emitState({ status: 'disconnected' })
      this.emitError({ code: 'reconnect_failed', message: 'Could not reconnect to the interview. Please rejoin.', fatal: true })
      return
    }
    this.reconnectAttempt += 1
    const delay = Math.min(1000 * 2 ** (this.reconnectAttempt - 1), 15000)
    this.emitState({ status: 'reconnecting', reconnectAttempt: this.reconnectAttempt })
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.attemptReconnect()
    }, delay)
  }

  async attemptReconnect() {
    if (this.intentionalClose || this.roomClosed) return
    try {
      await this.openConnection(false)
    } catch (error) {
      if (error?.fatal || error?.status === 403 || error?.status === 404 || error?.status === 422) {
        this.emitState({ status: 'disconnected' })
        this.emitError({
          code: error.code || 'reconnect_failed',
          message: error.message || 'Could not reconnect to the interview.',
          fatal: true,
        })
        return
      }
      this.scheduleReconnect()
    }
  }

  async leave() {
    this.intentionalClose = true
    this.clearReconnectTimer()
    this.stopTimers()
    if (this.joined) {
      this.send(MESSAGE_TYPES.LEAVE_ROOM, {})
    }
    this.joined = false
    await this.stopScreenShare().catch(() => {})
    this.closePeerConnection()
    this.stopLocalMedia()
    this.closeSocket()
    this.emitState({ status: 'left' })
  }

  sendEndInterview(reason = 'ended') {
    if (this.role !== 'recruiter') return false
    return this.send(MESSAGE_TYPES.END_INTERVIEW, { reason })
  }

  closeSocket() {
    const ws = this.ws
    this.ws = null
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      try {
        ws.close(1000, 'client leaving')
      } catch {
        // Ignore close errors.
      }
    }
  }

  closePeerConnection() {
    this.clearIceRecovery()
    if (this.disconnectedTimer) {
      clearTimeout(this.disconnectedTimer)
      this.disconnectedTimer = null
    }
    if (this.pc) {
      this.pc.onicecandidate = null
      this.pc.ontrack = null
      this.pc.onconnectionstatechange = null
      this.pc.oniceconnectionstatechange = null
      try {
        this.pc.close()
      } catch {
        // Ignore.
      }
    }
    this.pc = null
    this.videoSender = null
    this.audioSender = null
    this.pendingRemoteCandidates = []
    this.offerPending = false
    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop())
      this.screenStream = null
      this.callbacks.onScreenStream?.(null)
      this.emitState({ screenShareActive: false })
    }
    this.remoteStream = null
    this.callbacks.onRemoteStream?.(null)
    this.emitState({ signaling: 'closed', connection: 'closed', iceConnection: 'closed', quality: 'unknown', remoteScreenShare: false })
  }

  ensurePeerConnection() {
    if (this.pc) return this.pc
    if (typeof RTCPeerConnection === 'undefined') {
      this.emitError({ code: 'webrtc_unsupported', message: 'WebRTC is not supported in this browser.', fatal: true })
      throw new Error('WebRTC is not supported in this browser.')
    }
    const pc = new RTCPeerConnection({
      iceServers: this.iceServers,
      iceCandidatePoolSize: 4,
    })
    this.pc = pc
    this.remoteStream = new MediaStream()
    this.callbacks.onRemoteStream?.(this.remoteStream)

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        const sender = pc.addTrack(track, this.localStream)
        if (track.kind === 'video') this.videoSender = sender
        if (track.kind === 'audio') this.audioSender = sender
      }
    }

    pc.ontrack = (event) => {
      if (!this.remoteStream) this.remoteStream = new MediaStream()
      if (!this.remoteStream.getTracks().some((track) => track.id === event.track.id)) {
        this.remoteStream.addTrack(event.track)
      }
      this.callbacks.onRemoteStream?.(this.remoteStream)
      event.track.onended = () => {
        if (this.remoteStream) {
          this.remoteStream.removeTrack(event.track)
          this.callbacks.onRemoteStream?.(this.remoteStream)
        }
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.send(MESSAGE_TYPES.ICE_CANDIDATE, {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
          usernameFragment: event.candidate.usernameFragment,
        })
      } else {
        this.send(MESSAGE_TYPES.ICE_CANDIDATE, { candidate: null })
      }
    }

    pc.onconnectionstatechange = () => {
      if (!this.pc) return
      const state = pc.connectionState
      this.emitState({ connection: state })
      if (this.joined) {
        this.send(MESSAGE_TYPES.CONNECTION_STATE_CHANGED, { state })
      }
      if (state === 'connected') {
        this.clearIceRecovery()
        if (this.disconnectedTimer) {
          clearTimeout(this.disconnectedTimer)
          this.disconnectedTimer = null
        }
      } else if (state === 'failed') {
        this.requestIceRestart()
      } else if (state === 'disconnected') {
        if (this.disconnectedTimer) clearTimeout(this.disconnectedTimer)
        this.disconnectedTimer = setTimeout(() => {
          this.disconnectedTimer = null
          if (this.pc && ['disconnected', 'failed'].includes(this.pc.connectionState)) {
            this.requestIceRestart()
          }
        }, 5000)
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (!this.pc) return
      const state = pc.iceConnectionState
      this.emitState({ iceConnection: state })
      if (this.joined) {
        this.send(MESSAGE_TYPES.ICE_CONNECTION_STATE_CHANGED, { state })
      }
      if (state === 'connected' || state === 'completed') {
        this.clearIceRecovery()
      } else if (state === 'failed') {
        this.requestIceRestart()
      }
    }

    return pc
  }

  clearIceRecovery() {
    if (this.iceRecoveryTimer) {
      clearTimeout(this.iceRecoveryTimer)
      this.iceRecoveryTimer = null
    }
  }

  requestIceRestart() {
    if (!this.joined || this.iceRecoveryTimer || !this.pc) return
    if (this.role === 'recruiter') {
      this.iceRecoveryTimer = setTimeout(() => {
        this.iceRecoveryTimer = null
        if (this.pc && ['failed', 'disconnected'].includes(this.pc.connectionState)) {
          this.negotiateOffer({ iceRestart: true }).catch(() => {})
        }
      }, 1200)
    } else {
      this.send(MESSAGE_TYPES.RENEGOTIATION, { reason: 'ice_restart_request' })
    }
  }

  async negotiateOffer({ iceRestart = false } = {}) {
    if (!this.joined || this.role !== 'recruiter') return
    const pc = this.ensurePeerConnection()
    if (pc.signalingState !== 'stable') {
      this.offerPending = true
      return
    }
    try {
      await pc.setLocalDescription(await pc.createOffer({ iceRestart }))
      this.send(MESSAGE_TYPES.OFFER, { sdp: pc.localDescription.sdp, type: 'offer' })
      this.emitState({ signaling: pc.signalingState })
    } catch (error) {
      this.emitError({ code: 'offer_failed', message: error?.message || 'Could not start WebRTC negotiation.', nonfatal: true })
    }
  }

  async handleOffer(payload) {
    if (!payload?.sdp) return
    const pc = this.ensurePeerConnection()
    try {
      if (pc.signalingState !== 'stable') {
        await pc.setRemoteDescription({ type: 'rollback' }).catch(() => {})
      }
      await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp })
      await this.flushRemoteCandidates()
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      this.send(MESSAGE_TYPES.ANSWER, { sdp: pc.localDescription.sdp, type: 'answer' })
      this.emitState({ signaling: pc.signalingState })
    } catch (error) {
      this.emitError({ code: 'answer_failed', message: error?.message || 'Could not answer WebRTC negotiation.', nonfatal: true })
    }
  }

  async handleAnswer(payload) {
    if (!payload?.sdp || !this.pc) return
    try {
      if (this.pc.signalingState === 'have-local-offer') {
        await this.pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp })
        await this.flushRemoteCandidates()
        this.emitState({ signaling: this.pc.signalingState })
        if (this.offerPending && this.pc.signalingState === 'stable') {
          this.offerPending = false
          this.negotiateOffer().catch(() => {})
        }
      }
    } catch (error) {
      this.emitError({ code: 'answer_failed', message: error?.message || 'Could not apply remote answer.', nonfatal: true })
    }
  }

  async handleRemoteIceCandidate(payload) {
    if (!payload) return
    if (payload.candidate === null || payload.candidate === undefined || payload.candidate === '') return
    const candidate = {
      candidate: payload.candidate,
      sdpMid: payload.sdpMid ?? null,
      sdpMLineIndex: payload.sdpMLineIndex ?? null,
      usernameFragment: payload.usernameFragment ?? null,
    }
    if (!this.pc || !this.pc.remoteDescription) {
      this.pendingRemoteCandidates.push(candidate)
      return
    }
    try {
      await this.pc.addIceCandidate(candidate)
    } catch {
      // Candidate may arrive after the peer connection closed or rolled back.
    }
  }

  async flushRemoteCandidates() {
    if (!this.pc || !this.pc.remoteDescription) return
    const queued = this.pendingRemoteCandidates
    this.pendingRemoteCandidates = []
    for (const candidate of queued) {
      try {
        await this.pc.addIceCandidate(candidate)
      } catch {
        // Ignore stale candidates.
      }
    }
  }

  handleRenegotiation(payload) {
    const reason = payload?.reason || ''
    if (reason === 'screen_share_started' || reason === 'screen_share_stopped') {
      this.emitState({ remoteScreenShare: reason === 'screen_share_started' })
      return
    }
    if (reason === 'ice_restart_request' && this.role === 'recruiter') {
      this.negotiateOffer({ iceRestart: true }).catch(() => {})
      return
    }
    if (reason === 'renegotiate' && this.role === 'recruiter') {
      this.negotiateOffer().catch(() => {})
    }
  }

  updateParticipants(list, selfParticipant) {
    const merged = []
    for (const participant of list) {
      if (participant.role === this.role && selfParticipant) {
        merged.push({ ...participant, ...selfParticipant, connected: true })
      } else {
        merged.push(participant)
      }
    }
    if (selfParticipant && !merged.some((participant) => participant.role === selfParticipant.role)) {
      merged.push({ ...selfParticipant, connected: true })
    }
    this.participants = merged
    this.emitParticipants()
  }

  emitParticipants() {
    this.callbacks.onParticipants?.([...this.participants])
  }

  otherParticipant() {
    return this.participants.find((participant) => participant.role !== this.role) || null
  }

  startHeartbeat() {
    this.stopHeartbeat()
    this.lastHeartbeatAck = Date.now()
    const interval = this.heartbeatIntervalMs || 20000
    this.heartbeatTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
      const timeout = Math.max(interval * 2.5 + 5000, 30000)
      if (Date.now() - this.lastHeartbeatAck > timeout) {
        try {
          this.ws.close()
        } catch {
          // Ignore.
        }
        return
      }
      this.send(MESSAGE_TYPES.HEARTBEAT, {})
    }, interval)
    this.send(MESSAGE_TYPES.HEARTBEAT, {})
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  startStatsMonitoring() {
    this.stopStatsMonitoring()
    this.statsTimer = setInterval(() => {
      this.collectStats()
    }, 2000)
  }

  stopStatsMonitoring() {
    if (this.statsTimer) {
      clearInterval(this.statsTimer)
      this.statsTimer = null
    }
  }

  async collectStats() {
    if (!this.pc || this.pc.connectionState === 'closed') return
    try {
      const reports = await this.pc.getStats()
      let rtt = null
      let packetsLost = 0
      let packetsReceived = 0
      let jitter = null
      reports.forEach((report) => {
        if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.nominated) {
          if (typeof report.currentRoundTripTime === 'number') {
            rtt = report.currentRoundTripTime
          }
        }
        if (report.type === 'inbound-rtp' && !report.isRemote) {
          packetsLost += Number(report.packetsLost || 0)
          packetsReceived += Number(report.packetsReceived || 0)
          if (typeof report.jitter === 'number' && jitter === null) {
            jitter = report.jitter
          }
        }
      })
      const totalPackets = packetsLost + packetsReceived
      const lossRatio = totalPackets > 0 ? packetsLost / totalPackets : 0
      let quality = 'good'
      if (rtt === null && totalPackets === 0) {
        quality = 'unknown'
      } else if ((rtt !== null && rtt > 0.5) || lossRatio > 0.1) {
        quality = 'poor'
      } else if ((rtt !== null && rtt > 0.25) || lossRatio > 0.03 || (jitter !== null && jitter > 0.05)) {
        quality = 'fair'
      }
      this.emitState({
        quality,
        rttMs: rtt !== null ? Math.round(rtt * 1000) : null,
        packetLoss: Math.round(lossRatio * 1000) / 10,
      })
    } catch {
      // getStats can reject while a connection is closing.
    }
  }

  stopTimers() {
    this.clearReconnectTimer()
    this.clearConnectTimeout()
    this.stopHeartbeat()
    this.stopStatsMonitoring()
    this.clearIceRecovery()
    if (this.disconnectedTimer) {
      clearTimeout(this.disconnectedTimer)
      this.disconnectedTimer = null
    }
  }

  destroy() {
    this.intentionalClose = true
    this.stopTimers()
    this.joined = false
    this.closeSocket()
    this.closePeerConnection()
    this.stopLocalMedia()
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.removeEventListener) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler)
    }
  }
}

export { MESSAGE_TYPES }
