#!/bin/bash
# Double-click this file to start ChatSphere (backend + frontend).
cd "$(dirname "$0")" || exit 1
echo "=== Starting ChatSphere ==="

# 1. Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install it from https://nodejs.org (LTS), then double-click this file again."
  read -n1 -p "Press any key to close..."; exit 1
fi
echo "Node $(node -v) found."

# 2. .env
[ -f .env ] || cp .env.example .env
if grep -q "^JWT_SECRET=change-me" .env; then
  sed -i '' "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" .env
  echo "Generated a random JWT_SECRET in .env"
fi
set -a; source .env; set +a

port_open() { nc -z 127.0.0.1 "$1" >/dev/null 2>&1; }
offer_brew() { # $1=name $2=formula $3=tap(optional)
  if command -v brew >/dev/null 2>&1; then
    read -p "$1 isn't running. Install/start it with Homebrew now? [y/N] " a
    if [[ "$a" =~ ^[Yy]$ ]]; then
      [ -n "$3" ] && brew tap "$3"
      brew list "$2" >/dev/null 2>&1 || brew install "$2"
      brew services start "$2"; sleep 3
    fi
  else
    echo "$1 isn't running and Homebrew isn't installed (https://brew.sh)."
  fi
}

# 3. MongoDB (only checked when .env points at this Mac)
if [[ "$MONGODB_URI" == *"127.0.0.1"* || "$MONGODB_URI" == *"localhost"* ]]; then
  port_open 27017 || offer_brew "MongoDB" "mongodb-community" "mongodb/brew"
  port_open 27017 && echo "MongoDB is running." || echo "WARNING: MongoDB not reachable - login/register will fail. (Or put a MongoDB Atlas URI in .env)"
fi

# 4. Redis
if [[ "$REDIS_HOST" == "127.0.0.1" || "$REDIS_HOST" == "localhost" ]]; then
  port_open "${REDIS_PORT:-6379}" || offer_brew "Redis" "redis"
  port_open "${REDIS_PORT:-6379}" && echo "Redis is running." || echo "WARNING: Redis not reachable - logged-in pages will hang."
fi

[ -z "$GOOGLE_AI_KEY" ] && echo "NOTE: GOOGLE_AI_KEY is empty in .env - the @ai assistant won't answer until you add one."

# 5. Packages
echo "Checking packages..."
npm install --no-audit --no-fund || { read -n1 -p "npm install failed. Press any key..."; exit 1; }

# 6. Run
(sleep 6; open "http://localhost:5173") &
echo "Backend: http://localhost:${PORT:-3000}   Frontend: http://localhost:5173"
echo "Press Ctrl+C in this window to stop."
npm run dev
