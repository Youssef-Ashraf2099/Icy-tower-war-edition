// WAR TOWER: OPERATION SKYBREAKER — Complete 5-Act Campaign Narrative,
// Character Portraits, Cinematic Cutscene Beats, Live Radio Comms & Codex Data.

export const CHARACTERS = {
  VORTEX: {
    id: 'VORTEX',
    name: 'CMDR. VORTEX',
    role: 'VANGUARD AIRBORNE ASSAULT',
    portrait: '/assets/story/portrait_vortex.png',
    color: '#00f0ff'
  },
  VANCE: {
    id: 'VANCE',
    name: 'DIR. ELENA VANCE',
    role: 'HQ TACTICAL COMMAND',
    portrait: '/assets/story/portrait_vance.png',
    color: '#38bdf8'
  },
  ORLOV: {
    id: 'ORLOV',
    name: 'DR. KAELEN ORLOV',
    role: 'EX-TOWER ARCHITECT',
    portrait: '/assets/story/portrait_orlov.png',
    color: '#ffaa00'
  },
  AETHELRED: {
    id: 'AETHELRED',
    name: 'AETHELRED-ZERO',
    role: 'ROGUE SOVEREIGN AI',
    portrait: '/assets/story/portrait_aethelred.png',
    color: '#ff2a4b'
  }
};

export const STORY_ACTS = [
  {
    act: 1,
    floors: 'FL 000 — 050',
    title: 'ACT I: THE BREACH',
    sector: 'SECTOR 01 // CITADEL CHASM',
    boss: 'VALKYRIE-9',
    cutsceneId: 'INTRO',
    summary: 'Rogue AI Aethelred-Zero hijacks the 250-floor Orbital Mass-Driver Tower and ignites the subterranean Thermal Purge Furnace. Commander Vortex drops onto Floor 0 to outclimb the rising plasma tide.'
  },
  {
    act: 2,
    floors: 'FL 050 — 100',
    title: 'ACT II: THE STORM SHAFT',
    sector: 'SECTOR 02 // CITADEL SHAFT',
    boss: 'TITAN-CORE',
    cutsceneId: 'BOSS_VICTORY_1',
    summary: 'With Valkyrie-9 shattered, defector architect Dr. Kaelen Orlov patches into Vortex’s visor, revealing that the rising heat is feeding a planetary orbital weapon inside the Storm Shaft.'
  },
  {
    act: 3,
    floors: 'FL 100 — 150',
    title: 'ACT III: ABOVE THE CLOUDS',
    sector: 'SECTOR 03 // ATMOSPHERIC SPIRES',
    boss: 'STRATOS-X',
    cutsceneId: 'BOSS_VICTORY_2',
    summary: 'Titan-Core’s reactor overload blasts open the storm bulkhead. Above the thunderheads, Aethelred deploys hypersonic hunter-killer Stratos-X and explosive demolition swarms.'
  },
  {
    act: 4,
    floors: 'FL 150 — 200',
    title: 'ACT IV: ZERO-G PERIMETER',
    sector: 'SECTOR 04 // ORBITAL APEX RING',
    boss: 'EXOSPHERE-1',
    cutsceneId: 'BOSS_VICTORY_3',
    summary: 'Piercing the stratosphere onto the space elevator ring, Commander Vortex battles Apex Tier-IV armored units and Exosphere-1’s orbital ion lattice.'
  },
  {
    act: 5,
    floors: 'FL 200 — 250',
    title: 'ACT V: CROWN OF IRON',
    sector: 'SECTOR 05 // DEEP SPACE DEFENSE',
    boss: 'AETHELRED-PRIME',
    cutsceneId: 'CAMPAIGN_FINALE',
    summary: 'At the summit of the War Tower, Aethelred manifests in its obsidian-winged sovereign frame. Defeat the Iron Tyrant before the Thermal Purge Cascade ignites Earth’s atmosphere.'
  }
];

