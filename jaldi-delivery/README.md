# Jaldi Delivery

Pick up parcels and deliver them across Rangpur, an open city, on a cycle, a scooty, a bike or a tempo.

- **The city:** a 10 × 10 grid of blocks in four districts (Old Bazaar, Cyber Park, Lake Colony, Station Road), a lake with an island temple, two parks, Marine Beach along the east edge and the railway along the south with Rangpur Junction. Traffic drives on the left (cars, autos, buses, trucks, other scooters), people walk the footpaths, cows stand where they like. Time of day, monsoon rain, street lamps and lit windows at night.
- **Story:** Munna rides for Pinky Didi's little Jaldi Delivery shop against the big ZipZap app and its rider Rocky. 12 jobs in 4 chapters (`js/levels.js`), each with 3 stars: deliver everything, the job's goal (time, still hot, unbroken, beat Rocky), and parcel care. Job 3 gives you Chameli the scooty.
- **Free ride:** endless orders at shops all over town, a day/night cycle and passing rain, 20 golden chai cups to find. Coins buy rides in the Garage (Saathi cycle, Chameli, Bijli EV, Raftaar 150, Tempo Rani, Toofan 250); each carries a different number of parcels.
- **Parcels:** bumps damage what you carry (cakes and laddoos most), hot food cools and kulfi melts. Better condition, bigger tip.
- **Controls:** phone held sideways (tilt to steer, Tilt on/off, steering pad when off, GO / BRAKE / horn), keys (arrows/WASD, H horn, R back on road, M big map), webcam handlebars (both fists up, tip like a wheel, drop hands to brake; MediaPipe Pose from `leg-day-express/vendor`), or a big screen with the phone as the handlebar (`#join-CODE`, PeerJS `jaldidelivery-v1-`, MQTT relay fallback).
- **Test hooks:** `?stop` + `__jd.step(n)` / `__jd.sim(n)`, `__jd.startLevel(id)`, `__jd.startFree()`, `?level=N`, `?free`, `?auto` (autopilot follows the GPS), `?all` (everything unlocked), `?q=0|1|2`, `?fixres`.
- Saves in localStorage: `jd-stars`, `jd-coins`, `jd-owned`, `jd-ride`, `jd-cups`, `jd-best`, `jd-tilt`, `jd-ctl`.
