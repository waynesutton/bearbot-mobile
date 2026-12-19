# Changelog

## 1.6.0

- Motion and haptics following the animate-expo skill (aiforui.dev/skills/animate-expo). Everything runs on Reanimated 4 and expo-haptics, which were already in the build, so this ships over the air.
- Press feedback: buttons and cards dip to 97% in 120ms on press (`PressableScale`). With Reduce Motion on they dim instead.
- Photo tray: picked photos fade in, removed ones fade out, and the rest slide over to close the gap.
- Inbox: a thread that changes place (needs you, or new activity) slides to its new spot instead of jumping.
- Haptics, one per moment: a tick when you pick a project or a runner, a firm tap on Stop, success when a thread opens or the phone pairs, and an error buzz when a send, upload or start fails.
- Left alone on purpose: screen transitions (native iOS), message bubbles (they arrive dozens of times a day), and the keyboard lift.

## 1.5.0

- Photos on a new thread. The new thread screen has the same photo button as the thread composer, and the photos go with the first message (`images` on `phone:create`).
- iPhone system icons (SF Symbols through `expo-symbols`): compose for New thread in the inbox, and a photo icon for Add photos. Builds without `expo-symbols` keep the drawn + (`src/components/Icon.tsx`).
- Photo picking and uploading now live in one hook (`src/lib/use-photos.ts`) shared by both screens.

## 1.4.0

- Photos in messages. A + button in the thread composer opens Photo library or Take photo. Up to 6 photos per message, 10 MB each.
- Photos upload as soon as you pick them (`phone:imageUploadUrl`), then go with the message as `images` on `phone:send`. Removing one takes the upload back (`phone:discardImage`).
- The text gets `[Picture N]` markers when you don't type them, so the agent sees each photo in order. You can send photos with no words.
- New thread button (a black + in the inbox header). Pick a Mac, with online status and the main Mac marked, or jump to a cloud machine. It starts the thread with `phone:create` and opens it once the Mac picks it up (`phone:command`). An offline Mac gets it when it wakes.
- New native module (`expo-image-picker`). It loads only when the build has it (`src/lib/picker.ts`), so this ships over the air to older builds with the photo button hidden. A new build with a cable install turns photos on. The app version stays 1.0.0.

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