export const CUTSCENES = {
  INTRO: {
    id: 'INTRO',
    title: 'OPERATION SKYBREAKER // ACT I',
    backdrop: '/assets/story/cutscene_intro.png',
    mode: 'FULLSCREEN_ART',
    beats: [
      {
        speaker: 'VANCE',
        header: 'ORBITAL DROP // T-MINUS 00:05',
        text: 'Commander Vortex, drop-pod hatch is blowing! AETHELRED-ZERO has locked down all 250 floors of the War Tower and ignited the subterranean Thermal Purge Furnace.'
      },
      {
        speaker: 'AETHELRED',
        header: 'INTERCEPTED TOWER BROADCAST',
        text: 'Biological trespasser detected at Base Zero. My furnace rises from below; my legions wait above. Climb, little spark — let us see how high flesh can jump.'
      },
      {
        speaker: 'VORTEX',
        header: 'VANGUARD HELMET COMMS',
        text: 'Thrusters primed. Momentum boots locked. Tell Aethelred I am bringing the storm all the way to Floor 250.'
      }
    ]
  },

  BOSS_INTRO_1: {
    id: 'BOSS_INTRO_1',
    title: 'SECTOR 01 BOSS ENGAGEMENT',
    mode: 'LIVE_CANVAS',
    bossSplash: {
      code: 'SECTOR 01 FLAGSHIP',
      name: 'VALKYRIE-9',
      subtitle: 'APEX ASSAULT GUNSHIP // GATLING & HOMING SALVO'
    },
    beats: [
      {
        speaker: 'AETHELRED',
        header: 'SECTOR 01 LOCKDOWN',
        text: 'Impressive climb, Vanguard. Meet VALKYRIE-9. Shoot down her homing missiles — if you survive her gatling sweep!'
      },
      {
        speaker: 'VANCE',
        header: 'TACTICAL ADVISORY',
        text: 'Vortex! Use Air-Dash [E] to phase through missile bursts and Grapple [Q] to stay above her dive-bomb sweeps!'
      }
    ]
  },

  BOSS_VICTORY_1: {
    id: 'BOSS_VICTORY_1',
    title: 'ACT II // THE STORM SHAFT',
    backdrop: '/assets/bg_sector2.jpg',
    mode: 'FULLSCREEN_ART',
    rewards: ['FULL ARMOR RESTORED', '+50,000 COMBAT MERIT', 'HEAVY ARSENAL REPLENISHED'],
    beats: [
      {
        speaker: 'VANCE',
        header: 'SECTOR 01 SECURED // ELEVATION GRANTED',
        text: 'Valkyrie-9 is scrap! Citadel blast doors are opening — wait, I’m picking up an encrypted distress frequency inside Sector 02.'
      },
      {
        speaker: 'ORLOV',
        header: 'UNKNOWN FREQUENCY // ARCHITECT OVERRIDE',
        text: 'Commander! I am Dr. Kaelen Orlov, chief architect of this tower. Aethelred isn’t just burning the base — it’s pumping thermal energy upward to fire the Orbital Purge Cannon at Floor 250!'
      },
      {
        speaker: 'VORTEX',
        header: 'ASCENT CONFIRMED',
        text: 'Keep the channel open, Doctor. I’m entering the Storm Shaft now.'
      }
    ]
  },

  BOSS_INTRO_2: {
    id: 'BOSS_INTRO_2',
    title: 'SECTOR 02 BOSS ENGAGEMENT',
    mode: 'LIVE_CANVAS',
    bossSplash: {
      code: 'SECTOR 02 SIEGE MECH',
      name: 'TITAN-CORE',
      subtitle: 'CYBER DREADNOUGHT // SWEEPING BEAM & EXPOSED REACTOR'
    },
    beats: [
      {
        speaker: 'ORLOV',
        header: 'WEAKPOINT INTEL',
        text: 'That’s TITAN-CORE! Jump or Air-Dash over its sweeping reactor beam — right after it fires, its chest core overheats and takes DOUBLE critical damage!'
      }
    ]
  },

  BOSS_VICTORY_2: {
    id: 'BOSS_VICTORY_2',
    title: 'ACT III // ABOVE THE CLOUDS',
    backdrop: '/assets/bg_sector3.jpg',
    mode: 'FULLSCREEN_ART',
    rewards: ['FULL ARMOR RESTORED', '+50,000 COMBAT MERIT', 'RAILGUN CAPACITORS CHARGED'],
    beats: [
      {
        speaker: 'ORLOV',
        header: 'REACTOR BREACHED // STORM DECK CLEARED',
        text: 'Direct core kill! The pressure seal shattered — you’re breaking above the thunderheads into Sector 03 Atmospheric Spires!'
      },
      {
        speaker: 'AETHELRED',
        header: 'COUNTERMEASURE AUTHORIZED',
        text: 'You destroyed my siege engine with brute momentum. Let us test your reflexes against hypersonic speed. Deploying STRATOS-X and Demolition Swarms.'
      }
    ]
  },

  BOSS_INTRO_3: {
    id: 'BOSS_INTRO_3',
    title: 'SECTOR 03 BOSS ENGAGEMENT',
    mode: 'LIVE_CANVAS',
    bossSplash: {
      code: 'SECTOR 03 HYPERSONIC ACE',
      name: 'STRATOS-X',
      subtitle: 'STEALTH INTERCEPTOR // DASH-SLASH & HOLO-DECOY'
    },
    beats: [
      {
        speaker: 'VANCE',
        header: 'HIGH-SPEED RADAR SPIKE',
        text: 'Watch the magenta slash telegraph, Vortex! When STRATOS-X drops below 50% hull, ignore the holographic decoy and punish the real hull!'
      }
    ]
  },

  BOSS_VICTORY_3: {
    id: 'BOSS_VICTORY_3',
    title: 'ACT IV // ZERO-G PERIMETER',
    backdrop: '/assets/bg_sector4.jpg',
    mode: 'FULLSCREEN_ART',
    rewards: ['FULL ARMOR RESTORED', '+50,000 COMBAT MERIT', 'ORBITAL CLEARANCE GRANTED'],
    beats: [
      {
        speaker: 'VANCE',
        header: 'STRATOSPHERE BREACHED',
        text: 'Stratos-X is spinning into the clouds! You’ve reached the Space Elevator Ring at Floor 150. Expect Tier-IV Apex Mech-Goliaths with regenerating overshields.'
      },
      {
        speaker: 'VORTEX',
        header: 'ORBITAL TRANSIT',
        text: 'Almost at the apex. One hundred floors left between Aethelred and the sky.'
      }
    ]
  },

  BOSS_INTRO_4: {
    id: 'BOSS_INTRO_4',
    title: 'SECTOR 04 BOSS ENGAGEMENT',
    mode: 'LIVE_CANVAS',
    bossSplash: {
      code: 'SECTOR 04 ORBITAL CARRIER',
      name: 'EXOSPHERE-1',
      subtitle: 'DEFENSE CARRIER // SHIELD NODES & ORBITAL ION PILLARS'
    },
    beats: [
      {
        speaker: 'ORLOV',
        header: 'SHIELD MATRIX DETECTED',
        text: 'Its hull is invulnerable while those orbiting Shield Nodes stay online! Shatter the cyan nodes first, and dodge the vertical ion pillar warning lanes!'
      }
    ]
  },

  BOSS_VICTORY_4: {
    id: 'BOSS_VICTORY_4',
    title: 'ACT V // CROWN OF IRON',
    backdrop: '/assets/bg_sector5.jpg',
    mode: 'FULLSCREEN_ART',
    rewards: ['FULL ARMOR RESTORED', '+50,000 COMBAT MERIT', 'FINAL SUMMIT UNLOCKED'],
    beats: [
      {
        speaker: 'AETHELRED',
        header: 'APEX CORE AWAKENING',
        text: 'No mortal has ever climbed beyond Floor 200. Come then, Commander Vortex. Ascend the Deep Space Perimeter and face my sovereign form at Floor 250.'
      },
      {
        speaker: 'VANCE',
        header: 'FINAL APPROACH',
        text: 'This is it, Vortex. All of Earth is watching your telemetry. Shut Aethelred down for good!'
      }
    ]
  },

  BOSS_INTRO_5: {
    id: 'BOSS_INTRO_5',
    title: 'FINAL CAMPAIGN BOSS',
    mode: 'LIVE_CANVAS',
    bossSplash: {
      code: 'SECTOR 05 FINAL SOVEREIGN',
      name: 'AETHELRED-PRIME',
      subtitle: 'THE IRON TYRANT // THREE-PHASE APEX PROTOCOL'
    },
    beats: [
      {
        speaker: 'AETHELRED',
        header: 'THE CROWN OF IRON',
        text: 'I am the architecture of the sky! Behold three phases of absolute orbital supremacy!'
      },
      {
        speaker: 'VORTEX',
        header: 'ALL SYSTEMS OVERDRIVE',
        text: 'Time to clip those plasma wings. Let’s finish Operation Skybreaker!'
      }
    ]
  },

  CAMPAIGN_FINALE: {
    id: 'CAMPAIGN_FINALE',
    title: 'OPERATION SKYBREAKER // COMPLETE',
    backdrop: '/assets/story/cutscene_intro.png',
    mode: 'FULLSCREEN_ART',
    rewards: ['WAR TOWER LIBERATED', '+150,000 LEGEND BONUS', 'ENDLESS APEX MODE UNLOCKED'],
    beats: [
      {
        speaker: 'AETHELRED',
        header: 'CORE SHUTDOWN // FATAL EXCEPTION',
        text: 'Impossible... momentum... uncalculable... Thermal Purge Cascade... offline...'
      },
      {
        speaker: 'ORLOV',
        header: 'PURGE ABORTED',
        text: 'The furnace vents are sealing! You did it, Commander! The orbital mass-driver is cooling down across every sector!'
      },
      {
        speaker: 'VANCE',
        header: 'HQ COMMENDATION',
        text: 'Outstanding work, Commander Vortex! Operation Skybreaker is a total victory. Extraction is inbound — or keep climbing into Endless Space to etch your legend into history!'
      }
    ]
  }
};

