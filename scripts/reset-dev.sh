#!/bin/bash
# Reset local development environment
# Use this if the dev server fails to start or shows connection errors

set -e

echo "🔧 BarBoss Development Reset"
echo ""

# Step 1: Kill any processes using port 3177
echo "1. Checking for processes on port 3177..."
if lsof -ti:3177 >/dev/null 2>&1; then
    echo "   Found processes, killing..."
    lsof -ti:3177 | xargs kill -9 2>/dev/null || true
    sleep 1
    echo "   ✓ Processes killed"
else
    echo "   ✓ No processes found"
fi

# Step 2: Remove corrupted database
echo ""
echo "2. Cleaning local database..."
if [ -d .data/3177 ]; then
    rm -rf .data/3177
    echo "   ✓ Database removed"
else
    echo "   ✓ Database already clean"
fi

# Step 3: Clear node modules cache (optional, only if needed)
if [ "$1" == "--full" ]; then
    echo ""
    echo "3. Clearing node_modules cache..."
    rm -rf node_modules/.vite
    echo "   ✓ Cache cleared"
fi

echo ""
echo "✅ Reset complete!"
echo ""
echo "You can now run: npm run dev"
echo ""
