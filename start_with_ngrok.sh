#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# start_with_ngrok.sh
# Starts ngrok tunnel → reads public URL → updates .env → restarts uvicorn
# Usage: bash start_with_ngrok.sh
# ─────────────────────────────────────────────────────────────────────────────

set -e

BACKEND_DIR="$(cd "$(dirname "$0")/backend" && pwd)"
ENV_FILE="$BACKEND_DIR/.env"
PORT=8000

echo "🚀 Starting ngrok tunnel on port $PORT..."

# Kill any existing ngrok
pkill -f "ngrok http" 2>/dev/null || true
sleep 1

# Start ngrok in background
ngrok http $PORT --log=stdout > /tmp/ngrok_med.log 2>&1 &
NGROK_PID=$!

echo "⏳ Waiting for ngrok to initialize..."
sleep 4

# Extract public URL from ngrok API
NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    tunnels = data.get('tunnels', [])
    for t in tunnels:
        if t.get('proto') == 'https':
            print(t['public_url'])
            break
except:
    pass
")

if [ -z "$NGROK_URL" ]; then
    echo "❌ Failed to get ngrok URL. Check if ngrok is running and authenticated."
    echo "   Run: ngrok config add-authtoken YOUR_TOKEN"
    echo "   Get token at: https://dashboard.ngrok.com/get-started/your-authtoken"
    kill $NGROK_PID 2>/dev/null || true
    exit 1
fi

echo "✅ ngrok URL: $NGROK_URL"

# Update TWILIO_PUBLIC_BASE_URL in .env
if grep -q "^TWILIO_PUBLIC_BASE_URL=" "$ENV_FILE"; then
    # Replace existing line
    sed -i '' "s|^TWILIO_PUBLIC_BASE_URL=.*|TWILIO_PUBLIC_BASE_URL=$NGROK_URL|" "$ENV_FILE"
else
    echo "TWILIO_PUBLIC_BASE_URL=$NGROK_URL" >> "$ENV_FILE"
fi

echo "✅ Updated .env → TWILIO_PUBLIC_BASE_URL=$NGROK_URL"

# Kill any existing uvicorn
pkill -f "uvicorn main:app" 2>/dev/null || true
sleep 1

echo ""
echo "🔧 Starting uvicorn backend on port $PORT..."
echo "   Twilio IVR callbacks → $NGROK_URL/api/twilio/ivr-response"
echo ""

cd "$BACKEND_DIR"
./venv/bin/uvicorn main:app --host 0.0.0.0 --port $PORT
