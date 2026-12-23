# Security policy

## Reporting

Please open a private security advisory on GitHub instead of a public issue.

## System and scope

Bearbot (`bearbot-mobile`) is an open source Expo and React Native iOS client for Threadbear. It ships zero backend code and zero embedded secrets. At runtime, a paired iPhone connects directly to the user's own Threadbear Convex deployment using standard `phone:*` queries and mutations.

The Threadbear backend, Mac runner, and cloud sandboxes live outside this repository and enforce server side authentication and authorization.

## Who can do what

| Actor | Starts with | Must never get |
| --- | --- | --- |
| Unpaired phone | Local pairing screen (`src/app/pair.tsx`) | Access to any deployment until a valid one use `TBPAIR1_` code is traded through `tokens:claim` |
| Paired phone | A single device phone token stored in iOS Keychain (`expo-secure-store`) | Another user's deployment, Mac credentials, or signing keys |
| Untrusted reply content | Markdown text, links, Print cards, and file paths in chat | Arbitrary URL scheme execution, unconfirmed Mac file reads, or silent prompt execution |

## Public by design

- `app.json` contains standard Expo build identifiers (`bundleIdentifier`, `appleTeamId`, `owner`, and `extra.eas.projectId`) used for the author's personal iOS builds. None of these values are secrets and none grant signing or publish access without separate Apple Developer or Expo credentials. Contributors building their own copy should replace them with their own identifiers.
- Test fixtures in `src/lib/*.test.ts` use fictional placeholder domains (`happy-otter-123.convex.cloud`, `example.com`) and synthetic codes (`tbp_0123456789abcdef`).

## Invariants

- Pairing (`src/lib/pairing.ts`) accepts `https:` deployment URLs only, rejects embedded credentials, paths, or query strings, rejects raw tokens in pairing text, and enforces `tbp_` hex pairing codes.
- The phone session token and local preferences live in the iOS Keychain via `expo-secure-store` (`src/lib/session.tsx`, `src/lib/ui-style.tsx`) and are cleared on sign out or backend `auth` errors (`src/components/AppErrorBoundary.tsx`).
- Rendered links in replies and `AskCard` buttons (`src/lib/markdown.ts`, `src/lib/asks.ts`) allow `http:` and `https:` URLs only.
- Local Markdown file reads (`src/app/prints.tsx`) check the `.md` / `.markdown` extension and enforce a 512 KB size cap on device.
- Tapping a Mac only file path or private Print (`src/components/Markdown.tsx`, `src/lib/prints.ts`) drafts a message for user review instead of sending automatically, and explicitly marks the target path as data with instructions not to edit, publish, or expose secrets.
- Native `ios/` and `android/` build folders, signing keys (`.p8`, `.p12`, `.mobileprovision`, `.jks`, `.pem`), and `.env*.local` files are gitignored and excluded from the repository.

## Out of scope and accepted risk

- 2026-12-23: No Content Security Policy header. Bearbot is a native iOS React Native binary and does not serve web HTML.
