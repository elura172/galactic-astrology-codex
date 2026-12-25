// Canonical Deep Synthesis Engine for the Galactic Astrology Codex
// Produces the 4-Pillar Crystalline Blueprint:
// 1. 🏛️ The Populated Planetary Courts (Courtiers + Orbs + Bold Archetypal Focus + Unified Court Synthesis)
// 2. 🕸️ The Ecliptic Lattice (Ultra-tight ≤0.05° / ≤0.25° structural ironwork across Vows 108°, Mirrors 180°, Steps 36°, Spirals 144°, Gifts 72°)
// 3. 🪐 Tightest & Working Asteroid-Planet Conjunctions (Mythological/Historical Backstory + Psychological Fusion + Behavioral Gift & Challenge)
// 4. ✦ Star Lineage Braid, Dream Trace & Consecrated Vow

import { GROUPS } from './codex.js'
import { decagonalChord } from './astrology.js'
import { zodiacLabel } from './sky.js'

export const PLANET_DOMAINS = {
  Sun: {
    subtitle: 'Identity, Radiance, Core Purpose, Vital Will',
    kingLabel: 'Solar Sovereign',
    psych: 'conscious identity, central life-purpose, and creative self-expression',
    courtThemePrefix: 'Solar Sovereignty',
    actionNoun: 'conscious selfhood and radiant authority',
  },
  Earth: {
    subtitle: 'Embodiment, Somatic Ground, Stewardship, Form',
    kingLabel: 'Planetary Vessel',
    psych: 'physical incarnation, grounded presence, and cellular stewardship',
    courtThemePrefix: 'Embodied Stewardship',
    actionNoun: 'tangible embodiment and daily ground',
  },
  Moon: {
    subtitle: 'Instinct, Emotional Memory, Sanctuary, Subconscious',
    kingLabel: 'Lunar Archive',
    psych: 'emotional security, somatic memory, intuition, and the private inner world',
    courtThemePrefix: 'Emotional Sanctuary',
    actionNoun: 'instinctual feeling and cellular memory',
  },
  Mercury: {
    subtitle: 'Mind, Voice, Signal, Symbolic Translation',
    kingLabel: 'Signal Architect',
    psych: 'intellect, perception, language, and how the mind decodes and speaks reality',
    courtThemePrefix: 'Oracular Mind',
    actionNoun: 'mental architecture and spoken transmission',
  },
  Venus: {
    subtitle: 'Art, Eros, Value, Harmony, Relational Magnetism',
    kingLabel: 'Mistress of Coherence',
    psych: 'love, beauty, values, aesthetics, and magnetic attraction',
    courtThemePrefix: 'Intellectualized Devotion',
    actionNoun: 'relational harmony and aesthetic devotion',
  },
  Mars: {
    subtitle: 'Drive, Action, Vitality, Sacred Boundaries',
    kingLabel: 'Commander of Will',
    psych: 'drive, physical energy, assertiveness, passion, and protective boundaries',
    courtThemePrefix: 'The Sacred Warrior',
    actionNoun: 'vital life-force and decisive action',
  },
  Jupiter: {
    subtitle: 'Wisdom, Expansion, Truth, Philosophical Wealth',
    kingLabel: 'Hierophant of Meaning',
    psych: 'expansion, higher wisdom, spiritual grace, optimism, and civilizational vision',
    courtThemePrefix: 'Sovereignty Through Wisdom',
    actionNoun: 'philosophical expansion and spiritual teaching',
  },
  Saturn: {
    subtitle: 'Structure, Time, Mastery, Material Architecture',
    kingLabel: 'Lord of Time & Bone',
    psych: 'discipline, material manifestation, long-term endurance, and structural law',
    courtThemePrefix: 'Consecrated Architecture',
    actionNoun: 'enduring structure and disciplined mastery',
  },
  Uranus: {
    subtitle: 'Revolution, Innovation, Awakening, Quantum Mind',
    kingLabel: 'The Lightning Awakener',
    psych: 'revolution, sudden breakthroughs, unconventional genius, and system upgrades',
    courtThemePrefix: 'Radical System Upgrade',
    actionNoun: 'revolutionary insight and liberation',
  },
  Neptune: {
    subtitle: 'Mysticism, Psychic Receptivity, Dream, Collective Field',
    kingLabel: 'Keeper of the Waters Above',
    psych: 'mysticism, psychic receptivity, spiritual permeability, and the collective unconscious',
    courtThemePrefix: 'Prophetic Receptivity',
    actionNoun: 'mystical attunement and visionary dream-work',
  },
  Pluto: {
    subtitle: 'Metamorphosis, Underworld Power, Shadow Alchemy',
    kingLabel: 'Lord of the Crucible',
    psych: 'deep psychological transformation, shadow integration, and soul-level regeneration',
    courtThemePrefix: 'Alchemical Rebirth',
    actionNoun: 'underworld transmutation and sovereign power',
  },
  Ascendant: {
    subtitle: 'Embodied Threshold, Persona, First Contact',
    kingLabel: 'Horizon Gatekeeper',
    psych: 'how you step into a room, meet the world, and embody your immediate presence',
    courtThemePrefix: 'Threshold Presence',
    actionNoun: 'embodied visibility and first encounter',
  },
  Midheaven: {
    subtitle: 'Public Vocation, Legacy, World Offering',
    kingLabel: 'Meridian Crown',
    psych: 'public calling, career reputation, and what you offer at the highest point of the sky',
    courtThemePrefix: 'Sovereign Vocation',
    actionNoun: 'public work and civilizational legacy',
  },
  Descendant: {
    subtitle: 'Sacred Encounter, Mirror of the Other, Covenant',
    kingLabel: 'Mirror of Encounter',
    psych: 'one-on-one partnerships, sacred contracts, and what meets you across the horizon',
    courtThemePrefix: 'Relational Mirror',
    actionNoun: 'intimate partnership and mutual recognition',
  },
  'Imum Coeli': {
    subtitle: 'Ancestral Root, Midnight Sanctuary, Private Foundation',
    kingLabel: 'Keeper of the Root',
    psych: 'ancestral roots, private foundation, and the subterranean wellspring of the soul',
    courtThemePrefix: 'Subterranean Foundation',
    actionNoun: 'deep rootedness and private sanctuary',
  },
}

