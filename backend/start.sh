#!/bin/bash
cd "$(dirname "$0")"

if [ ! -d "venv" ]; then
    echo "Virtual environment not found. Please create it and install dependencies."
    exit 1
fi

echo "Activating virtual environment..."
source venv/bin/activate

echo "Starting server..."
./venv/bin/python run.py
