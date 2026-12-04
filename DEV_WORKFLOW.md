# BarBoss Development Workflow

## 🚀 Daily Development Routine

### Starting Your Day

```bash
# 1. Update repository
git pull origin main

# 2. Install any new dependencies
npm install

# 3. Start development server
npm run dev

# 4. Open in browser
open http://localhost:3177
```

### If Server Won't Start

```bash
# Quick reset
./scripts/reset-dev.sh
npm run dev
```

---

## 🔄 Development Cycle

### 1. Frontend Changes (React/UI)

**Files**: `src/**/*.tsx`, `src/**/*.ts`, `src/**/*.css`

**Workflow**:
1. Edit files
2. Vite HMR auto-reloads
3. Check browser for changes
4. Verify in browser console (F12)

**No restart needed** - Vite handles hot module replacement.

### 2. Backend Changes (Server/API)

**Files**: `server/**/*.ts`

**Workflow**:
1. Edit files
2. Save
3. **Restart dev server**: `Ctrl+C` then `npm run dev`
4. Test API endpoints

**Restart required** for backend changes.

### 3. Database Changes (Migrations)

**Files**: `server/migrations/*.sql`

**Workflow**:
1. Create new migration file (e.g., `014_new_feature.sql`)
2. Write SQL commands
3. Restart dev server
4. Migration auto-applies on startup

**Naming**: Use sequential numbers: `001_`, `002_`, etc.

**Testing**:
```bash
# Reset database to test migration
rm -rf .data/3177
npm run dev
```

### 4. 3D Models/Assets

**Files**: `public/**/*`, `.models/**/*`

**Workflow**:
```bash
# After adding new models to .models/
npm run models

# Restart server
npm run dev
```

---

## 🧪 Testing Workflow

### Run All Tests

```bash
npm test
```

### Run Specific Test File

```bash
npm test -- src/game/content.test.ts
```

### Type Checking

```bash
npm run typecheck
```

### Linting

```bash
npm run lint
```

### Pre-commit Checklist

```bash
npm run typecheck && npm run lint && npm test
```

---

## 🎨 UI Development with Storybook

### Start Storybook

```bash
npm run storybook
```

Opens at http://localhost:6006

### Create New Story

1. Create component: `src/ui/MyComponent.tsx`
2. Create story: `src/ui/MyComponent.stories.tsx`

```typescript
import type { Meta, StoryObj } from '@storybook/react';
import { MyComponent } from './MyComponent';

const meta: Meta<typeof MyComponent> = {
  title: 'UI/MyComponent',
  component: MyComponent,
};

export default meta;
type Story = StoryObj<typeof MyComponent>;

export const Default: Story = {
  args: {
    // props here
  },
};
```

### Build Storybook

```bash
npm run build-storybook
```

Outputs to `storybook-static/`

---

## 🐛 Debugging

### Browser DevTools

**Console**: `F12` → Console tab
- Check for JavaScript errors
- View network requests
- Inspect WebSocket connections

**Network**: `F12` → Network tab
- Monitor API calls
- Check WebSocket (WS filter)
- Inspect response payloads

**React DevTools**: Install extension
- Inspect component tree
- Check props/state
- Profile performance

### Server Logs

Watch the terminal where `npm run dev` is running:
- Database queries
- API requests
- Errors and warnings
- WebSocket connections

### Test Mode

```bash
# Simulate multiple players
open "http://localhost:3177/?test"
```

### Debug Panel (Dev Only)

Built-in debug tools when `DEBUG=true`:
- Player stats
- Room state
- Network status
- Performance metrics

---

## 🔍 Common Development Tasks

### Add New Cocktail

1. Edit `src/game/content.ts`:
```typescript
export const COCKTAILS: Cocktail[] = [
  // existing...
  { 
    id: 'my-new-drink',
    name: 'Нова Назва',
    price: 95,
    base: 'Горілка',
    mixer: 'Узвар',
    garnish: 'Лайм',
    color: '#ff6b6b',
    glass: 'coupe'
  },
];
```

2. Test in bar UI
3. No restart needed (HMR)

### Add New Shop Item

1. Edit `src/game/content.ts`:
```typescript
export const SHOP: ShopItem[] = [
  // existing...
  {
    id: 'new-item',
    name: 'Нова Річ',
    note: 'Опис',
    price: 50,
    qty: 1,
    stock: 'snack' // or 'cigarettes', 'coffee'
  },
];
```

2. Update database if needed (migration)
3. Test purchase flow

### Add New Game

1. Create game logic in `src/game/games.ts`
2. Add UI component in `src/ui/Games.tsx`
3. Register in `MATCHES` or create solo game
4. Test locally
5. Update rewards in `content.ts`

### Add New Room Type

1. Define in `src/game/rooms.ts`
2. Create 3D layout
3. Add navigation in `src/ui/RoomNav.tsx`
4. Test expansion logic
5. Update documentation

### Add New API Endpoint

1. Create database function in migration:
```sql
-- server/migrations/014_my_feature.sql
create or replace function public.my_new_function(arg1 text)
returns jsonb language plpgsql security definer as $$
begin
  -- logic here
  return jsonb_build_object('result', arg1);
end;
$$;
```

2. Add TypeScript client in `src/net/store.ts`:
```typescript
export const store = {
  // existing...
  myNewFunction: (arg: string) => rpc('my_new_function', { arg1: arg }),
};
```