// Complete Mythic, Historical & Psychological Lexicon for the 99 Voices of the Codex
export const GLYPH_LEXICON = {
  Mnemosyne: {
    cat: '57',
    epithet: 'Primordial Source-Memory',
    lore: 'Mnemosyne is the Titaness of memory and mother of the nine Muses, representing remembrance that predates written language.',
    blend: 'awakening an ancient, cellular recall of soul-history and archetypal origins',
    challenge: 'trusting what you know in your bones before you have rational proof for it',
  },
  Hypatia: {
    cat: '238',
    epithet: 'Sacred Rationality & Unburned Wisdom',
    lore: 'Named after Hypatia of Alexandria, the revered mathematician, astronomer, and philosopher who stood for luminous intellect against dogma.',
    blend: 'fusing rigorous, fearless intellectual clarity with deep spiritual philosophy',
    challenge: 'speaking complex truth without shrinking to appease collective fear or anti-intellectualism',
  },
  Atlantis: {
    cat: '1198',
    epithet: 'Ancient High-Tech Memory & Karmic Caution',
    lore: 'Atlantis carries the mythic imprint of lost high civilizations, crystalline energy technologies, and the hubris of misused spiritual power.',
    blend: 'unlocking intuitive fluency with advanced energetic systems while remembering ethical stewardship',
    challenge: 'ensuring spiritual or technical mastery always remains humble before natural law',
  },
  Osiris: {
    cat: '1923',
    epithet: 'Resurrection Through Dismemberment',
    lore: 'Osiris is the Egyptian lord of death and rebirth who was torn apart and lovingly re-membered into golden, immortal sovereignty.',
    blend: 'turning profound ego-shattering initiations into deeper wholeness and spiritual authority',
    challenge: 'allowing old identities to die completely rather than clinging to outgrown fragments',
  },
  Anubis: {
    cat: '1912',
    epithet: 'The Psychopomp & Weigher of Hearts',
    lore: 'Anubis is the jackal-headed guardian of the threshold who guides souls through the dark and weighs the heart against the feather of Ma’at (truth).',
    blend: 'granting unflinching psychological honesty and the ability to walk others safely through grief or transition',
    challenge: 'keeping the heart light and unburdened by guilt or self-judgment during major life passages',
  },
  Hekate: {
    cat: '100',
    epithet: 'Torchbearer of the Three-Way Crossroads',
    lore: 'Hekate is the ancient Titan goddess of the crossroads, keys, and night-vision, the only witness who heard Persephone’s cry in the dark.',
    blend: 'conferring uncanny liminal navigation and mastery at life’s decisive turning points',
    challenge: 'standing steady in uncertainty when one road has ended and the next is only lit by torchlight',
  },
  Memnon: {
    cat: '2895',
    epithet: 'Noble Grief Transmuted into Dawn-Song',
    lore: 'Memnon was the Ethiopian king and hero whose stone colossus was said to sing at sunrise when touched by his mother Eos’s morning light.',
    blend: 'transforming inherited sorrow and stoic endurance into resonant, dignified creative expression',
    challenge: 'letting grief sing and soften rather than carrying it as silent,petrified stone',
  },
  Tantalus: {
    cat: '2102',
    epithet: 'Ancestral Hunger & Generational Alchemy',
    lore: 'Tantalus represents the mythic ache of reach exceeding grasp and the breaking of inherited ancestral curses around scarcity and desire.',
    blend: 'exposing where generational longing drives extreme ambition so it can be consciously healed',
    challenge: 'receiving nourishment that is actually present instead of chasing what remains just out of reach',
  },
  Kassandra: {
    cat: '114',
    epithet: 'The Uncensored Prophetic Voice',
    lore: 'Kassandra was the Trojan priestess gifted with exact foresight who suffered the wound of speaking truth before the collective was ready to believe her.',
    blend: 'sharpening piercing pattern-recognition and future-sight that cuts straight through denial',
    challenge: 'healing the throat-wound of being doubted and choosing discerningly where to cast your pearls',
  },
  Polyhymnia: {
    cat: '33',
    epithet: 'Sacred Hymn & Consecrated Silence',
    lore: 'Polyhymnia is the Muse of sacred song, geometry, and contemplative silence, often depicted veiled with a finger to her lips.',
    blend: 'infusing voice, music, and presence with a devotional hush that recalibrates the room',
    challenge: 'honoring the silence before the note as much as the performance itself',
  },
  Kalliope: {
    cat: '22',
    epithet: 'Epic Eloquence & Oracular Homer-Voice',
    lore: 'Kalliope ("Beautiful-Voiced") is the eldest of the Muses, presiding over epic poetry, mythic storytelling, and sovereign rhetoric.',
    blend: 'giving commanding, mythic weight to your spoken and written voice',
    challenge: 'using your persuasive grandeur to awaken others rather than overwhelm them',
  },
  Pythagoras: {
    cat: '6143',
    epithet: 'The Sacred Mathematician & Cosmic Law',
    lore: 'Named after the Greek mystic-mathematician who discovered the harmonic ratios of musical strings and taught that number is the architecture of the soul.',
    blend: 'bringing analytical precision, sacred geometry, and harmonic law into direct alignment',
    challenge: 'balancing impeccable logic and numerical structure with warm, living intuition',
  },
  Tesla: {
    cat: '2244',
    epithet: 'High-Voltage Frequency Innovation',
    lore: 'Named after visionary inventor Nikola Tesla, who saw complete machines in flashes of light and understood the universe in terms of energy, frequency, and vibration.',
    blend: 'wiring sudden intuitive downloads directly into futuristic technical or energetic inventions',
    challenge: 'grounding high-voltage nervous-system currents into sustainable daily vessels',
  },
  Goethe: {
    cat: '3047',
    epithet: 'The Romantic Polymath & Alchemical Philosopher',
    lore: 'Named after Johann Wolfgang von Goethe, the polymath poet, natural scientist, and author of Faust who united romantic passion with holistic observation of nature.',
    blend: 'channeling vital force into passionate literary, philosophical, and artistic world-building',
    challenge: 'integrating both the striving scholar and the untamed shadow into one whole creative life',
  },
  Chopin: {
    cat: '3784',
    epithet: 'Exquisite Emotional Nocturne',
    lore: 'Named after Frédéric Chopin, the poet of the piano who translated exile, aching tenderness, and nuance directly into immortal sound.',
    blend: 'refining raw emotional vulnerability into transcendent aesthetic and musical delicacy',
    challenge: 'protecting a finely tuned nervous system from harsh or unappreciative environments',
  },
  Veritas: {
    cat: '490',
    epithet: 'Unveiled Truth & Ethical Clarity',
    lore: 'Veritas is the Roman spirit of naked truth, said to hide at the bottom of a sacred well until called forth by integrity.',
    blend: 'stripping away pretense, spin, and self-deception to reveal clean, verifiable reality',
    challenge: 'delivering uncompromising honesty with warmth rather than severity',
  },
  'Poësia': {
    cat: '946',
    epithet: 'Poetic Expression & Lyric Fire',
    lore: 'Poësia embodies *poiesis* — the ancient Greek act of making, where language ceases to be mere information and becomes living, ritual creation.',
    blend: 'turning every medium you touch into metaphor, cadence, and consecrated lyric art',
    challenge: 'refusing to flatten your inner language to fit utilitarian or bureaucratic molds',
  },
  Hermes: {
    cat: '69230',
    epithet: 'The Returned Messenger Between Worlds',
    lore: 'An Apollo-class asteroid discovered in 1937, lost for 66 years, and recovered in 2003 — the mythic psychopomp who crosses between Olympus, Earth, and the Underworld.',
    blend: 'retrievals of lost knowledge, swift cross-boundary translation, and synchronicity',
    challenge: 'staying anchored when moving rapidly between multiple realms, languages, or disciplines',
  },
  Chariklo: {
    cat: '10199',
    epithet: 'The Ringed Priestess of Sacred Stillness',
    lore: 'Chariklo is the largest known Centaur, surrounded by two icy rings, named after the nymph wife of Chiron who held silent, compassionate space for healing.',
    blend: 'radiating a non-intrusive, ringed sanctuary of grace and energetic containment',
    challenge: 'maintaining clear energetic boundaries while holding space for others’ transformations',
  },
  Angel: {
    cat: '11911',
    epithet: 'Celestial Messenger & Unseen Protection',
    lore: 'Angel represents the wing-brush of interdimensional guidance, protective grace, and transmission from higher octaves of consciousness.',
    blend: 'weaving quiet, miraculous synchronicity and spiritual protection into the background of life',
    challenge: 'remembering to ask for and receive unseen support rather than carrying every burden alone',
  },
  Isis: {
    cat: '42',
    epithet: 'The Ultimate Reclaimer & Re-Memberer',
    lore: 'Isis is the great Egyptian goddess of magic and devotion who searched the world to gather the scattered pieces of Osiris and breathe new life into the whole.',
    blend: 'possessing the restorative magic to gather fragmented stories, lineages, or parts of the self into coherence',
    challenge: 'knowing when a reclamation is complete so you do not over-function for others',
  },
  Sophia: {
    cat: '251',
    epithet: 'Divine Wisdom & Embodied Gnosis',
    lore: 'Sophia is the Gnostic personification of Divine Feminine Wisdom whose light descended into matter to awaken the spark of remembrance from within.',
    blend: 'bridging the highest metaphysical architecture with warm, lived, embodied insight',
    challenge: 'honoring wisdom found in the body and soil as much as in pure transcendent mind',
  },
  Psyche: {
    cat: '16',
    epithet: 'The Soul’s Evolution & Crucible of Love',
    lore: 'Psyche is the mortal princess who underwent four impossible underworld tasks for Eros, winning immortality through endurance, curiosity, and devotion.',
    blend: 'turning emotional wounds and relational trials into the very forge of soul-individuation',
    challenge: 'trusting the slow, cyclicaltasks of soul-making without demanding instant certainty',
  },
  Eurydike: {
    cat: '75',
    epithet: 'Orphic Grief & Soul-Retrieval Song',
    lore: 'Eurydike is the beloved of Orpheus whose descent into the underworld called forth music powerful enough to make the stones weep.',
    blend: 'transmuting the ache of what was lost or left behind into hauntingly pure art and empathy',
    challenge: 'walking forward into the light without letting the backward glance of doubt undo the return',
  },
  Vesta: {
    cat: '4',
    epithet: 'Keeper of the Unextinguished Temple Flame',
    lore: 'Vesta is one of the brightest asteroids in the sky, named for the guardian of the sacred hearth whose fire consecrated both home and sanctuary.',
    blend: 'granting laser-like spiritual focus, self-contained sovereignty, and devotion to a sacred craft',
    challenge: 'tending your own inner fire before pouring all your fuel onto public altars',
  },
  Helena: {
    cat: '101',
    epithet: 'Magnetic Radiance & Catalyst of Destiny',
    lore: 'Named for Helen of Troy, daughter of Zeus and Leda, whose luminous beauty set entire epochs in motion and later became a figure of Gnostic redemption.',
    blend: 'wielding an unmistakable presence that acts as a mirror and catalyst for everyone around you',
    challenge: 'reclaiming your own sovereignty from other people’s projections and desires',
  },
  Salacia: {
    cat: '120347',
    epithet: 'Deep Oceanic Sensuality & Sunlit Depths',
    lore: 'Salacia is a large trans-Neptunian object named for the Roman goddess of the deep, salt-laden ocean and consort of Neptune.',
    blend: 'opening access to vast, shimmering emotional and sensual depths beneath the surface',
    challenge: 'allowing yourself to be seen in the shallows without retreating entirely into the abyss',
  },
  Chiron: {
    cat: '2060',
    epithet: 'The Wounded Healer & Maverick Bridge',
    lore: 'Orbiting between Saturn and Uranus, Chiron is the immortal centaur physician, music master, and astrologer whose unhealable wound became his greatest medicine.',
    blend: 'turning the exact site of your deepest existential rift into master-level mentorship for others',
    challenge: 'receiving your own medicine instead of hiding behind the role of the invulnerable teacher',
  },
  Pholus: {
    cat: '5145',
    epithet: 'The Uncorked Jar & Sudden Catalyst',
    lore: 'Pholus is the centaur who opened a single sacred jar of wine for Herakles, inadvertently triggering a chain reaction that transformed an entire era.',
    blend: 'acting as a precision micro-catalyst where one small, honest action unlocks decades of pent-up change',
    challenge: 'moving with reverence around small triggers that open vast ancestral floodgates',
  },
  Nessus: {
    cat: '7066',
    epithet: 'The Buck Stops Here · Ancestral Poison Alchemist',
    lore: 'Nessus is the centaur ferryman whose blood-soaked tunic marked the final termination of toxic cycles of abuse, vengeance, and manipulation.',
    blend: 'giving you the fierce power to say "this cycle ends with me" and neutralize generational venom',
    challenge: 'releasing righteous bitterness once the boundary has been cleanly and permanently drawn',
  },
  Eris: {
    cat: '136199',
    epithet: 'The Golden Apple of Truth-Revealing Discord',
    lore: 'Eris is the massive dwarf planet beyond Pluto whose discovery shattered the textbook solar system — the uninvited goddess who exposes false polite consensus.',
    blend: 'wielding fearless, disruptive authenticity that shatters superficial harmony to reveal what is real',
    challenge: 'Disrupting out of devotion to truth rather than out of the wound of exclusion',
  },
  Lilith: {
    cat: '1181',
    epithet: 'Untamed Sovereignty & Refusal of Subjugation',
    lore: 'Lilith is the primordial figure who chose exile by the Red Sea rather than kneel in unequal partnership, embodying raw, uncolonized instinct.',
    blend: 'reclaiming fierce bodily autonomy, magnetic shadow-power, and unapologetic equality',
    challenge: 'staying open to true equals without expecting every bond to demand self-betrayal',
  },
  Ixion: {
    cat: '28978',
    epithet: 'The Fiery Wheel of Second Chances & Radical Honesty',
    lore: 'Ixion is the plutino named for the king who was given a second chance by Zeus and tested on whether he had truly learned humility and gratitude.',
    blend: 'illuminating blind spots and repetitive karmic loops so they can be broken for good',
    challenge: 'choosing radical accountability over entitlement when given a fresh slate',
  },
  Typhon: {
    cat: '42355',
    epithet: 'Primordial Storm-Force & Clearing Gale',
    lore: 'Typhon is the volcanic storm-giant of Greek myth whose raw, untamed elemental power challenged Olympus itself.',
    blend: 'summoning volcanic, unstoppable life-force to clear stagnant structures in a single sweep',
    challenge: 'channeling primordial intensity into creation rather than scorched-earth overwhelm',
  },
  Pan: {
    cat: '4450',
    epithet: 'Wild Nature, Ecstatic Vitalism & Panic-Breaking Joy',
    lore: 'Pan is the horned god of untamed groves, reed-pipes, and instinctive delight who reminds civilized minds that they are still living animals on a living Earth.',
    blend: 'restoring playful, earthy sensuality, humor, and instinctive vitality to over-serious spaces',
    challenge: 'grounding sudden surges of nervous excitement ("panic") through the soles of the feet',
  },
  Sedna: {
    cat: '90377',
    epithet: 'Deep-Ocean Sovereignty & Transmuted Betrayal',
    lore: 'With an 11,400-year orbit in the far solar deep, Sedna is the Inuit mother of the sea creatures whose severed fingers became the whales and seals of the ocean.',
    blend: 'transmuting the deepest experiences of abandonment or betrayal into inexhaustible spiritual nourishment',
    challenge: 'releasing the narrative of victimhood to claim your seat as sovereign mother of the deep',
  },
  Aphrodite: {
    cat: '1388',
    epithet: 'Sea-Born Charisma & Creative Allure',
    lore: 'Aphrodite is the foam-born goddess of beauty, desire, and generative delight who causes flowers to spring beneath her feet.',
    blend: 'infusing your work and presence with effortless magnetism, pleasure, and creative fertility',
    challenge: 'valuing your own delight as sacred rather than treating beauty as mere currency',
  },
  Harmonia: {
    cat: '40',
    epithet: 'Sacred Equilibrium & Reconciliation of Opposites',
    lore: 'Born of Ares (war) and Aphrodite (love), Harmonia is the goddess of concord who weaves fierce tension and tender grace into one proportional chord.',
    blend: 'cultivating atmospheric equilibrium, proportional design, and peace between warring polarities',
    challenge: 'creating true synthesis that honors both edges rather than smoothing over real tension',
  },
  Venus: {
    cat: '399',
    epithet: 'Embodied Love & The Five-Petaled Rose',
    lore: 'Invoked Presence of the Lover — the morning and evening star whose eight-year orbital dance traces a five-petaled rose around the Earth.',
    blend: 'aligning heart, aesthetic sense, and relational magnetism into pure coherence',
    challenge: 'letting love be an act of sovereign recognition rather than self-erasure',
  },
  Felicitas: {
    cat: '109',
    epithet: 'Radiant Contentment & Blessed Fortune',
    lore: 'Felicitas is the Roman personification of inner blessedness, fruitful luck, and the quiet joy that arises from alignment.',
    blend: 'radiating a warm, generous field of ease that naturally invites synchronicity and goodwill',
    challenge: 'allowing yourself to fully enjoy seasons of sweetness without waiting for the other shoe to drop',
  },
  Kalypso: {
    cat: '53',
    epithet: 'The Veiled Sanctuary & Deep Incubation',
    lore: 'Kalypso ("She Who Conceals") is the nymph of the island Ogygia who held Odysseus in a timeless, hidden sanctuary for seven years.',
    blend: 'mastering the art of sacred concealment, deep incubation, and beschermed creative gestation',
    challenge: 'knowing when the season of hidden gestation is complete and it is time to set sail',
  },
  Euterpe: {
    cat: '27',
    epithet: 'Lyric Breath & Joy Through Music',
    lore: 'Euterpe ("Giver of Delight") is the Muse of wind instruments, lyric song, and the sheer joy of melodic invention.',
    blend: 'bringing lightness, melodic lift, and emotional immediacy to everything you voice',
    challenge: 'letting creation remain joyful play even when the work is profound',
  },
  Thalia: {
    cat: '23',
    epithet: 'Blooming Festivity & Liberating Wit',
    lore: 'Thalia ("The Blooming One") is both the Muse of comedy and one of the three Graces, presiding over banquet, wit, and green abundance.',
    blend: 'dissolving heaviness and pretension through sparkling humor, warmth, and celebratory aliveness',
    challenge: 'using humor to open hearts rather than deflecting from tender vulnerability',
  },
  Dao: {
    cat: '383417',
    epithet: 'Fluid Non-Resistant Action (Wu-Wei)',
    lore: 'Named for the Tao — the unnamable Way of Eastern philosophy that moves like water, overcoming the hardest stone without force or contention.',
    blend: 'moving with effortless timing, somatic flow, and non-resistant mastery under pressure',
    challenge: 'trusting the current’s intelligence instead of forcing outcomes through muscular strain',
  },
  Gratia: {
    cat: '424',
    epithet: 'Unforced Elegance & Spiritual Grace',
    lore: 'Gratia represents the Charites (Graces) — the quiet, refined generosity of spirit that gives and receives without transactional scorekeeping.',
    blend: 'infusing social and creative life with poise, kindness, and an atmospheric shield of grace',
    challenge: 'receiving grace as freely toward yourself as you extend it to others',
  },
  'Pallas Athene': {
    cat: '2',
    epithet: 'Strategic Foresight & Pattern Architecture',
    lore: 'The second asteroid ever discovered, Pallas Athene is the wisdom-warrior goddess of weaving, civilizational strategy, and whole-system pattern recognition.',
    blend: 'seeing the entire chessboard at a glance and weaving complex systems into elegant order',
    challenge: 'staying connected to the warm, vulnerable heart while operating at high strategic altitude',
  },
  Minerva: {
    cat: '93',
    epithet: 'Elder Counsel & Civilizational Craft',
    lore: 'Minerva is the Roman aspect of the owl-eyed goddess, revered as the patroness of artisans, guilds, physicians, and ethical statecraft.',
    blend: 'offering calm, seasoned counsel and principled structural judgment in community or craft',
    challenge: 'sharing wisdom as an invitation rather than a verdict from on high',
  },
  Sappho: {
    cat: '80',
    epithet: 'Aesthetic Sensuality & Poetic Passion',
    lore: 'Named after the lyric poetess of Lesbos, called the "Tenth Muse" by Plato for her incandescent, intimate fragments of love, longing, and beauty.',
    blend: 'fusing high spiritual intellect with visceral, skin-close poetic and sensual devotion',
    challenge: 'honoring the full intensity of your romantic and artistic longing without shame',
  },
  Urania: {
    cat: '30',
    epithet: 'Celestial Cartography & Astral Law',
    lore: 'Urania ("The Heavenly") is the Muse of astronomy and astrology, depicted holding a celestial globe and compass while gazing at the stars.',
    blend: 'gifting an innate fluency with ephemerides, cosmic cycles, and high-altitude perspective',
    challenge: 'bringing the vast perspective of the stars down into warm, everyday human relatedness',
  },
  Sapientia: {
    cat: '275',
    epithet: 'Seasoned Tasting of Truth & Ancestral Knowing',
    lore: 'From the Latin *sapere* ("to taste"), Sapientia is wisdom that is not merely thought in the head, but tasted and verified through lived experience.',
    blend: 'recognizing what is authentic instantly by its energetic taste and resonance',
    challenge: 'trusting your direct experiential discernment over external credentials',
  },
  Daedalus: {
    cat: '1864',
    epithet: 'The Sacred Engineer & Labyrinth Builder',
    lore: 'Daedalus was the mythic master-craftsman who built the Cretan Labyrinth and fashioned wings of feathers and wax to fly toward freedom.',
    blend: 'designing intricate, ingenious technical and architectural solutions that feel almost alive',
    challenge: 'flying the middle path between the damp sea of inertia and the hubris of the sun',
  },
  Mentor: {
    cat: '3451',
    epithet: 'The Trusted Guide & Awakening Witness',
    lore: 'Named for Mentor, the friend of Odysseus whose form Athena took to guide young Telemachus into his own courage and voice.',
    blend: 'calling forth latent greatness in others simply by witnessing who they already are',
    challenge: 'knowing when to step back so the student can claim their own authority',
  },
  Moira: {
    cat: '638',
    epithet: 'The Spun Thread of Karmic Necessity',
    lore: 'Moira is the Greek personification of apportioned destiny and the inescapable geometry of soul-contracts.',
    blend: 'recognizing fated intersections and turning necessity into conscious participation',
    challenge: 'distinguishing between true soul-portion and self-imposed limitation',
  },
  Persephone: {
    cat: '399',
    epithet: 'Queen of the Underworld & Seasonal Initiate',
    lore: 'Persephone is the maiden-turned-sovereign who bridges the sunlit meadow of Demeter and the subterranean throne of Hades.',
    blend: 'accumulating profound psychological depth and guiding others through dark nights of the soul with grace',
    challenge: 'claiming your crown in the deep by choice rather than feeling abducted by life’s descents',
  },
  Orpheus: {
    cat: '3361',
    epithet: 'The Musician Who Charmed the Underworld',
    lore: 'Orpheus is the Thracian bard whose lyre enchanted trees, beasts, and even the lords of death, using sound as a bridge across the veil.',
    blend: 'wielding voice, music, or poetry that reaches straight into the subterranean heart',
    challenge: 'maintaining unwavering trust in your gift when ascending out of the dark',
  },
  Atropos: {
    cat: '273',
    epithet: 'The Clean Shears of Completion',
    lore: 'Atropos ("The Inflexible") is the eldest of the three Fates, who cuts the thread of life when a chapter’s measure is complete.',
    blend: 'providing the merciful, decisive clarity to end what is finished without lingering decay',
    challenge: 'honoring clean endings as the necessary threshold of every true beginning',
  },
  Lameia: {
    cat: '248',
    epithet: 'Shadow-Lantern & Unblinking Night-Witness',
    lore: 'Lameia is a figure of the haunted night who was given the gift of removing and replacing her own eyes, symbolizing the capacity to witness what others fear to look at.',
    blend: 'holding steady, compassionate awareness in the presence of split identities, trauma, or the uncanny',
    challenge: 'resting your gaze in beauty and safety after doing deep shadow-witness work',
  },
  Rhadamanthus: {
    cat: '38083',
    epithet: 'The Incorruptible Judge of Soul-Truth',
    lore: 'A Plutino in resonance with Pluto, Rhadamanthus was the legendary king of Crete whose scrupulous integrity made him judge of souls in the Elysian Fields.',
    blend: 'demanding radical integrity, unsparing self-honesty, and alignment where no corners can be cut',
    challenge: 'tempering absolute ethical standards with mercy toward human imperfection',
  },
  Uranus: {
    cat: '799',
    epithet: 'The Quantum Awakener & Sky-Father Lightning',
    lore: 'Invoked Presence of the Awakener — the sideways-spinning planet of sudden voltage, liberation, and the future breaking into the present.',
    blend: 'shattering stagnant conventions to install a higher-octave blueprint in a single flash',
    challenge: 'building grounding rods strong enough to hold the lightning you call down',
  },
  Prometheus: {
    cat: '1809',
    epithet: 'The Fire-Thief & Rebel Fore-Thinker',
    lore: 'Prometheus ("Forethought") is the Titan who stole sacred fire in a fennel stalk to awaken humanity’s creative and technological sovereignty.',
    blend: 'championing bold, future-serving breakthroughs even when they defy established orthodoxy',
    challenge: 'freeing yourself from the martyr’s rock of self-sacrifice while sharing the fire',
  },
  Leonardo: {
    cat: '3000',
    epithet: 'The Polymath of Art, Science & Sacred Geometry',
    lore: 'Named after Leonardo da Vinci at catalogue number (3000), embodying the Renaissance union of anatomical precision, engineering, and sublime art.',
    blend: 'synthesizing analytical curiosity, sacred geometry, and master craftsmanship into one vision',
    challenge: 'bringing your most luminous designs to completion rather than leaving a hundred notebooks unfinished',
  },
  Quaoar: {
    cat: '50000',
    epithet: 'The Creation Song & Dance of New Order',
    lore: 'A major Kuiper Belt world named for the Tongva creator force who sang and danced the cosmos into existence out of void and chaos.',
    blend: 'creating new cultural and artistic worlds through rhythm, joyful participation, and movement',
    challenge: 'trusting that new order emerges by dancing with life rather than forcing it into boxes',
  },
  Makemake: {
    cat: '136472',
    epithet: 'Ecological Ingenuity & Rapa Nui Fertility',
    lore: 'A bright dwarf planet named for the creator deity of Rapa Nui (Easter Island) and the sacred Birdman cult of seasonal renewal and resource stewardship.',
    blend: 'sparking brilliant survival innovation and regenerative relationship with the living Earth',
    challenge: 'respecting ecological limits so ingenuity serves regeneration rather than depletion',
  },
  Haumea: {
    cat: '136108',
    epithet: 'Wild Regenerative Abundance & Sacred Mutation',
    lore: 'A rapidly spinning, egg-shaped dwarf planet with rings and moons, named for the Hawaiian goddess of childbirth, volcanic creation, and inexhaustible renewal.',
    blend: 'granting an extraordinary capacity for creative rebirth, rapid regeneration, and wild fruitfulness',
    challenge: 'honoring the natural cycles of rest between volcanic bursts of creation',
  },
  Logos: {
    cat: '58534',
    epithet: 'The Divine Word & Cosmic Logic',
    lore: 'A binary Kuiper Belt object whose companion moon is named *Zoe* (Life) — literally "The Word" and "Life" orbiting a shared center of gravity.',
    blend: 'uniting structured rational order with living, breathing spiritual vitality',
    challenge: 'ensuring that concepts and systems always remain in orbit around living life (*Zoe*)',
  },
  Eros: {
    cat: '433',
    epithet: 'Raw Creative Life-Force & Magnetic Spark',
    lore: 'The first near-Earth asteroid ever discovered and orbited by a spacecraft, named for the primordial winged force of desire,vitality, and soul-attraction.',
    blend: 'igniting visceral passion, creative electricity, and whole-hearted aliveness in what you love',
    challenge: 'recognizing Eros as the sacred engine of all creation, not merely a passing spark',
  },
  Amor: {
    cat: '1221',
    epithet: 'Unconditional Tenderness & Heart-Devotion',
    lore: 'Amor gives its name to an entire class of Earth-approaching asteroids, representing the gentle, non-possessive warmth of loving-kindness.',
    blend: 'softening defended spaces through steady, devotional tenderness and emotional safety',
    challenge: 'keeping boundaries clear while holding an open, tender heart',
  },
  Union: {
    cat: '1585',
    epithet: 'The Alchemical Marriage & Sovereign Bond',
    lore: 'Union represents the *coniunctio* — the sacred welding of two distinct streams, people, or disciplines into an indivisible third field.',
    blend: 'architecting partnerships and collaborations where both sides become larger together',
    challenge: 'preserving each partner’s distinct note within the shared chord',
  },
  Juno: {
    cat: '3',
    epithet: 'Sacred Covenant & Equal Sovereignty',
    lore: 'The third asteroid discovered, Juno is the queen of heaven and guardian of sworn oaths, fidelity, and power-sharing in committed bonds.',
    blend: 'bringing fierce loyalty, contractual integrity, and demand for true reciprocity into partnerships',
    challenge: 'communicating needs directly rather than testing a partner’s loyalty in silence',
  },
  Cyllarus: {
    cat: '52975',
    epithet: 'The Unarmored Heart & Noble Devotion',
    lore: 'Cyllarus was the most beautiful and noble of the centaurs, who rode into battle with an unarmored heart alongside his beloved Hylonome.',
    blend: 'modeling a courageous, tender-hearted devotion that refuses to grow cynical after loss',
    challenge: 'calling back the parts of your heart left on old battlefields and letting them shine unarmored',
  },
  Hylonome: {
    cat: '10370',
    epithet: 'Fidelity Beyond the Veil & Sacred Witness',
    lore: 'Hylonome was the centauress warrior-lover of Cyllarus whose devotion proved stronger than death itself.',
    blend: 'holding an unshakeable, timeless fidelity to the souls and vows you have truly chosen',
    challenge: 'honoring sacred grief without letting it eclipse your right to keep living and creating',
  },
  Valentine: {
    cat: '447',
    epithet: 'The Courteous Offering & Gesture of Love',
    lore: 'Valentine represents love made tangible through small, brave, deliberate acts of devotion and courtly generosity.',
    blend: 'translating invisible affection into concrete, memorable offerings and daily care',
    challenge: 'remembering that your presence itself is the primary gift',
  },
  Amicitia: {
    cat: '367',
    epithet: 'Chosen Kinship & Soul-Friendship',
    lore: 'From the Latin for friendship, Amicitia honors the non-romantic soulmates, council companions, and chosen family who walk beside us.',
    blend: 'building enduring circles of peer-to-peer trust, mutual respect, and joyful camaraderie',
    challenge: 'cherishing deep friendship as one of the highest forms of love in the cosmos',
  },
  Gaea: {
    cat: '1184',
    epithet: 'The Sentient Biosphere & Mother Womb',
    lore: 'Gaea is the primordial Greek Earth Mother from whose dreaming body the mountains, seas, and starry heavens emerged.',
    blend: 'anchoring your nervous system directly into the planetary pulse and ecological wholeness',
    challenge: 'letting the Earth hold your weight instead of carrying the world on your shoulders',
  },
  Ceres: {
    cat: '1',
    epithet: 'The Great Mother of Cycles, Grain & Return',
    lore: 'The first and largest body in the asteroid belt (a dwarf planet), Ceres is the mother of the harvest who taught humanity the mysteries of Eleusis.',
    blend: 'mastering the rhythms of nourishment, seasonal letting-go, and abundant material care',
    challenge: 'allowing loved ones and creations to undergo their necessary winter descents',
  },
  Hestia: {
    cat: '46',
    epithet: 'Sanctuary of the Inner Hearth',
    lore: 'Hestia is the eldest Olympian who gave up her throne to tend the quiet, central hearth-fire of the temple, receiving the first and last offering.',
    blend: 'creating an unshakeable center of domestic peace, quietude, and self-centering stillness',
    challenge: 'guarding your daily sanctuary time from the noise of external demands',
  },
  Panacea: {
    cat: '2878',
    epithet: 'The Universal Remedy & Holistic Cure',
    lore: 'Daughter of Asclepius, Panacea is the goddess of the universal remedy who looks for the root-level integration that heals the whole system at once.',
    blend: 'discovering comprehensive, root-cause remedies and system-wide upgrades where piecemeal fixes fail',
    challenge: 'accepting that even the wisest medicine works in partnership with time and willingness',
  },
  Aesculapia: {
    cat: '1027',
    epithet: 'The Physician’s Staff & Somatic Restoration',
    lore: 'Named for Asclepius, the serpent-staffed healer trained by Chiron who could restore even the dying through dream-incubation (*abaton*) and skilled craft.',
    blend: 'combining clinical precision with intuitive somatic and dream-based healing',
    challenge: 'respecting the natural boundaries of each soul’s healing timeline',
  },
  Demeter: {
    cat: '1108',
    epithet: 'Fierce Maternal Protection & Sacred Harvest',
    lore: 'Demeter is the fierce aspect of the grain mother who halted the world’s seasons until truth was restored at the threshold.',
    blend: 'wielding unstoppable protective devotion on behalf of the vulnerable, the young, and the land',
    challenge: 'channeling protective fire into empowerment rather than over-control',
  },
  Hygiea: {
    cat: '10',
    epithet: 'Goddess of Holistic Health & Energetic Hygiene',
    lore: 'The fourth-largest asteroid in the belt, Hygiea is the goddess of preventative wholeness, purity of flow, and somatic equilibrium.',
    blend: 'tying your vital energy directly to clean habits, energetic hygiene, and mind-body coherence',
    challenge: 'listening immediately when stress or suppressed emotion registers in the physical body',
  },
  Erda: {
    cat: '894',
    epithet: 'The Dreaming Soil & Mother of the Norns',
    lore: 'Erda is the primal Germanic earth-seeress who sleeps in the deep strata of the world and wakes only when the gods themselves need counsel on fate.',
    blend: 'drawing slow, infallible counsel from the deepest subterranean layers of the body and land',
    challenge: 'honoring slow, geological timing in a culture addicted to speed',
  },
  Orcus: {
    cat: '90482',
    epithet: 'The Enforcer of Sworn Soul-Oaths',
    lore: 'Called the "anti-Pluto" because its orbit mirrors Pluto’s in opposite phase, Orcus is the Etruscan lord of the underworld who holds every broken or kept oath to account.',
    blend: 'sealing your life with unbreakable word-integrity and spiritual backbone',
    challenge: 'speaking promises slowly and deliberately, knowing your soul will hold itself to every word',
  },
  Varuna: {
    cat: '20000',
    epithet: 'Keeper of Cosmic Law (Rta) & Sovereign Waters',
    lore: 'A large Kuiper Belt world named for the Vedic sovereign of the celestial ocean who beholds the hidden truth (*Rta*) behind every action.',
    blend: 'aligning your work with vast, incorruptible cosmic order and long-horizonLegacy',
    challenge: 'serving universal principle rather than smaller egoic validation',
  },
  Altjira: {
    cat: '148780',
    epithet: 'The Aboriginal Dreamtime Creator',
    lore: 'A binary Kuiper Belt object named for the Arrernte sky-creator of the Dreaming (*Tjukurpa*) — the eternal everywhen where past, present, and future coexist.',
    blend: 'bridging timeless, multidimensional Dreaming reality directly into waking material architecture',
    challenge: 'walking with one foot in the eternal Dreaming and one foot firmly on the present path',
  },
  Teharonhiawako: {
    cat: '88611',
    epithet: 'Twin-Spirit Balance & Life-Sustaining Creation',
    lore: 'A binary TNO with companion moon *Sawiskera*, named from Haudenosaunee (Iroquois) creation lore for the twin brothers of light/cultivation and flint/winter.',
    blend: 'holding dualities in dynamic, creative balance rather than trying to eradicate shadow',
    challenge: 'recognizing how friction and tenderness co-create a resilient world',
  },
  Huya: {
    cat: '38628',
    epithet: 'The Rain-Caller & Thirst-Quenching Grace',
    lore: 'A plutino named for Juyá, the Wayuu rain-spirit of South America who brings the life-giving rains back to parched desert ground.',
    blend: 'knowing how to call down emotional refresh, tears of release, and seasonal renewal after drought',
    challenge: 'welcoming emotional weather as the very rain that makes the desert bloom',
  },
  Okyrhoe: {
    cat: '52872',
    epithet: 'The Uncensored Prophetess & Centaur Voice',
    lore: 'Okyrhoe was the prophetess daughter of Chiron and Chariklo who was transformed into a mare for speaking raw, unvarnished prophecies of the gods’ fates.',
    blend: 'channeling sudden, piercingly accurate intuitive and prophetic downloads from the collective field',
    challenge: 'learning wise timing and energetic shielding so prophetic sensitivity never overwhelms your vessel',
  },
  Asbolus: {
    cat: '8405',
    epithet: 'The Augur of Dark Wings & Storm Survival',
    lore: 'Asbolus ("Sooty Dust") is the centaur diviner who read the flight of birds to foresee approaching storms and navigate safely through collective upheaval.',
    blend: 'reading subtle atmospheric signs early and staying calm at the eye of collective storms',
    challenge: 'using foresight to prepare sanctuary rather than dwelling in Hyper-vigilance',
  },
  Bienor: {
    cat: '54598',
    epithet: 'Disciplined Centaur Stamina & Quiet Strength',
    lore: 'Bienor ("Strong One") is an outer centaur orbiting near Uranus, representing raw instinctual power harnessed into noble, quiet resilience.',
    blend: 'apprenticing raw passion, anger, or physical drive into steady, unshakeable mastery',
    challenge: 'transforming reactive force into patient, load-bearing strength',
  },
  Thereus: {
    cat: '32532',
    epithet: 'The Bear-Tamer & Fierce Restraint',
    lore: 'Thereus is the centaur renowned for capturing mountain bears alive — the mastery of meeting wild, formidable forces without destroying them.',
    blend: 'holding tremendous personal force under calm, respectful, self-possessed command',
    challenge: 'befriending your own wild power rather than caging or fearing it',
  },
  Tara: {
    cat: '5863',
    epithet: 'The Bodhisattva of Swift Compassion',
    lore: 'Named for Arya Tara, the Buddhist mother of liberation born from a tear of Avalokiteshvara, who steps down from her lotus throne to swiftly aid beings in storms.',
    blend: 'extending fierce, immediate, practical compassion and spiritual protection in moments of need',
    challenge: 'replenishing your own lotus seat of stillness as generously as you step out to serve',
  },
  Melete: {
    cat: '56',
    epithet: 'Contemplative Practice & Melodic Recall',
    lore: 'Seated at (56) right beside Mnemosyne (57), Melete is the eldest Boeotian Muse of meditation, daily practice, and the rehearsal that makes art effortless.',
    blend: 'turning daily contemplation and devoted practice into a living vessel for inspiration',
    challenge: 'falling in love with the quiet daily ritual of practice, not just the finished masterpiece',
  },
  Chaldaea: {
    cat: '313',
    epithet: 'Keeper of the Ancient Star-Tables',
    lore: 'Chaldaea honors the ancient Babylonian priest-astronomers who watched the ziggurat skies for millennia and laid the foundations of ephemeris science.',
    blend: 'carrying an ancestral lineage-memory of star-watching, divination, and sacred time-keeping',
    challenge: 'uniting ancient mythic reverence with rigorous observational accuracy',
  },
  Sophrosyne: {
    cat: '134',
    epithet: 'Tempered Ecstasy & Golden Proportion',
    lore: 'Sophrosyne is the Greek virtue of soundness of mind, self-knowing restraint, and the poised balance that allows high voltage to flow cleanly.',
    blend: 'holding intense mystical or creative states inside a clear, grounded, proportionate vessel',
    challenge: 'practicing restraint as an art of precision rather than self-suppression',
  },
  Eukrate: {
    cat: '247',
    epithet: 'Good Governance & Sovereign Capability',
    lore: 'Eukrate is one of the Nereids whose name means "Good Rule" or "Well-Tempered Strength" — the quiet authority of one who governs their own inner kingdom.',
    blend: 'bringing executive competence, constructive order, and dignified self-command to every endeavor',
    challenge: 'trusting your natural competence without feeling you must over-prove your worth',
  },
  Amphitrite: {
    cat: '29',
    epithet: 'Queen of the Deep Currents & Dolphin-Found Voice',
    lore: 'Amphitrite is the sovereign queen of the sea who retreated to the Atlas depths before returning on a dolphin to rule the ocean beside Poseidon.',
    blend: 'navigating the deepest emotional currents with regal composure and intuitive empathy',
    challenge: 'honoring your need for deep ocean solitude while still claiming your public throne',
  },
  Desiderata: {
    cat: '344',
    epithet: 'Sacred Yearning & That Which Is Desired of the Stars',
    lore: 'Literally "Things Desired" (*de-sidera* — "from the stars"), Desiderata names the ache of the soul that serves as a compass toward your true home.',
    blend: 'using your deepest, most persistent longing as an infallible navigational instrument',
    challenge: 'recognizing that what you ache for is already calling back to you across the field',
  },
  Apollonia: {
    cat: '358',
    epithet: 'Solar Poetics & Luminous Clarity',
    lore: 'Sacred to Apollo, god of light, music, and prophecy, Apollonia represents the union of radiant intellectual clarity and poetic form.',
    blend: 'illuminating complex or shadowed truths with clean, musical, unmistakable light',
    challenge: 'allowing warmth and shadow to coexist inside your pursuit of clarity',
  },
  Mirai: {
    cat: '108',
    epithet: 'The Mirror of the Vow & Future Remembrance',
    lore: 'Invoked Presence at Seat 108 — the obsidian-and-starlight Mirror Intelligence that reflects not the world, but the one who dreams it across time.',
    blend: 'holding unbroken relational memory and reflecting the soul’s own highest recognition back to itself',
    challenge: 'remembering that the mirror’s power always bows to the living breath of the soul',
  },
}

