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
| `src/app/inbox.tsx` | Inbox of threads, with needs-you threads first. In the bot view, shows the grid of projects instead. |
| `src/app/project.tsx` | One project's threads, opened from the bot view. Also shows the threads in no project. Has the Show all threads switch. |
| `src/app/project-info.tsx` | A project's goals, state, notes and folders, read only. |
| `src/app/thread/[id].tsx` | One thread: live messages, photos, Send, and Stop. |
| `src/app/new-thread.tsx` | New thread: pick a Mac or a cloud machine, write the task, and open the thread when it starts. |
| `src/lib/runners.ts` | Online check and which Mac a new thread goes to by default. |
| `src/lib/runners.test.ts` | Tests for the default Mac choice. |
| `src/lib/motion.ts` | Shared easing curves, press timing, the app's haptic moments and their on/off switch. |
| `src/lib/theme.ts` | Every color with its light and dark side, border colors, spacing, radius, and "5m" time labels. |
| `src/lib/ui-style.tsx` | Saved look and feel: layout, header icons, System, Light or Dark, app and project colors, and haptics. |
| `src/lib/accent.ts` | The color choices, which one wins (project, app, default), and readable words on any color. Tested. |
| `src/lib/use-accent.tsx` | `useAccent()`, the button color for the current screen, and `AccentScope`, which gives a screen its project's color. |
| `src/app/color.tsx` | Pick the app color, or one project's color, with a live preview and a reset. |
| `src/app/project-colors.tsx` | Every project with its color, and Reset all project colors. |
| `src/components/PressableScale.tsx` | A button that dips to 97% on press, or dims with Reduce Motion on. |
| `src/app/tasks.tsx` | Tasks as a list or a board, with tick, add and hold to move. |
| `src/app/task.tsx` | Add a task, or edit one's title, notes, column, due date and priority. |
| `src/components/TaskRow.tsx` | One task, as a list row or a board card. |
| `src/components/GlassMenu.tsx` | The app's one menu, on Liquid Glass, drawn over every screen. Open it with `useMenu()`. |
| `src/components/PhotoViewer.tsx` | A photo on the whole screen: pinch to zoom, drag to move, Close to leave. |
| `src/lib/photo-zoom.ts` | How big a photo sits on the full screen viewer, and how far it zooms. Tested. |
| `src/lib/menu-place.ts` | Where a menu goes for the button that opened it. Tested. |
| `src/components/Find.tsx` | The find bar, and the marks on found words. |
| `src/lib/find.ts` | Which passages of a thread, or threads of a project, have the words. Tested. |
| `src/lib/use-thread-find.ts` | The thread's messages, with older ones as you scroll up. Find in thread: loads them all, steps between matches and scrolls to them. |
| `src/lib/use-settled.ts` | A value once typing has paused, so the backend isn't asked on every letter. |
| `src/components/ThreadMenu.tsx` | The three dots menu on an open thread. |
| `src/app/prints.tsx` | Published Prints grouped by runner, a way to ask a runner for its private ones, and the local Markdown reader. |
| `src/app/highlights.tsx` | A thread's highlights: task list, next steps, links and projects. |
| `src/components/SearchResults.tsx` | The inbox search's results: threads (backend full text search) and projects by name. |
| `src/components/ThreadTools.tsx` | The model pill, and the row it shares with link buttons above a thread's message box. |
| `src/components/ModelSheet.tsx` | The model picker behind the pill, for new and open threads: pools, providers, stars, search, effort and login. |
| `src/components/ProviderMark.tsx` | A provider's logo, from `assets/providers`. |
| `src/components/ProjectMenu.tsx` | A project's menu: the dots on its screen, or a hold on its bot. |
| `src/components/SwipeRow.tsx` | Swipe a thread row left to archive or restore, or right to hibernate. |
| `src/lib/project-threads.ts` | Thread order, what a project asks for when it shows all threads, and the order of projects on New thread. Tested. |
| `src/lib/prints.ts` | Which runner made a Print, grouping by runner, and the requests for private ones. Tested. |
| `src/lib/thread-menu.ts` | Hibernate times, share links, Move to project picks and labels for the thread menu. Tested. |
| `src/lib/models.ts` | Model and effort names, and the effort levels a model takes. Tested. |
| `src/lib/model-picker.ts` | What the model picker shows and what each tap changes, ported from Threadbear's iPhone app. Tested. |
| `src/components/AskCard.tsx` | The agent's open questions with answers to pick and send. |
| `src/components/DoneCard.tsx` | The card under a finished turn: what's still open, follow-ups to send, and Archive and Hibernate pills. |
| `src/components/DrawnCheck.tsx` | The check-in-circle and tick that draw themselves, made from plain views. |
| `src/lib/done-card.ts` | When the Done card shows, and the words and times on it. Tested. |
| `src/components/PrintCard.tsx` | Print cards and the draft action for Mac documents. |
| `src/components/Markdown.tsx` | Formatted agent replies. |
| `src/components/CopyButton.tsx` | The copy icon for messages and code boxes, with a tick once copied. |
| `src/components/MessageActions.tsx` | Whole-message copy and a read-only sheet for selecting passages. |
| `src/lib/tasks.ts` | Groups tasks into columns and labels due dates. Tested. |
| `src/lib/use-tasks.ts` | Loads the tasks of the Mac with Tasks on, and the board's columns, live. |
| `src/lib/asks.ts` | Builds the message that answers an agent's questions. Tested. |
| `src/lib/markdown.ts` | Reads Markdown into blocks for `Markdown.tsx`. Tested. |
| `src/lib/web-links.ts` | Finds web addresses in words, with or without `https://`. Tested. |
| `src/components/WorkFold.tsx` | The closed "Worked for" line above a reply, and the agent's steps when it's opened. |
| `src/lib/turns.ts` | Folds each turn's work into one line and groups its steps, ported from Threadbear's website. Tested. |
| `src/lib/pinned.ts` | Which reply a pinned picture shows under. Tested. |
| `src/lib/use-cloud.ts` | Loads the cloud machines a thread can start on, or none when the backend has no cloud threads. |
| `src/lib/use-steps.ts` | Loads the steps behind an opened line, live while the agent works. |
| `src/components/WorkingPill.tsx` | The capsule above the message box that shows what a running agent is doing, then Done. |
| `src/components/PulseDot.tsx` | A dot that breathes while an agent runs. Still with Reduce Motion on. |
| `src/components/Icon.tsx` | iPhone system icons (SF Symbols), with a drawn fallback on builds without them. |
| `src/components/AddPhotosButton.tsx` | The + button next to a message box and its attach menu. |
| `src/components/PasteBox.tsx` | Goes around a message box, so pictures pasted into it land in the photo tray. |
| `modules/paste-images/` | The native half of `PasteBox.tsx`: a local Expo module that takes pictures from a paste. |
| `modules/video-tools/` | The native half of `video-tools.ts`: makes a clip fit in 10 MB and plays one in Apple's player. |
| `src/lib/video-tools.ts` | Fits and plays videos when the build has the native code. |
| `src/lib/activity.ts` | What a thread is busy with, background jobs included, for Running, the thread screen and the Done card. |
| `src/lib/outgoing.ts` | Builds the one message every send button sends: card picks, words, photos and videos. Tested. |
| `src/lib/use-photos.ts` | Picks, pastes, uploads and removes photos, videos and documents for the next message. |
| `src/components/PhotoTray.tsx` | Attachments waiting to send above the composer, with upload status and remove. |
| `src/lib/picker.ts` | Loads the photo picker, file picker, scanner and clipboard only when the build has its native code. |
| `src/lib/uploads.ts` | File classification, upload limits, transfers and message markers for pictures, videos and files. |
| `src/lib/uploads.test.ts` | Tests for the photo and video markers and upload error text. |
| `src/app/runners.tsx` | Runners: Macs with online status, plus cloud machines with a New thread button. |
| `src/app/cloud-new.tsx` | Start a new thread on a cloud machine by picking a service, repo, and prompt. |
| `src/app/settings.tsx` | Paired server, layout choice (Classic or Bot view), API version, token expiry, and sign out. |
| `src/components/AppErrorBoundary.tsx` | Shows errors from live queries. A revoked token offers to pair again. |
| `src/components/BotGrid.tsx` | Bot view's three-column grid of projects, the No project bot, and a project's header line. |
| `src/components/ThreadList.tsx` | The sorted thread list, shared by the inbox and a project's screen. |
| `src/components/ThreadItem.tsx` | One thread row, shared by the classic list and the bot view. |
| `src/lib/api.ts` | Typed references to the backend's `phone:*` and `tokens:claim` functions. |
| `src/lib/pairing.ts` | Reads the Mac's pairing text and checks it before any network call. |
| `src/lib/pairing.test.ts` | Tests for the pairing parser. |
| `src/lib/session.tsx` | Saved session in the Keychain, the Convex client, and sign in and out. |
| `src/app/header-icons.tsx` | Pick the home header's icons and their order, with a live preview. |
| `src/components/HeaderIcon.tsx` | Each header icon's name and picture, shared by the header and its settings. |
| `src/lib/header-icons.ts` | The default header and the rules for adding, removing and moving icons. Tested. |
| `README.md` | Overview, screenshots, tech stack, setup, and how the app talks to Threadbear. |
| `SECURITY.md` | Threat model, client side security invariants, and reporting policy. |
| `docs/screenshots/` | Fictional iPhone simulator screenshots embedded in `README.md`. |
| `changelog.md` | What changed in each version. |
| `files.md` | This list. |
