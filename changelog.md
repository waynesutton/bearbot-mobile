# Changelog

## 1.3.0

- Over the air updates with Expo's EAS Update on the `production` channel. UI and code changes reach the phone without a cable (`npm run update:phone`).
- Settings shows App update: when the running code was published, or Built in.
- `app.json` now holds the Apple team, so regenerating `ios/` keeps signing.

## 1.2.0

- Cloud runners section on the Runners screen (reads `phone:cloudChoices`).
- New cloud thread screen (`src/app/cloud-new.tsx`) to pick a cloud machine, repo, and message, and start a thread through `phone:startCloudThread`.

## 1.1.0

- Layout setting in Settings: Classic (the list, as before) or Bot view. Classic stays the default.
- Bot view: a row of your projects as bots at the top of the inbox. Tap a project to see its threads, and tap a thread to open the chat.
- The bot view asks for projects only when it is on, so Classic makes no extra calls.

## 1.0.0

- First build on the Mac Mini, rebuilt from scratch in this repo.
- Pair with your Mac by QR code or pasted pairing text. The code works once.
- Inbox of threads, with needs-you threads first and unread dots.
- Thread view with live messages, Send, and Stop while the agent runs.
- Runners screen with online status, version, and load.
- Settings with the paired server, backend API version, token expiry, and sign out.
- Tests for the pairing parser, and an iOS bundle check.
