export const MAX_CV_BYTES = 4 * 1024 * 1024
export const ALLOWED_CV_EXTENSIONS = ['pdf', 'doc', 'docx']
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024
export const ALLOWED_AVATAR_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']

export function isCvFile(file) {
  if (!file) return false
  const extension = file.name.split('.').pop()?.toLowerCase()
  return ALLOWED_CV_EXTENSIONS.includes(extension) && file.size <= MAX_CV_BYTES
}

export function hasAllowedCvExtension(file) {
  if (!file) return false
  const extension = file.name.split('.').pop()?.toLowerCase()
  return ALLOWED_CV_EXTENSIONS.includes(extension)
}

export function hasAllowedAvatarExtension(file) {
  if (!file) return false
  const extension = file.name.split('.').pop()?.toLowerCase()
  return ALLOWED_AVATAR_EXTENSIONS.includes(extension)
}

export const MAX_VIDEO_BYTES = 25 * 1024 * 1024
export const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm', 'ogv']

export function hasAllowedVideoExtension(file) {
  if (!file) return false
  const extension = file.name.split('.').pop()?.toLowerCase()
  return ALLOWED_VIDEO_EXTENSIONS.includes(extension)
}

export function isVideoFile(file) {
  return hasAllowedVideoExtension(file) && file.size <= MAX_VIDEO_BYTES
}
