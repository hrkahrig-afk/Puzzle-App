// Deepdelve: generated events and expeditions. Pure data and text; the engine runs them.
// Text slots: {hero} {He} {he} {his} {him} {hero2} {actor} {hold} {mother} {mountain} {layer} {metal} {upper}
// {foe} {Foe} {town} {realm} {kin} {company} {role} and, in generated events, {s.<field>} from the chosen subject.
// Effects (fx) and costs are short tokens the engine reads; see delve-engine.js (Events).

export const TOWNS = ['Bryne Ford', 'Hallowmere', 'Kettlewick', 'Ashby Cross', 'Dunmarrow', 'Fennick', 'Greywater', 'Oxlow', 'Saltreach', 'Tamsford', 'Wexley', 'Cold Harbor', 'Larkhollow', 'Marrowgate', 'Pennistow', 'Ruddock'];
export const REALMS = ['Aelvarin', 'Thessaly Wood', 'Silverleaf', 'Ithryn Vale', 'the Moonwood', 'Lorien’s Rest', 'Caer Ellin', 'the Whispering Glade', 'Ysmeral', 'the Lantern Wood'];
// expedition destination names: syllables that sound old and far away
const NA = ['Kel', 'Dun', 'Mor', 'Ash', 'Bar', 'Thal', 'Ul', 'Grav', 'Zar', 'Vor', 'Nem', 'Orr', 'Hald', 'Bryn', 'Esk', 'Gol', 'Ruk', 'Sarn', 'Tor', 'Ygg'];
const NB = ['-Ammar', 'ruth', 'gath', 'mere', 'dral', 'hun', 'ost', 'wyn', 'akk', 'vael', 'dor', 'grim', 'holl', 'esh', 'mund', 'zan', 'ith', 'orn'];
export const oldName = (rand) => NA[Math.floor(rand() * NA.length)] + NB[Math.floor(rand() * NB.length)];
const pick = (a, rand) => a[Math.floor(rand() * a.length)];