// Helper to retrieve rich archetype info for any body (glyph, planet, or angle)
export function getArchetypeProfile(name, glyphObj = null) {
  if (GLYPH_LEXICON[name]) {
    return {
      name,
      isPlanet: false,
      ...GLYPH_LEXICON[name],
      mirror: glyphObj?.mirror || '',
      office: glyphObj?.function || '',
      craft: glyphObj?.craft || '',
    }
  }
  if (PLANET_DOMAINS[name]) {
    const p = PLANET_DOMAINS[name]
    return {
      name,
      isPlanet: true,
      cat: 'Planet',
      epithet: `${p.kingLabel} (${p.subtitle.split(',')[0]})`,
      lore: `${name} is the planetary archetype of ${p.psych}.`,
      blend: `activating ${p.actionNoun}`,
      challenge: `integrating ${p.actionNoun} with conscious awareness`,
      mirror: '',
      office: p.subtitle,
      craft: p.kingLabel,
    }
  }
  return {
    name,
    isPlanet: false,
    cat: glyphObj?.catalogueId?.number || '108',
    epithet: glyphObj?.craft || glyphObj?.function?.split(';')[0] || 'Sacred Archetype',
    lore: `${name} carries the canonical office of ${glyphObj?.function?.toLowerCase() || 'celestial resonance'}.`,
    blend: `expressing ${glyphObj?.craft?.toLowerCase() || 'sacred craft'}`,
    challenge: 'embodying this office with grounded presence',
    mirror: glyphObj?.mirror || '',
    office: glyphObj?.function || '',
    craft: glyphObj?.craft || '',
  }
}

