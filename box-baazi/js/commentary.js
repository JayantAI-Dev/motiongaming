// What the commentator says: event -> [[Hindi, English], ...]. Every line is a recorded clip, snd/<hi|en>/<event><number>.mp3 (tools/say.py).
// event_player lines are only for that batter. If a clip cannot load, the phone's own voice reads the line.
export const LINES = {
  start: [['चलो भाई, रात के दो बजे हैं, और मैच शुरू!', "It's two in the morning, and we are ready to play!"]],
  six: [['अरे भाई भाई भाई! ये गया, सीधा जाल में! छक्का!', "Oh my word, look at that go! Straight into the net, that's six!"], ['ऊपर, और ऊपर, छक्का! चोपड़ा सर की नींद उड़ गई!', 'Up, up and away, six! Chopra sir just lost his sleep!'], ['क्या मारा है यार! पूरी बिल्डिंग जाग गई! छक्का!', 'What a strike! The whole building is awake now! Six runs!']],
  six_reddy: [['रेड्डी ने बिरयानी का पूरा दम लगा दिया! छक्का!', 'Reddy puts the whole biryani into that one! Six!']],
  six_zoya: [['ज़ोया आज म्यूट पे नहीं है! छक्का!', 'Zoya is not on mute tonight! Six!']],
  four: [['गोली की तरह गई! चौका!', 'That went like a bullet! Four!'], ['फील्डर देखता रह गया! चार रन!', 'The fielder just stood and watched! Four runs!']],
  dham: [['धमाका! बोर्ड हिला दिया! पूरे आठ रन!', "Dhamaka! Right on the board! That's eight!"]],
  bowled: [['डंडे उड़ गए! बोल्ड!', 'Timber! The stumps are gone!'], ['अरे, ये क्या हुआ? सीधा स्टंप पे! आउट!', 'Oh no, what happened there? Straight through, bowled!']],
  caught: [['पकड़ लिया! क्या कैच है यार!', 'Got it! What a catch, my friend!'], ['सीधा हाथ में! अब लंबा रास्ता है वापस!', "Straight to the fielder! That's a long walk back!"]],
  runout: [['भाग, भाग, भाग! नहीं पहुँचे! रन आउट!', 'Run, run, run! Not enough! Run out!']],
  stumped: [['घर छोड़ के घूमने निकले थे! स्टंप आउट!', 'Went out for a stroll, and the keeper says goodbye! Stumped!']],
  magic: [['सुनो सुनो! जादूई गेंद आ रही है!', 'Listen up! Here comes the magic ball!'], ['डबल रन, या पाँच कट! दिल थाम के बैठो!', 'Double runs, or minus five! Hold on to your hearts!']],
  magicHit: [['जादू चल गया! रन डबल!', 'The magic works! Runs doubled!']],
  magicOut: [['जादू उल्टा पड़ गया! पाँच रन गए!', 'The magic backfires! Five runs gone!']],
  air: [['हवा में है!', "That's in the air!"]],
  drop: [['अरे छोड़ दिया! मक्खन लगा है हाथ में!', 'Dropped it! Butter on those fingers!']],
  safe: [['बच गए! बस एक बाल का फ़र्क था!', 'Safe! By the width of a hair!']],
  run3: [['दौड़ते रहो! तीन रन चुरा लिए!', 'They just keep running! Three runs stolen!']],
  miss: [['घूमा तो सही, पर मिला कुछ नहीं!', 'Big swing, big miss!']],
  dot: [['एकदम चुप करा दिया! कोई रन नहीं!', 'Nothing there! Dot ball!']],
  wide: [['बहुत बाहर! वाइड!', "Way outside! That's a wide!"]],
  in_reddy: [['आ रहे हैं रेड्डी! बल्ला भारी है आज!', 'Here comes Reddy, and that bat looks heavy tonight!']],
  in_bunny: [['बनी मैदान में! टाँगों में बिजली है!', 'Bunny is in! Fastest legs on the night shift!']],
  in_sameer: [['समीर मैदान में! हाथ लंबे हैं, संभलना!', 'Sameer walks in! Long arms, so watch out!']],
  close: [['भाई, अब तो धड़कन बढ़ गई! मैच फँस गया है!', 'My heart is racing! This one is going down to the wire!']],
  win: [['जीत गए! आज की चाय मेरी तरफ़ से!', "They've done it! Chai is on me tonight!"]],
  lose: [['हार गए यार। कोई बात नहीं, कल फिर आएँगे!', "Not tonight, my friend. But we'll be back tomorrow!"]],
};

