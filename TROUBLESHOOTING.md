# BarBoss Troubleshooting Guide

## Common Issues and Solutions

### 1. "Не вдалося відчинити бар" (Failed to open the bar)

**Symptoms:**
- Error screen showing connection failure
- API requests timing out
- Dev server starts but app doesn't load

**Cause:**
Local database (PGlite) failed to initialize or is corrupted.

**Solution:**
```bash
# Quick fix
./scripts/reset-dev.sh

# Or manually:
lsof -ti:3177 | xargs kill -9
rm -rf .data/3177
npm run dev
```

---

### 2. Port 3177 Already in Use

**Symptoms:**
```
Error: Port 3177 is already in use
```

**Solution:**
```bash
# Find and kill the process
lsof -ti:3177 | xargs kill -9

# Wait a moment, then restart
npm run dev
```

---

### 3. PGlite Initialization Error

**Symptoms:**
```
Error: PGlite failed to initialize properly
```

**Cause:**
Corrupted database files or file permission issues.

**Solution:**
```bash
# Remove the database directory
rm -rf .data/3177

# Restart the server (it will recreate the database)
npm run dev
```

---

### 4. Migrations Not Applied

**Symptoms:**
- Database errors about missing tables
- API returns unexpected errors

**Solution:**
```bash
# Clean database and restart
rm -rf .data/3177
npm run dev
```

The migrations in `server/migrations/` will be automatically applied on startup.

---

### 5. Frontend Loads but Stuck on Loading Screen

**Symptoms:**
- Loading bar shows but doesn't complete
- Stuck on "Завантаження гри" (Loading game)

**Possible Causes:**
1. Backend API not responding
2. WebSocket connection failed
3. Missing assets (models, textures)

**Solutions:**

**Check API:**
```bash
curl http://localhost:3177/api/session -X POST -d '{}'
# Should return: {"testMoney":true}
```

**Check Backend Logs:**
Look for errors in the terminal where `npm run dev` is running.

**Check Browser Console:**
Open Developer Tools (F12) and check for JavaScript errors.

---

### 6. Models Not Loading (Empty Bar)

**Symptoms:**
- Bar loads but no furniture or characters visible
- 3D scene is empty

**Cause:**
Missing `public/models.pack` file (models not downloaded or packed).

**Solution:**
```bash
# Download and pack models (requires .models directory)
npm run models
```

Note: Models require polymolly.dev assets (not in public repo due to licensing).

---

### 7. WebSocket Connection Failed

**Symptoms:**
- Can't see other players
- Real-time features not working
- Console errors about WebSocket

**Solution:**
```bash
# Restart the dev server
lsof -ti:3177 | xargs kill -9
npm run dev
```

---

### 8. Admin Panel Not Loading

**Symptoms:**
- `/admin` shows error or access denied

**Solution:**

1. Check `.env.local` has `ADMIN_PASSWORD` set
2. Verify you're accessing http://localhost:3177/admin
3. Check browser console for errors

```bash
# View your admin password
grep ADMIN_PASSWORD .env.local
```

---

### 9. Fresh Install Issues

**Symptoms:**
- First time setup fails
- Dependencies not installing

**Solution:**
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install

# If still failing, check Node version
node --version
# Should be >= 22
```

---

### 10. Build Fails

**Symptoms:**
```
npm run build
# Returns errors
```

**Common Causes:**
1. TypeScript errors
2. Missing dependencies
3. Environment variables not set

**Solutions:**

**Check TypeScript:**
```bash
npm run typecheck
```

**Lint Code:**
```bash
npm run lint
```

**Verify Environment:**
```bash
# Copy example env file if needed
cp .env.example .env.local
```

---

## Health Check Script

Run this to verify everything is working:

```bash
# Check server status
ps aux | grep "node.*vite"

# Check port
lsof -i:3177

# Test API
curl http://localhost:3177/api/session -X POST -d '{}'

# Check database
ls -la .data/3177/

# Check frontend
curl -s http://localhost:3177 | grep "BarBoss"
```

---

## Development Environment Reset

If nothing else works, perform a complete reset:

```bash
# Full reset with cache clearing
./scripts/reset-dev.sh --full

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install

# Restart server
npm run dev
```

---

## Production Issues

For production deployment issues (Railway, Vercel, Cloudflare):

1. Check `DEPLOYMENT_STATUS.md`
2. Verify environment variables are set
3. Check `DATABASE_URL` is correct
4. Review `README_DEPLOYMENT.md`

---

## Getting Help

1. Check server logs in terminal
2. Check browser console (F12)
3. Review recent changes in git log
4. Check `CLAUDE.md` for project context
5. Review documentation files:
   - `README.md` - Main documentation
   - `ROADMAP.md` - Feature plans
   - `DEPLOYMENT_STATUS.md` - Production info

---

## Preventive Maintenance

**Before Starting Work:**
```bash
# Update dependencies if needed
npm install

# Check git status
git status

# Pull latest changes
git pull
```

**After Long Break:**
```bash
# Reset environment
./scripts/reset-dev.sh

# Update dependencies
npm install

# Start fresh
npm run dev
```

**Before Committing:**
```bash
# Run tests
npm test

# Check types
npm run typecheck

# Lint code
npm run lint
```

---

## Quick Reference

| Issue | Quick Fix |
|-------|-----------|
| Connection error | `./scripts/reset-dev.sh` |
| Port in use | `lsof -ti:3177 \| xargs kill -9` |
| DB corrupted | `rm -rf .data/3177` |
| Fresh start | `npm run dev` |
| Check API | `curl localhost:3177/api/session -X POST -d '{}'` |
| Admin access | Check `.env.local` for `ADMIN_PASSWORD` |

---

**Last Updated:** December 4, 2026
