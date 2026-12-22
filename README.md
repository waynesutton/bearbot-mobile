# Bearbot

Your own iPhone app for Threadbear. It pairs with your Mac's Threadbear backend and shows your threads, runners, and replies live. It runs side by side with the App Store Threadbear app.

## What it does

- Pair the iPhone with your Mac by scanning the QR code or pasting the pairing text.
- Inbox of your threads, with the ones that need you first.
- New thread from the phone: tap the compose button in the inbox, pick the Mac (or a cloud machine), say what to do, and add photos if you like.
- If the selected Mac is offline, tap **Queue thread**. Once you see **Thread saved**, you can close Bearbot. Check Inbox or Projects for its status. Threadbear keeps the request for up to 14 days and starts it on that Mac when it reconnects. Your phone needs a connection to save the request.
- Layout in Settings: Classic (one list) or Bot view (a grid of projects that each open their own threads, plus No project for the rest).
- Header icons in Settings: pick up to 7 icons for the top of home and set their order. Anything left out stays in the menu, and Reset to default brings back the original six.
- Thread view with live messages, Send, and Stop while the agent runs.
- Photos in messages: tap + in the composer to pick up to 6 from your library or take one with the camera. Each uploads as soon as you pick it.
- Light motion and haptics: buttons respond to a press, photos and inbox rows move into place, and a tap of feedback when a thread starts or something fails. Reduce Motion is respected.
- Runners screen with online status for each Mac, plus your cloud machines (Fly, InstaBox) with a button to start a cloud thread from the phone.
- Settings with the server, backend API version, and sign out.
- Tasks as a list or a board: add, edit, move between columns, and tick off.
- Project details (goals, state, notes) from a project's three dots, or by holding its bot.
- Turn on **Show all threads** in a project to list every thread, including running, hibernating and archived ones. Bearbot remembers the choice for each project.
- Swipe a thread in a project: left to archive, right to hibernate. Swipe an archived thread left to restore it.
- Tap the model pill in a new or open thread to see your starred models for that pool. Tap **All models** to search or filter by provider. If you have no favorites in the pool, the full list opens automatically.
- Tap a star to save a favorite. Change effort or login before tapping a model, since choosing a model closes the picker.
- Open a thread's link buttons.
- Start a thread inside a project, or pick a project on the new thread screen.
- Search threads by title or anything said in them, and projects by name.
- Answer an agent's questions with buttons, and read its replies formatted.

## Read Prints and Markdown

1. Open **More** in the inbox and choose **Prints and files**.
2. Tap a published Print to open it in your browser, or tap **Open Markdown from Files** and choose a local or iCloud file up to 512 KB. Bearbot reads the file on your phone.
3. In a reply, tap a published Print to open it directly. For a Mac-only Print or Markdown path, tapping drafts a request. Review the path and thread audience before sending. The agent’s response becomes part of the conversation, including any shared copy.

## Requirements

- macOS with Xcode 27 or later, and the iOS SDK it ships with.
- Node 22 or later (developed on Node 26).
- CocoaPods (`brew install cocoapods`) and Watchman (`brew install watchman`).
- An iPhone on iOS 27 with Developer Mode on.
- A Threadbear backend (`~/threadbear`) that is running, with its Convex deployment.

## Set up

```bash
git clone https://github.com/waynesutton/bearbot-mobile.git
cd bearbot-mobile
npm install
npm test
npm run typecheck
```

## Run on your iPhone

1. Plug the iPhone into the Mac with a cable and tap Trust.
2. Turn on Developer Mode: Settings, Privacy and Security, Developer Mode.
3. Run `npm run ios`. The first build creates the native project and signs it with your Apple Developer account in Xcode.
4. Open Threadbear on your Mac, go to Settings, Phone and browser, and show the pairing code.
5. In Bearbot, scan the code or paste its text. The code works once.

## Update the phone without a cable

Bearbot uses Expo's EAS Update. Code and UI changes go over the internet, and the phone picks them up when you open the app.

1. Make your change and run `npm run typecheck` and `npm test`.
2. Run `npm run update:phone -- --message "What changed"`.
3. On the iPhone, close Bearbot and open it again, twice. The first open downloads the update, the second runs it.
4. Settings, App update shows when the running code was published.

A change to native code still needs a new release build and a cable install. That covers new packages with native code, the icon, the splash, and permissions in `app.json`. Updates only reach builds with the same `version` in `app.json`, so leave it alone unless you are shipping a new build. A new native package can still ship over the air if the code checks for it first, the way `src/lib/picker.ts` does for photos.

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Starts the Expo dev server. |
| `npm run ios` | Builds and installs the app on a connected iPhone. |
| `npm run typecheck` | Checks TypeScript across the app. |
| `npm test` | Runs the pairing parser tests. |
| `npm run doctor` | Checks Expo and dependency setup. |
| `npm run update:phone` | Sends the current code to the phone over the air (EAS Update, `production` channel). |

## How it talks to Threadbear

The phone calls the same `phone:*` functions the Threadbear iPhone app uses in `~/threadbear/convex/phone.ts`. Each call sends the phone's own token. The Mac's runner applies changes, and the phone sees them live.

The app pins no backend code. Function shapes are typed by hand in `src/lib/api.ts`. If the backend changes a shape, update that file.

## Security

- The pairing code works once, and the phone keeps only its own token.
- The token lives in the iPhone Keychain through `expo-secure-store`.
- Only `https` deployments are accepted, with no path, login, or query.

## Project files

See [files.md](files.md) for what each file does, and [changelog.md](changelog.md) for what changed.
