# Kite Fight

Patang over the pol. A 3D kite fighting game for Uttarayan, played with your phone as the spool.

- **Story:** Mihir, Dada's old firki *Sultan*, Ba's glass manja, Zoya on the spool, and Vicky Bhai's black kite *Kaali Cheel*. 12 fights in 4 places (dawn in Khadia Pol, old city rooftops at noon, Sabarmati sunset, night of lanterns). Each fight gives up to 3 stars: win, the mission, no kite lost. Stars unlock kite designs; the story gives better manja and a bigger firki.
- **Flying:** pull and the kite darts where its nose points; let go and it drifts and sinks. Cross a rival's string for a *pech*, then pull in short strokes (holding too long heats the manja). Cut kites drift down and can be caught.
- **Controls:** phone tilt (on/off) + PULL button (double tap or a sharp tug of the phone = big pull); keys (← → steer, Space pull, Shift tug); webcam (hands left/right steer, pull hand over hand; MediaPipe Pose loaded from `leg-day-express/vendor`).
- **Big screen:** `#screen` opens a room, phones join with `#join-CODE` (PeerJS `kitefight-v1-`, MQTT relay fallback). Sky battle for up to 4 phones, or the story with phone 1.
- **Test hooks:** `?stop` + `__kf.step(n)` / `__kf.tick(dt, false)`, `?level=N`, `?auto` (the computer flies your kite), `?all=1` (everything unlocked), `?q=0|1|2`, `?peer=host:port`, `?relay=ws://…`, `?short` (40 s battle).