// =====================================================================
// Generated events: a kind of situation, a subject and a telling
// weights in outcomes may be numbers or 'good' / 'bad' (from the subject's risk)
// =====================================================================
export const GEN = {
  // ---- something found in the shafts ----
  find: {
    w: 3, cond: '',
    titles: ['A Strange Find', 'Something in the {layer}', 'What the Miners Found', 'Behind the Rock Face', 'A Hollow in the Stone'],
    intros: [
      'Miners in the {layer} break into {s.n}. {s.d}',
      '{hero} sends word up from the {layer}: the picks have opened {s.n}. {s.d}',
      'A pick rings hollow in the {layer}, and behind the rock lies {s.n}. {s.d}',
      'The night shift stops work and calls for the {role}s. In the {layer} they have found {s.n}. {s.d}',
    ],
    subs: [
      { n: 'a sealed stone door', d: 'Runes run around its frame, worn almost smooth.', good: 'Behind the door lies an old storeroom, its chests still full.', bad: 'The door was holding back loose rock. It comes down on {actor}.', rew: 'gold+3 relic+15', risk: 0.3, hurt: 'cavein' },
      { n: 'a skeleton in rusted mail', d: 'A dwarf, long dead, still gripping a broken pick.', good: 'They lay the old miner to rest and find a purse of old coin on the body.', bad: 'The bones crumble, and a cold draught follows the workers for days.', rew: 'gold+2 cheer+3/24', risk: 0.2, pen: 'cheer-3/24' },
      { n: 'a vein of ore no one can name', d: 'It glows faintly when the lanterns are covered.', good: 'The smiths work it into the smelter mix. The fires burn hotter and cleaner.', bad: 'It burns {actor}’s hands when touched. The miners leave it be.', rew: 'bars+3', risk: 0.25, hurt: 'forge' },
      { n: 'an underground spring', d: 'The water is clear and very cold.', good: 'The brewers swear the ale is better for it. Spirits rise.', bad: 'The spring floods the lower gallery before it can be dammed.', rew: 'cheer+5/48', risk: 0.2, pen: 'ore-8/12' },
      { n: 'a cache of old tools', d: 'Picks and chisels, wrapped in oiled leather.', good: 'The tools are fine dwarf-work. The miners fight over who gets them.', bad: 'Most of it has rusted through.', rew: 'ore+8/48', risk: 0.15, pen: '' },
      { n: 'the bones of some great beast', d: 'The skull alone is taller than a dwarf.', good: 'Carvers make the bones into handles and charms that sell well.', bad: 'Something else has been gnawing on them, and recently.', rew: 'gold+2 gems+2', risk: 0.25, pen: 'calm-10/24' },
      { n: 'a carved stone face', d: 'It looks like no dwarf, man or elf.', good: 'Its eyes are two cut gems, pried loose with great care.', bad: 'No one will work near it after dark. The shift falls behind.', rew: 'gems+5', risk: 0.3, pen: 'ore-6/24' },
      { n: 'a pocket of crystal', d: 'The lanterns light it up like a hall of stars.', good: 'Most of it is worthless, but the best pieces are real gems.', bad: 'The crystal is brittle. A shard opens {actor}’s arm.', rew: 'gems+4', risk: 0.2, hurt: 'cavein' },
      { n: 'an old miners’ shrine', d: 'Tallow stubs, offerings, a little iron hammer.', good: 'They relight the candles. The old miners would have wanted that.', bad: 'Someone pockets the iron hammer, and luck turns sour.', rew: 'cheer+4/48 ore+4/24', risk: 0.15, pen: 'cheer-3/24' },
      { n: 'a buried cart of ore', d: 'Abandoned mid-shift, generations ago.', good: 'The ore is still good. The smelter takes it gladly.', bad: 'The cart rolls when they shift it.', rew: 'bars+2 gold+1', risk: 0.2, hurt: 'cavein' },
      { n: 'a nest of cave crickets', d: 'Thousands of them, chirping in the dark.', good: 'The farmers say they make good feed. Everyone else says they make good eating.', bad: 'They get into the storerooms.', rew: 'cheer+2/24 gold+1', risk: 0.3, pen: 'gold-1' },
      { n: 'a wall of old writing', d: 'Rows of tiny runes, chiselled in a hurry.', good: 'It is a miner’s record of the veins below. Very useful.', bad: 'It is a warning. No one can read the last line.', rew: 'ore+10/24 xp+90', risk: 0.2, pen: 'cheer-2/24' },
      { n: 'a sealed jar of honeyed mead', d: 'The wax seal bears a mark from {mother}.', good: 'It is ancient and wonderful. A feast is called.', bad: 'It has turned to vinegar, and worse.', rew: 'cheer+6/24', risk: 0.25, pen: 'hurtany@brew' },
      { n: 'an iron chest bolted to the floor', d: 'Three locks, each a different make.', good: 'It takes a day to open. Inside: coin and a strange heirloom.', bad: 'The chest is trapped. The needle catches {actor}.', rew: 'gold+4 relic+20', risk: 0.3, hurt: 'craft' },
      { n: 'a narrow natural chimney', d: 'Fresh air rushes up it from somewhere far below.', good: 'Shafts nearby breathe easier. The miners work longer.', bad: 'Something climbs up it in the night.', rew: 'ore+6/72', risk: 0.2, pen: 'calm-10/24' },
      { n: 'a lake of black water', d: 'Pale fish circle in it, blind.', good: 'The fish are good eating, and the water is pure.', bad: 'Something larger moves in the deep part.', rew: 'cheer+4/48', risk: 0.2, pen: 'hurtany@crawler' },
      { n: 'a vein of raw {metal}', d: 'It runs thick and bright through the wall.', good: 'A rich pocket. The shaft yields double for a while.', bad: 'The vein runs under a weak ceiling.', rew: 'ore+15/24 bars+1', risk: 0.25, hurt: 'cavein' },
      { n: 'a goblin hidey-hole', d: 'Gnawed bones, stolen trinkets, a rotting blanket.', good: 'Among the junk are things the goblins stole from {hold}, and some they stole from others.', bad: 'The goblins come back for their things.', rew: 'gold+2 gems+1', risk: 0.3, pen: 'hurtany@goblin' },
      { n: 'an old forge, cold for centuries', d: 'The anvil is still there.', good: 'The anvil is moved up to the forge, where it rings like a bell.', bad: 'It takes twelve dwarves and a week to move. Nobody is happy.', rew: 'bars+2 sell+3/48', risk: 0.2, pen: 'ore-5/24' },
      { n: 'a tunnel no one dug', d: 'Smooth as glass, perfectly round.', good: 'It saves the haulers half a mile. The work goes faster.', bad: 'Whatever made it may want it back.', rew: 'ore+8/48', risk: 0.25, pen: 'calm-12/48' },
    ],
    choices: [
      ['Dig it out with care', 'Slow and safe.', 'stone1', [['good', '{s.good}', '{s.rew}'], [1, 'Careful work, but there is little to show for it in the end.', 'xp+30']]],
      ['Send {actor} straight in', 'Quick, and not without risk.', 'who:miner|prospector|mason|lucky|keen', [['good', '{s.good}', '{s.rew} xp+60'], ['bad', '{s.bad}', '{s.pen} hurt@{s.hurt}']]],
      ['Brick it up again', 'Some things are best left be.', '', [[1, 'The miners wall it up and leave it to the Deep.', ''], [1, 'The miners wall it up. A few grumble that the Deep was offering a gift.', 'cheer-2/12']]],
    ],
  },
  // ---- someone at the gate ----
  visitor: {
    w: 3, cond: '',
    titles: ['A Knock at the Gate', 'A Visitor', 'Someone on the Road', 'Guests of {hold}', 'Word from the Gatehouse'],
    intros: [
      '{s.n} arrives at the gate of {hold} {s.when}, {s.ask}.',
      'The watch reports {s.n} on the mountain road. {s.When}, they reach the gate, {s.ask}.',
      '{hero} is on the gate when {s.n} comes up the path, {s.ask}.',
    ],
    subs: [
      { n: 'a human tinker with a cart of pots', when: 'at dusk', ask: 'hoping to trade', good: 'The tinker mends half the hold’s kettles and pays for a bed besides.', bad: 'The tinker leaves before dawn, and so do several good tools.', rew: 'gold+1 fav:human+1', risk: 0.2, pen: 'gold-1' },
      { n: 'an elven herbalist', when: 'in the rain', ask: 'asking for a night’s shelter', good: 'She leaves a bundle of herbs that soothes every ache in the hold.', bad: 'She looks at the hold with open distaste and leaves without a word.', rew: 'cheer+5/48 fav:elf+1', risk: 0.15, pen: '' },
      { n: 'a dwarf exile from {kin}', when: 'at first light', ask: 'asking to join the clan', good: 'The exile proves a fine worker and settles in.', bad: 'The exile’s old enemies follow, and there is a brawl at the gate.', rew: 'hero', risk: 0.3, pen: 'hurtany@brawl' },
      { n: 'a goblin defector', when: 'in the middle of the night', ask: 'babbling about the raiders’ plans', good: 'The goblin’s tale is true. The next raid walks into a trap.', bad: 'It was a trick. The goblin opens a side door for its kin.', rew: 'calm+30/48', risk: 0.35, pen: 'calm-20/24 gold-1' },
      { n: 'a troupe of human minstrels', when: 'with the first snow', ask: 'offering songs for supper', good: 'Three nights of songs. Nobody in {hold} will forget them.', bad: 'Their songs are terrible, and they eat like trolls.', rew: 'cheer+8/48', risk: 0.15, pen: 'gold-1' },
      { n: 'a scarred mercenary', when: 'at noon', ask: 'offering a sword for hire', good: 'The mercenary trains the guards for a week and asks only bed and board.', bad: 'The mercenary picks a fight with the guards on the first night.', rew: 'def+15/72 xp+60', risk: 0.25, pen: 'hurtany@brawl' },
      { n: 'a lost human child', when: 'in a snowstorm', ask: 'half frozen and crying', good: 'The child’s family come from {town} to fetch her, with gifts and thanks.', bad: 'Nobody comes for the child for weeks. The clan grows fond of her anyway.', rew: 'fav:human+3 cheer+3/24', risk: 0.2, pen: 'cheer+2/24' },
      { n: 'a dwarven priest of the Stone', when: 'at dusk', ask: 'on a pilgrimage to the deep places', good: 'The priest blesses every shaft on the way down.', bad: 'The priest declares the hold impious and leaves in a huff.', rew: 'ore+6/48 cheer+3/48', risk: 0.15, pen: 'cheer-2/24' },
      { n: 'an elven scholar', when: 'at first light', ask: 'asking to study the old carvings', good: 'In thanks, the scholar copies out a book for the library.', bad: 'The scholar is caught chipping a carving loose to take home.', rew: 'xpall+40 fav:elf+1', risk: 0.2, pen: 'fav:elf-1' },
      { n: 'a merchant with a broken axle', when: 'in the rain', ask: 'begging for a smith', good: 'The smiths fix the cart; the grateful merchant pays in gems.', bad: 'The merchant cannot pay after all, and swears to send coin later.', rew: 'gems+3 fav:human+1', risk: 0.25, pen: '' },
      { n: 'a pair of dwarf twins from {mother}', when: 'at noon', ask: 'with letters and gossip from home', good: 'The news is good and the letters better. They stay on to work.', bad: 'The news is that {mother} needs help, and the twins ask for coin.', rew: 'cheer+4/24 hero', risk: 0.2, pen: 'gold-2 fav:dwarf+1' },
      { n: 'a wounded human ranger', when: 'in the night', ask: 'with an arrow in the shoulder', good: 'The ranger recovers and leaves a map of safe paths around the raiders.', bad: 'The ranger was followed. The pursuers try the gate.', rew: 'calm+15/72', risk: 0.3, pen: 'hurtany@goblin' },
      { n: 'a hooded figure who will not give a name', when: 'at midnight', ask: 'asking to speak with the founder', good: 'An envoy of {realm}, travelling in secret. The elves remember your discretion.', bad: 'A thief. They are caught with a purse on the way out.', rew: 'fav:elf+2 gems+2', risk: 0.4, pen: 'gold-1 cap+1' },
      { n: 'an old dwarf who says she was born here', when: 'at first light', ask: 'wanting to see the halls once more', good: 'She knows every crack in the old stone and shows the masons a better way to cut it.', bad: 'She weeps at what has become of the old halls, and the clan is downcast for a day.', rew: 'stone+3 xp+60', risk: 0.15, pen: 'cheer-2/24' },
      { n: 'a human bride and groom', when: 'in fine weather', ask: 'hoping to be wed under the mountain', good: 'The wedding is the merriest thing {hold} has seen in a year.', bad: 'The bride’s family arrive, furious, halfway through.', rew: 'cheer+6/24 fav:human+1', risk: 0.2, pen: 'hurtany@brawl' },
      { n: 'a bear', when: 'at dusk', ask: 'clearly looking for somewhere warm to sleep', good: 'The guards drive it off with torches, and it makes a good tale.', bad: 'The bear does not want to be driven off.', rew: 'cheer+3/24', risk: 0.3, pen: 'hurtany@beast' },
    ],
    choices: [
      ['Open the gate', 'They may be what they seem. They may not.', '', [['good', '{s.good}', '{s.rew}'], ['bad', '{s.bad}', '{s.pen}']]],
      ['Have {actor} speak with them first', 'Someone sharp-eyed may see the truth.', 'who:guard|jailer|poet|keen|brave', [[3, '{actor} hears them out. {s.good}', '{s.rew} xp+40'], ['bad', '{actor} is not fooled, and sends them on their way.', 'xp+40']]],
      ['Keep the gate shut', 'Nothing gained, nothing risked.', '', [[1, 'The gate stays shut, and by morning they are gone.', '']]],
    ],
  },
  // ---- two heroes fall out ----
  quarrel: {
    w: 2, cond: 'h2',
    titles: ['A Quarrel in the Hall', 'Hard Words', 'Bad Blood', 'A Matter of Honor'],
    intros: [
      '{hero} and {hero2} are at each other’s throats {s.over}. Half the hall has taken sides.',
      'The hall falls silent as {hero} throws a tankard at {hero2}. It is {s.over}, again.',
      '{hero2} comes to the hall demanding justice against {hero}, {s.over}.',
    ],
    subs: [
      { over: 'over a borrowed pick that came back broken' }, { over: 'over who found the last good vein first' }, { over: 'over a song that mocked someone’s beard' },
      { over: 'over a debt from a game of knucklebones' }, { over: 'over the best seat by the fire' }, { over: 'over a dwarf they both admire' },
      { over: 'over an insult to someone’s grandmother' }, { over: 'over a cask of ale that went missing' }, { over: 'over whose turn it was on the night watch' },
      { over: 'over the right way to temper iron' }, { over: 'over a wager on the last raid' }, { over: 'over a carving one says the other stole' },
      { over: 'over which of them is the better miner' }, { over: 'over a map neither will share' }, { over: 'over a lantern left burning in the storeroom' },
      { over: 'over a feud between their grandfathers' }, { over: 'over the name of a new shaft' }, { over: 'over a story told wrong at supper' },
    ],
    choices: [
      ['Rule for {hero}', 'Justice is done, as you see it.', '', [[3, '{hero} is satisfied. {hero2} sulks for a few days and gets over it.', 'xp+30'], [1, '{hero2} takes it badly and the grudge simmers.', 'cheer-2/48']]],
      ['Settle it in the ring', 'Dwarven justice: fists, and a fair fight.', '', [[2, 'A good fight, cheered by the whole hold. They shake hands after.', 'cheer+4/24'], [1, 'The fight gets out of hand.', 'hurt@brawl']]],
      ['Make them share a shift', 'Let the work mend it.', '', [[2, 'A long shift side by side. By the end they are laughing about it.', 'ore+4/24'], [1, 'They work in stony silence, but they work.', '']]],
    ],
  },
  // ---- a sign ----
  omen: {
    w: 2, cond: '',
    titles: ['An Omen', 'A Sign in the Deep', 'Strange Doings', 'The Elders Are Uneasy'],
    intros: ['{s.n}. The old dwarves say it means {s.mean}.', 'For three nights now, {s.l}. The elders mutter about {s.mean}.', '{hero} swears that {s.l}, and the whole hold is talking about {s.mean}.'],
    subs: [
      { n: 'The forge fire burned green all night', l: 'the forge fire has burned green', mean: 'a hidden vein' },
      { n: 'Every lantern in the hold flickered at once', l: 'the lanterns flicker together at midnight', mean: 'the ancestors watching' },
      { n: 'A raven was found deep in the {layer}', l: 'a raven has been seen in the deep halls', mean: 'news from far away' },
      { n: 'The stone wept water down the Great Hall wall', l: 'the Great Hall wall weeps', mean: 'grief to come' },
      { n: 'Every pick in the toolroom was found pointing down', l: 'the picks are found pointing down each morning', mean: 'the Deep calling' },
      { n: 'A child dreamed of a golden door', l: 'the children dream of a golden door', mean: 'great fortune' },
      { n: 'The ale soured in every cask overnight', l: 'the ale sours by morning', mean: 'a curse on the hold' },
      { n: 'A white stag stood at the gate at dawn', l: 'a white stag has been seen by the gate', mean: 'a blessing' },
      { n: 'Bells rang in the deep, and no hold has bells there', l: 'far bells ring in the deep', mean: 'the lost holds of old' },
      { n: 'The founder’s portrait fell from the wall', l: 'the founder’s portrait will not stay hung', mean: 'a test of the hold' },
      { n: 'Every cat in the hold has left', l: 'the cats will not go below the Great Hall', mean: 'something in the deep' },
      { n: 'A shooting star fell on the mountain', l: 'stars fall on {mountain}', mean: 'starmetal for the finding' },
      { n: 'The anvil rang by itself at midnight', l: 'the anvil rings at midnight', mean: 'a masterwork to come' },
      { n: 'Snow fell inside the Great Hall', l: 'snow drifts into the Great Hall from nowhere', mean: 'a hard winter' },
    ],
    choices: [
      ['Hold a rite for the ancestors', 'Candles, songs and a little gold.', 'gold1', [[3, 'The rite is held. The hold sleeps easy and works well.', 'cheer+5/48'], [1, 'The rite is held, and that night the omen comes again, stronger. The elders are pleased.', 'cheer+3/24 ore+5/24']]],
      ['Ask {actor} what it means', 'The wise may read it rightly.', 'who:scribe|poet|greybeard|prospector', [[2, '{actor} reads it as a sign of good veins below. The miners dig with a will.', 'ore+8/24 xp+60'], [1, '{actor} reads it as a warning. The watch is doubled.', 'def+15/48 xp+60']]],
      ['Pay it no mind', 'Omens are for elves.', '', [[2, 'Nothing comes of it. The elders grumble.', ''], [1, 'The hold is uneasy for a day or two.', 'cheer-3/24']]],
    ],
  },
  // ---- a danger at work ----
  peril: {
    w: 2, cond: '',
    titles: ['Trouble Below', 'Danger in the {layer}', 'The Rock Groans', 'A Close Call'],
    intros: ['{s.n} in the {layer}. {hero} wants orders.', 'The foreman of the {layer} sends word: {s.l}.', '{hero} comes up from the {layer} covered in dust: {s.l}.'],
    subs: [
      { n: 'The ceiling is cracking', l: 'the ceiling is cracking over the main gallery', hurt: 'cavein' },
      { n: 'Bad air is pooling', l: 'the lamps are burning blue in the low galleries', hurt: 'fall' },
      { n: 'Water is seeping in', l: 'water is coming through the north wall', hurt: 'cavein' },
      { n: 'A fire has started in the timber props', l: 'smoke is pouring from the timbered gallery', hurt: 'forge' },
      { n: 'A support beam has split', l: 'the great beam over the shaft has split', hurt: 'block' },
      { n: 'The floor is hollow', l: 'the floor rings hollow under every step', hurt: 'fall' },
      { n: 'Something is digging toward the shaft', l: 'something is digging toward the shaft from below', hurt: 'crawler' },
      { n: 'The winch chain is fraying', l: 'the ore winch chain is fraying link by link', hurt: 'block' },
      { n: 'Rocks are falling from above', l: 'stones keep falling in the upper gallery', hurt: 'cavein' },
      { n: 'The ore carts have jumped the rails', l: 'the carts keep jumping the rails on the steep run', hurt: 'fall' },
      { n: 'Hot gas is venting', l: 'hot gas is hissing from a new crack', hurt: 'forge' },
      { n: 'A sinkhole has opened', l: 'a sinkhole has swallowed half a gallery', hurt: 'fall' },
    ],
    choices: [
      ['Clear the gallery until it is safe', 'Lose a little ore. Lose no one.', '', [[1, 'The miners wait it out. The danger passes, and so does half a day’s work.', 'ore-10/12']]],
      ['Shore it up with stone', 'Costs building stone, keeps the work going.', 'stone2', [[4, 'The masons shore it up well. Work goes on.', 'xp+30'], [1, 'The masons shore it up, but not before a scare.', 'hurtany@{s.hurt}']]],
      ['Work on through it', 'The ore will not dig itself.', '', [[2, 'They get away with it, and the shift brings up extra ore.', 'ore+10/12'], [2, 'It goes wrong.', 'hurt@{s.hurt}']]],
    ],
  },
  // ---- a creature ----
  beast: {
    w: 2, cond: '',
    titles: ['A Beast in the Halls', 'Hunters Wanted', 'Something Is Eating the Stores', 'Tracks in the {layer}'],
    intros: ['{s.n} has been seen in the {layer}. {s.d}', '{hero} found the tracks of {s.n} in the {layer}. {s.d}', 'The farmers are frightened: {s.n} has been at the stores. {s.d}'],
    subs: [
      { n: 'a giant cave spider', d: 'Its webs are thick as rope.', rew: 'gems+2 cheer+3/24', hurt: 'spider' },
      { n: 'a pack of rock hounds', d: 'They hunt by smell, in the dark.', rew: 'cheer+4/24', hurt: 'beast' },
      { n: 'a tunnel worm', d: 'Its trail is a perfectly round hole.', rew: 'ore+8/24', hurt: 'crawler' },
      { n: 'a bat as big as a pony', d: 'It hangs from the high vaults by day.', rew: 'cheer+3/24 gold+1', hurt: 'beast' },
      { n: 'a mountain lion', d: 'It came in through the high vents.', rew: 'cheer+4/24', hurt: 'beast' },
      { n: 'a blind cave bear', d: 'It is old and angry.', rew: 'cheer+5/24', hurt: 'beast' },
      { n: 'a swarm of rust beetles', d: 'They eat iron.', rew: 'bars+1', hurt: 'beast' },
      { n: 'a great pale salamander', d: 'Its skin burns to the touch.', rew: 'gems+3', hurt: 'forge' },
      { n: 'a deep crawler', d: 'All legs and jaws.', rew: 'gems+2 calm+10/24', hurt: 'crawler' },
      { n: 'a stone-eating slug', d: 'It leaves holes in the walls.', rew: 'stone+2', hurt: 'beast' },
      { n: 'a family of giant rats', d: 'They have been in the grain.', rew: 'cheer+3/24', hurt: 'beast' },
      { n: 'a lone troll', d: 'It sleeps in the old quarry by day.', rew: 'gold+3', hurt: 'troll' },
    ],
    choices: [
      ['Send {actor} to hunt it', 'Glory and danger in equal parts.', 'who:guard|brave|stout', [[3, '{actor} hunts it down and brings back the trophy.', '{s.rew} xp+90 tale:Slew_{s.n}_in_the_{layer}'], [1, '{actor} kills it, but not cleanly.', '{s.rew} hurt@{s.hurt}']]],
      ['Drive it off with fire and noise', 'Safer, if it works.', '', [[2, 'It flees into the deep and does not come back.', ''], [1, 'It flees, and comes back hungrier.', 'hurtany@{s.hurt}']]],
      ['Seal off that gallery', 'Lose the gallery for a while.', '', [[1, 'The gallery is walled up until the beast moves on.', 'ore-8/24']]],
    ],
  },
  // ---- something for sale ----
  offer: {
    w: 2, cond: '',
    titles: ['A Peddler’s Offer', 'Something for Sale', 'A Bargain?', 'Goods from Afar'],
    intros: ['A peddler from {town} spreads out a cloth in the Great Hall and offers {s.n}. {s.d}', '{hero} brings a trader to the hall who wants to sell {s.n}. {s.d}', 'A dwarf trader from {kin} offers {s.n}, for a price. {s.d}'],
    subs: [
      { n: 'a map of the old mines', d: 'The trader swears it is genuine.', good: 'It is real. The miners find a forgotten gallery full of ore.', bad: 'It is a map of somewhere else entirely.', rew: 'ore+12/48', risk: 0.4 },
      { n: 'a cursed amulet', d: 'The trader is very eager to be rid of it.', good: 'Cursed or not, it is set with fine stones.', bad: 'The curse is real. Little things go wrong for weeks.', rew: 'gems+5', risk: 0.45, pen: 'cheer-4/72' },
      { n: 'a cask of elven wine', d: 'It smells of summer.', good: 'The wine is everything promised.', bad: 'It is watered vinegar in a fine cask.', rew: 'cheer+7/48', risk: 0.25 },
      { n: 'a hound bred for the dark', d: 'It growls at every shadow.', good: 'The hound smells raiders long before they come.', bad: 'The hound bites the guards and runs off.', rew: 'def+15/168', risk: 0.25, pen: 'hurtany@beast' },
      { n: 'a book of smithing secrets', d: 'In a script few can read.', good: 'The smiths puzzle it out. The furnaces run hotter.', bad: 'It is a cookbook.', rew: 'bars+4', risk: 0.3 },
      { n: 'a relic from a fallen hold', d: 'An old crown, dented and black.', good: 'It is the real thing.', bad: 'It is painted lead.', rew: 'relic+60 cheer+3/24', risk: 0.5 },
      { n: 'seeds from a faraway land', d: 'For plants that grow without light.', good: 'They take root in the cavern farms.', bad: 'Nothing comes up but weeds.', rew: 'cheer+4/72', risk: 0.3 },
      { n: 'a pair of starsilver earrings', d: 'Light as feathers.', good: 'The jewelers say they are worth twice the price.', bad: 'Plated tin. The jewelers laugh for a week.', rew: 'gold+4', risk: 0.4 },
      { n: 'a talking bird', d: 'It knows a great many rude words in Dwarvish.', good: 'The tavern adores it.', bad: 'It insults the wrong dwarf.', rew: 'cheer+6/72', risk: 0.2, pen: 'hurtany@brawl' },
      { n: 'a lodestone that points to gold', d: 'Or so the trader says.', good: 'It works, more or less.', bad: 'It points at the trader’s purse.', rew: 'gold+3 ore+5/24', risk: 0.45 },
      { n: 'a bundle of rare herbs', d: 'For wounds that will not heal.', good: 'The wounded mend quickly.', bad: 'The herbs are hay.', rew: 'heal cheer+2/24', risk: 0.25 },
      { n: 'a bolt of fine cloth', d: 'Dyed the deep red of old banners.', good: 'New banners for the hall. The hold looks its best.', bad: 'The dye runs in the first wash.', rew: 'cheer+4/48 fav:human+1', risk: 0.2 },
    ],
    choices: [
      ['Buy it', 'A fair price, if it is what it seems.', 'gold2', [['good', '{s.good}', '{s.rew}'], ['bad', '{s.bad}', '{s.pen}']]],
      ['Let {actor} haggle', 'A sharp tongue might get it cheap.', 'who:poet|artisan|smith|keen', [[2, '{actor} talks the price down to almost nothing. {s.good}', '{s.rew} xp+40 gold-0.5'], [1, '{actor} haggles so hard the trader packs up and leaves.', 'xp+40']]],
      ['Send the peddler away', 'Keep the gold.', '', [[1, 'The peddler shrugs and goes on to the next hold.', '']]],
    ],
  },
  // ---- something to celebrate ----
  feast: {
    w: 2, cond: '',
    titles: ['A Day to Celebrate', 'The Clan Wants a Feast', 'Merriment', 'A Toast!'],
    intros: ['{s.n}. The clan is in the mood for a feast.', 'It is {s.l}, and {hero} wants the whole hold to mark it.', 'Word goes round the hall: {s.l}. Everyone is looking at the kegs.'],
    subs: [
      { n: '{hero} and {hero2} have announced their betrothal', l: 'the betrothal of {hero} and {hero2}' },
      { n: 'It is the founding day of {hold}', l: 'the founding day of {hold}' },
      { n: 'A child has been born in the hold', l: 'the naming day of the hold’s newest child' },
      { n: 'The first snow has fallen on {mountain}', l: 'the night of the first snow' },
      { n: 'It is {hero}’s nameday', l: '{hero}’s nameday' },
      { n: 'The longest night of the year has come', l: 'the longest night of the year' },
      { n: 'The miners have broken their record for ore', l: 'the night of the miners’ new record' },
      { n: 'It is the feast of the Ancestors', l: 'the feast of the Ancestors' },
      { n: 'The brewers have opened a famous old cask', l: 'the opening of the great cask' },
      { n: 'A letter has come from {mother} praising the hold', l: 'the day of {mother}’s letter' },
      { n: 'The harvest in the cavern farms is in', l: 'the end of the harvest' },
      { n: 'The last raid was beaten back with no one lost', l: 'the victory feast' },
    ],
    choices: [
      ['A great feast', 'Ale, song and roast boar, for everyone.', 'gold3', [[4, 'A night to remember. Songs, dancing, and only one broken table.', 'cheer+9/36'], [1, 'A night to remember, and a brawl to go with it.', 'cheer+7/36 hurtany@brawl']]],
      ['A modest supper', 'Good food and a toast.', 'gold1', [[1, 'A warm, happy evening.', 'cheer+4/24']]],
      ['Work comes first', 'There will be time for feasting later.', '', [[1, 'The clan works on, grumbling, but the shafts are busy.', 'cheer-3/24 ore+5/12']]],
    ],
  },
  // ---- a hero asks for something ----
  wish: {
    w: 2, cond: '',
    titles: ['{hero} Asks a Favor', 'A Request', 'A Word with the Founder', 'A Heart’s Wish'],
    intros: ['{hero} comes to you with an unusual request: {he} wants {s.n}.', '{hero} has been brooding for days. At last {he} asks: may {he} {s.v}?', '{hero} would like {s.n}, and has asked very politely.'],
    subs: [
      { n: 'to carve {his} own tomb', v: 'carve {his} own tomb', good: '{hero} carves a tomb fit for a king. {He} seems at peace.', rew: 'xp+60 cheer+2/24 tale:Carved_{his}_own_tomb' },
      { n: 'to take an apprentice', v: 'take an apprentice', good: '{hero} takes on a youngster and teaches well.', rew: 'xp+120 hands+2' },
      { n: 'to make a pilgrimage to {mother}', v: 'go on pilgrimage to {mother}', good: '{hero} comes back with news, gifts and a fresh spirit.', rew: 'xp+90 fav:dwarf+1 cheer+3/24' },
      { n: 'to forge a masterwork for the hall', v: 'forge a masterwork for the hall', good: 'The masterwork hangs in the hall, and every visitor stops to admire it.', rew: 'sell+5/72 xp+90 tale:Forged_a_masterwork_for_the_hall' },
      { n: 'to learn {his} letters', v: 'learn to read', good: '{hero} reads {his} first saga aloud in the tavern. There are tears.', rew: 'xp+150' },
      { n: 'to grow a proper beard braid', v: 'take a week to braid {his} beard properly', good: 'The braid is magnificent. {He} is unbearable about it.', rew: 'cheer+3/24 xp+30' },
      { n: 'to paint the Great Hall', v: 'paint the Great Hall with the deeds of the clan', good: 'The paintings are rough, but everyone can find themselves in them.', rew: 'cheer+5/72 tale:Painted_the_deeds_of_the_clan' },
      { n: 'to brew {his} grandmother’s ale', v: 'brew {his} grandmother’s recipe', good: 'It is strong, dark and very, very good.', rew: 'cheer+6/48' },
      { n: 'to hunt the beasts of the upper slopes', v: 'go hunting on the high slopes', good: '{hero} comes back with game, and a story.', rew: 'cheer+3/24 xp+90' },
      { n: 'to train the young ones with the axe', v: 'train the young ones with the axe', good: 'The young dwarves learn quickly. The watch is sharper for it.', rew: 'def+12/168 xp+60' },
      { n: 'to search the old tunnels for a lost family heirloom', v: 'search the old tunnels for {his} family’s lost axe', good: 'Against all odds, {he} finds it.', rew: 'xp+90 relic+20 tale:Recovered_{his}_family’s_lost_axe' },
      { n: 'to compose a song of the hold', v: 'compose a song of {hold}', good: 'The song is sung in every tavern on the mountain.', rew: 'cheer+5/72 fav:human+1' },
    ],
    choices: [
      ['Grant it', 'Give them the time and the means.', 'gold1', [[1, '{s.good}', '{s.rew}']]],
      ['Grant it, after the shift', 'They can do it in their own time.', '', [[2, '{hero} manages it in {his} own time, slowly.', 'xp+40'], [1, '{hero} is disappointed but understands.', '']]],
      ['Refuse', 'There is work to do.', '', [[1, '{hero} says nothing, but is quiet for a few days.', 'cheer-2/24']]],
    ],
  },
  // ---- news from other holds ----
  kin: {
    w: 2, cond: '',
    titles: ['News from {mother}', 'A Letter from Kin', 'A Messenger Arrives', 'The Kin Ask for Help'],
    intros: ['A messenger from {s.from} reaches the gate: {s.n}.', 'A raven brings a letter from {s.from}: {s.n}.', '{hero} reads aloud a letter from {s.from}: {s.n}.'],
    subs: [
      { from: '{mother}', n: 'their mines have flooded, and they ask for bars to rebuild', ask: 'bars2', rew: 'fav:dwarf+3 chain:kin_repay:6-14' },
      { from: '{kin}', n: 'raiders have burned their farms, and they ask for gold', ask: 'gold3', rew: 'fav:dwarf+3 chain:kin_repay:6-14' },
      { from: '{mother}', n: 'a fever has struck, and they need healers', ask: 'gold2', rew: 'fav:dwarf+2 cheer+3/24' },
      { from: '{kin}', n: 'they are digging a road toward {hold} and want stone', ask: 'stone3', rew: 'fav:dwarf+2 sell+4/120' },
      { from: '{mother}', n: 'the old king has died, and they ask for a gift for the new one', ask: 'gems3', rew: 'fav:dwarf+3 cheer+3/48' },
      { from: '{kin}', n: 'a horror walks their halls, and they beg for guards', ask: 'gold2', rew: 'fav:dwarf+3 xpall+30' },
      { from: '{mother}', n: 'a wedding is planned, and every hold is asked to send something fine', ask: 'gems2', rew: 'fav:dwarf+2 cheer+4/24' },
      { from: '{kin}', n: 'their smelter has cracked, and they need iron', ask: 'bars2', rew: 'fav:dwarf+2 chain:kin_repay:6-14' },
    ],
    choices: [
      ['Send what they ask', 'Kin help kin.', '{s.ask}', [[1, 'The help is sent, with the clan’s good wishes. {s.from} will not forget.', '{s.rew}']]],
      ['Send a little', 'Something, at least.', 'gold1', [[1, 'A small gift goes back with the messenger.', 'fav:dwarf+1']]],
      ['Send our regrets', '{hold} has troubles of its own.', '', [[1, 'The messenger leaves with a polite refusal.', 'fav:dwarf-1']]],
    ],
  },
  // ---- raiders on the move ----
  scouts: {
    w: 2, cond: '',
    titles: ['Scouts Spotted', 'The Raiders Stir', 'Signs of {Foe}', 'Eyes in the Dark'],
    intros: ['The watch has seen {foe} scouts {s.n}.', '{hero} found {s.l}. {Foe} are planning something.', 'A frightened miner reports {s.l}. The {foe} are close.'],
    subs: [
      { n: 'watching the gate from the rocks', l: 'fresh tracks below the gate' }, { n: 'counting the guards on the walls', l: 'a scout’s chalk marks on the walls' },
      { n: 'creeping through the upper galleries', l: 'a cold campfire in the upper galleries' }, { n: 'testing the side doors at night', l: 'scratches on the side doors' },
      { n: 'following the ore carts', l: 'a dropped knife by the cart rails' }, { n: 'gathering in the old quarry', l: 'a war-drum hidden in the quarry' },
      { n: 'sniffing around the storerooms', l: 'gnawed sacks in the storerooms' }, { n: 'in the vents above the Great Hall', l: 'small footprints in the dust of the vents' },
    ],
    choices: [
      ['Double the watch', 'Fewer hands in the shafts, but the gate holds.', '', [[1, 'Every guard stands a double shift.', 'def+25/48 ore-5/24']]],
      ['Set an ambush with {actor}', 'Catch them before they strike.', 'who:guard|brave', [[3, '{actor} springs the ambush. The scouts never report back.', 'calm+25/72 cap+1 xp+90'], [1, 'The ambush is sprung, and it is bloody.', 'calm+15/48 hurt@{foekey}']]],
      ['Ignore them', 'Scouts are not an army.', '', [[1, 'Nothing happens, yet. The next raid will be better planned.', 'calm-15/48'], [1, 'The scouts move on.', '']]],
    ],
  },
  // ---- things from far below (deep holds only) ----
  whisper: {
    w: 2, cond: 'd7',
    titles: ['Whispers from Below', 'Something Stirs', 'The Deep Speaks', 'Cold in the {layer}'],
    intros: ['In the {layer}, {s.n}. The miners will not go down alone.', '{hero} comes up pale and shaking: {s.n}.', 'Since last night, {s.n}. The elders say it is not a natural thing.'],
    subs: [
      { n: 'the lamps go out one by one, and something breathes in the dark' }, { n: 'voices call the miners by name from the walls' },
      { n: 'a door has appeared where there was only rock' }, { n: 'the stone is warm to the touch, and pulses' },
      { n: 'the dead miners’ tools have been laid out in a row' }, { n: 'every mirror in the hold shows the same dark corridor' },
      { n: 'the water runs uphill in the lowest gallery' }, { n: 'something has scratched a name into the wall: {hero}' },
      { n: 'a hymn is sung somewhere below, in no tongue anyone knows' }, { n: 'the shadows fall the wrong way in the deep halls' },
    ],
    choices: [
      ['Send {actor} down with torches', 'Face it.', 'who:guard|brave|greybeard', [[2, '{actor} goes down and the thing pulls back from the light. For now.', 'calm+15/72 xp+120 tale:Went_alone_into_the_whispering_dark'], [1, '{actor} comes back, but not whole.', 'hurt!@horror']]],
      ['Seal the lowest gallery', 'Lose the gallery. Keep the hold.', '', [[1, 'Stone is laid across the gallery mouth. The whispers grow fainter.', 'ore-10/48']]],
      ['Carry on', 'The Deep has always whispered.', '', [[2, 'The whispers fade, in time.', 'cheer-3/48'], [1, 'One night, a miner does not come back up.', 'hands-2 cheer-4/48']]],
    ],
  },
};

