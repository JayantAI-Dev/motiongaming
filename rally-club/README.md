# Rally Club

3D tennis where your phone is the racket. Put the game on a TV or laptop, join from your phone with the room code, and swing. Your player swings the way you swing, and the phone buzzes when you hit the ball.

## Modes

- **Singles vs computer** and **Doubles, you + computer** — on a big screen with your phone, or on one device (Space / tap to swing).
- **Doubles, you + a friend** — two phones on the same team against a computer pair (big screen only).
- **Friend vs friend** — two phones, one each side of the net (big screen only).
- Computer level: Easy, Club, Pro. Length: 2, 3 or 6 games, real tennis scoring (deuce, advantage, faults, lets).

## How the phone works

- Tap **Ready** while pointing the top of the phone at the screen: that sets "forward".
- The phone streams its orientation about 30 times a second; the racket in the game copies it, and the arm and shoulders follow.
- A swing is detected from the gyroscope (angular speed over ~320°/s) and reported at its peak. Harder swings hit harder; a gentle swing lobs.
- Your player runs to the ball for you. Timing aims the shot: early goes cross-court, late goes down the line.
- Hit buzz: `navigator.vibrate` (Android). iPhones have no vibration API in the browser; on iOS 18+ a switch-toggle haptic is tried instead.

## Files

- `js/court.js` — the club: court texture, net, fence, trees, clubhouse, sky and lighting
- `js/player.js` — jointed player model, racket, strokes (forehand, backhand, serve) and phone-driven racket arm
- `js/physics.js` — ball flight (drag + topspin), bounce, net, shot solver, court and service-box checks
- `js/game.js` — rules, scoring, computer players, swing timing
- `js/motion.js` — phone orientation, swing detection, hit buzz
- `js/net.js`, `js/relay.js` — room link (PeerJS, with an MQTT relay fallback), prefix `rallyclub-v1-`
- `js/main.js` — screens, camera, big-screen room, phone controller

URL options: `#join-CODE` opens the controller, `?q=0/1/2` sets graphics quality, `?peer=host:port` and `?relay=ws://…` point at local test servers.
