# Talwar

Sword duels in the forts of a made-up kingdom, Suryagarh. Tara, the royal sword-maker's daughter, must win twelve duels
to become Keeper of the Suraj Talwar before Senapati Rudra takes it. No blood: a beaten rival loses their sword and kneels.

Live: https://jayantai-dev.github.io/motiongaming/talwar/

## How it plays
- **Meet the blade**: a cut comes from one side; swipe towards that side just as the blade flashes. A perfect meeting throws the rival off balance.
- **Cut**: while they stumble, cut in a new direction each time (the same cut twice is blocked). Otherwise cut from a side they are not covering.
- **Shield**: hold. It stops everything except red (heavy) cuts, and it tires.
- **Step**: tap the left or right side to get out of the way of thrusts, overhead and red cuts.
- **Josh**: fills with good fighting. When full, the next cut is a Toofan, a storm of three blows.
- 12 duels in 4 places, each with a mission and three stars. Stars open five swords. **Akhara** is one rival after another.
- **Duel a friend**: a device each (`#vs-CODE`), two phones as swords on one big screen, or one keyboard.

## Controls
| | Cut | Shield | Step |
|---|---|---|---|
| Touch | swipe | hold | tap left / right, or tilt (switch on the screen) |
| Mouse, keys | drag, or arrows | hold button, or Space | A / D |
| Phone as sword (`#join-CODE`) | swing | hold a thumb on the screen | tap left / right |
| Camera | swing the right hand | raise the left hand | lean |

## Files
- `js/game.js` the rules of a duel · `js/levels.js` story, rivals, swords, all balance numbers · `js/fighter.js` body, sword and cloth movement
- `js/arms.js` weapons and shields made from code · `js/view.js` camera, trails, sparks · `js/world.js` the places · `js/pad.js` the phone as sword · `js/audio.js` all sound, made in code
- `tools/warriors.py` builds the fighters (`models/`), `tools/forts.py` renders the places in Blender Cycles (`img/`). Both use `../smash-adda/tools`.
- Test hooks: `?stop` with `__tw.step(n)`, `?level=N&go`, `?all=1`, `?auto=.9`, `?place=lake`, `?q=0..2`, `?peer=127.0.0.1:9000`

## Credits
Bodies and faces built with MakeHuman assets (CC0). Three.js, PeerJS and qrcode-generator (MIT). MediaPipe (Apache 2.0). Rozha One and Hind by Indian Type Foundry (SIL OFL).
