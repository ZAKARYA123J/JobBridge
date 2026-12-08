import axios from 'axios'
import i18n from '../i18n'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

let authTokenGetter = () => null

export function setAuthTokenGetter(getter) {
  authTokenGetter = getter
}

api.interceptors.request.use((config) => {
  const token = authTokenGetter()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(error, fallback = i18n.t('common.genericError')) {
  if (error?.response?.data?.message) return error.response.data.message
  if (error?.response?.data?.errors) {
    const first = Object.values(error.response.data.errors)[0]
    if (Array.isArray(first) && first.length) return first[0]
  }
  return error?.message || fallback
}
