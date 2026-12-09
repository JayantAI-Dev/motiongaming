# The Cure Signal

Bad habits turned people Hollow. A browser game where your phone is the cure gun: every shot is an antidote, and every Hollow you hit stands up as a person again and walks home. One phone (or a laptop, TV or projector) is the **Screen**; a second phone is the **Controller**.

## Play

Up to **two players**: each phone that joins with the code gets its own crosshair, cure gun, score, people saved and clean cures (Player 1 orange, Player 2 cyan). Health is shared.

**Install it:** on Android/desktop Chrome tap *Install the app* on the menu; on iPhone use Share → *Add to Home Screen*. The installed app runs full screen and works offline once loaded (the phones still need a connection to link).


1. Open the game link on both devices.
2. On the big screen choose **Screen**. A 4-letter room code appears.
3. On each phone choose **Controller**, type the code, and tap **Join**, then **Start game**. The second phone becomes Player 2.
4. Drag on the pad to aim (or turn on **Tilt** and point the phone), hold **FIRE** to shoot.

Five levels, one bad habit each, with a boss who is that habit:

| Level | Place | Habit | Boss |
|---|---|---|---|
| 1 | Hollow Rest | Laziness | Grave Lord |
| 2 | Route 9 | Junk food | Junk King |
| 3 | Blackpine | Lying | Malice |
| 4 | Fort Ash | Selfishness | Juggernaut |
| 5 | Site Zero | Screen addiction | Patient Zero |

Each level opens with a short illustrated story scene (tap, or press the green button, to move on; *Skip story* skips it) and ends with a message and one small, doable tip. You unlock a new cure gun after every level: serum pistol, cure spray, mist SMG, dart rifle and cure launcher. A head hit is a *clean cure* and works three times faster. Shoot falling supply crates for health, cure bombs and refills.

No controller? Choose **Screen → Play solo** and use touch or a mouse (keys: 1–5 guns, R reload, G cure bomb).


## Play on a smart TV (console mode)

1. Open **https://jayantai-dev.github.io/dead-signal/#tv** in the TV's web browser (Samsung Internet, LG web browser, or a browser app on Android/Google TV). Smart TV browsers usually open the console automatically.
2. Use the remote: ◀ ▶ to choose a game, **OK** to start, **Back** to go back.
3. Scan the QR code on the TV with each phone's camera. The phone opens the controller and joins straight away; the first phone is Player 1, the second Player 2.
4. Press **Start game** on the remote or on a phone.

## How the phones connect

The phones link directly with WebRTC through the free [PeerJS](https://peerjs.com) cloud broker. Both devices need an internet connection; being on the same Wi-Fi gives the lowest lag. Some strict mobile networks block direct connections; if the controller can't find the screen, put both phones on the same Wi-Fi.

## Files

- `index.html` — the whole game (no build step)
- `assets/` — backgrounds, characters, guns, props and effects (WebP)
- `manifest.webmanifest`, `sw.js`, `icons/` — installable app and offline cache

## Host it yourself

Any static host works. For GitHub Pages: push this folder to a repository, then **Settings → Pages → Deploy from a branch → `main` / root**.

