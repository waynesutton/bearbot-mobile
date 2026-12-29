# Changelog

## Unreleased

- Fixed New thread and Runners showing "Something went wrong" when your Threadbear backend has no cloud threads. Bearbot now leaves the cloud choices out.

- Pictures an agent pins to a thread now show under its reply. Before, they never showed.

- See what the agent did. Each turn now has a closed line above its reply, such as **Worked for 10m 14s**. Tap it for every command, file and search, with what the agent said on the way. While it's still going, the line counts up and the steps arrive live.

- What the agent says while it works now sits behind that line, so a thread reads as your message, then the reply. The newest words stay on show while it's running.

- Scroll up in a thread to load older messages. Before, only Find could reach them.

- Pinch to zoom is back on photos you open full screen. Drag to move around while zoomed in. **Close** is now the only thing that closes a photo, so a stray tap keeps your place. Zoom stopped on Dec 26, when private photos moved from the browser into Bearbot.

- Fixed a freeze on long file names. Opening a thread that mentioned one could stop the app for several seconds, then show "Maximum regex stack depth reached".

- Start a new thread from a project and that project is picked and sits next to **Auto**. Before, it was picked but could be off screen to the right.

- Shortened the **+** menu to four rows. Photos and videos share a library picker and a camera. **Paste image** appears when you copy a picture.

- Open a private Print by name or link in Prints and files (Threadbear API 205+). Thread cards can draft a private link request for static Prints. Send it and approve a new link to sync the Print and future versions privately. The card opens the link while the labeled reply is loaded. Live Prints still support text requests.

- Archive project stays visible even when Bearbot has an older backend version saved. Rename uses the current backend version.

- Archive a project from Project details or the three-dot menu. Project details also lets you restore it. Archiving leaves the threads in place.

## 1.29.0

- Tap **+** and **Choose file** to attach Markdown, PDF, SVG and HTML files alongside PNG and JPEG images. Check the filenames above the message box before sending.

## 1.28.0

- Tap the copy icon below a prompt or reply to copy the full message as plain text. Named web links include their URLs.
- Hold a message or tap Select text. In the sheet, hold a word and drag the handles across paragraphs to copy a passage.

## 1.27.0

- Record video: a new row in the attach menu opens Apple's camera on video, for up to a minute.
- Video: attach clips already in your photos, up to 5 minutes each. Photos and videos share the limit of 6 in a message.
- Several clips picked together are shrunk one at a time.
- Every clip is made to fit in 10 MB on the phone before it goes up, as sharp as the limit allows, with its location left out. A tile above the message box shows its first frame and length.
- Videos you send show in your message, and any video in a thread plays in Apple's full screen player.
- It uses a small native module of our own (`modules/video-tools`) and asks for the microphone, so it works after the next cable install. On an older build the two rows stay dimmed and say so.

## 1.26.0

- Running keeps background jobs visible after the agent goes idle, and the thread says what it's waiting for when its Mac provides that.
- Next needs you: in a thread's three dots menu, opens the next inbox thread waiting for your answer. It shows only when another thread needs you, and Back returns to your draft.

## 1.25.0

- Web addresses in a thread are tappable however they're written: with or without `https://`, in code style, or in bold. Before, only a full `https://` address in plain text or a named link opened.
- Addresses in your own messages open too.
- A full stop or comma after an address is no longer part of the link. File names, emails and code stay plain text.

## 1.24.1

- The home menu is now three dots, the same as on a thread and a project, and the button that shows projects as a list is two stacked rows. Before, both were stacked lines and hard to tell apart.

## 1.24.0

- Find in thread: in the three dots menu on a thread. It looks through the whole conversation, not only the newest messages, marks what it finds, and the arrows step from match to match. Older messages stay loaded when you close it, so you can read on from there.
- Find in threads: in a project's menu, and when you hold a project. It lists the project's threads that match by title, last reply or anything said in them, archived ones too. A thread found by its words opens at the match.
- New menus on Liquid Glass, with an icon on every row, that open from the button you tapped. They replace the boxes in the middle of the screen for the home menu, Create, a project's menu, Hibernate and Move to project. Before iOS 26 they're a solid card.
- It works over the air: the glass module was already in the app through Expo Router.

