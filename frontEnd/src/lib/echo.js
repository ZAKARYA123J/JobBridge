import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const authEndpoint = apiBase.startsWith('http')
  ? `${apiBase}/broadcasting/auth`
  : `${window.location.origin}${apiBase}/broadcasting/auth`

const appKey = (import.meta.env.VITE_REVERB_APP_KEY || '').trim()
const scheme = import.meta.env.VITE_REVERB_SCHEME || 'http'
const port = Number(import.meta.env.VITE_REVERB_PORT || 8080)

let echo = null
let activeToken = null

export function getEcho(token) {
  if (!token || !appKey) {
    disconnectEcho()
    return null
  }

  if (echo && activeToken === token) return echo

  disconnectEcho()

  echo = new Echo({
    broadcaster: 'reverb',
    key: appKey,
    Pusher,
    wsHost: import.meta.env.VITE_REVERB_HOST || window.location.hostname,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint,
    bearerToken: token,
  })

  activeToken = token

  return echo
}

export function disconnectEcho() {
  if (echo) {
    try {
      echo.disconnect()
    } catch {
      // The socket may already be closed.
    }
  }

  echo = null
  activeToken = null
}