// =====================================================================
// Expeditions
// =====================================================================
export const TIERS = [
  { name: 'low', d: 0.8, hurt: 0.5, v: 0.7 },
  { name: 'moderate', d: 1.25, hurt: 1, v: 1 },
  { name: 'high', d: 1.7, hurt: 1.4, v: 1.45 },
  { name: 'deadly', d: 2.3, hurt: 2, v: 2.1 },
];
export const SUPPLIES = [
  { name: 'Basic', cost: 0, p: 1, hurt: 1 },
  { name: 'Good', cost: 1, p: 1.06, hurt: 0.85 },
  { name: 'Lavish', cost: 3, p: 1.12, hurt: 0.7 },
];
// places: adjective, kind of place
const PLACE_ADJ = ['Drowned', 'Sunken', 'Silent', 'Burning', 'Hollow', 'Shattered', 'Forgotten', 'Weeping', 'Black', 'Frozen', 'Howling', 'Gilded', 'Broken', 'Crooked', 'Ashen', 'Moonless', 'Iron', 'Lost'];
const PLACE_KIND = ['Chapel', 'Hall', 'Vault', 'Mine', 'Bridge', 'Stair', 'Forge', 'Cistern', 'Gate', 'Tomb', 'Library', 'Watchtower', 'Shrine', 'Delve', 'Quarry', 'Barrow', 'Throne', 'Well'];
export const placeName = (rand) => `the ${pick(PLACE_ADJ, rand)} ${pick(PLACE_KIND, rand)} of ${oldName(rand)}`;
// rewards: share of the value as gold, bars, stone, gems; relic chance, favor, captives, banishing, a rescued dwarf
// roles/traits that suit the job; fight: armor counts more; d: minimum depth
export const EXPED = [
  { id: 'ruin', name: 'Explore {place}', hours: [10, 30], size: [2, 3], tier: [1, 2], d: 2, roles: ['prospector', 'guard', 'scribe'], traits: ['keen', 'lucky'], fight: 1, mix: { gold: 0.5, gems: 0.3, relic: 0.35 }, foe: 1,
    text: ['An old map in the library marks {place}, sealed since the elder days.', 'A prospector’s tale speaks of {place}, half a day’s walk through the old tunnels.', 'The miners broke into a passage leading toward {place}. No one has walked it in centuries.'],
    win: ['They come back laden with whatever the ancients left behind.', 'They found the inner vault, and it was not empty.'], part: ['They found the place, but others had found it first. A few things were left.', 'The way was blocked halfway. They brought back what they could.'], fail: ['The ruin was a trap, and they barely got out.', 'They never found the way in, and paid for the search.'],
    tale: 'Explored {place}' },
  { id: 'scout', name: 'Scout the {rift}', hours: [6, 12], size: [1, 2], tier: [0, 1], d: 2, roles: ['prospector', 'miner'], traits: ['keen', 'lucky', 'tireless'], fight: 0, mix: { gold: 0.3, bars: 0.4, stone: 0.3, relic: 0.1 },
    text: ['A crack opened below the {layer} last week. Something warm breathes from it.', 'The miners have heard water running behind the {layer}. Someone should find out where.', 'An old shaft, long sealed, has been found beneath the {layer}.'],
    win: ['The new passage leads to fresh veins. The miners are delighted.', 'They mapped every turn and came back with samples of good ore.'], part: ['The passage narrows to nothing. A little ore for the trouble.', 'They turned back at a flooded gallery, with a few samples.'], fail: ['The passage collapsed behind them. They dug their way out.', 'They got lost for a day in the dark.'],
    tale: 'Scouted the {rift}' },
  { id: 'escort', name: 'Escort a caravan to {town}', hours: [24, 48], size: [2, 3], tier: [0, 1], d: 2, roles: ['guard'], traits: ['brave', 'stout'], fight: 1, people: 'human', mix: { gold: 0.8, favor: 1 }, foe: 1,
    text: ['Human merchants ask for dwarven axes on the road to {town}. They pay in gold and goodwill.', 'A caravan bound for {town} has lost two wagons to bandits. They beg for an escort.'],
    win: ['The caravan reaches {town} without losing a single wagon.', 'Bandits tried the caravan once, and never again.'], part: ['They lost one wagon to the bandits, but saved the rest.', 'A rough road. The merchants pay, but grumble.'], fail: ['The bandits struck in force. The escort barely held.', 'The caravan was scattered in a storm, and the pay with it.'],
    tale: 'Guarded the road to {town}' },
  { id: 'elfpath', name: 'Carry gifts to {realm}', hours: [36, 72], size: [1, 2], tier: [0, 1], d: 3, roles: ['poet', 'musician', 'scribe'], traits: [], fight: 0, people: 'elf', mix: { gems: 0.4, favor: 1.5, gold: 0.2 },
    text: ['The elves of {realm} have invited an envoy from {hold}. Rare courtesy, from them.', 'A song of {hold} has reached {realm}, and they wish to hear the singer.'],
    win: ['The envoy is feasted for three days and sent home with gifts.', 'The elves listen, and are moved, which they rarely admit.'], part: ['The elves were polite, which is to say cold. Still, the door is open.', 'The gifts were accepted with faint praise.'], fail: ['A misunderstanding over a tree. The envoy is sent home early.', 'Lost in the elven woods for days, the envoy never arrived.'],
    tale: 'Was guest of the elves of {realm}' },
  { id: 'kinvisit', name: 'Visit the hold of {kin}', hours: [24, 60], size: [1, 3], tier: [0, 1], d: 2, roles: ['poet', 'smith', 'artisan'], traits: ['greybeard'], fight: 0, people: 'dwarf', mix: { bars: 0.5, favor: 1.2, gold: 0.3, hero: 0.2 },
    text: ['{kin} has sent word: they would trade secrets of the forge with {hold}.', 'An old friendship between {mother} and {kin} could use renewing.'],
    win: ['The visit goes splendidly. {kin} sends wagons of iron back with the party, and a young dwarf who wants to join.', 'Songs, ale and forge-secrets, freely shared.'], part: ['{kin} were busy with troubles of their own. A short visit.', 'A friendly visit, and little more.'], fail: ['An old feud flared up at the feast. The party left in a hurry.', 'Rockfalls closed the road. They turned back.'],
    tale: 'Carried the friendship of {hold} to {kin}' },
  { id: 'rescue', name: 'Find the lost miners of {kin}', hours: [18, 40], size: [2, 3], tier: [1, 2], d: 3, roles: ['miner', 'guard', 'prospector'], traits: ['brave', 'stout', 'tireless'], fight: 1, people: 'dwarf', mix: { favor: 1.5, gold: 0.3, hero: 0.6 }, foe: 1,
    text: ['A mine of {kin} has collapsed, and miners are trapped below. {kin} begs for help.', 'Lost miners from {kin} were last seen heading toward the {layer}.'],
    win: ['They dig the miners out alive. One of them asks to stay in {hold}.', 'Every lost miner is brought home. {kin} will sing of it.'], part: ['Some were saved. Not all.', 'They found the miners, too late for most.'], fail: ['The rock would not give. They came back empty-handed and grieving.', 'The rescuers needed rescuing.'],
    tale: 'Dug the lost miners of {kin} out of the dark' },
  { id: 'hunt', name: 'Hunt {beast}', hours: [10, 24], size: [2, 3], tier: [1, 2], d: 2, roles: ['guard'], traits: ['brave', 'stout'], fight: 2, mix: { gold: 0.4, gems: 0.4, calm: 1 }, foe: 1,
    text: ['{Beast} has been taking ore carts on the lower roads. The haulers will not go out.', 'Tracks of {beast} have been seen near the {layer}. It must be hunted before it grows bolder.'],
    win: ['The beast is dead, and its hide hangs in the Great Hall.', 'A long hunt, ending in a short, bloody fight.'], part: ['It fled into the deep, wounded. It will think twice before coming back.', 'They drove it off but could not kill it.'], fail: ['The beast hunted the hunters.', 'It was bigger than the tales said.'],
    tale: 'Hunted {beast}', beasts: ['a cave troll', 'a great tunnel worm', 'a nest of deep crawlers', 'a pack of rock hounds', 'a drake that has nested in the old shafts', 'a giant cave spider', 'a blind cave bear'] },
  { id: 'raidcamp', name: 'Burn the {foe} camp', hours: [12, 30], size: [3, 4], tier: [2, 3], d: 2, roles: ['guard'], traits: ['brave', 'stout'], fight: 2, mix: { gold: 0.6, cap: 1, calm: 2 }, foe: 1,
    text: ['Captives say the {foe} have a camp in the old workings above the {layer}. Burn it, and the raids will slacken.', 'The {foe} have grown bold. {hero} wants to carry the fight to them.'],
    win: ['The camp burns. Captives are dragged home in chains, and the raids fall away.', 'They took the camp by surprise and left nothing standing.'], part: ['The camp was half empty. They burned it anyway.', 'A hard fight; the raiders scattered, but will regroup.'], fail: ['It was an ambush. They fought their way home.', 'The camp was a fortress. They were driven off.'],
    tale: 'Burned the {foe} camp' },
  { id: 'relic', name: 'Recover the {thing}', hours: [24, 60], size: [2, 3], tier: [1, 3], d: 3, roles: ['prospector', 'scribe', 'guard'], traits: ['lucky', 'keen'], fight: 1, mix: { relic: 0.7, gold: 0.3 }, foe: 1,
    text: ['A scribe has found mention of the {thing}, lost when {place} fell.', 'A dying trader whispered of the {thing}, hidden somewhere in {place}.'],
    win: ['The {thing} comes home to {hold}, and the clan comes to see it.', 'It was where the old books said it would be.'], part: ['They found where it had been, and a few lesser things.', 'They found it broken. They brought back the pieces.'], fail: ['The {thing} is lost, and perhaps it is better so.', 'Something else had claimed it first.'],
    tale: 'Recovered the {thing}', things: ['bell of the old chapel', 'crown of a forgotten king', 'hammer of the first smith', 'lantern that never goes out', 'map of the deep roads', 'horn of the last watch', 'chisel of the master mason'] },
  { id: 'trade', name: 'Open a trade road to {town}', hours: [36, 72], size: [1, 2], tier: [0, 1], d: 2, roles: ['poet', 'artisan', 'smith'], traits: [], fight: 0, people: 'human', mix: { gold: 1, favor: 1, sell: 1 },
    text: ['The markets of {town} have never seen dwarven goods. Someone should change that.', '{town} wants dwarven tools, and has the coin to pay.'],
    win: ['A new trade road is opened. The goods sell well, and keep selling.', 'They came home with a full purse and a standing order.'], part: ['The market was smaller than promised. Some sales.', 'They sold half the goods and gave the rest as gifts.'], fail: ['Robbed on the road home.', 'The town was in quarantine. A wasted trip.'],
    tale: 'Opened the road to {town}' },
  { id: 'quarry', name: 'Cut stone at {place}', hours: [12, 36], size: [2, 3], tier: [0, 1], d: 2, roles: ['mason', 'miner'], traits: ['stout', 'tireless'], fight: 0, mix: { stone: 1, gold: 0.2 },
    text: ['The finest stone on the mountain lies at {place}. A crew could cut a great deal of it.', 'Old builders spoke of the stone of {place}. It would face the hall beautifully.'],
    win: ['They come home with sledges piled high with fine stone.', 'The stone is everything the old builders promised.'], part: ['Much of the stone was cracked. Some of it is good.', 'A short season of cutting before the weather turned.'], fail: ['The quarry face fell in.', 'The sledges broke on the way home.'],
    tale: 'Cut the stone of {place}' },
  { id: 'horror', name: 'Hunt {horror}', hours: [24, 72], size: [3, 4], tier: [3, 3], d: 7, needHorror: 1, roles: ['guard'], traits: ['brave', 'greybeard'], fight: 2, mix: { banish: 1, gold: 0.2, relic: 0.3 },
    text: ['{Horror} has been tracked to its lair beneath the {layer}. A strong party might drive it off for good.', 'The old ones say {horror} sleeps by day in the deep cisterns. If ever it can be hunted, it is now.'],
    win: ['They found it in its lair, and it fled from their fire and steel.', 'The thing screamed in a voice like grinding stone, and fled deeper.'], part: ['It retreated before them, and they dared not follow.', 'They found its lair empty, but warm.'], fail: ['It was waiting for them.', 'They came back fewer, and would not speak of what they saw.'],
    tale: 'Hunted {horror} in its lair' },
  { id: 'pilgrim', name: 'Pilgrimage to the {shrine}', hours: [24, 48], size: [1, 2], tier: [0, 0], d: 2, roles: ['scribe', 'poet', 'musician'], traits: ['greybeard'], fight: 0, mix: { cheer: 1.5, xp: 1 },
    text: ['The {shrine} lies three days’ walk away. A pilgrimage would bring the hold’s ancestors near.', 'The elders say no one from {hold} has visited the {shrine}. It is time.'],
    win: ['The pilgrims come home glowing, and the hold with them.', 'They leave an offering, and come home lighter of heart.'], part: ['The pilgrims were turned back by snow, but they prayed where they stood.', 'A quiet pilgrimage.'], fail: ['The pilgrims were robbed on the road.', 'The shrine had been defiled. They came home angry.'],
    tale: 'Made the pilgrimage to the {shrine}', shrines: ['Shrine of the First Anvil', 'Hall of the Sleeping Kings', 'Well of Ancestors', 'Stone of Oaths', 'Cairn of the Deep Fathers'] },
  { id: 'gems', name: 'Seek the gem fields of {place}', hours: [18, 48], size: [2, 3], tier: [1, 2], d: 3, roles: ['prospector', 'miner'], traits: ['keen', 'lucky'], fight: 1, mix: { gems: 1, gold: 0.3 }, foe: 1,
    text: ['Prospectors speak of gem fields at {place}, where garnets lie loose on the ground.', 'A scrap of old map shows the gem fields of {place}.'],
    win: ['The gem fields are real. They come home with sacks of stones.', 'They found a seam of perfect stones.'], part: ['Most of the field had been picked clean. A few good stones.', 'They found a handful of gems before the weather turned.'], fail: ['The field was guarded by something that did not want visitors.', 'They found nothing but glass.'],
    tale: 'Brought gems home from {place}' },
  { id: 'beacon', name: 'Relight the beacon at {place}', hours: [12, 24], size: [1, 2], tier: [0, 1], d: 2, roles: ['guard', 'miner'], traits: ['tireless', 'brave'], fight: 1, mix: { calm: 1.5, cheer: 0.5, gold: 0.2 }, foe: 1,
    text: ['The old beacon at {place} warned the holds of raiders, long ago. Relit, it would again.', 'The beacon at {place} has been dark for a hundred years.'],
    win: ['The beacon burns again. Raiders think twice.', 'Its fire can be seen from every hold on the mountain.'], part: ['They lit it, but the wind keeps putting it out.', 'A small fire, for now.'], fail: ['The tower fell as they climbed it.', 'Raiders were camped in the beacon tower.'],
    tale: 'Relit the beacon at {place}' },
];
export const RIFTS = ['Ashen Rift', 'Singing Crack', 'Cold Chimney', 'Long Fault', 'Whistling Gap', 'Red Seam', 'Old Sump', 'Wet Gallery', 'Bone Crack', 'Dripping Stair'];