## 1.23.0

- The arrow by the message box now sends what you picked on a card, so you don't have to press the card's own button. It lights up as soon as you pick an answer or tick a follow-up.
- Every send button does the same thing: your picks, your words and your photos go as one message. Before, the arrow dropped a picked answer, and the cards could leave words or photos behind.

## 1.22.0

- Paste a picture straight into the message box, from the keyboard's paste suggestion or by holding the box and tapping Paste. It lands with your other photos, in open threads and new ones. Words paste as before.
- It uses a small native module of our own (`modules/paste-images`), so it works after the next cable install. On an older build the message box works as it did.

## 1.21.0

- App color: pick one color for buttons, switches, whatever is selected, and your own messages. It's in Settings, under Appearance, with ten colors or your own hex code. Reset to default brings the original look back.
- Project colors: give a project its own color, and it wins over the app color in that project, its threads and its circle. Set it from Settings or the project's menu. Reset to app color clears one project, and Reset all project colors clears them all.
- Words on a button switch between white and black so they stay readable, in light and dark. A color too close to the background is shifted until the button shows.
- Colors are saved on this phone.

## 1.20.0

- Copy icon on every text box in a reply: drafts, commands and code. Tap it to copy the whole box, including lines that run off the screen. It turns into a tick once copied.
- It works over the air, with no cable install.

## 1.19.0

- Paste image: the attach menu adds the picture you last copied to your message, in open threads and new ones. If nothing is copied, it says so.
- It uses `expo-clipboard`, which is native code, so it works after the next cable install. On an older build the row stays dimmed and says so.

## 1.18.0

- Prints and files groups published Prints by the runner that made them, so ones from your other Macs and cloud runners are easy to find. The names need the matching backend change; until then the list stays as one group.
- Private Prints: tap a runner's name to open a new thread there with a request to list its Prints filled in. Nothing is sent until you start it.
- A Print card in a reply opens the Print from that thread's own runner. Two Macs could each have a Print with the same id, and the card could open the wrong one.

## 1.17.0

- Dark mode across the whole app, with colors from One Dark Pro: a blue slate background, blue buttons, green for running, yellow for Needs you.
- Settings, General, Appearance picks System, Light or Dark. The choice is saved on the phone, and alerts, menus and the keyboard follow it.
- System follows your iPhone from build 2 on, which needs a cable install. Build 1 is locked to light, so it stays light on System and says so. Light and Dark work on both.
- Haptics: buttons, thread rows and menus now give a light tap. Settings has a switch to turn all haptics off.
- Settings is grouped into cards: General, Layout, Machines and This iPhone.

## 1.16.0

- Pick a model before you start a thread. The new thread card has a pill with the pool, model and effort. Tap it to change any of them. It starts from what you last picked on any device.
- The picker is now laid out like the one in Threadbear's own iPhone app: pools with the usage they have left, Starred and provider tabs, model search, an effort bar, and the login at the bottom. An open thread uses the same one, and can now move to another pool or provider.
- Star a model to keep it on the Starred tab. Stars, and your last picks for new threads, are shared with the Mac.
- A login shows its 5 hour and weekly usage, and when it resets.
- A project whose folder may have its own pool leaves the choice to the Mac until you pick something.
- Cloud threads still start on their default model.

## 1.15.1

- Search opens on a list of your projects, each with its round bot, before you type. Tabs at the top switch between All, Projects and Threads. Typing still searches as before.
- While search is open, the inbox's top bar steps aside for the tabs, and a round close button sits next to the search bar where Settings was.

## 1.15.0