// The camera school: what each lesson says. say = [Hindi, English], recorded as snd/<hi|en>/t_<lesson>.mp3. The film is vid/<lesson>.mp4 (tools/lessons.mjs).
export const LESSONS = {
  setup: { of: 'bat', t: 'Stand back first', s: ['Stand the laptop up at chest height, or the phone on its long side.', 'Step back until your head, both hands and hips are in the picture.', 'Light in front of you, not behind.'], say: ['कैमरे को सीने की ऊँचाई पर रखो, और पीछे हटो, जब तक सिर, दोनों हाथ और कमर दिखने न लगें।', 'Put the camera at chest height, then step back until it sees your head, both hands and your hips.'] },
  straight: { of: 'bat', t: 'Straight shot', s: ['Hands together, as if you hold a bat.', 'A ring closes around the ball. Wait for it.', 'When it turns green, swing down through the middle.'], say: ['बल्ले की तरह दोनों हाथ साथ में रखो। गोला हरा हो, तभी हाथ सीधे नीचे घुमाओ।', 'Hands together, like holding a bat. Wait until the ring turns green, then swing straight down through the middle.'] },
  leg: { of: 'bat', t: 'Leg side shot', s: ['Start with your hands on the right of the picture.', 'On green, sweep them across to the left.', 'The ball goes left, where your hands went.'], say: ['लेग साइड के लिए, हाथ दाएँ से बाएँ घुमाओ। जिधर हाथ, उधर गेंद!', 'For the leg side, sweep your hands across to the left. The ball goes where your hands go!'] },
  off: { of: 'bat', t: 'Off side shot', s: ['Start with your hands on the left of the picture.', 'On green, sweep them across to the right.', 'One quick swing works better than a slow push.'], say: ['ऑफ साइड के लिए, हाथ बाएँ से दाएँ घुमाओ। एक ही तेज़ झटके में!', 'For the off side, sweep your hands across to the right. One quick swing, not a slow push!'] },
  loft: { of: 'bat', t: 'Hit it in the air', s: ['Drop your hands low before the ball comes.', 'On green, swing up past your chest.', 'Over the fielders and into the far net is six.'], say: ['छक्का मारना है? हाथ नीचे रखो, और हरे गोले पर ऊपर की तरफ़ घुमाओ!', 'Want a six? Keep your hands low, and on green, swing upwards!'] },
  step: { of: 'bat', t: 'Move your batter', s: ['Take one small step left or right before the ball comes.', 'Your batter takes the same step.', 'Step back to the middle for the next ball.'], say: ['गेंद आने से पहले एक छोटा क़दम लो। तुम्हारा बैट्समैन भी वही क़दम लेगा।', 'Before the ball comes, take a small step to the side. Your batter takes the same step.'] },
  aim: { of: 'bowl', t: 'Place the ring', s: ['Hold up one open hand. Keep the other one down.', 'Move it left, right, up and down.', 'The ring on the pitch follows. The ball will land there.'], say: ['एक हाथ खोलकर ऊपर उठाओ। जहाँ हाथ जाएगा, पिच पर गोला वहीं जाएगा।', 'Hold up one open hand. The ring on the pitch follows it, and that is where the ball will land.'] },
  lock: { of: 'bowl', t: 'Lock it', s: ['When the ring is where you want it, close your fist.', 'A snap of the fingers works too.', 'Open your hand to move the ring again.'], say: ['गोला सही जगह पर है? मुट्ठी बंद करो, गोला वहीं रुक जाएगा।', 'Happy with the spot? Close your fist, and the ring stays there.'] },
  bowl: { of: 'bowl', t: 'Bowl the ball', s: ['Now use your other arm.', 'Swing it from behind you, up and over your head, like a real bowler.', 'The ball leaves as your arm comes over.'], say: ['अब दूसरा हाथ पीछे से ऊपर घुमाओ, सिर के ऊपर से, बिल्कुल असली बॉलर की तरह!', 'Now swing your other arm from behind, up and over your head, just like a real bowler!'] },
  speed: { of: 'bowl', t: 'Fast or slow', s: ['A fast arm bowls a fast ball.', 'A slow arm bowls spin.', 'Mix them up. A batter who has read you hits you.'], say: ['हाथ तेज़, तो गेंद तेज़। हाथ धीरे, तो स्पिन। बदल बदल के डालो!', 'A fast arm bowls a fast ball. A slow arm bowls spin. Keep mixing them up!'] },
};
