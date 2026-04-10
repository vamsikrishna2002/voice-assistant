#!/bin/bash
set -e

echo "=== Voice Assistant Setup ==="

# Check Python
if ! command -v python3 &>/dev/null; then
  echo "ERROR: python3 not found"
  exit 1
fi

# Create virtualenv
echo "Creating virtual environment..."
python3 -m venv venv
source venv/bin/activate

# Install dependencies
echo "Installing Python dependencies..."
pip install --upgrade pip -q
pip install -r backend/requirements.txt -q

# Create .env if missing
if [ ! -f .env ]; then
  cp .env.example .env
  echo ""
  echo ">>> Created .env — open it and fill in your API keys <<<"
  echo ""
else
  echo ".env already exists, skipping"
fi

echo ""
echo "=== Setup complete ==="
echo ""
echo "Next steps:"
echo "  1. Edit .env and add your API keys"
echo "  2. Run: ./run.sh"
