#!/usr/bin/env bash
set -euo pipefail

# Generates a local RS256 key pair shared by Laravel (private key) and Go (public key).
# Never commit generated private keys. Pass --force to overwrite existing files.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LARAVEL_KEY_DIR="$ROOT_DIR/backend/storage/keys"
LARAVEL_PRIVATE="$LARAVEL_KEY_DIR/video-jwt-private.pem"
GO_KEY_DIR="$ROOT_DIR/video-server/keys"
GO_PUBLIC="$GO_KEY_DIR/public.pem"

FORCE=0
if [[ "${1:-}" == "--force" ]]; then
  FORCE=1
fi

if [[ -f "$LARAVEL_PRIVATE" && $FORCE -eq 0 ]]; then
  echo "Key already exists: $LARAVEL_PRIVATE (use --force to overwrite)"
  exit 0
fi

mkdir -p "$LARAVEL_KEY_DIR" "$GO_KEY_DIR"

openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$LARAVEL_PRIVATE" >/dev/null 2>&1
openssl pkey -in "$LARAVEL_PRIVATE" -pubout -out "$GO_PUBLIC" >/dev/null 2>&1
chmod 600 "$LARAVEL_PRIVATE"
chmod 644 "$GO_PUBLIC"

echo "Generated:"
echo "  Laravel private key: $LARAVEL_PRIVATE"
echo "  Go public key:       $GO_PUBLIC"
echo "Set VIDEO_JWT_PRIVATE_KEY_PATH=$LARAVEL_PRIVATE in backend/.env"
echo "Set JWT_PUBLIC_KEY_PATH=$GO_PUBLIC in video-server/.env"
