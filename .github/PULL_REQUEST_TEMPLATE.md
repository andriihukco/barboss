## Summary

<!-- What changed and why, in two or three sentences. -->

## Visual / 3D impact

<!-- Screenshots or a short clip, before and after. "None" if nothing on screen changes. -->

## Storybook

<!-- Link to the story or a screenshot of it. "No UI change" if there is none. -->

- [ ] Every new or changed component has Default, Hover, Active, Loading and Error stories

## Performance check

<!-- Same spot, same number of people. Open the game and read Engine.stats(), or the debug panel. -->

| | Before | After |
|---|---|---|
| FPS (phone or 4x CPU slowdown) | | |
| Draw calls | | |
| Triangles | | |

## Checks

- [ ] CI is green
- [ ] Database changes are a new migration and work with the version that is live now
- [ ] New environment variables are in `.env.example` and `scripts/check-env.mjs`
