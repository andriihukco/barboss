---
description: Alias of /qa-check, plus a Telegram audit when the change touches Telegram
---
Run `/qa-check` $ARGUMENTS.

If `git diff --name-only origin/staging...HEAD` touches `server/bot.ts`, `server/telegram-link.ts`, `src/ui/TelegramLink.tsx`, `src/ui/Account.tsx` or `src/ui/Invite.tsx`, also ask `tg-controls-expert` for its audit (read only) and add its table to the report.