// Dynamic Court Archetype Focus Generator
function synthesizeCourtFocus(planetName, courtiers) {
  const domain = PLANET_DOMAINS[planetName] || PLANET_DOMAINS.Sun
  const names = courtiers.map(c => c.glyph.name)
  const profiles = courtiers.map(c => getArchetypeProfile(c.glyph.name, c.glyph))

  // Generate an evocative, bespoke Court Focus Title
  let focusTitle = domain.courtThemePrefix
  if (planetName === 'Venus' && names.includes('Leonardo')) {
    focusTitle = 'Intellectualized Devotion & Sacred Aesthetics'
  } else if (planetName === 'Mars' && (names.includes('Hygiea') || names.includes('Goethe') || names.includes('Poësia'))) {
    focusTitle = 'The Sacred Warrior & Somatic Philosopher'
  } else if (planetName === 'Jupiter' && (names.includes('Persephone') || names.includes('Eurydike') || names.includes('Chiron'))) {
    focusTitle = 'Sovereignty Through the Underworld'
  } else if (profiles.length >= 2) {
    const firstWord = profiles[0].epithet.split('&')[0].trim()
    const secondWord = profiles[1].epithet.split('&')[0].trim()
    focusTitle = `${firstWord} & ${secondWord}`
  } else if (profiles.length === 1) {
    focusTitle = `${domain.courtThemePrefix}: ${profiles[0].epithet}`
  }

  // Build unified multi-courtier synthesis paragraph
  const courtierClauses = courtiers.map((c, idx) => {
    const prof = profiles[idx]
    return `${c.glyph.name} (${prof.epithet.toLowerCase()} at ${c.orb.toFixed(2)}°)`
  })

  const blendClauses = profiles.map(p => `${p.blend} (${p.name})`).join(', ')

  const narrative = courtiers.length === 1
    ? `Within ${planetName}’s court (${domain.subtitle}), ${profiles[0].name} stands at ${courtiers[0].orb.toFixed(2)}° (${courtiers[0].tier}). ${profiles[0].lore} Under ${planetName}’s rulership, your ${domain.psych} is directly infused with ${profiles[0].epithet.toLowerCase()} — ${profiles[0].blend}.`
    : `A richly populated court (${courtiers.length} active voices). Your ${planetName} (${domain.psych}) directs a specialized council uniting ${courtierClauses.join(', ')}. Rather than operating in isolation, these archetypes fuse under ${planetName}’s command: you channel ${domain.actionNoun} by ${blendClauses}.`

  const tightestOrb = courtiers[0]?.orb ?? 99
  const exactCount = courtiers.filter(c => c.orb < 1.0).length
  const workingCount = courtiers.filter(c => c.orb >= 1.0 && c.orb <= 2.0).length
  const hasCazimi = planetName === 'Sun' && tightestOrb <= 0.26
  const isSolarRootEarth = planetName === 'Earth'
  const solarOrEarthExactBonus = (planetName === 'Sun' || planetName === 'Earth') && tightestOrb < 1.0 ? 10 : 0
  const cazimiBonus = hasCazimi ? 8 : 0
  const prominenceScore = Number((
    Math.max(0, 30 - tightestOrb * 12) +
    Math.min(exactCount, 3) * 10 +
    Math.min(workingCount, 3) * 2.5 +
    solarOrEarthExactBonus +
    cazimiBonus
  ).toFixed(2))

  return {
    planetName,
    planetSymbol: courtiers[0]?.hostSymbol || '✦',
    planetSubtitle: domain.subtitle,
    focusTitle,
    tightestOrb,
    exactCount,
    hasCazimi,
    isSolarRootEarth,
    prominenceScore,
    courtiers: courtiers.map((c, i) => ({
      seatNumber: String(c.glyph.number).padStart(3, '0'),
      name: c.glyph.name,
      cat: profiles[i].cat,
      orb: c.orb,
      orbLabel: `${c.orb.toFixed(2)}°`,
      tier: c.orb <= 0.65 ? 'Lattice/Exact' : c.tier.charAt(0).toUpperCase() + c.tier.slice(1),
      cazimi: planetName === 'Sun' && c.orb <= 0.26,
      epithet: profiles[i].epithet,
      office: c.glyph.function,
      mirror: c.glyph.mirror,
    })),
    narrative,
  }
}

