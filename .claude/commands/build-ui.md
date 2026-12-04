---
description: Build a UI component together with its Storybook stories
argument-hint: <component and what it does>
context: fork
agent: ui-designer
---
Build this UI component: $ARGUMENTS

Create or change the component in `src/ui/` and its `.stories.tsx` in the same go; one without the other is unfinished. If the component is listed in `.storybook/legacy.json`, remove it from the list. Run `npm run typecheck`, `npm run check:stories` and `npm run build-storybook`, and report their results, the files, and the story names.
