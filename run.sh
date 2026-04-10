#!/bin/bash
set -e

# Activate venv if it exists
if [ -d "venv" ]; then
  source venv/bin/activate
fi

cd backend
echo "Starting Voice Assistant on http://localhost:8001"
uvicorn main:app --reload --host 0.0.0.0 --port 8001