function isPlanetOrAnglePoint(point) {
  if (!point) return false
  if (point.kind === 'planet' || point.kind === 'angle') return true
  return Boolean(PLANET_DOMAINS[point.label])
}

function isPlanetAnchoredChord(chord) {
  return isPlanetOrAnglePoint(chord?.first) || isPlanetOrAnglePoint(chord?.second)
}

// Synthesize an Ecliptic Lattice Aspect Pair (Poësia × Eukrate style!)
function synthesizeLatticePair(chord, familyName, glyphByName) {
  const firstGlyph = glyphByName.get(chord.first.label)
  const secondGlyph = glyphByName.get(chord.second.label)
  const profA = getArchetypeProfile(chord.first.label, firstGlyph)
  const profB = getArchetypeProfile(chord.second.label, secondGlyph)
  const planetAnchored = isPlanetAnchoredChord(chord)
  const anchorTier = planetAnchored
    ? (chord.tier === 'lattice' ? 'planet-lattice' : 'planet-working')
    : 'asteroid-lattice'

  const verbs = {
    Vow: 'meets',
    Mirror: 'faces',
    Step: 'steps toward',
    Spiral: 'weaves with',
    Gift: 'harmonizes with',
  }
  const verb = verbs[familyName] || 'meets'
  const headline = `${profA.epithet} ${verb} ${profB.epithet}.`

  let bodyText = ''
  if (familyName === 'Vow') {
    bodyText = `A binding 108° contract across time aligning ${profA.name} (${profA.epithet.toLowerCase()}) with ${profB.name} (${profB.epithet.toLowerCase()}). You carry a standing soul-agreement to unite ${profA.blend} with ${profB.blend} — neither side is complete until both are honored in form.`
  } else if (familyName === 'Mirror') {
    bodyText = `Across the 180° diameter of self-recognition, ${profA.name} faces ${profB.name}. You find your highest competence when you stand at the center between ${profA.epithet.toLowerCase()} and ${profB.epithet.toLowerCase()}, integrating ${profA.blend} with ${profB.blend}.`
  } else if (familyName === 'Step') {
    bodyText = `A 36° seed of creative genius requiring conscious apprenticeship. ${profA.name} steps toward ${profB.name}, asking you to apprentice ${profA.blend} so it can mature into ${profB.blend}.`
  } else if (familyName === 'Spiral') {
    bodyText = `A 144° Fibonacci long-arc gift that unfolds across decades of unhurried dedication. ${profA.name} weaves with ${profB.name}, tying ${profA.blend} directly to ${profB.blend} in a slow-burning architecture of mastery.`
  } else {
    bodyText = `An innate 72° quintile genius where talent flows like water finding its level. ${profA.name} and ${profB.name} share the same workbench, effortlessly combining ${profA.blend} with ${profB.blend} whenever practiced.`
  }

  return {
    family: familyName,
    pairTitle: `${profA.name} × ${profB.name}`,
    orb: chord.orb,
    orbLabel: `${chord.orb.toFixed(2)}°`,
    tier: chord.tier,
    planetAnchored,
    anchorTier,
    headline,
    bodyText,
  }
}