3. Test:
```bash
curl http://localhost:3177/api/rpc/my_new_function \
  -X POST \
  -d '{"arg1":"test"}' \
  -H "Content-Type: application/json"
```

---

## 📦 Building & Deployment

### Build for Production

```bash
npm run build
```

Creates:
- `dist/` - Frontend static files
- `build/server.js` - Backend bundle

### Test Production Build Locally

```bash
npm run build
npm start
```

### Deploy to Railway

```bash
# Production
./scripts/deploy.sh production --service barboss --detach

# Staging
./scripts/deploy.sh staging --service barboss --detach
```

### Deploy to Cloudflare Workers

```bash
npm run deploy:cf
```

---

## 🔐 Environment Management

### Local Development (`.env.local`)

```env
# Required
ADMIN_PASSWORD=your-secure-password

# Optional - uses PGlite if not set
DATABASE_URL=postgresql://...

# Optional - Supabase integration
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=xxx
```

### Production (Railway/Vercel)

Set in platform dashboard:
- `DATABASE_URL` - Required
- `ADMIN_PASSWORD` - Required
- `NODE_ENV=production`

### Staging

Additional variables:
- `VITE_APP_ENV=staging`
- `APP_ENV=staging`
- `STAGING_AUTH=user:pass`

---

## 🔄 Git Workflow

### Feature Branch

```bash
# Create branch
git checkout -b feature/my-feature

# Make changes
git add .
git commit -m "Add my feature"

# Push
git push origin feature/my-feature
```

### Before Committing

```bash
# Run checks
npm run typecheck
npm run lint  
npm test

# Fix any issues
# Then commit
```

### Commit Message Format

```
feat: Add new cocktail menu
fix: Resolve WebSocket connection issue
docs: Update gameplay guide
style: Format code with prettier
refactor: Simplify room expansion logic
test: Add tests for inventory system
chore: Update dependencies
```

---

## 🎯 Code Review Checklist

**Before submitting PR**:

- [ ] TypeScript compiles (`npm run typecheck`)
- [ ] Linter passes (`npm run lint`)
- [ ] Tests pass (`npm test`)
- [ ] Manual testing completed
- [ ] No console errors in browser
- [ ] Responsive design checked
- [ ] Performance acceptable
- [ ] Documentation updated
- [ ] Migration added if schema changed
- [ ] No secrets in code

---

## 🚨 Emergency Fixes

### Production is Down

```bash
# Check Railway logs
railway logs --service barboss

# Rollback if needed
git revert HEAD
./scripts/deploy.sh production --service barboss

# Or redeploy last known good version
git checkout <good-commit>
./scripts/deploy.sh production --service barboss
```

### Database Corrupted (Production)

**DO NOT** delete production database!

```bash
# Connect to production DB
railway connect <database-service>

# Check migrations
SELECT * FROM public.migrations;

# Manual intervention may be needed
```

### Local Database Issues

```bash
# Safe - local only
./scripts/reset-dev.sh
```

---

## 📊 Monitoring

### Local Monitoring

- Server logs in terminal
- Browser console
- Network tab (API calls)
- React DevTools (component tree)

### Production Monitoring

- Railway dashboard
- Application logs
- Database metrics
- Error tracking (if configured)

---

## 🔧 Maintenance Tasks

### Weekly

- [ ] `git pull` to get updates
- [ ] `npm install` for new dependencies
- [ ] Check for `npm audit` security issues
- [ ] Review open issues/PRs

### Monthly

- [ ] Update dependencies: `npm update`
- [ ] Review and clean unused code
- [ ] Database backup (production)
- [ ] Performance review

### As Needed

- [ ] `npm run models` when models updated
- [ ] Clear `.data/` if corrupted
- [ ] Restart server after long runs
- [ ] Clean `node_modules` if issues persist

---

## 💡 Productivity Tips

### VS Code Extensions

- **ES Lint** - Code linting
- **Prettier** - Code formatting
- **TypeScript** - Language support
- **React DevTools** - Component inspection
- **GitLens** - Git integration

### Useful Aliases

Add to `~/.zshrc`:

```bash
alias bbdev="cd ~/Downloads/bar && npm run dev"
alias bbreset="cd ~/Downloads/bar && ./scripts/reset-dev.sh && npm run dev"
alias bbtest="cd ~/Downloads/bar && npm test"
alias bblogs="cd ~/Downloads/bar && railway logs --service barboss"
```

### Browser Bookmarks

- http://localhost:3177 - Main app
- http://localhost:3177/admin - Admin panel
- http://localhost:3177/?test - Test mode
- http://localhost:6006 - Storybook

---

## 📚 Reference Documentation

- [Quick Start Guide](QUICK_START.md)
- [Troubleshooting](TROUBLESHOOTING.md)
- [Gameplay Guide](GAMEPLAY_GUIDE.md)
- [Deployment Status](DEPLOYMENT_STATUS.md)
- [Room Expansion](ROOM_EXPANSION_GUIDE.md)

---

## 🎓 Learning Resources

### Technologies Used

- **React 19** - UI framework
- **Three.js** - 3D graphics
- **Vite** - Build tool
- **TypeScript** - Type safety
- **PostgreSQL** - Database
- **WebSocket** - Real-time communication
- **Node.js** - Backend server

### Documentation Links

- [React Docs](https://react.dev)
- [Three.js Docs](https://threejs.org/docs)
- [Vite Guide](https://vitejs.dev/guide)
- [PostgreSQL Docs](https://postgresql.org/docs)

---

**Happy Coding! 🚀**