// dispatches from the road: a few lines per day, by phase
export const DISPATCH = {
  start: [
    '{a} and the party set out at first light, packs heavy and spirits high.',
    'The party leaves through the great gate. {a} does not look back.',
    'They march out singing. The whole hold comes to see them off.',
    '{a} checks every strap twice, and they are off.',
    'The gate closes behind them. The road to {dest} begins.',
  ],
  road: [
    'The road is long and cold. {a} sets a hard pace.',
    'They make camp in a dry cave. {b} tells stories until late.',
    '{a} finds old dwarf marks on the walls: they are on the right path.',
    'A storm pins them down for half a day.',
    'They cross a chasm on a rope bridge older than {hold}. {b} does not look down.',
    'Water runs short. {a} finds a spring by its sound.',
    'They pass the bones of an earlier party. No one speaks for an hour.',
    '{b} twists an ankle, but walks on.',
    'A good day: dry tunnels, easy going, and a hot meal.',
    'They meet a lone peddler, who sells them news and stale bread.',
    'Strange lights in the dark ahead. {a} orders the lanterns shuttered.',
    'The ale runs out. Morale suffers.',
    '{a} and {b} argue about the way. {a} is right.',
    'They sleep in shifts. Something circles the camp all night.',
  ],
  near: [
    'They can see {dest} ahead.',
    '{a} says they will reach {dest} tomorrow.',
    'The air changes. They are close to {dest}.',
    'Old carvings line the walls now. {dest} is near.',
  ],
  danger: [
    '{foe} on the road. {a} draws steel.',
    'An ambush in a narrow pass. The party holds.',
    'Something follows them. {b} keeps looking back.',
    'A rockfall nearly buries the path behind them.',
    'They hear drums in the deep.',
  ],
  home: [
    'They are on the road home.',
    'The party turns for home.',
    '{a} sends word: they are coming home.',
  ],
  // the last word from a party that will not come home
  last: [
    '{a} writes in a shaking hand: {foe} on every side. We will try for the high pass tonight.',
    'The note is short and spattered: the tunnel fell behind us. We go on, for there is no going back.',
    '{b} is hurt. {a} writes that they will rest a day in a cave they do not like.',
    'Water is rising in the lower roads. {a} means to climb, and hopes the ropes hold.',
    'Something has followed them three nights now. {a} says they will turn and face it at dawn.',
    'They have lost the road. {a} writes that the old marks lead somewhere none of them knows.',
  ],
  // the answer when a raven calling them home finds them
  recall: [
    'Your word reached us. We turn for home.',
    '{a} has your message. They are packing up and coming home.',
    'We read your word by the fire. {a} says the hold knows best. Home, then.',
    'Your raven found us in time. We are coming back.',
  ],
};
// how a raven's message opens (a party sends news home by raven)
export const RAVEN_OPEN = [
  'A raven comes to the gate tower with word from the party:',
  'A raven lands on the sill, a note tied to its leg:',
  'A tired raven comes in from the road. The note is in {a}’s hand:',
  'A raven arrives, wet and cross, with news:',
  'The rookery keeper brings a note a raven carried home:',
  'A raven drops out of the dark with a message from {a}:',
];
// what the party found when they turned back early
export const RECALLED = [
  'They came home early at your call, with little to show but their lives.',
  'They turned back as you asked. They found a little on the way, and nothing more.',
  'Home ahead of time and footsore. The road will keep its secrets for now.',
];