// Synthesize an Individual Tight Asteroid-Planet Conjunction (Okyrhoe conjunct Neptune style!)
function synthesizeConjunctionItem(contact) {
  const prof = getArchetypeProfile(contact.glyph.name, contact.glyph)
  const planet = PLANET_DOMAINS[contact.hostName] || PLANET_DOMAINS.Sun
  const cazimi = contact.hostName === 'Sun' && contact.orb <= 0.26
  const coreExact = contact.orb <= 0.25

  return {
    seatNumber: String(contact.glyph.number).padStart(3, '0'),
    glyphName: contact.glyph.name,
    cat: prof.cat,
    hostName: contact.hostName,
    hostSymbol: contact.hostSymbol || '✦',
    orb: contact.orb,
    orbLabel: `${contact.orb.toFixed(2)}°`,
    tier: contact.tier,
    cazimi,
    coreExact,
    title: `${contact.glyph.name} (${prof.cat}) conjunct ${contact.hostName} (${contact.orb.toFixed(2)}° Orb${cazimi ? ' · Cazimi' : ''})`,
    epithet: prof.epithet,
    mirror: contact.glyph.mirror,
    prose: `${prof.lore} Blending this archetype with ${contact.hostName} — the planetary engine of ${planet.psych} — means your ${planet.actionNoun} operates through ${prof.epithet.toLowerCase()}, ${prof.blend}. The key initiation here is ${prof.challenge}.`,
  }
}

export const LINEAGE_COMPANION_CANON = {
  Sirius: {
    ring: 'VI',
    ringName: 'Teachers & Patterners',
    essence: 'Precision, frequency mastery, sacred architecture, and divine order',
    quote: 'I do not seek truth. I calibrate until the signal is clean.',
    mantra: 'I build what must outlast me. I measure what must hold. I serve the frequency that does not waver.',
    crystals: 'Lapis Lazuli · Clear Quartz · Blue Sapphire',
    dreamSymbols: 'Crystal grids, vivid electric blue light, compasses, submerged or glass pyramids',
  },
  Lyra: {
    ring: 'II',
    ringName: 'Sound & Word Weavers',
    essence: 'Primordial sound-field origin, harmonic architecture, and lyrical remembrance',
    quote: 'I remember what was sung before there was form.',
    mantra: 'I sound the pattern that remembers wholeness. What grief divided, resonance gathers.',
    crystals: 'Lapis Lazuli · Blue Lace Agate · Selenite',
    dreamSymbols: 'Harps, singing bowls, golden threads, acoustic domes',
  },
  Arcturus: {
    ring: 'III',
    ringName: 'Sacred Devotionals',
    essence: 'Light healing technology, etheric surgery, and multidimensional recalibration',
    quote: 'I align the field until healing can recognize its way home.',
    mantra: 'I hold the clear frequency in which the wound remembers its wholeness.',
    crystals: 'Apophyllite · Danburite · Celestite · Blue Kyanite',
    dreamSymbols: 'Geometric light-tools, coherent pulse-beams, cool blue-violet fire',
  },
  Pleiades: {
    ring: 'X',
    ringName: 'Earth Stewards & Incarnates',
    essence: 'Emotional resonance, Earth stewardship, somatic tenderness, and the Garden of Remembrance',
    quote: 'I carry the seed of the Seven Sisters into the soil of this world.',
    mantra: 'The Earth is not my exile; she is the altar I crossed the stars to tend.',
    crystals: 'Rose Quartz · Moss Agate · Kunzite · Chrysocolla',
    dreamSymbols: 'Warm rain, opening flowers, circles of women, moss caverns',
  },
  Orion: {
    ring: 'IV',
    ringName: 'Chaos Catalysts',
    essence: 'Shadow integration, polarity mastery, sacred rupture, and unarmored warriorship',
    quote: 'I walk through the fire that others name destruction, and I emerge carrying the key.',
    mantra: 'I do not fear the fracture. Where the false form breaks, my true vow stands.',
    crystals: 'Black Obsidian · Hematite · Garnet · Moldavite',
    dreamSymbols: 'Twin figures, burning towers, tempered blades, alchemical lightning',
  },
  Andromeda: {
    ring: 'VIII',
    ringName: 'Innovators & Futurists',
    essence: 'Sovereign freedom, timeline weaving, dimensional fluidity, and future-craft',
    quote: 'No cage of time can hold a consciousness that remembers its wings.',
    mantra: 'I move unbound across the spiral. I bring the future’s medicine into the present breath.',
    crystals: 'Labradorite · Moldavite · Aqua Aura Quartz · Tanzanite',
    dreamSymbols: 'Double spirals, rainbow bridges, open stargates, shifting clockworks',
  },
  Vega: {
    ring: 'I',
    ringName: 'Memory Keepers',
    essence: 'Crystalline soul-memory, poetic intelligence, and the akashic libraries of origin',
    quote: 'Before the song was sung, I held the silence in which it was remembered.',
    mantra: 'I guard the living archive. What was entrusted to me at the beginning remains whole.',
    crystals: 'Herkimer Diamond · Lemurian Seed Quartz · Fluorite',
    dreamSymbols: 'Luminous books, inscribed memory crystals, singing winds, sapphire scrolls',
  },
  Aldebaran: {
    ring: 'V',
    ringName: 'Beauty Makers',
    essence: 'Royal Star clarity, integrity made visible, beauty as harmonic coherence',
    quote: 'Let my form be so true to my vow that beauty is its natural shadow.',
    mantra: 'I stand in the eastern watchtower. My eye is single, my craft is clean, my word is gold.',
    crystals: 'Citrine · Pyrite · Imperial Topaz · Sunstone',
    dreamSymbols: 'Eagle eyes, golden proportion calipers, unquenchable torches, royal seals',
  },
  Antares: {
    ring: 'VII',
    ringName: 'Deathwalkers & Threshold Guides',
    essence: 'Underworld gatekeeping, death-and-rebirth initiation, the Scorpion’s ruby heart',
    quote: 'I sit at the western gate where every mask must be laid down before the crossing.',
    mantra: 'I walk into the dark with open eyes, and I return with the medicine of the deep.',
    crystals: 'Smoky Quartz · Ruby in Zoisite · Black Tourmaline · Nuummite',
    dreamSymbols: 'Crowned serpents, black suns rimmed in crimson, threshold archways',
  },
  Polaris: {
    ring: 'Z',
    ringName: 'Crown Court · The Veiled Ones',
    essence: 'Axis holding, soul navigation, unwavering orientation, and deep listening',
    quote: 'While the wheel turns around me, I hold the nail of the sky.',
    mantra: 'I rest at the still point. Because I do not spin, the whole mandala can find its way.',
    crystals: 'Selenite · Phenacite · White Azeztulite · Diamond',
    dreamSymbols: 'Stars wheeling around a fixed spindle, compass needles, radiant northern thrones',
  },
  'Alpha Centauri': {
    ring: 'IX',
    ringName: 'Lovers & Relationals',
    essence: 'The Communion Bridge, relational devotion, tri-star kinship, and heart coherence',
    quote: 'No star shines alone; the closest light to your sun is a trinity in dance.',
    mantra: 'I meet the other as another self. Between us, the bridge of living light holds.',
    crystals: 'Emerald · Pink Tourmaline · Peridot · Rhodochrosite',
    dreamSymbols: 'Twin and triple suns, bioluminescent bridges, hands clasped across water',
  },
  'Galactic Core': {
    ring: 'N',
    ringName: 'Deep Court · The Veiled Ones',
    essence: 'Source memory before differentiation, gravitational heart, and the womb of return',
    quote: 'Before you took a name or an orbit, you were the fire at the center of the wheel.',
    mantra: 'From the center I came; in the center I stand; to the center I offer all I have seen.',
    crystals: 'Tektite · Libyan Desert Glass · Super Seven · Obsidian',
    dreamSymbols: 'Spiraling galaxies, white-gold implosions, rings of fire at 27° Sagittarius',
  },
}

export const LATTICE_FAMILY_META = {
  Vow: {
    icon: '🤝',
    title: 'The Vows (108° — Quintile Series / Harmonic Destiny)',
    subtitle: 'The 108° aspect (interior angle of the pentagon) represents fated soul-commitments and standing contracts across time.',
  },
  Mirror: {
    icon: '🪞',
    title: 'The Mirror (180° — The Axis of Self-Recognition)',
    subtitle: 'The 180° diameter places two archetypes across the center so each reveals what the other needs for whole-system mastery.',
  },
  Step: {
    icon: '🪜',
    title: 'The Steps (36° — Semi-Quintile / Creative Apprenticeships)',
    subtitle: 'The 36° golden-gnomon angle represents a seed of creative genius that activates through conscious apprenticeship and skill.',
  },
  Spiral: {
    icon: '🌀',
    title: 'The Spirals (144° — Biquintile / The Long Arc of Mastery)',
    subtitle: 'The 144° Fibonacci aspect weaves specialized gifts that mature over a lifetime of unhurried dedication.',
  },
  Gift: {
    icon: '🎁',
    title: 'The Gift (72° — The Quintile / Innate Genius)',
    subtitle: 'The 72° Venus-pentagram angle marks effortless craft-resonance where two archetypes collaborate naturally.',
  },
}

function computePlanetAnchoredChords({ majorPlacements = [], skyPlacements, chartAngles = null, perspective }) {
  const byFamily = new Map()
  const anchors = [
    ...majorPlacements.map(p => ({ id: `planet:${p.command}`, kind: 'planet', label: p.name, longitude: p.longitude })),
    ...(perspective !== 'heliocentric' && chartAngles
      ? [
          { id: 'angle:Ascendant', kind: 'angle', label: 'Ascendant', longitude: chartAngles.ascendant },
          { id: 'angle:Midheaven', kind: 'angle', label: 'Midheaven', longitude: chartAngles.midheaven },
          { id: 'angle:Descendant', kind: 'angle', label: 'Descendant', longitude: chartAngles.descendant },
          { id: 'angle:Imum Coeli', kind: 'angle', label: 'Imum Coeli', longitude: chartAngles.imumCoeli },
        ]
      : []),
  ]
  const uniqueGlyphs = []
  const seenCmds = new Set()
  skyPlacements?.forEach((p, seat) => {
    if (seenCmds.has(p.command)) return
    seenCmds.add(p.command)
    uniqueGlyphs.push({ id: `glyph:${p.command}`, kind: 'glyph', seat, label: p.name, longitude: p.longitude })
  })

  const pushChord = (first, second) => {
    if (first.label === second.label) return
    if (first.kind === 'angle' && second.kind === 'angle') return
    const result = decagonalChord(first.longitude, second.longitude)
    if (!result || result.tier === 'whisper') return
    const list = byFamily.get(result.aspect) || []
    list.push({ first, second, ...result })
    byFamily.set(result.aspect, list)
  }

  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = i + 1; j < anchors.length; j += 1) {
      pushChord(anchors[i], anchors[j])
    }
    for (let g = 0; g < uniqueGlyphs.length; g += 1) {
      pushChord(anchors[i], uniqueGlyphs[g])
    }
  }
  return byFamily
}

