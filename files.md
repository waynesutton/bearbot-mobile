# Files

| File | What it does |
| --- | --- |
| `AGENTS.md` | Project notes for coding agents: Expo commands and rules. |
| `app.json` | Expo config: name, bundle ID `com.waynesutton.bearbot`, Apple team, EAS Update URL and channel, and plugins. |
| `package.json` | Dependencies and scripts (`start`, `ios`, `typecheck`, `test`, `doctor`, `update:phone`). |
| `tsconfig.json` | TypeScript settings for the app and tests. |
| `assets/` | App icon and splash images from the Expo template. Replace before release. |
| `src/app/_layout.tsx` | Root layout: session provider, error boundary, and the screen stack. |
| `src/app/index.tsx` | Launch screen: paired goes to Inbox, unpaired goes to Pair. |
| `src/app/pair.tsx` | Pairing: scan the Mac's QR code or paste its text. |
| `src/app/inbox.tsx` | Inbox of threads, with needs-you threads first. In the bot view, adds the project row and the picked project's threads. |
| `src/app/thread/[id].tsx` | One thread: live messages, Send, and Stop. |
| `src/app/runners.tsx` | Runners: Macs with online status, plus cloud machines with a New thread button. |
| `src/app/cloud-new.tsx` | Start a new thread on a cloud machine by picking a service, repo, and prompt. |
| `src/app/settings.tsx` | Paired server, layout choice (Classic or Bot view), API version, token expiry, and sign out. |
| `src/components/AppErrorBoundary.tsx` | Shows errors from live queries. A revoked token offers to pair again. |
| `src/components/BotStrip.tsx` | Bot view's row of project avatars, and the header for the picked project. |
| `src/components/ThreadItem.tsx` | One thread row, shared by the classic list and the bot view. |
| `src/lib/api.ts` | Typed references to the backend's `phone:*` and `tokens:claim` functions. |
| `src/lib/pairing.ts` | Reads the Mac's pairing text and checks it before any network call. |
| `src/lib/pairing.test.ts` | Tests for the pairing parser. |
| `src/lib/session.tsx` | Saved session in the Keychain, the Convex client, and sign in and out. |
| `src/lib/theme.ts` | Colors, spacing, and small helpers such as "5m" time labels. |
| `src/lib/ui-style.tsx` | The saved layout choice (Classic or Bot view), kept in the Keychain. |
| `README.md` | Setup, run steps, and how the app talks to Threadbear. |
| `changelog.md` | What changed in each version. |
| `files.md` | This list. |
