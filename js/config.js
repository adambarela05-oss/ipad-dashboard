/* ==========================================================================
   CONFIG — the settings you are most likely to change.
   (Color groups and emoji keywords live in backend/Rules.js.)
   ========================================================================== */
var CONFIG = {

  /* ---- 👋 YOU ---- */
  NAME: 'Adam',          // shown in the greeting: "Good morning, Adam"

  /* ---- 📍 LOCATION (National Weather Service, U.S. only) ---- */
  LAT: 31.8543,
  LON: -110.9937,
  LOCATION_NAME: 'Green Valley, AZ',

  /* ---- ⏱ TIMING (battery tuned) ---- */
  CLOCK_TICK_MS:       15 * 1000,       // clock refresh (15 s)
  WEATHER_REFRESH_MS:  30 * 60 * 1000,  // NWS refresh (30 min)
  WEATHER_RETRY_MS:     5 * 60 * 1000,  // retry sooner after a failure
  IDLE_TO_ART_MS:       3 * 60 * 1000,  // inactivity before Art Mode (3 min)
  ART_SLIDE_MS:        30 * 1000,       // time per artwork (30 s)
  ART_CLOCK_MOVE_EVERY: 3,              // move floating clock every N slides
  PIXEL_SHIFT_EVERY_TICKS: 20,          // nudge the dashboard 1-3 px every ~5 min
  USE_24_HOUR: false,

  /* ---- 🔄 SYNC with your Google board ---- */
  SYNC: {
    ACTIVE_MS: 60 * 1000,        // someone is using the board
    IDLE_MS:    5 * 60 * 1000,   // nobody has touched it for a while
    ART_MS:     5 * 60 * 1000,   // Art Mode
    NIGHT_MS:  15 * 60 * 1000,   // 10 PM - 6:30 AM
    PUSH_DELAY_MS: 1500,         // wait this long after an edit before sending
    BATCH: 20                    // max changes per request
  },

  /* ---- 🌙 NIGHT DIMMING ---- */
  NIGHT_START_HOUR: 22, NIGHT_START_MIN: 0,   // 10:00 PM
  NIGHT_END_HOUR:   6,  NIGHT_END_MIN:   30,  //  6:30 AM
  NIGHT_DIM_OPACITY: 0.6,
  NIGHT_ART_MODE: 'clock',                    // 'clock' (drifting clock only) or 'art'

  /* ---- 👾 FUN ---- */
  ANIMATE: 'due-only',   // sprites move only when a task needs you: 'due-only' | 'always' | 'off'
  JOKES: true,           // friendly one-liners

  /* ---- 🖼 ART SOURCES (free open-access APIs, no keys) ---- */
  ART_SOURCES: { aic: true, cleveland: true, met: true, nasa: true },
  ART_POOL_REFRESH_MS: 24 * 60 * 60 * 1000,
  ART_ORIENTATION: 'landscape',   // 'landscape' | 'portrait' | 'any'
  AIC_QUERIES: ['impressionism landscape', 'monet', 'van gogh', 'japanese woodblock landscape',
                'seascape', 'garden', 'hiroshige', 'cezanne', 'winter landscape'],
  CLEVELAND_QUERIES: ['landscape', 'monet', 'river', 'sea', 'garden', 'mountains', 'sunset'],
  MET_OBJECT_IDS: [436535, 45434, 435809, 10481, 437980, 437310, 436947, 438817,
                   436155, 435868, 437654, 55786, 436965, 437984, 36491],
  NASA_QUERIES: ['nebula', 'galaxy', 'hubble nebula', 'star cluster', 'aurora',
                 'earth from space', 'jupiter', 'saturn'],
  ART_FALLBACK: [
    { url: 'https://images.metmuseum.org/CRDImages/ep/web-large/DP-42549-001.jpg', title: 'Wheat Field with Cypresses', artist: 'Vincent van Gogh', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/as/web-large/DP130155.jpg', title: 'The Great Wave off Kanagawa', artist: 'Katsushika Hokusai', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/ep/web-large/DP119115.jpg', title: 'The Harvesters', artist: 'Pieter Bruegel the Elder', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/ad/web-large/DT78.jpg', title: 'Heart of the Andes', artist: 'Frederic Edwin Church', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/ep/web-large/DP130999.jpg', title: 'Cypresses', artist: 'Vincent van Gogh', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/ep/web-large/DP-21959-001.jpg', title: 'The Boulevard Montmartre on a Winter Morning', artist: 'Camille Pissarro', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/ep/web-large/DP-25466-001.jpg', title: 'Boating', artist: 'Edouard Manet', source: 'The Met' },
    { url: 'https://images.metmuseum.org/CRDImages/ep/web-large/DP231550.jpg', title: 'The Card Players', artist: 'Paul Cézanne', source: 'The Met' }
  ]
};
