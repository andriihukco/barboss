#!/bin/bash
# Automated deployment script for BarBoss

set -e

echo "🚀 BarBoss Automated Deployment"
echo "================================"

# Check if we're on main branch
CURRENT_BRANCH=$(git branch --show-current)
if [ "$CURRENT_BRANCH" != "main" ]; then
  echo "⚠️  Not on main branch. Current branch: $CURRENT_BRANCH"
  read -p "Continue anyway? (y/n) " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
fi

# Check for uncommitted changes
if ! git diff-index --quiet HEAD --; then
  echo "⚠️  You have uncommitted changes"
  git status --short
  read -p "Commit and deploy? (y/n) " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Yy]$ ]]; then
    read -p "Commit message: " commit_msg
    git add -A
    git commit -m "$commit_msg"
  else
    exit 1
  fi
fi

# Run tests
echo "🧪 Running tests..."
npm run test:ci

# Type check
echo "📝 Type checking..."
npm run typecheck

# Lint
echo "🔍 Linting..."
npm run lint || echo "⚠️  Linting warnings (non-blocking)"

# Build
echo "🔨 Building..."
npm run build

# Push to GitHub
echo "📤 Pushing to GitHub..."
git push origin main

# Deploy to production (Railway recommended, or Cloudflare Workers)
echo "🚢 Deploying to production..."

# Check if Railway is available
if command -v railway &> /dev/null; then
  echo "Using Railway for deployment..."
  railway up --environment production
elif command -v wrangler &> /dev/null; then
  echo "Using Cloudflare Workers for deployment..."
  npm run deploy:cf
else
  echo "⚠️  No deployment tool found (railway or wrangler)"
  echo "Please install Railway CLI: npm i -g @railway/cli"
  echo "Or Wrangler: npm i -g wrangler"
  exit 1
fi

echo "✅ Deployment complete!"
echo ""
echo "🌐 Check your production URL:"
echo "   Railway: https://railway.app"
echo "   Cloudflare: https://dash.cloudflare.com"
