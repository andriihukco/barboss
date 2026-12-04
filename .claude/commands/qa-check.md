---
description: Typecheck, lint, tests and Storybook build (Haiku)
context: fork
agent: qa-engineer
---
Run all of these, even when one fails:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run test:ci`
4. `npm run check:stories`
5. `npm run build-storybook`

Reply with a table of check, result and first error line. Then say "Ready to merge" or list what blocks it. Fix nothing unless asked: $ARGUMENTS
