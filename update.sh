#!/usr/bin/env bash
# Sends the current app code and passages to the installed app over the air (Expo update service).
# Usage: ./update.sh "what changed"
# Enough for new passages and any change to the screens. A change to app.json, the icon, or the installed
# packages needs a new APK instead: raise "version" in app/app.json and run ./publish.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$HOME/.nvm/nvm.sh"
cd "$here/app"
node scripts/build-content.mjs
npx tsc --noEmit
EAS_NO_VCS=1 npx --yes eas-cli update --channel production --platform android --environment production --message "${1:-Update}" --non-interactive