- Scan document: the attach menu opens the iPhone's document scanner, which finds the page's edges and sends each page as a picture.
- Choose file: the attach menu opens the Files app. It offers pictures only, because a thread's Mac takes only pictures from a phone for now.
- Both need native code, so they work after the next cable install. On an older build the two rows stay dimmed and say so.
- An open thread's top bar floats over the messages with no background and no line: a smaller round back arrow, the title in a capsule, and a smaller three dots button.
- Highlights for a thread, in the three dots menu: what you asked, the agent's task list, its suggested next steps, what is still open, the thread's links, its projects, and its folder, model and cost. Pinned items and written files stay on the Mac: the backend doesn't send them to phones.
- Highlights for a project, in the project menu: the screen that was called Project details.
- Added `expo-font`, which the iPhone icons package needs. It matters from the next cable install on.

## 1.14.0

- Model pill on an open thread, above the message box: it names the thread's pool or login, model and effort, like Threadbear's own app. Tap it to change any of the three. Each tap goes to the thread's Mac (`phone:update`) and applies on the next turn.
- The picker lists the pools and logins on the thread's Mac for the thread's provider, the models its login offers, and the effort levels the picked model takes. A pool that sets its models shows them greyed out.
- Link buttons next to the pill, such as a project's Website, open in the browser.
- New thread button inside a project. It opens the new thread screen with that project picked.
- The new thread screen has a Project row: Auto, or one of your projects. Picking a project picks its Mac and starts the thread in the project's first folder. With Auto, Threadbear files the thread by itself.
- Project Rename and Archive now wait for backend API 173, the number the function has after merging with Threadbear's newer code.
- Not here yet: starring models, usage left on each login, and switching a thread to another provider.
- Attach menu: the + next to a message box opens a menu that grows out of the button at the bottom left, with Photo, Take photo, Scan document and Choose file. Photo and Take photo work. Scan document and Choose file are dimmed: each needs native code the phone's build doesn't have, and files other than pictures also need a backend upload the backend doesn't offer yet. Video isn't here either.
- Search: a round search button at the bottom left of the inbox opens into a bar to type in, and the results show in place of the lists. Threads are found by the backend's Convex full text search (`phone:search` with `everywhere`): titles, the thread's search words, its last reply, and any message in it. Projects are matched by name on the phone.
- Inbox top bar: no background and no name. The app icon sits on the left with a light shadow, and the lists scroll under the bar.

## 1.13.1

- Fix: swiping a thread right in a project went back a screen instead of hibernating. On iOS 26 and later a swipe right anywhere goes back. Inside a project, back is now a swipe from the left edge only, so the row gets the swipe.

## 1.13.0

- Swipe a thread inside a project: left archives it, right hibernates it (2 hours, tomorrow at 9, a week, or until you message it). Swiping right on a hibernating thread wakes it. The row follows your finger, and finishes on distance or a flick.
- A project's list no longer shows archived threads, and a hibernating thread says so.
- The thread menu grows out of the three dots and can be turned round halfway. It no longer blocks taps while it closes, and its actions run on the tap.
- Ticking or moving a task shows at once. Quick ticks on the same task are sent in order, so the last one wins.
- Project menu: Rename and Archive appear once the backend has `phone:updateProject` (API 166). That function is written in the Threadbear fork but not live yet.

## 1.12.0

- Edit a task: tap it to change its title, notes, column, due date (None, Today, Tomorrow, In a week) and priority, then Save. Only what you changed is sent.
- Move a task: hold it in List or Board and pick a column.
- Both use `tasksWeb:update`, which the live backend already has, checked before this was built. If the task changed on your Mac while you were editing, Save says so and a second Save applies your changes on top.
- There is no delete. Move a task to the board's dropped column to cancel it.
- Project menu: three dots at the top of a project, or hold a project's bot in the grid. It opens Project details (goals, state, notes and folders) and copies the project's name.
- Renaming or archiving a project isn't here: the backend has no phone function for it.

## 1.11.0

- An open thread draws its own top bar: a plain round back arrow with no label, the thread's title, and a three dots button.
- The three dots menu, like Threadbear's own app: Hibernate (2 hours, tomorrow at 9, a week, or until you message it) or Wake, Archive, Star or Remove star, Rename, Share, and Copy thread ID. Below those it shows the thread's folder, login and model, and cost so far.
- Share asks first, then your Mac makes a web link and the iPhone's share sheet opens with it. A shared thread offers Send link or Stop sharing.
- Every action is a function the live backend already has (`phone:update`, `phone:share`), checked before this was built.