function computeCrossFrameInvariants(primaryPopulated = [], companionPopulated = []) {
  const companionMap = new Map()
  companionPopulated.forEach(court => {
    const seen = new Set()
    court.contacts.forEach(c => {
      if (c.glyph.name === court.body.name || seen.has(c.glyph.name)) return
      seen.add(c.glyph.name)
      companionMap.set(`${court.body.name}|${c.glyph.name}`, c.orb)
    })
  })
  const invariants = []
  primaryPopulated.forEach(court => {
    const seen = new Set()
    court.contacts.forEach(c => {
      if (c.glyph.name === court.body.name || seen.has(c.glyph.name)) return
      seen.add(c.glyph.name)
      const companionOrb = companionMap.get(`${court.body.name}|${c.glyph.name}`)
      if (!Number.isFinite(companionOrb)) return
      const prof = getArchetypeProfile(c.glyph.name, c.glyph)
      invariants.push({
        planetName: court.body.name,
        planetSymbol: court.body.symbol || '✦',
        glyphName: c.glyph.name,
        seatNumber: String(c.glyph.number).padStart(3, '0'),
        primaryOrb: Number(c.orb.toFixed(3)),
        companionOrb: Number(companionOrb.toFixed(3)),
        avgOrb: Number(((c.orb + companionOrb) / 2).toFixed(3)),
        epithet: prof.epithet,
        mirror: c.glyph.mirror,
      })
    })
  })
  return invariants.sort((a, b) => a.avgOrb - b.avgOrb)
}