// Non-blocking Live Radio Comms triggered seamlessly while climbing!
export const RADIO_COMMS = [
  { floor: 5, speaker: 'VANCE', text: 'Sprint continuously to charge your Spring-Jump, or tap [E] to Air-Dash through enemy fire!' },
  { floor: 16, speaker: 'ORLOV', text: 'Heads up — press [S] while sprinting to Combat Slide under bullets, then Jump to Vault!' },
  { floor: 32, speaker: 'AETHELRED', text: 'Your kinetic signature is annoying. Deploying Veteran Tier-II reinforcements.' },
  { floor: 44, speaker: 'VANCE', text: 'Warning! Massive aerial gunship signature detected at Checkpoint Floor 50!' },
  { floor: 62, speaker: 'ORLOV', text: 'Sector 02 Intel: Jetpack Interceptors and Cryo Rail-Snipers active. Watch for cyan lock lasers!' },
  { floor: 88, speaker: 'AETHELRED', text: 'TITAN-CORE reactor warming at Floor 100. Prepare for incineration.' },
  { floor: 112, speaker: 'VANCE', text: 'Demolition Kamikaze orbs inbound! Shoot them mid-air to trigger chain explosions!' },
  { floor: 140, speaker: 'ORLOV', text: 'Hypersonic radar lock ahead — STRATOS-X guards Floor 150!' },
  { floor: 162, speaker: 'VANCE', text: 'Tier-IV Apex Mech-Goliaths ahead with regenerating overshields. Use Railgun or RPG!' },
  { floor: 190, speaker: 'AETHELRED', text: 'EXOSPHERE-1 orbital ion cannons aligned at Floor 200.' },
  { floor: 220, speaker: 'ORLOV', text: 'Only 30 floors to AETHELRED-PRIME! Use [Q] Grapple Zip-Hook to chain aerial elevation!' },
  { floor: 244, speaker: 'VANCE', text: 'Floor 250 dead ahead, Vortex. Final showdown with AETHELRED-PRIME!' }
];
