# locket_mod.js

**Unofficial Node.js SDK for Locket Camera.** Log in, post photo and video moments, read your feed, manage friends and chat in real time, all from plain JavaScript and without an iPhone.

[![npm](https://img.shields.io/npm/v/@dohaidang/locket_mod.js.svg?style=flat-square)](https://www.npmjs.com/package/@dohaidang/locket_mod.js)
[![node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg?style=flat-square)](https://nodejs.org)
[![license](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue.svg?style=flat-square)](LICENSE)

> [!WARNING]
> This is an unofficial, reverse-engineered client. It is not affiliated with Locket Camera, Inc. The private API it talks to can change at any time, and heavy automated use may get an account limited. **Noncommercial use only.** See [License](#license).

---

## Contents

- [Requirements](#requirements)
- [Install](#install)
- [Quick start](#quick-start)
- [Sessions](#sessions)
- [API](#api)
  - [User](#user--clientuser)
  - [Moments](#moments--clientmoments)
  - [Friends](#friends--clientfriends)
  - [Chat](#chat--clientchat)
  - [Device profile](#device-profile)
  - [Errors](#errors)
- [How it works](#how-it-works)
- [Running on a server or serverless](#running-on-a-server-or-serverless)
- [Development](#development)
- [License](#license)

## Requirements

| | |
|---|---|
| **Node.js** | 18 or newer (uses the built-in `fetch`) |
| **sharp** | installed automatically, used to convert images to WebP |
| **ws** | installed automatically, only needed for real-time chat |
| **ffmpeg** | *optional*, needed to post videos (thumbnail extraction + compression). Must be on your `PATH`, or set the `FFMPEG_PATH` environment variable. Without it, posting a video throws a clear error. For a video under 6 MB you can skip ffmpeg by passing your own thumbnail: `post({ video, image })`. |

On Windows you can get ffmpeg with `winget install Gyan.FFmpeg`; on macOS with `brew install ffmpeg`.

## Install

```bash
npm install @dohaidang/locket_mod.js
```

## Quick start

```js
const { LocketClient } = require("@dohaidang/locket_mod.js");

(async () => {
  const client = new LocketClient({ sessionPath: "my.session.json" });

  // Only logs in the first time; later runs reuse the saved session.
  if (!client.isAuthenticated()) {
    await client.login(process.env.LOCKET_EMAIL, process.env.LOCKET_PASSWORD);
  }

  const me = await client.user.getProfile();
  console.log(`Hi ${me.first_name} (@${me.username})`);

  await client.moments.post({
    image: "photo.jpg",
    caption: "Posted from Node.js ✨",
  });
})().catch(console.error);
```

```bash
# PowerShell
$env:LOCKET_EMAIL="you@example.com"; $env:LOCKET_PASSWORD="..."; node app.js
# bash
LOCKET_EMAIL=you@example.com LOCKET_PASSWORD=... node app.js
```

## Sessions

After `login()`, the client writes a JSON file at `sessionPath` containing your Firebase tokens and the emulated device. On the next run it loads that file and skips logging in. The `idToken` (valid about one hour) is refreshed automatically when it has less than a minute left.

> [!CAUTION]
> The session file is effectively your logged-in account. **Never commit it.** This repo's `.gitignore` ignores `*.session.json`, `locket.js_session.json` and `session.json`; if you use another name, add it to your own `.gitignore`.

The client also keeps two small helper files next to the session file: `my_moments_<uid>.json` (moments you posted) and `chat_history.json` (a local message cache).

## API

Every method returns a Promise. A client exposes four modules: `client.user`, `client.moments`, `client.friends`, `client.chat`.

### User — `client.user`

| Method | Description |
|---|---|
| `getProfile(uid?)` | Your profile, or another user's by UID |
| `getProfileByUsername(username)` | Resolve a `locket.cam/<username>` link to a profile |
| `updateName(first, last)` | Change display name |
| `updateBirthdate("YYYY-MM-DD")` | Change birthdate |
| `updateAvatar(fileOrBufferOrUrl)` | Upload and set a profile picture |
| `syncClientData({ pushNotifications })` | Sync app version / push setting |
| `setNotificationToken({ fcmToken })` | Register a push token |

### Moments — `client.moments`

```js
const { NoteType } = require("@dohaidang/locket_mod.js");

// Photo with a preset caption pill
await client.moments.post({ image: "photo.jpg", noteType: NoteType.GOOD_MORNING });

// Custom caption, emoji and gradient
await client.moments.post({
  image: "https://example.com/pic.jpg",   // path, Buffer or URL
  caption: "Coding time",
  icon: "⚡",
  colors: ["#FF416C", "#8A2387"],
});

// Video (needs ffmpeg) — thumbnail is extracted, files ≥ 6 MB are compressed
await client.moments.post({
  video: "clip.mp4",
  progressCallback: (pct) => console.log(`encoding ${pct}%`),
});

// Only to specific friends, or only to yourself
await client.moments.post({ image: "photo.jpg", recipients: ["FRIEND_UID"] });
await client.moments.post({ image: "photo.jpg", isPrivate: true });
```

**`post()` options**

| Option | Default | Description |
|---|---|---|
| `image` | — | File path, `Buffer`, or URL |
| `video` | — | File path, `Buffer`, or URL |
| `caption` | `""` | Caption text |
| `noteType` | `NoteType.STANDARD` | One of 150+ caption presets (see `caption_presets.json`) |
| `icon` | — | Emoji shown in the caption pill |
| `colors` | — | Gradient colors, e.g. `["#FF416C", "#8A2387"]` |
| `textColor` | `#FFFFFFE6` | Caption text color |
| `recipients` | `null` | Array of friend UIDs; `null` sends to everyone |
| `isPrivate` | `false` | `true` sends to yourself only |
| `autoCompress` | `true` | Compress videos over 6 MB instead of throwing |
| `priority` | `"balanced"` | Video bitrate split: `"balanced"`, `"video"`, or `"audio"` |
| `progressCallback` | — | `(percent, message) => void` while encoding video |

**Other methods**

| Method | Description |
|---|---|
| `getMoments({ limit, pageToken, filteredByUserId })` | Paginated history → `{ moments, nextPageToken }` |
| `getLatest()` | Latest feed from friends |
| `getSharedMomentsByUsername(username, limit?)` | A friend's recent moments |
| `getSharedMomentsByUser(uid, limit?)` | Same, by UID |
| `getAllMyMoments({ limit, startDate, endDate })` | Your posted moments with views and reactions |
| `getViews(momentUid)` | View count, viewers and reactions |
| `react(momentUid, emoji)` | React to a moment |
| `comment(momentUid, receiverUid, text)` | Reply to a moment in chat |
| `markAsViewed(momentUid)` | Mark as seen |
| `delete(momentUid)` | Delete your moment |
| `uploadImage(input)` / `uploadVideo(input)` | Upload only, returns a Storage URL |

Paging through everything:

```js
let pageToken = null;
do {
  const page = await client.moments.getMoments({ limit: 50, pageToken });
  page.moments.forEach((m) => console.log(m.moment_uid, m.caption));
  pageToken = page.nextPageToken;
} while (pageToken);
```

### Friends — `client.friends`

| Method | Description |
|---|---|
| `getAllFriends()` | All friends with full profiles |
| `getFriendRequests()` | `{ incoming, outgoing }` |
| `getGroupsAndFriends()` | Groups state |
| `sendRequestByUsername(username)` / `sendRequest(uid)` | Send a friend request |
| `acceptRequest(uid)` | Accept a request |
| `remove(uidOrUsername)` | Remove a friend |
| `block(uidOrUsername)` / `unblock(uidOrUsername)` | Block / unblock |
| `suggestFriends(contacts?)` | Friend suggestions |

### Chat — `client.chat`

```js
await client.chat.sendMessage({ receiverUid: "FRIEND_UID", text: "Hey ❤️" });
await client.chat.sendMoment("FRIEND_UID", "MOMENT_UID", "Look at this");

const conversations = await client.chat.getConversations();
const messages = await client.chat.getMessages({ otherUserId: "FRIEND_UID" });

await client.chat.sendReaction(conversationId, messageId, "🔥");
await client.chat.removeReaction(conversationId, messageId);
await client.chat.deleteMessage(conversationId, messageId);     // your own messages only
await client.chat.markAsRead({ conversationUid: conversationId, sendReadReceipt: false }); // "ghost" read

// Live messages over WebSocket, reconnects automatically
const live = await client.chat.listenRealtime("FRIEND_UID", (msg) => console.log(msg));
// later: live.close();
```

`ReactionEmoji.OFFICIAL_PALETTE` lists the reactions the app supports.

### Device profile

The client pretends to be the Locket iOS app on a random recent iPhone and saves that identity in the session file. To pick one yourself:

```js
const { LocketClient, DeviceProfile } = require("@dohaidang/locket_mod.js");

const device = new DeviceProfile({
  modelName: "iPhone 15 Pro",
  hardwareModel: "iPhone16,1",
  iosVersion: "18.1.0",
  appVersion: "2.68.0",
  buildNumber: "2523",
});
const client = new LocketClient({ sessionPath: "my.session.json", device });
```

### Errors

All errors extend `LocketError`:

| Error | When |
|---|---|
| `AuthenticationError` | Login or token refresh failed, or not logged in |
| `LocketAPIError` | The API returned an error (`err.statusCode`, `err.responseData`) |
| `StorageUploadError` | Image/video upload or video compression failed |

```js
const { AuthenticationError, LocketAPIError } = require("@dohaidang/locket_mod.js");

try {
  await client.login(email, password);
} catch (err) {
  if (err instanceof AuthenticationError) console.error("Wrong email or password");
  else if (err instanceof LocketAPIError) console.error(err.statusCode, err.message);
  else throw err;
}
```

## How it works

Locket's backend runs on Firebase. This library sends the same requests the iOS app sends:

```
LocketClient
 ├─ Firebase Auth      identitytoolkit / securetoken.googleapis.com   login + token refresh
 ├─ Cloud Functions    api.locketcamera.com/<function>                 actions (post, chat, friends…)
 ├─ Firestore REST     firestore.googleapis.com                        reads (friends, messages, history)
 ├─ Firebase Storage   firebasestorage.googleapis.com                  image / video uploads
 └─ WebSocket          wss://api.locketcamera.com/wss_v2/chat          live chat
```

Every request carries the iOS bundle id, an app-like User-Agent and analytics payload from `DeviceProfile`, plus the user's Firebase `idToken`.

## Running on a server or serverless

On platforms where the disk is read-only or wiped between runs (Firebase Cloud Functions, Vercel, Lambda…):

- Point `sessionPath` at a writable path such as `/tmp/locket.session.json`.
- Store the session file's contents somewhere persistent (Firestore, KV, a secret) and restore it before creating the client, so you don't log in on every cold start.
- Keep the email and password in a secret manager, not in code.
- Protect any HTTP endpoint you expose; whoever can call it controls the account.
- `listenRealtime()` needs a long-running process (a VPS, Cloud Run with a minimum instance), not a short-lived function.

## Development

```bash
git clone https://github.com/dohaidang/locket_mod.js.git
cd locket_mod.js
npm install
npm test
```

The login test is skipped unless `LOCKET_EMAIL` and `LOCKET_PASSWORD` are set.

## License

[PolyForm Noncommercial License 1.0.0](LICENSE): free to use, modify and share for **noncommercial** purposes only.

Required Notice: Copyright Hmk8386 (https://github.com/hmk8386)
