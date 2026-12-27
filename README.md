# Bearbot

An Expo and React Native iPhone client for Threadbear. It pairs with your Mac's Threadbear backend over Convex and runs side by side with the App Store Threadbear app, showing your threads, projects, runners, Prints, tasks, and live replies.

Live interactive walkthrough and full UI showcase: [bear.waynesutton.ai/p/mobileui](https://bear.waynesutton.ai/p/mobileui)

## Screenshots

All screenshots below use fictional projects, runners, and device data captured on iPhone 18 Pro.

<table>
  <tr>
    <td align="center">
      <img src="docs/screenshots/settings-toggle.jpg" width="230" alt="Bearbot Settings showing Appearance, Haptics, and the Classic vs Bot view layout toggle" /><br />
      <strong>Settings and Layout toggle</strong><br />
      <sub>Switch between Classic and Bot view in one tap, plus System / Light / Dark and Haptics.</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/bot-view-dark.jpg" width="230" alt="Bearbot Bot view project grid in One Dark Pro dark mode" /><br />
      <strong>Bot view (One Dark Pro dark mode)</strong><br />
      <sub>Optional project grid or list with Needs you counts and customizable top icons.</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/prints-runners-dark.jpg" width="230" alt="Bearbot Prints and files grouped by runner in dark mode" /><br />
      <strong>Prints from every runner</strong><br />
      <sub>Published Prints grouped by Mac, local Markdown reader, and per runner private Print requests.</sub>
    </td>
  </tr>
</table>

## Classic list or Bot view (toggle in Settings)

Bearbot starts in **Classic** mode (one chronological list of threads with Needs you rows first). Whenever you want a project grid instead, open **Settings → Layout** and toggle **Bot view** on or off in one tap. Your choice is saved in the iPhone Keychain.

* **Classic:** One inbox list of threads across all projects.
* **Bot view:** Projects shown as round bots in a 3 column grid (or toggled to full width rows right from the Projects heading), plus a **No project** group for threads outside any project.

## Tech stack

Zero third party UI kits or styling libraries. Every screen uses React Native `StyleSheet` driven by a single token file (`src/lib/theme.ts`) with iOS `DynamicColorIOS` light and dark palettes.

| Layer | Package / Tool | Version | Role |
| --- | --- | --- | --- |
| Framework | `expo` | `~58.1.3` | Managed native config, Continuous Native Generation (`prebuild`), and native module resolution |
| UI runtime | `react-native` + `react` | `0.88.2` / `19.3.0` | Native iOS views, Hermes JS runtime, and custom light plus One Dark Pro dark theme |
| Navigation | `expo-router` | `~58.1.0` | File based native stack (17 routes inside `src/app/`) with `bearbot://` URL scheme |
| Live backend | `convex` | `^1.51.2` | `ConvexReactClient` live queries, optimistic updates, and 33 hand typed endpoints |
| Icons and motion | `expo-symbols`, `expo-font`, `expo-haptics`, `expo-glass-effect`, Reanimated 4 | `~58.0.5` / `~58.0.8` | Native SF Symbols with drawn fallbacks, Liquid Glass menus, spring transitions, haptics switch, and Reduce Motion support |
| Camera and media | `expo-camera`, `expo-image-picker`, `expo-document-picker`, `expo-clipboard`, `modules/paste-images`, `modules/video-tools`, `react-native-document-scanner-plugin` | `58.0.x` / `^2.0.4` | QR pairing scan, photo library, camera capture, Files picker for pictures and documents, pasting copied pictures into the message box or attach menu, and page edge scanning |
| Security | `expo-secure-store` | `~58.0.4` | iOS Keychain storage for session token, Classic or Bot layout, Appearance, app and project colors, Haptics, Header icons, project stars, and per project Show all threads switches |
| OTA delivery | `expo-updates` (EAS Update) | `~58.0.23` | Wireless JS and UI updates on the `production` channel (`appVersion` runtime policy) |
| Quality | `typescript`, `eslint-config-expo`, Node test runner | `~6.0.3` / Node 26 | Strict typecheck (`tsc --noEmit`), lint (`expo lint`), and unit tests for the mobile app |

## What it does

* **Attach media** in a new thread or reply. Tap **+**, then **Photo or video** to pick from your library or **Camera** to take a photo or record a video. **Paste image** appears when you copy a picture. You can also paste directly into the message box.

* **Choose file** lets you attach Markdown, PDF, SVG, HTML, PNG and JPEG files to a new thread or reply. Tap **+**, then **Choose file**. Check the filenames or image previews above the composer and tap send. Each message can include six attachments in total, up to 10 MB each. The runner saves a copy of each document in the thread. Document uploads require the matching Threadbear backend and runner changes.

* **Videos:** record up to a minute with Apple's camera, or attach saved clips up to 5 minutes. The phone fits each one in 10 MB before it uploads, and videos in a thread play full screen.
* **Running** keeps background jobs visible after the agent goes idle. The thread shows what it’s waiting for when the runner provides a description.
* **Next needs you** opens the next inbox thread waiting for your answer. Open the three-dot menu in a thread to use it. The option appears only when another thread needs you. Back returns to your draft.

* **Pairing:** Scan your Mac's Threadbear QR code or paste the one use `TBPAIR1_` text. Validates HTTPS origin and code format locally before calling `tokens:claim`.
* **Appearance and haptics:** Full dark mode using One Dark Pro colors (`System`, `Light`, or `Dark` in Settings → General), grouped Settings cards, and a **Haptics** toggle that silences all tactile feedback when off.
* **App and project colors:** Pick a color for buttons and your messages in **Settings → General → App color**, from ten swatches or a hex code. Give any project its own color and it overrides the app color there. Reset one project, all projects, or the app color.
* **See the work:** every turn has a closed **Worked for** line above its reply. Tap it for each step the agent took and what it said on the way, live while it's still going.
* **Find:** **Find in thread** searches the whole conversation and steps from match to match. **Find in threads** searches one project, archived threads included, and opens a thread at the match.
* **Glass menus:** Menus open from the button you tapped, on Liquid Glass, with an icon on every row. Before iOS 26 they are a solid card.
* **Customizable home header:** Pick up to 7 icons for the top bar and reorder them in **Settings → General → Header icons** with a live preview. Any remaining views stay in the dynamic More menu.
* **Projects and Show all threads:** Open any project from Bot view, edit Name, Goals, State, and Notes from Project details, or flip **Show all threads** (remembered per project) to load up to 1,000 running, hibernating, and archived threads. Swipe a thread left to archive (or **Restore** an archived thread), and right to hibernate or wake.
* **Archive a project.** Tap the project title, choose **Archive project** and confirm. Threads keep their current status. Tap **Restore project** on the same screen to undo it, or restore it later on your Mac.
* **Copy and select text.** Tap the copy icon below a prompt or reply to copy the full message. To copy a passage, hold the bubble or tap **Select text**, then hold a word in the sheet and drag the handles across paragraphs.
* **Live threads, Done cards, and tappable links:** Real time Markdown replies with a copy icon on every draft and code box, tappable web addresses in replies and your own messages (with or without `https://`, in bold or code style, without trailing punctuation), `WorkingPill` progress, interactive `AskCard` answer buttons, one send arrow that sends picks, words, and photos together, animated `DoneCard` summaries with follow up checkboxes and Archive Undo, `#thread` mention chips, Move to project, and inline pictures or video links via `phone:images`.
* **Starred first model picker:** Port of Threadbear's `ModelPicker.swift` opening on starred models for the active pool, with provider tabs, search, Dedicated Pool, Effort, and Login usage menus synced to the Mac.
* **Offline thread queue:** Start a thread on an offline Mac and Bearbot queues it for up to 14 days on that specific Mac, showing Offline, Queued, or Starting on home until it runs.
* **Prints and local Markdown:** Open **More → Prints and files** to browse published Prints grouped by runner, open a private Print by name or link with your Threadbear browser sign-in, ask a Mac for its list, or read local `.md` files (up to 512 KB) from iOS Files with Reader and Source views.
* **Tasks and cloud runners:** List and Board views synced to Threadbear's live project tasks (`phone:allTasks`, `taskExtras:board`, `tasksWeb:update`), plus Mac heartbeat health and Fly / InstaBox cloud runners.

## Requirements

* macOS with Xcode 27 or later and the matching iOS SDK.
* Node 22 or later (developed on Node 26).
* CocoaPods (`brew install cocoapods`) and Watchman (`brew install watchman`).
* An iPhone on iOS 27 with Developer Mode enabled.
* A running Threadbear backend with its Convex deployment.

## Set up

```bash
git clone https://github.com/waynesutton/bearbot-mobile.git
cd bearbot-mobile
npm install
npm test
npm run typecheck
npm run lint
```

Before building for your own iPhone, update the personal build identifiers in `app.json` (`ios.bundleIdentifier`, `ios.appleTeamId`, `owner`, `updates.url`, and `extra.eas.projectId`) to match your own Apple Developer team and Expo account.

## Run on your iPhone

1. Connect your iPhone to your Mac with a cable and tap Trust.
2. Turn on Developer Mode in iOS Settings → Privacy and Security → Developer Mode.
3. Run `npm run ios` (or build Release with `xcodebuild` and install via `xcrun devicectl device install app` for a standalone build away from Metro).
4. Open Threadbear on your Mac, go to Settings → Phone and browser, and display a pairing code.
5. In Bearbot, scan the QR code or paste the pairing text. The code works once.

## Update the phone without a cable

Bearbot ships JavaScript and style updates wirelessly through Expo's EAS Update (`production` channel).

1. Run `npm run typecheck`, `npm run lint`, and `npm test`.
2. Run `npm run update:phone -- --message "What changed"`.
3. Close and reopen Bearbot twice on your iPhone (first open downloads the update, second launches it).
4. Check **Settings → This iPhone → App update** to confirm the published timestamp.

Native changes (new native modules, `app.json` permissions, `userInterfaceStyle`, icon, or splash art) require a new Release build and cable install. Keep `app.json` `version` at `1.0.0` so OTA updates continue reaching installed builds.

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Starts the Expo dev server. |
| `npm run ios` | Builds and installs the app on a connected iPhone. |
| `npm run typecheck` | Runs strict TypeScript checks (`tsc --noEmit`). |
| `npm run lint` | Runs `expo lint`. |
| `npm test` | Runs all 161 unit tests across 24 files using Node's built in test runner. |
| `npm run doctor` | Checks Expo and dependency setup (`expo-doctor`). |
| `npm run update:phone` | Publishes an EAS Update to the iOS `production` channel. |

## How it talks to Threadbear

Bearbot pins zero backend code. Function contracts are typed by hand in `src/lib/api.ts` and call the same `phone:*`, `tokens:claim`, `taskExtras:board`, `tasksWeb:update`, and `prints:list` functions used by Threadbear's native iPhone app. Each request sends only the device's Keychain token.

## Security

See [SECURITY.md](SECURITY.md) for the full threat model, client side invariants, and reporting instructions.

* Pairing codes are single use, and the phone stores only its own device token in the iOS Keychain (`expo-secure-store`).
* Only `https` deployment origins are accepted, with no path, credentials, or query parameters.
* Rendered chat links allow `http:` and `https:` only, and local Markdown files are capped at 512 KB on device.
* Zero backend secrets, deployment URLs, or signing keys are stored in this repository.

## Project files

See [files.md](files.md) for a file by file breakdown and [changelog.md](changelog.md) for release notes.

## License

Bearbot is under the [MIT license](LICENSE). Bear artwork and ported code from Threadbear keep their own notice in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