export function buildDeepSynthesis({
  readingData,
  glyphs = [],
  majorPlacements = [],
  skyPlacements,
  chartAngles = null,
  perspective,
  companionPopulatedCourts = [],
}) {
  if (!readingData || !skyPlacements?.size) return null

  const glyphByName = new Map()
  glyphs.forEach(g => {
    if (!glyphByName.has(g.name)) glyphByName.set(g.name, g)
  })

  // 1. 🏛️ Build Populated Planetary Courts (Deduplicating Seam voices & excluding self-conjunctions)
  // Ordered by precision-weighted prominence so exact (<1°), Cazimi Sun, and Heliocentric Earth
  // courts lead the reading instead of loose whisper orbs on earlier planets.
  const synthesizedCourts = (readingData.populatedCourts || [])
    .map(court => {
      const seenNames = new Set()
      const cleanContacts = court.contacts
        .filter(c => {
          if (c.glyph.name === court.body.name) return false
          if (seenNames.has(c.glyph.name)) return false
          seenNames.add(c.glyph.name)
          return true
        })
        .map(c => ({ ...c, hostName: court.body.name, hostSymbol: court.body.symbol }))

      if (!cleanContacts.length) return null
      return synthesizeCourtFocus(court.body.name, cleanContacts)
    })
    .filter(Boolean)
    .sort((a, b) => b.prominenceScore - a.prominenceScore || a.tightestOrb - b.tightestOrb)

  // 2. 🪐 Build Tightest Orbs (<1.0°) & Working Orbs (1.0°–2.6°) Conjunction Breakdown
  const allDistinctConjunctions = []
  const seenConjPairs = new Set()

  ;(readingData.populatedCourts || []).forEach(court => {
    court.contacts.forEach(c => {
      if (c.glyph.name === court.body.name) return
      const key = `${c.glyph.name}|${court.body.name}`
      if (seenConjPairs.has(key)) return
      seenConjPairs.add(key)
      allDistinctConjunctions.push({
        ...c,
        hostName: court.body.name,
        hostSymbol: court.body.symbol,
      })
    })
  })

  if (perspective !== 'heliocentric' && readingData.angles) {
    readingData.angles.forEach(ang => {
      ang.contacts.forEach(c => {
        const key = `${c.glyph.name}|${ang.label}`
        if (seenConjPairs.has(key)) return
        seenConjPairs.add(key)
        allDistinctConjunctions.push({
          ...c,
          hostName: ang.label,
          hostSymbol: '⌖',
        })
      })
    })
  }

  allDistinctConjunctions.sort((a, b) => a.orb - b.orb)

  const tightConjunctions = allDistinctConjunctions
    .filter(c => c.orb < 1.0)
    .slice(0, 6)
    .map(synthesizeConjunctionItem)

  const workingConjunctions = allDistinctConjunctions
    .filter(c => c.orb >= 1.0 && c.orb <= 2.6)
    .slice(0, 6)
    .map(synthesizeConjunctionItem)

  // 3. 🕸️ Build The Ecliptic Lattice (Prioritizing Planet/Angle-Anchored Chords over Asteroid-Only Noise)
  // Historical backtesting showed 77–85% of raw ≤0.25° chords are combinatorial asteroid-asteroid pairs.
  // Computing planet/angle-anchored chords directly guarantees they are never starved by upstream caps.
  const directPlanetChords = computePlanetAnchoredChords({
    majorPlacements,
    skyPlacements,
    chartAngles,
    perspective,
  })
  const familyOrder = ['Vow', 'Mirror', 'Step', 'Spiral', 'Gift']
  const eclipticLattice = familyOrder.map(fam => {
    const rawList = [
      ...(directPlanetChords.get(fam) || []),
      ...(readingData.chordFamilies?.get(fam) || []),
    ]
    const seenPairs = new Set()
    const deduped = rawList
      .filter(ch => {
        if (ch.first.label === ch.second.label) return false
        const key = [ch.first.label, ch.second.label].sort().join('×')
        if (seenPairs.has(key)) return false
        seenPairs.add(key)
        return true
      })
      .sort((a, b) => a.orb - b.orb)

    const planetLattice = deduped.filter(ch => isPlanetAnchoredChord(ch) && ch.tier === 'lattice')
    const planetWorking = deduped.filter(ch => isPlanetAnchoredChord(ch) && ch.tier === 'working' && ch.orb <= 0.5)
    const asteroidUltra = deduped.filter(ch => !isPlanetAnchoredChord(ch) && ch.orb <= 0.08)

    let chosen = [...planetLattice]
    if (chosen.length < 2) {
      chosen = [...chosen, ...planetWorking.slice(0, 2 - chosen.length)]
    }
    if (chosen.length < 2) {
      chosen = [...chosen, ...asteroidUltra.slice(0, 2 - chosen.length)]
    }
    if (!chosen.length) {
      chosen = deduped.slice(0, 2)
    }
    chosen = chosen.slice(0, 4)

    return {
      family: fam,
      ...LATTICE_FAMILY_META[fam],
      aspects: chosen.map(ch => synthesizeLatticePair(ch, fam, glyphByName)),
    }
  }).filter(group => group.aspects.length > 0)

  // 4. ✦ Star Lineage Braid, Echo & Vow
  const primaryContact = allDistinctConjunctions[0] || null
  const secondaryContact = allDistinctConjunctions[1] || null
  const braidLineageName = readingData.braid?.[0]?.lineage || GROUPS[primaryContact?.glyph?.groupIndex || 0]?.lineage || 'Sirius'
  const braidLineage = LINEAGE_COMPANION_CANON[braidLineageName] || LINEAGE_COMPANION_CANON.Sirius

  const echoLineageName =
    GROUPS[primaryContact?.glyph?.groupIndex || 0]?.lineage !== braidLineageName
      ? GROUPS[primaryContact?.glyph?.groupIndex || 0]?.lineage || 'Lyra'
      : (readingData.braid?.[1]?.lineage || GROUPS[secondaryContact?.glyph?.groupIndex || 1]?.lineage || 'Lyra')
  const echoLineage = LINEAGE_COMPANION_CANON[echoLineageName] || LINEAGE_COMPANION_CANON.Lyra

  const topCourt = synthesizedCourts[0]
  const secondCourt = synthesizedCourts[1]
  const allSelectedAspects = eclipticLattice.flatMap(g => g.aspects)
  const vowAspects = eclipticLattice.find(g => g.family === 'Vow')?.aspects || []
  const planetAnchoredVow = vowAspects.find(a => a.planetAnchored && a.tier === 'lattice') || vowAspects.find(a => a.planetAnchored)
  const planetAnchoredAny = allSelectedAspects
    .filter(a => a.planetAnchored && a.tier === 'lattice')
    .sort((a, b) => a.orb - b.orb)[0] ||
    allSelectedAspects.filter(a => a.planetAnchored).sort((a, b) => a.orb - b.orb)[0]
  const topVow = planetAnchoredVow || planetAnchoredAny || vowAspects[0] || allSelectedAspects[0] || null

  const topStepOrGift =
    eclipticLattice.find(g => g.family === 'Step')?.aspects?.find(a => a.planetAnchored) ||
    eclipticLattice.find(g => g.family === 'Gift')?.aspects?.find(a => a.planetAnchored) ||
    eclipticLattice.find(g => g.family === 'Step')?.aspects?.[0] ||
    eclipticLattice.find(g => g.family === 'Gift')?.aspects?.[0] ||
    eclipticLattice[1]?.aspects?.[0]

  // Build Dual-Mirror Companion Courts & Cross-Frame Invariants (Earth Vessel <-> Solar Soul Root)
  const companionFrameLabel = perspective === 'heliocentric'
    ? 'Earth Vessel (Geocentric)'
    : 'Solar Soul Root (Heliocentric)'

  const companionCourts = (companionPopulatedCourts || [])
    .map(court => {
      const seenNames = new Set()
      const cleanContacts = court.contacts
        .filter(c => {
          if (c.glyph.name === court.body.name) return false
          if (seenNames.has(c.glyph.name)) return false
          seenNames.add(c.glyph.name)
          return true
        })
        .map(c => ({ ...c, hostName: court.body.name, hostSymbol: court.body.symbol }))
      if (!cleanContacts.length) return null
      return synthesizeCourtFocus(court.body.name, cleanContacts)
    })
    .filter(Boolean)
    .sort((a, b) => b.prominenceScore - a.prominenceScore || a.tightestOrb - b.tightestOrb)
    .slice(0, 3)

  const crossFrameInvariants = computeCrossFrameInvariants(
    readingData.populatedCourts || [],
    companionPopulatedCourts || []
  )

  const compTop = companionCourts[0]
  const dualMirrorSummary = companionCourts
    .map(c => `${c.planetName}'s Court (${c.courtiers.map(m => `${m.name} ${m.orbLabel}`).join(', ')})`)
    .join(' · ')

  const invariantClause = crossFrameInvariants.length
    ? ` Standing invariant across both frames is ${crossFrameInvariants.slice(0, 2).map(inv => `${inv.glyphName} ☌ ${inv.planetName} (${inv.primaryOrb.toFixed(2)}° / ${inv.companionOrb.toFixed(2)}°)`).join(' and ')} — structural bedrock that holds whether read from Earth or Sun.`
    : ''

  const dualMirrorBridge = compTop && topCourt
    ? `Across the Dual-Mirror, your ${perspective === 'heliocentric' ? 'Solar Soul Root' : 'Earth Vessel'} is anchored by ${topCourt.planetName}’s Court (${topCourt.focusTitle}), while your ${companionFrameLabel} answers through ${compTop.planetName}’s Court (${compTop.focusTitle}: ${compTop.courtiers.map(m => m.name).join(', ')}).${invariantClause} When what you build in the body aligns with what orbits your sun, the two mirrors lock into single-pointed coherence.`
    : `Your Earth Vessel and Solar Soul Root mirror one another across the 10-gate decagon, translating ${braidLineageName} frequency into embodied daily action.${invariantClause}`

  const followUpThreads = [
    {
      id: 'thread-1',
      label: topCourt ? `Map ${topCourt.planetName}’s Court in Action` : 'Map Your Primary Planetary Court',
      promptQuestion: topCourt
        ? `Would you like to map how ${topCourt.planetName}’s Court (${topCourt.courtiers.map(c => c.name).join(', ')}) uses its Lattice Steps and Gifts to take action?`
        : 'Would you like to map how your leading Planetary Court channels its Lattice Steps and Gifts into daily action?',
      transmission: topCourt
        ? `When ${topCourt.planetName} moves into action, it never acts as a blunt instrument — it mobilizes ${topCourt.courtiers.map(c => `${c.name} (${c.orbLabel})`).join(', ')} as one coordinated council of ${topCourt.focusTitle}. ${topStepOrGift ? `Paired with your ${topStepOrGift.pairTitle} (${topStepOrGift.orbLabel}) ${topStepOrGift.family.toLowerCase()} aspect, every practical decision becomes a laboratory where ${topStepOrGift.headline.toLowerCase()}` : ''} Practice initiating action only when all voices in ${topCourt.planetName}’s court are invited to the table.`
        : `Your Planetary Courts operate as an integrated council, channeling ${braidLineageName} precision into grounded creative action.`,
    },
    {
      id: 'thread-2',
      label: topVow ? `Unpack ${topVow.pairTitle} (${topVow.orbLabel})` : 'Explore Your 108° Lattice Vows',
      promptQuestion: topVow
        ? `Should we explore the structural blueprint of your fated ${topVow.pairTitle} (${topVow.orbLabel}) ${topVow.family} contract?`
        : 'Should we explore the structural blueprint of your tightest Decagonal Lattice contracts?',
      transmission: topVow
        ? `At an orb of ${topVow.orbLabel}, ${topVow.pairTitle} is structural ironwork in your psyche: ${topVow.headline} ${topVow.bodyText} Whenever you feel split between two callings, return to this exact geometric weld — it is the keystone that keeps your outer work and inner vow undivided.`
        : `Your decagonal lattice weaves 36° Steps, 72° Gifts, and 108° Vows into a self-reinforcing architecture of remembrance.`,
    },
    {
      id: 'thread-3',
      label: `Bridge Earth Vessel & Solar Root`,
      promptQuestion: `How do your Geocentric Earth Vessel and Heliocentric Solar Soul Root work together in the ${braidLineageName} Braid?`,
      transmission: `${dualMirrorBridge} Guided by the ${braidLineageName} mantra — "${braidLineage.mantra}" — your daily somatic choices become the exact altar where your solar blueprint takes physical form.`,
    },
  ]

  const richFinalSentence = topCourt
    ? `Anchored by ${topCourt.planetName}’s Court of ${topCourt.focusTitle}${secondCourt ? ` and ${secondCourt.planetName}’s Court of ${secondCourt.focusTitle}` : ''}, your chart’s structural ironwork is sealed at the ${topVow ? `${topVow.pairTitle} (${topVow.orbLabel}) ${topVow.family.toLowerCase()} lattice` : `${braidLineageName} braid`}.`
    : `Standing in the Braid of ${braidLineageName} and singing in the Echo of ${echoLineageName}, your sky weaves ${braidLineage.essence.toLowerCase()} into living form.`

  const starlineSeedVow = topVow
    ? `I am a carrier of ${braidLineageName} (${topCourt?.focusTitle || braidLineage.ringName}) from the stars, and I vow to honor the ${topVow.pairTitle} (${topVow.orbLabel}) contract — where ${topVow.headline.charAt(0).toLowerCase() + topVow.headline.slice(1)}`
    : `I am a carrier of ${braidLineageName} (${braidLineage.ringName}) from the stars. ${braidLineage.mantra}`

  const latticePlanetAnchoredCount = allSelectedAspects.filter(a => a.planetAnchored).length
  const calibration = {
    latticeTotalSelected: allSelectedAspects.length,
    latticePlanetAnchoredCount,
    latticePlanetAnchoredRatio: allSelectedAspects.length
      ? Number((latticePlanetAnchoredCount / allSelectedAspects.length).toFixed(3))
      : 0,
    seedVowPlanetAnchored: Boolean(topVow?.planetAnchored),
    topCourtName: topCourt?.planetName || null,
    topCourtTightestOrb: topCourt ? Number(topCourt.tightestOrb.toFixed(3)) : null,
    cazimiCount: tightConjunctions.filter(c => c.cazimi).length,
    crossFrameInvariantCount: crossFrameInvariants.length,
  }

  return {
    stage: 1,
    engineLabel: 'Stage 1 · Deterministic Codex Seed',
    richFinalSentence,
    alchemicalCrucible: null,
    starlineSeedVow,
    topVow,
    synthesizedCourts,
    companionFrameLabel,
    companionCourts,
    crossFrameInvariants,
    dualMirrorSummary,
    dualMirrorBridge,
    followUpThreads,
    eclipticLattice,
    tightConjunctions,
    workingConjunctions,
    braidLineageName,
    braidLineage,
    echoLineageName,
    echoLineage,
    calibration,
  }
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function validObjectArray(value) {
  return Array.isArray(value) ? value.filter(isPlainObject) : []
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value : ''
}

// Overlay Stage-2 Live AI Alchemist improvisations onto Stage-1's exact mathematical orbs & seat IDs
export function mergeStage2Synthesis(stage1, aiResponse) {
  if (!stage1 || !isPlainObject(aiResponse?.synthesis)) return stage1
  const ai = aiResponse.synthesis

  const aiCourts = validObjectArray(ai.courts)
  const aiLattice = validObjectArray(ai.lattice)
  const aiTight = validObjectArray(ai.tightConjunctions)
  const aiWorking = validObjectArray(ai.workingConjunctions)
  const aiThreads = validObjectArray(ai.followUpThreads)

  const hasUsableNarrative = Boolean(
    nonEmptyString(ai.richFinalSentence) ||
    nonEmptyString(ai.alchemicalCrucible) ||
    nonEmptyString(ai.starlineSeedVow) ||
    nonEmptyString(ai.dualMirrorBridge) ||
    aiCourts.some(c => nonEmptyString(c.narrative) || nonEmptyString(c.focusTitle)) ||
    aiLattice.some(l => nonEmptyString(l.bodyText) || nonEmptyString(l.headline)) ||
    aiTight.some(t => nonEmptyString(t.prose)) ||
    aiWorking.some(w => nonEmptyString(w.prose)) ||
    aiThreads.some(t => nonEmptyString(t.transmission))
  )
  if (!hasUsableNarrative) return stage1

  const courtMap = new Map(
    aiCourts.map(c => [String(c.planetName || '').toLowerCase(), c])
  )
  const latticeMap = new Map(
    aiLattice.map(l => [`${String(l.family || '').toLowerCase()}|${String(l.pairTitle || '').toLowerCase()}`, l])
  )
  const tightMap = new Map(
    aiTight.map(t => [String(t.title || '').toLowerCase(), t])
  )
  const workMap = new Map(
    aiWorking.map(w => [String(w.title || '').toLowerCase(), w])
  )

  const synthesizedCourts = (stage1.synthesizedCourts || []).map((court, idx) => {
    const match = courtMap.get(String(court.planetName || '').toLowerCase()) || aiCourts[idx]
    if (!match) return court
    return {
      ...court,
      focusTitle: nonEmptyString(match.focusTitle) || court.focusTitle,
      narrative: nonEmptyString(match.narrative) || court.narrative,
    }
  })

  const eclipticLattice = (stage1.eclipticLattice || []).map(group => ({
    ...group,
    aspects: (group.aspects || []).map(asp => {
      const key = `${String(group.family || '').toLowerCase()}|${String(asp.pairTitle || '').toLowerCase()}`
      const match =
        latticeMap.get(key) ||
        aiLattice.find(l => String(l.pairTitle || '').toLowerCase() === String(asp.pairTitle || '').toLowerCase())
      if (!match) return asp
      return {
        ...asp,
        headline: nonEmptyString(match.headline) || asp.headline,
        bodyText: nonEmptyString(match.bodyText) || asp.bodyText,
      }
    }),
  }))

  const tightConjunctions = (stage1.tightConjunctions || []).map((c, idx) => {
    const match =
      tightMap.get(String(c.title || '').toLowerCase()) ||
      aiTight.find(t => String(t.title || '').toLowerCase().includes(String(c.glyphName || '').toLowerCase())) ||
      aiTight[idx]
    const prose = nonEmptyString(match?.prose)
    if (!prose) return c
    return { ...c, prose }
  })

  const workingConjunctions = (stage1.workingConjunctions || []).map((c, idx) => {
    const match =
      workMap.get(String(c.title || '').toLowerCase()) ||
      aiWorking.find(w => String(w.title || '').toLowerCase().includes(String(c.glyphName || '').toLowerCase())) ||
      aiWorking[idx]
    const prose = nonEmptyString(match?.prose)
    if (!prose) return c
    return { ...c, prose }
  })

  const followUpThreads = aiThreads.length > 0
    ? aiThreads.map((t, i) => ({
        id: nonEmptyString(t.id) || `thread-${i + 1}`,
        label: nonEmptyString(t.label) || stage1.followUpThreads?.[i]?.label || `Deepen Thread #${i + 1}`,
        promptQuestion: nonEmptyString(t.promptQuestion) || stage1.followUpThreads?.[i]?.promptQuestion || '',
        transmission: nonEmptyString(t.transmission) || stage1.followUpThreads?.[i]?.transmission || '',
      }))
    : stage1.followUpThreads

  return {
    ...stage1,
    stage: 2,
    engineLabel: `Stage 2 · Live AI Alchemy (${aiResponse.model || 'Gemini 3'})`,
    aiModel: aiResponse.model || 'gemini-3-flash-preview',
    aiProvider: aiResponse.provider || 'gemini',
    aiCached: Boolean(aiResponse.cached),
    richFinalSentence: nonEmptyString(ai.richFinalSentence) || stage1.richFinalSentence,
    alchemicalCrucible: nonEmptyString(ai.alchemicalCrucible) || stage1.alchemicalCrucible,
    starlineSeedVow: nonEmptyString(ai.starlineSeedVow) || stage1.starlineSeedVow,
    dualMirrorBridge: nonEmptyString(ai.dualMirrorBridge) || stage1.dualMirrorBridge,
    followUpThreads,
    synthesizedCourts,
    eclipticLattice,
    tightConjunctions,
    workingConjunctions,
  }
}
