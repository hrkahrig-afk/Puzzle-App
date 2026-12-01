// Deepdelve wounds and the marks they leave.
// Half of all wounds are hand-written for their cause; the other half are built from
// an attack fitting the cause, a kind of damage, a body part and a side.

// ---------- Body parts ----------
// dmg: which kinds of damage make sense for the part; bone: can crack or break
const PARTS = {
  skull:      { name: 'skull', dmg: ['crush'], bone: true },
  scalp:      { name: 'scalp', dmg: ['cut', 'burn'] },
  face:       { name: 'face', dmg: ['cut', 'burn', 'bite'] },
  eye:        { name: 'eye', sided: true, dmg: ['cut', 'pierce', 'burn'] },
  jaw:        { name: 'jaw', dmg: ['crush'], bone: true },
  ear:        { name: 'ear', sided: true, dmg: ['cut', 'bite', 'burn'] },
  neck:       { name: 'neck', dmg: ['cut', 'burn', 'bite'] },
  shoulder:   { name: 'shoulder', sided: true, dmg: ['crush', 'cut', 'pierce', 'bite'] },
  collarbone: { name: 'collarbone', sided: true, dmg: ['crush'], bone: true },
  ribs:       { name: 'ribs', sided: true, plural: true, dmg: ['crush', 'pierce', 'cut'], bone: true },
  chest:      { name: 'chest', dmg: ['cut', 'burn', 'pierce'] },
  belly:      { name: 'belly', dmg: ['cut', 'pierce', 'bite'] },
  back:       { name: 'back', dmg: ['crush', 'cut', 'burn'] },
  arm:        { name: 'upper arm', sided: true, dmg: ['crush', 'cut', 'pierce', 'bite', 'burn'], bone: true },
  forearm:    { name: 'forearm', sided: true, dmg: ['crush', 'cut', 'pierce', 'bite', 'burn'], bone: true },
  elbow:      { name: 'elbow', sided: true, dmg: ['crush'], bone: true },
  wrist:      { name: 'wrist', sided: true, dmg: ['crush', 'cut', 'bite'], bone: true },
  hand:       { name: 'hand', sided: true, dmg: ['crush', 'cut', 'pierce', 'bite', 'burn'], bone: true },
  fingers:    { name: 'fingers', sided: true, plural: true, dmg: ['crush', 'cut', 'bite', 'burn'], bone: true },
  hip:        { name: 'hip', sided: true, dmg: ['crush', 'pierce'], bone: true },
  thigh:      { name: 'thigh', sided: true, dmg: ['cut', 'pierce', 'bite', 'crush'], bone: true },
  knee:       { name: 'knee', sided: true, dmg: ['crush', 'pierce'], bone: true },
  shin:       { name: 'shin', sided: true, dmg: ['crush', 'cut', 'bite', 'burn'], bone: true },
  ankle:      { name: 'ankle', sided: true, dmg: ['crush', 'bite'], bone: true },
  foot:       { name: 'foot', sided: true, dmg: ['crush', 'pierce', 'burn'], bone: true },
  toes:       { name: 'toes', sided: true, plural: true, dmg: ['crush', 'burn'], bone: true },
};
const pick = (rand, a) => a[Math.floor(rand() * a.length)];
// "the left forearm", "two fingers of the left hand"
function partPhrase(id, side) {
  const P = PARTS[id];
  if (id === 'fingers') return `${side === 'left' ? 'two' : 'three'} fingers of the ${side} hand`;
  if (id === 'toes') return `the toes of the ${side} foot`;
  if (id === 'ribs') return `the ${side} ribs`;
  return `the ${P.sided ? side + ' ' : ''}${P.name}`;
}
// "a cracked left forearm", "two cracked fingers on the left hand"
function adjPhrase(id, side, adj) {
  const P = PARTS[id];
  if (id === 'fingers') return `two ${adj} fingers on the ${side} hand`;
  if (id === 'toes') return `${adj} toes on the ${side} foot`;
  if (id === 'ribs') return `${adj} ribs on the ${side} side`;
  const n = `${adj} ${P.sided ? side + ' ' : ''}${P.name}`;
  return (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n;
}
// ---------- What the damage looks like ----------
const HURT = {
  cut: {
    minor: [(P) => `a shallow gash across ${P}`, (P) => `a long cut along ${P}`, (P) => `a nick across ${P}`, (P) => `a ragged scratch down ${P}`],
    grave: [(P) => `a gash to the bone across ${P}`, (P) => `a deep slash through ${P}`, (P) => `${P} laid open`],
  },
  crush: {
    minor: [(P, A) => A('bruised'), (P, A, bone) => (bone ? A('cracked') : A('battered')), (P, A) => A('jarred')],
    grave: [(P, A, bone) => (bone ? A('shattered') : A('crushed')), (P, A) => A('crushed'), (P, A, bone) => (bone ? `${P} broken in two places` : A('mangled'))],
  },
  burn: {
    minor: [(P) => `blistered skin on ${P}`, (P, A) => A('scorched'), (P) => `a red-raw burn on ${P}`],
    grave: [(P) => `a deep burn across ${P}`, (P) => `${P} seared to the bone`, (P, A) => A('charred')],
  },
  pierce: {
    minor: [(P) => `a puncture in ${P}`, (P) => `a shallow stab to ${P}`],
    grave: [(P) => `a wound clean through ${P}`, (P) => `a deep stab into ${P}`],
  },
  bite: {
    minor: [(P) => `a bite on ${P}`, (P) => `a deep bite in ${P}`],
    grave: [(P) => `a tearing bite that opened ${P}`, (P) => `${P} torn open`],
  },
};

// ---------- Causes: their attacks (for built wounds) and hand-written wounds ----------
// hand-written entries: [dmg, part, text]; text is a noun phrase ("a goblin blade...")
const H = (dmg, part, text) => ({ dmg, part, text });
export const CAUSES = {
  // --- raiders ---
  goblin: {
    attacks: [['cut', 'a jagged goblin blade'], ['cut', 'a rusty goblin knife'], ['pierce', 'a goblin arrow'], ['pierce', 'a crude goblin spear'], ['crush', 'a goblin cudgel']],
    minor: [H('cut', 'forearm', 'a goblin blade that nicked the forearm'), H('pierce', 'shoulder', 'a goblin arrow lodged in the shoulder'), H('crush', 'jaw', 'a cudgel to the jaw from a shrieking goblin'), H('bite', 'hand', 'a goblin’s teeth sunk into the hand'), H('cut', 'scalp', 'a goblin hatchet that grazed the scalp')],
    grave: [H('pierce', 'belly', 'a goblin spear driven deep into the belly'), H('cut', 'thigh', 'a goblin war-cleaver buried in the thigh'), H('pierce', 'eye', 'a goblin arrow that struck the eye'), H('crush', 'knee', 'a knee smashed by three goblins with clubs')],
  },
  kobold: {
    attacks: [['pierce', 'a kobold spike-trap'], ['pierce', 'a poisoned kobold dart'], ['cut', 'a kobold’s hooked knife'], ['burn', 'a kobold firepot']],
    minor: [H('pierce', 'foot', 'a hidden kobold spike through the boot'), H('burn', 'hand', 'a kobold firepot that burst against the hand'), H('pierce', 'arm', 'a poisoned dart in the arm that left it numb for days'), H('cut', 'ankle', 'a kobold snare that bit into the ankle')],
    grave: [H('crush', 'shin', 'a kobold deadfall that snapped the shin'), H('burn', 'face', 'a kobold firepot that burst full in the face'), H('pierce', 'hip', 'a kobold pit lined with spikes')],
  },
  spider: {
    attacks: [['bite', 'a cave spider’s fangs'], ['bite', 'venomous mandibles'], ['cut', 'a spider’s barbed leg']],
    minor: [H('bite', 'forearm', 'a cave spider’s bite that swelled the arm black'), H('bite', 'neck', 'a spider bite on the neck that burned for days'), H('cut', 'shin', 'a barbed spider leg that raked the shin'), H('bite', 'hand', 'a bite between the knuckles from a fist-sized spider')],
    grave: [H('bite', 'thigh', 'venom from a great cave spider deep in the thigh'), H('bite', 'shoulder', 'a spider’s fangs sunk to the bone of the shoulder'), H('bite', 'neck', 'a bite on the neck that stopped the breath for a while')],
  },
  beast: {
    attacks: [['bite', 'a wolf’s jaws'], ['cut', 'a bear’s claws'], ['bite', 'a rock hound’s teeth'], ['cut', 'the talons of a great bat'], ['crush', 'a charging beast']],
    minor: [H('bite', 'forearm', 'a wolf bite on the forearm'), H('cut', 'back', 'claw marks across the back'), H('bite', 'calf', 'a hound’s teeth in the calf'), H('crush', 'ribs', 'ribs bruised by a charging beast')],
    grave: [H('cut', 'chest', 'a bear’s claws raked across the chest'), H('bite', 'throat', 'a beast’s jaws closed on the throat'), H('crush', 'leg', 'a leg crushed under a falling beast')],
  },
  troll: {
    attacks: [['crush', 'a cave troll’s club'], ['crush', 'a troll’s fist'], ['crush', 'a hurled boulder'], ['bite', 'a troll’s teeth']],
    minor: [H('crush', 'ribs', 'a troll’s backhand that cracked the ribs'), H('crush', 'shoulder', 'a glancing blow from a troll’s club'), H('crush', 'hand', 'a hand caught beneath a troll’s foot'), H('bite', 'arm', 'a troll’s bite that tore the sleeve and the arm under it')],
    grave: [H('crush', 'skull', 'a troll’s club to the skull'), H('crush', 'back', 'a back broken across a troll’s knee'), H('crush', 'hip', 'a hurled boulder that shattered the hip'), H('crush', 'collarbone', 'a troll’s fist that drove the collarbone in')],
  },
  crawler: {
    attacks: [['bite', 'a deep crawler’s mandibles'], ['cut', 'a crawler’s scything legs'], ['pierce', 'a crawler’s stinger']],
    minor: [H('cut', 'shin', 'a crawler’s scything leg across the shins'), H('pierce', 'thigh', 'a crawler’s stinger that numbed the leg'), H('bite', 'forearm', 'mandibles that pinched through the vambrace')],
    grave: [H('pierce', 'belly', 'a crawler’s stinger driven through the belly'), H('bite', 'shoulder', 'a crawler’s mandibles closed on the shoulder'), H('cut', 'back', 'a back raked open by a crawler’s legs')],
  },
  worm: {
    attacks: [['bite', 'a tunnel worm’s ringed maw'], ['crush', 'a tunnel worm’s coils'], ['burn', 'a worm’s acid spittle']],
    minor: [H('burn', 'hand', 'acid spittle that ate through a glove'), H('crush', 'ribs', 'a worm’s coils that squeezed the breath out'), H('bite', 'ankle', 'a small worm that latched onto the ankle')],
    grave: [H('crush', 'ribs', 'ribs crushed in a tunnel worm’s coils'), H('bite', 'thigh', 'a leg half-swallowed by a tunnel worm'), H('burn', 'face', 'worm acid across the face')],
  },
  drake: {
    attacks: [['burn', 'a magma drake’s breath'], ['burn', 'spattered magma'], ['bite', 'a drake’s jaws'], ['cut', 'drake claws']],
    minor: [H('burn', 'forearm', 'a lick of drake-fire along the forearm'), H('burn', 'scalp', 'a singed scalp and a beard half burned away'), H('cut', 'chest', 'drake claws that scored the breastplate and the chest beneath')],
    grave: [H('burn', 'chest', 'a magma drake’s breath full on the chest'), H('bite', 'arm', 'an arm caught in a drake’s jaws'), H('burn', 'back', 'a back burned black by spattered magma')],
  },
  wraith: {
    attacks: [['burn', 'an ember wraith’s touch'], ['burn', 'wraith-fire'], ['cut', 'a blade of living flame']],
    minor: [H('burn', 'hand', 'a handprint burned into the skin by an ember wraith'), H('burn', 'face', 'cinders blown into the face by a passing wraith'), H('burn', 'shoulder', 'wraith-fire that clung to the shoulder')],
    grave: [H('burn', 'chest', 'an ember wraith’s embrace'), H('burn', 'eye', 'wraith-fire that took the sight from one eye'), H('burn', 'forearm', 'an arm wreathed in wraith-fire')],
  },
  ghoul: {
    attacks: [['bite', 'an ash ghoul’s teeth'], ['cut', 'ash ghoul claws']],
    minor: [H('cut', 'face', 'ghoul claws that raked the cheek'), H('bite', 'hand', 'a ghoul’s bite that festered for days'), H('cut', 'forearm', 'grey claws across the forearm')],
    grave: [H('bite', 'neck', 'an ash ghoul’s teeth at the throat'), H('cut', 'belly', 'a belly torn by ghoul claws'), H('bite', 'shoulder', 'a ghoul that fed on the shoulder before it was pulled off')],
  },
  wight: {
    attacks: [['crush', 'a stone wight’s fist'], ['cut', 'a stone wight’s chipped blade']],
    minor: [H('crush', 'forearm', 'a forearm caught by a stone wight’s grip'), H('cut', 'shoulder', 'a chipped stone blade across the shoulder'), H('crush', 'ribs', 'a stone fist that cracked the ribs')],
    grave: [H('crush', 'skull', 'a stone wight’s fist to the head'), H('crush', 'knee', 'a knee ground under a stone wight’s heel'), H('cut', 'thigh', 'an ancient stone blade through the thigh')],
  },
  drowned: {
    attacks: [['crush', 'the drowned dead’s cold grip'], ['bite', 'drowned teeth'], ['pierce', 'a barnacled spear']],
    minor: [H('crush', 'wrist', 'a cold grip that left bruises like seaweed on the wrist'), H('pierce', 'thigh', 'a barnacled spear that scraped the thigh'), H('bite', 'hand', 'drowned teeth in the hand, the wound wet for weeks')],
    grave: [H('crush', 'neck', 'cold hands at the throat'), H('pierce', 'chest', 'a barnacled spear through the chest'), H('crush', 'ribs', 'ribs broken in the grip of the drowned')],
  },
  stalker: {
    attacks: [['cut', 'crystal talons'], ['cut', 'shards flung by a crystal stalker'], ['pierce', 'a crystal stalker’s spines']],
    minor: [H('cut', 'face', 'crystal shards that left the face glittering with cuts'), H('pierce', 'forearm', 'a crystal spine in the forearm'), H('cut', 'hand', 'a hand sliced on a stalker’s glassy hide')],
    grave: [H('cut', 'eye', 'a crystal shard in the eye'), H('pierce', 'belly', 'a stalker’s spines through the belly'), H('cut', 'neck', 'crystal talons across the throat')],
  },
  hollow: {
    attacks: [['cut', 'hands that were not quite hands'], ['crush', 'a pressure from nowhere']],
    minor: [H('crush', 'skull', 'a pressure behind the eyes that would not lift'), H('cut', 'forearm', 'thin cuts that appeared on the forearm with nothing near')],
    grave: [H('crush', 'ribs', 'a weight that settled on the chest and pressed'), H('cut', 'back', 'cuts across the back in a script no one could read')],
  },
  nameless: {
    attacks: [['burn', 'a cold that burned'], ['crush', 'the dark itself']],
    minor: [H('burn', 'hand', 'a frostburn shaped like a hand'), H('crush', 'shoulder', 'a shoulder wrenched by something unseen')],
    grave: [H('burn', 'chest', 'a cold that spread from the heart outward'), H('crush', 'skull', 'something that leaned on the mind until the skull gave')],
  },
  wyrm: {
    attacks: [['bite', 'an elder wyrm’s jaws'], ['burn', 'wyrmfire'], ['crush', 'a wyrm’s tail']],
    minor: [H('burn', 'shoulder', 'wyrmfire that splashed the shoulder'), H('crush', 'ribs', 'the edge of a wyrm’s tail across the ribs')],
    grave: [H('bite', 'thigh', 'an elder wyrm’s jaws closed on the leg'), H('burn', 'chest', 'a breath of wyrmfire'), H('crush', 'back', 'a wyrm’s tail that broke the back')],
  },
  // --- work and life in the hold ---
  cavein: {
    tail: '',
    attacks: [['crush', 'a fall of loose rock'], ['cut', 'a glancing pick'], ['crush', 'a slipping ore cart'], ['pierce', 'a snapped pick-head']],
    minor: [H('crush', 'hand', 'a hand caught between rock and pick-haft'), H('crush', 'foot', 'a foot under a runaway ore cart'), H('cut', 'scalp', 'a falling shard that split the scalp'), H('crush', 'shoulder', 'a shoulder wrenched swinging at stubborn rock'), H('crush', 'ribs', 'ribs bruised by a fall down a shaft ladder')],
    grave: [H('crush', 'thigh', 'legs pinned beneath fallen rock'), H('crush', 'back', 'a back broken under a slab of rock'), H('crush', 'hand', 'a hand crushed flat by a falling stone'), H('pierce', 'eye', 'a flying chip of rock in the eye')],
  },
  block: {
    attacks: [['crush', 'a falling block'], ['cut', 'a slipped chisel'], ['crush', 'a toppling column-drum']],
    minor: [H('crush', 'toes', 'a block dropped on the toes'), H('cut', 'hand', 'a chisel that slipped into the palm'), H('crush', 'back', 'a back wrenched lifting a lintel')],
    grave: [H('crush', 'hip', 'a toppling column-drum across the hips'), H('crush', 'fingers', 'fingers caught between two great blocks'), H('crush', 'shin', 'a shin broken under a falling block')],
  },
  forge: {
    attacks: [['burn', 'a splash of molten iron'], ['burn', 'a forge-flare'], ['crush', 'a dropped ingot'], ['cut', 'a quenching blade']],
    minor: [H('burn', 'forearm', 'a forearm splashed by molten copper'), H('burn', 'face', 'a forge-flare that singed off the eyebrows'), H('crush', 'foot', 'an ingot dropped on the foot'), H('burn', 'hand', 'a hand burned on a careless pair of tongs')],
    grave: [H('burn', 'chest', 'molten iron across the chest'), H('burn', 'eye', 'a spark that burned into the eye'), H('burn', 'hand', 'a hand thrust into the coals to save a falling crucible')],
  },
  farm: {
    attacks: [['pierce', 'an angry goat’s horns'], ['crush', 'a goat’s kick'], ['cut', 'a sickle'], ['crush', 'a runaway plough']],
    minor: [H('pierce', 'thigh', 'a goat’s horns in the backside, much to the clan’s delight'), H('bite', 'face', 'a face swollen with bee stings'), H('cut', 'hand', 'a sickle that slipped while reaping barley'), H('crush', 'knee', 'a goat’s kick to the knee')],
    grave: [H('pierce', 'belly', 'a goring by a maddened billy-goat'), H('cut', 'forearm', 'a sickle that opened the forearm to the bone')],
  },
  brew: {
    attacks: [['crush', 'a rolling barrel'], ['crush', 'a bursting cask hoop'], ['burn', 'a scalding mash-tun']],
    minor: [H('burn', 'forearm', 'an arm scalded in the mash-tun'), H('crush', 'foot', 'a foot under a rolling barrel'), H('cut', 'face', 'a cask hoop that sprang loose across the face')],
    grave: [H('crush', 'ribs', 'ribs crushed by a falling tun'), H('burn', 'back', 'a scalding flood from a burst brewing vat')],
  },
  training: {
    attacks: [['cut', 'a sparring blade'], ['crush', 'a training maul'], ['crush', 'a shield-rim']],
    minor: [H('crush', 'jaw', 'a shield-rim to the jaw in the practice yard'), H('cut', 'forearm', 'a sparring blade that was not as blunt as promised'), H('crush', 'ribs', 'a training maul to the ribs')],
    grave: [H('crush', 'skull', 'a practice bout that went too far'), H('crush', 'knee', 'a knee that gave way under a shield-wall drill')],
  },
  craft: {
    attacks: [['cut', 'a slipped graver'], ['burn', 'a jeweller’s torch'], ['crush', 'a press-screw']],
    minor: [H('cut', 'fingers', 'a slipped graver across the fingers'), H('burn', 'hand', 'a jeweller’s torch that caught the hand'), H('pierce', 'eye', 'a gem chip that flew into the eye')],
    grave: [H('crush', 'hand', 'a hand caught in a coining press'), H('burn', 'face', 'an enamel kiln that flashed in the face')],
  },
  prisoner: {
    attacks: [['cut', 'a prisoner’s hidden shiv'], ['bite', 'a prisoner’s teeth'], ['crush', 'a cell door']],
    minor: [H('bite', 'hand', 'a captive’s teeth in the hand at feeding time'), H('cut', 'forearm', 'a sharpened spoon across the forearm'), H('crush', 'fingers', 'fingers caught in a slammed cell door')],
    grave: [H('cut', 'neck', 'a hidden shiv at the throat'), H('pierce', 'belly', 'a shiv in the belly from a captive feigning sleep')],
  },
  fall: {
    attacks: [['crush', 'a fall down the hall stairs'], ['crush', 'a slip on wet stone']],
    minor: [H('crush', 'wrist', 'a wrist sprained in a fall on the stairs'), H('crush', 'ankle', 'a twisted ankle on a loose step')],
    grave: [H('crush', 'skull', 'a long fall down an open shaft'), H('crush', 'hip', 'a hip broken on the stairs to the Great Hall')],
  },
  brawl: {
    tail: 'in a tavern brawl',
    attacks: [['crush', 'a thrown tankard'], ['crush', 'a swung bench'], ['crush', 'a fist'], ['cut', 'a broken mug'], ['bite', 'an opponent’s teeth']],
    minor: [H('crush', 'face', 'a broken nose in a brawl over a game of knucklebones'), H('crush', 'jaw', 'a loose tooth and a swollen jaw'), H('cut', 'scalp', 'a mug broken over the head'), H('crush', 'hand', 'split knuckles from punching a dwarf with a very hard head'), H('crush', 'ribs', 'a bench to the ribs during a song that got out of hand')],
    grave: [H('crush', 'skull', 'a cask hurled across the tavern'), H('cut', 'belly', 'a broken bottle in a brawl that turned ugly'), H('crush', 'back', 'a fall from the tavern gallery')],
  },
  breakout: {
    tail: 'in a prison break',
    attacks: [['cut', 'a stolen knife'], ['crush', 'a torn-off cell bar'], ['bite', 'a desperate captive’s teeth']],
    minor: [H('crush', 'face', 'a cell bar swung into the face'), H('cut', 'forearm', 'a stolen knife across the forearm'), H('bite', 'hand', 'a captive’s teeth in the hand')],
    grave: [H('cut', 'neck', 'a stolen knife at the throat'), H('crush', 'skull', 'a torn-off cell bar to the head')],
  },
  collapse: {
    tail: 'in a collapse',
    attacks: [['crush', 'tons of falling rock'], ['crush', 'a collapsing beam'], ['crush', 'a wall of loose scree']],
    minor: [H('crush', 'shoulder', 'a shoulder struck by a falling beam'), H('crush', 'foot', 'a foot pinned until the others dug it free'), H('cut', 'scalp', 'a head cut open by falling stone')],
    grave: [H('crush', 'thigh', 'legs crushed under the collapse'), H('crush', 'ribs', 'a chest crushed by the falling roof'), H('crush', 'back', 'a back broken beneath a fallen beam')],
  },
  fever: {
    tail: '',
    attacks: [],
    minor: [H('ill', 'lungs', 'a hacking fever that left them weak'), H('ill', 'lungs', 'a cough that rattled in the chest for a week'), H('ill', 'lungs', 'chills, sweats and a week of bad dreams'), H('ill', 'lungs', 'a fever that turned the skin yellow for a time')],
    grave: [H('ill', 'lungs', 'a burning fever that would not break'), H('ill', 'lungs', 'a black cough that filled the lungs'), H('ill', 'lungs', 'a fever that took the voice and nearly the life')],
  },
  horror: {
    tail: '',
    attacks: [],
    minor: [H('crush', 'skull', 'a touch that left the mind ringing'), H('burn', 'hand', 'a cold that blackened the fingertips'), H('cut', 'forearm', 'marks on the arm like writing, slowly fading')],
    grave: [H('crush', 'ribs', 'something that pressed the breath from the chest'), H('cut', 'face', 'a face marked in a pattern no one could look at long'), H('burn', 'chest', 'a cold that settled in the heart')],
  },
};
// which cause a raider family maps to
const FOE_FAMILY = [[/goblin/i, 'goblin'], [/kobold/i, 'kobold'], [/spider/i, 'spider'], [/troll/i, 'troll'], [/crawler/i, 'crawler'], [/worm/i, 'worm'], [/drake/i, 'drake'], [/wraith/i, 'wraith'], [/ghoul/i, 'ghoul'], [/wight/i, 'wight'], [/drowned/i, 'drowned'], [/stalker/i, 'stalker'], [/hollow/i, 'hollow'], [/nameless/i, 'nameless'], [/wyrm/i, 'wyrm']];
export const foeFamily = (foe) => { for (const [re, k] of FOE_FAMILY) if (re.test(foe || '')) return k; return 'goblin'; };
// the cause behind a hero's everyday work
export const WORK_CAUSE = { miner: 'cavein', prospector: 'cavein', mason: 'block', smith: 'forge', farmer: 'farm', brewer: 'brew', guard: 'training', artisan: 'craft', jailer: 'prisoner' };
// guess the cause key from an old free-text cause (for wounds recorded before this existed)
export function causeKeyFromText(text, role) {
  const t = (text || '').toLowerCase();
  if (/fighting off|raid by/.test(t)) return foeFamily(t);
  if (/brawl/.test(t)) return 'brawl';
  if (/prison break/.test(t)) return 'breakout';
  if (/collapse/.test(t)) return 'collapse';
  if (/fever/.test(t)) return 'fever';
  if (/cave-in/.test(t)) return 'cavein';
  if (/block/.test(t)) return 'block';
  if (/forge/.test(t)) return 'forge';
  if (/goat/.test(t)) return 'farm';
  if (/cask/.test(t)) return 'brew';
  if (/training/.test(t)) return 'training';
  if (/blade/.test(t)) return 'prisoner';
  return WORK_CAUSE[role] || 'fall';
}

// ---------- Making a wound ----------
// returns { text, dmg, part, side, key, grave, built }
export function makeWound(key, grave, rand = Math.random) {
  const C = CAUSES[key] || CAUSES.fall;
  const sev = grave ? 'grave' : 'minor';
  const side = rand() < 0.5 ? 'left' : 'right';
  const canBuild = C.attacks.length > 0;
  if (!canBuild || rand() < 0.5) {
    const w = pick(rand, C[sev]);
    return { text: w.text, dmg: w.dmg, part: w.part, side, key, grave: !!grave, built: false };
  }
  const [dmg, attack] = pick(rand, C.attacks);
  const parts = Object.keys(PARTS).filter((p) => PARTS[p].dmg.includes(dmg));
  const part = pick(rand, parts);
  const P = partPhrase(part, side);
  const A = (adj) => adjPhrase(part, side, adj);
  const f = pick(rand, HURT[dmg][sev]);
  return { text: `${f(P, A, !!PARTS[part].bone)} from ${attack}`, dmg, part, side, key, grave: !!grave, built: true };
}
export const causeTail = (key) => (CAUSES[key] && CAUSES[key].tail != null ? CAUSES[key].tail : null);

// ---------- Marks: what a healed wound can leave behind ----------
// eff: work (work speed), workRisk (everyday accidents), brawl (hurt in brawls), heal (healing time),
// death (death from grave wounds), repel (vs horrors), renown, xp, def (whole hold's defense), cheer (whole hold's spirits), fever (catching fever)
// bad marks list the roles they don't hinder, and a remedy: { craft } bought on the hero's sheet, or { passive } that works on its own
const has = (w, ...parts) => parts.includes(w.part);
export const MARKS = [
  // --- good ---
  { id: 'battle_scar', good: true, name: 'Battle scar', when: (w) => FOE_SET.has(w.key) && ['cut', 'pierce', 'bite'].includes(w.dmg), eff: { def: 0.015 },
    texts: ['A battle scar the guards look to when the drums sound', 'Wears a raider’s mark proudly, and the clan fights harder beside them', 'The scar from that raid is shown to every new recruit'], fx: 'The hold’s defense +1.5%' },
  { id: 'grit', good: true, name: 'Survivor’s grit', when: (w) => w.grave, eff: { heal: -0.15 },
    texts: ['Survived what should have killed them, and heals like it', 'Came back from the brink once; the body remembers how', 'Mends faster than any dwarf has a right to'], fx: 'Heals 15% faster' },
  { id: 'cave_wise', good: true, name: 'Cave-wise', when: (w) => ['cavein', 'collapse', 'block'].includes(w.key), eff: { workRisk: -0.1 },
    texts: ['Listens to the rock now, and hears it before it falls', 'Taps every ceiling twice since the day it came down', 'Knows bad rock by the smell'], fx: '10% fewer work accidents' },
  { id: 'brawler', good: true, name: 'Brawler’s knuckles', when: (w) => w.key === 'brawl', eff: { brawl: -0.3 },
    texts: ['Knuckles like walnuts, and everyone in the tavern knows it', 'Nobody picks a fight with them twice', 'Learned to duck the hard way'], fx: 'Rarely hurt in brawls' },
  { id: 'fearsome', good: true, name: 'Fearsome visage', when: (w) => has(w, 'face', 'jaw', 'scalp', 'eye') && ['cut', 'burn', 'bite'].includes(w.dmg), eff: { renown: 6, def: 0.005 },
    texts: ['A face that makes goblins think twice', 'The scar across the face has its own songs', 'Children dare each other to look at it; raiders don’t'], fx: 'More renown; hold defense +0.5%' },
  { id: 'horror_touched', good: true, name: 'Horror-touched', when: (w) => w.key === 'horror', eff: { repel: 0.06 },
    texts: ['Has looked into the deep and not blinked', 'Knows the shape of the things below and does not fear it', 'The horrors remember them, and hesitate'], fx: '+6% to drive off horrors' },
  { id: 'fire_hardened', good: true, name: 'Fire-hardened', when: (w) => w.dmg === 'burn', eff: { workRisk: -0.08 },
    texts: ['Skin like old leather, and no fear of the forge', 'The burns healed hard and so did they', 'Handles hot iron with a shrug'], fx: '8% fewer work accidents' },
  { id: 'tale', good: true, name: 'A tale to tell', when: (w) => w.grave, eff: { cheer: 0.005 },
    texts: ['Tells the story of that wound in the tavern, a little bigger every time', 'Their near-death is the clan’s favorite story', 'Shows the scar for a mug of ale, and everyone laughs'], fx: 'The hold’s spirits +0.5%' },
  { id: 'venom_proof', good: true, name: 'Venom-proof', when: (w) => w.dmg === 'bite' || w.dmg === 'ill', eff: { fever: -0.3 },
    texts: ['Lived through the poison; now nothing seems to take', 'Shrugs off fevers that flatten others', 'The venom made them hard to sicken'], fx: 'Rarely catches fever' },
  { id: 'unbowed', good: true, name: 'Unbowed', when: (w) => w.grave, eff: { work: 0.03 },
    texts: ['Works twice as hard since, as if to spite the wound', 'Will not be seen to slow down, ever', 'Back at the work before the bandages came off'], fx: 'Works 3% harder' },
  { id: 'lucky', good: true, name: 'Lucky', when: (w) => w.grave, eff: { death: -0.1 },
    texts: ['Should be dead twice over; the clan calls them lucky', 'Carries the stone that was meant to kill them, for luck', 'The Deep seems to have no appetite for this one'], fx: 'Grave wounds 10% less likely to kill' },
  { id: 'hard_hands', good: true, name: 'Hardened hands', when: (w) => has(w, 'hand', 'fingers', 'forearm') && !w.grave, eff: { work: 0.02 },
    texts: ['Hands like stone now, calloused over every scar', 'Scarred hands that never tire', 'The old cuts made the grip stronger'], fx: 'Works 2% harder' },
  { id: 'veteran', good: true, name: 'Respected veteran', when: (w, d) => ((d.deeds || {}).wounds || 0) >= 3, eff: { xp: 0.05 },
    texts: ['Has bled for the hold more than most; the young listen', 'Every scar a lesson, and they teach them all', 'The scars earned them a seat by the hearth'], fx: 'Learns 5% faster' },
  // --- bad (each has a way to soften or remove it) ---
  { id: 'fingers', good: false, name: 'Missing fingers', when: (w) => w.grave && has(w, 'hand', 'fingers') && ['crush', 'cut', 'bite', 'burn'].includes(w.dmg), eff: { work: -0.05 }, free: ['guard', 'jailer', 'poet'],
    texts: ['Lost two fingers, and fumbles fine work', 'Three fingers on one hand now', 'Short a finger or two, and the grip suffers'], remedy: { craft: 'Iron finger-caps', gold: 120, bars: [1, 15] }, fx: 'Works 5% slower (not as guard, jailer or poet)' },
  { id: 'limp', good: false, name: 'Permanent limp', when: (w) => w.grave && has(w, 'knee', 'thigh', 'shin', 'ankle', 'foot', 'hip', 'toes'), eff: { work: -0.05 }, free: ['scribe', 'artisan', 'jailer', 'poet', 'smith'],
    texts: ['Walks with a limp since the wound', 'Favours one leg and leans on an iron-shod cane', 'The leg never set right'], remedy: { craft: 'Steel leg brace', gold: 150, bars: [1, 20] }, fx: 'Works 5% slower (not in a seated trade)' },
  { id: 'eye', good: false, name: 'Lost an eye', when: (w) => w.grave && has(w, 'eye', 'face'), eff: { work: -0.05 }, only: ['guard', 'prospector', 'artisan'],
    texts: ['Lost an eye and judges distance poorly', 'One eye now, and squints with the other', 'An empty socket, and a blind side raiders could use'], remedy: { craft: 'Elven glass eye', gold: 200, gems: 10, favor: 'elf' }, fx: 'Works 5% slower as guard, prospector or artisan' },
  { id: 'lungs', good: false, name: 'Bad lungs', when: (w) => w.dmg === 'ill' || (w.key === 'forge' && w.grave) || (w.dmg === 'burn' && has(w, 'chest')), eff: { work: -0.04 }, only: ['miner', 'smith', 'mason', 'prospector'],
    texts: ['Coughs in the dust and the forge smoke', 'Wheezes on every ladder', 'The lungs never fully cleared'], remedy: { passive: 'infirmary', text: 'An Infirmary of level 5 or more keeps them breathing easy' }, fx: 'Works 4% slower in the mines and forge' },
  { id: 'nightmares', good: false, name: 'Nightmares', when: (w) => w.key === 'horror' || (w.grave && ['collapse', 'cavein'].includes(w.key)), eff: { cheer: -0.01 },
    texts: ['Wakes the hall screaming most nights', 'Will not sleep without a lamp lit', 'Dreams of the dark closing in'], remedy: { passive: 'tavern', text: 'A Tavern of level 4 or more with a musician or poet calms them; nightmares of a horror end if it is banished' }, fx: 'The hold’s spirits −1%' },
  { id: 'back', good: false, name: 'Bad back', when: (w) => has(w, 'back', 'hip') && w.dmg === 'crush', eff: { work: -0.04 }, only: ['miner', 'mason', 'farmer', 'prospector'],
    texts: ['Can’t bend like they used to', 'The back seizes on cold mornings', 'Groans with every heavy lift'], remedy: { craft: 'Leather back brace', gold: 90, bars: [0, 20] }, fx: 'Works 4% slower at heavy work' },
  { id: 'ears', good: false, name: 'Ringing ears', when: (w) => has(w, 'skull', 'ear', 'jaw') && ['crush', 'burn', 'cut'].includes(w.dmg), eff: { work: -0.03 }, only: ['guard', 'musician', 'jailer'],
    texts: ['Hears a ringing that never stops', 'Half deaf in one ear since', 'Misses the horn call more than once'], remedy: { craft: 'Silver ear-trumpet', gold: 100, bars: [2, 10] }, fx: 'Works 3% slower as guard, musician or jailer' },
  { id: 'shaky', good: false, name: 'Shaky hands', when: (w) => (w.dmg === 'burn' && has(w, 'hand', 'forearm', 'fingers')) || w.dmg === 'ill', eff: { work: -0.04 }, only: ['artisan', 'smith', 'scribe'],
    texts: ['Hands that tremble at fine work', 'Can’t hold a graver steady any more', 'A tremor that came and never left'], remedy: { passive: 'ale', text: 'Steady with a mug in them: a Brewery of level 3 or more settles it' }, fx: 'Works 4% slower at fine work' },
  { id: 'grip', good: false, name: 'Weak grip', when: (w) => has(w, 'wrist', 'forearm') && ['cut', 'crush', 'bite'].includes(w.dmg), eff: { work: -0.04 }, only: ['miner', 'mason', 'guard'],
    texts: ['The wrist never got its strength back', 'Drops the pick more than they’d like to admit', 'A weak grip on the haft since'], remedy: { craft: 'Leather wrist-wraps', gold: 60, bars: [0, 10] }, fx: 'Works 4% slower as miner, mason or guard' },
  { id: 'dark', good: false, name: 'Fear of the dark', when: (w) => w.grave && ['cavein', 'collapse'].includes(w.key), eff: { work: -0.05 }, only: ['miner', 'prospector', 'mason'],
    texts: ['Freezes when the lamps gutter', 'Will not go into a fresh tunnel first', 'The dark presses on them since they were buried'], remedy: { craft: 'Ever-burning lantern', gold: 150, gems: 8 }, fx: 'Works 5% slower underground' },
  { id: 'old_burns', good: false, name: 'Aching burns', when: (w) => w.dmg === 'burn' && w.grave, eff: { work: -0.03 },
    texts: ['Old burns that tighten and ache', 'The burn scars crack in the cold', 'The skin pulls tight across the old burn'], remedy: { passive: 'honey', text: 'Honey salve soothes them: plant beehives on a farm plot' }, fx: 'Works 3% slower' },
  { id: 'temper', good: false, name: 'Short temper', when: (w) => w.key === 'brawl' || FOE_SET.has(w.key), eff: { brawl: 0.3 },
    texts: ['Starts fights over nothing since', 'Spoiling for a brawl every night', 'Quick to anger, quicker to swing'], remedy: { passive: 'tavern', text: 'A Tavern of level 4 or more with a musician or poet keeps the peace' }, fx: 'Caught up in more brawls' },
  { id: 'arm', good: false, name: 'Lame arm', when: (w) => w.grave && has(w, 'shoulder', 'collarbone', 'arm', 'elbow') && ['crush', 'bite', 'pierce'].includes(w.dmg), eff: { work: -0.05 }, only: ['miner', 'mason', 'smith', 'guard'],
    texts: ['Can’t raise the arm above the shoulder', 'The arm hangs weak since', 'Swings left-handed now, and badly'], remedy: { craft: 'Iron arm-brace', gold: 140, bars: [1, 15] }, fx: 'Works 5% slower at heavy work' },
  { id: 'bones', good: false, name: 'Aching bones', when: (w) => w.grave && w.dmg === 'crush', eff: { heal: 0.15 },
    texts: ['Old breaks that ache and heal slowly', 'Bones that never knit quite right', 'Feels every change of weather'], remedy: { passive: 'infirmary3', text: 'An Infirmary of level 3 or more eases them' }, fx: 'Heals 15% slower' },
  { id: 'gaunt', good: false, name: 'Gaunt', when: (w) => w.dmg === 'ill', eff: { work: -0.03 },
    texts: ['Never put the weight back on after the fever', 'Thin as a pick-haft since', 'Hollow-cheeked and tired'], remedy: { passive: 'food', text: 'Plenty to eat builds them back up: Farms of level 6 or more' }, fx: 'Works 3% slower' },
];
export const MARK = Object.fromEntries(MARKS.map((m) => [m.id, m]));
const FOE_SET = new Set(FOE_FAMILY.map(([, k]) => k));
export const isFoeKey = (k) => FOE_SET.has(k);
export const MAX_MARKS = 3;
export const MARK_CHANCE = { minor: 0.15, grave: 0.6 };
// roll whether a healed wound leaves a mark; returns the new mark or null
export function rollMark(d, w, rand = Math.random, t = Date.now()) {
  d.marks = d.marks || [];
  if (d.marks.length >= MAX_MARKS || rand() >= (w.grave ? MARK_CHANCE.grave : MARK_CHANCE.minor)) return null;
  const owned = new Set(d.marks.map((x) => x.id));
  const pool = MARKS.filter((m) => !owned.has(m.id) && m.when(w, d));
  if (!pool.length) return null;
  // a little more likely to be good than bad
  const good = pool.filter((m) => m.good), bad = pool.filter((m) => !m.good);
  const fromGood = good.length && (!bad.length || rand() < 0.55);
  const m = pick(rand, fromGood ? good : bad);
  const mk = { id: m.id, text: pick(rand, m.texts), from: w.text, key: w.key, at: t, fixed: false };
  d.marks.push(mk);
  return mk;
}