## 1.10.1

- Fix: Tasks opened on a "Something went wrong" screen. 1.10.0 called `tasks:list` and `tasks:preferences`, which the live backend doesn't run. Tasks now read Threadbear's project tasks (`phone:allTasks`) from the Mac that has Tasks on, with the board's columns from `taskExtras:board`.
- Adding a task uses `phone:createTask`. It has no project, so it lands in Backlog.
- Ticking a task off or reopening it uses `phone:setTaskState`.
- A task opens to a read view: title, details, column, due date, priority and tags, with Mark done or Reopen.
- Taken out, because the backend has no phone function for them: editing a task's words, moving it between columns, setting a due date or priority, and deleting.

## 1.10.0

- Tasks: a Tasks button on the inbox opens every task from Threadbear's Tasks (`tasks:list`), as a List or a Board. It starts on the view saved in Threadbear.
- List groups tasks by column, active work first. Board shows one column at a time and swipes sideways, with a + on each column.
- Tick a task to finish it, tap it to edit, or hold it to move it to another column.
- The task screen adds or edits a title, notes, column, due date (None, Today, Tomorrow, In a week) and priority, and deletes a task. Only changed fields are sent.
- Answer buttons: an agent's open questions (`asks` on the thread row) show as a card under its last reply. Pick an answer for each, then send them as one message, built the way Threadbear's own iPhone app builds it so the Mac shows them as answers. Anything typed in the message box goes after the answers.
- Formatted replies: agent replies show headings, lists, quotes, code, bold, italic and web links instead of raw Markdown. Sketches and diagrams made for the Mac show a one-line note. Inbox previews are plain words.
- The ideas for answer buttons and formatted replies came from CopilotKit's Open Intelligent UI. No code from it is used.
- All JavaScript, so it ships over the air. Tests went from 18 to 39.

## 1.9.1

- The inbox draws its own top bar: Bearbot on the left in regular weight, the new thread button on the right, and no line under it.

## 1.9.0

- The inbox title is Bearbot, so the back button on every screen says Bearbot too.
- Settings is a round button at the bottom right of the inbox. Runners moved inside Settings as its first row, with how many Macs are online.
- The header holds only the new thread button.
- New thread: runners are small tabs in one row (a solid dot for online, a ring for offline), with Cloud as the last tab. The task, photos and Start thread sit in one card.

## 1.8.0

- Bot view opens on a three-column grid of projects instead of the All list. Tapping a bot opens that project's threads on its own screen (`src/app/project.tsx`), with the usual back swipe.
- Threads that aren't in a project sit under a No project bot. It reads `projects` on each thread row from `phone:threads`, so it needs no backend change.
- A bot shows a count badge when threads in it need you.
- The classic list is unchanged. The thread list is now one component (`src/components/ThreadList.tsx`) shared by both.

## 1.7.0

- Working pill: while an agent runs, a capsule above the message box shows what it's doing right now (`working` from `phone:thread`). The line rolls over as the step changes, and the capsule shows Done for two seconds when the run ends. The idea comes from affectUI's Thinking Loader, rebuilt in React Native (`src/components/WorkingPill.tsx`).
- A rounder look, taken from the product work on inspora.design: capsules, round buttons and filled cards. Still black and white, with no gradients or glow.
- Composer: one grey capsule holds the photo button, the message, and round Stop and Send buttons. Send is an up arrow, Stop is a square.
- Bubbles: larger corners, with a tight corner on the sender's side.
- Inbox rows: a status column on the left with a breathing dot for a running thread and a solid dot for unread. Unread titles are bold, read ones are lighter, and Needs you is a pill.
- Runners: filled grey cards instead of outlined ones, a hollow ring for offline, and a pill New thread button with press feedback.
- Shared sizes moved up in `src/lib/theme.ts` (`radius.sm` 10, `md` 16, new `lg` 22 and `pill`), so inputs and buttons on every screen follow.
- All of it is JavaScript and styles, so it ships over the air.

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
