/* ==========================================================================
   StudyBloom — 30-Avatar Gallery, Live Picker & Private IndexedDB Photo Store
   5 Categories · 30 Distinct Local Vector Avatars · Client-Side Crop & Compress
   ========================================================================== */

(function (global) {
  'use strict';

  const DB_NAME = 'studybloom_media_v1';
  const STORE_NAME = 'avatars';
  const PHOTO_KEY = 'profile_photo';
  const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const ALLOWED_EXT_RE = /\.(jpe?g|png|webp)$/i;
  const OUTPUT_PX = 256;

  let cachedPhotoUrl = null;
  let cachedPhotoLoaded = false;
  let preloadPromise = null;

  const CATEGORIES = [
    { id: 'all', label: 'All (30)' },
    { id: 'illustrated', label: 'Illustrated' },
    { id: 'minimal', label: 'Minimal' },
    { id: 'nature', label: 'Nature' },
    { id: 'animals', label: 'Animals' },
    { id: 'initials', label: 'Initials' }
  ];

  // Wrap SVG inner art in crisp 100x100 square viewBox
  const svg = (bg, inner) =>
    `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
    `<rect width="100" height="100" fill="${bg}"/>${inner}</svg>`;

  const AVATARS = [
    /* --- Category A: Illustrated Avatars (6 unique student portraits) --- */
    {
      id: 'ill_reader', category: 'illustrated', name: 'Bookworm', type: 'builtin',
      markup: svg('#F9E4D4',
        `<circle cx="50" cy="24" r="14" fill="#4C3932"/>` +
        `<path d="M22 98c2-20 14-27 28-27s26 7 28 27z" fill="#6F8C61"/>` +
        `<path d="M40 72l10 12 10-12" fill="#FFFCF7"/>` +
        `<rect x="44" y="61" width="12" height="14" rx="5" fill="#E8B99A"/>` +
        `<circle cx="50" cy="48" r="20" fill="#F2C8AA"/>` +
        `<path d="M29 46c0-14 9-23 21-23s21 9 21 23c-4-7-11-11-21-11s-17 4-21 11z" fill="#4C3932"/>` +
        `<circle cx="42" cy="49" r="6.5" fill="none" stroke="#382E2A" stroke-width="2.2"/>` +
        `<circle cx="58" cy="49" r="6.5" fill="none" stroke="#382E2A" stroke-width="2.2"/>` +
        `<line x1="48.5" y1="49" x2="51.5" y2="49" stroke="#382E2A" stroke-width="2.2"/>` +
        `<circle cx="42" cy="49" r="1.8" fill="#382E2A"/><circle cx="58" cy="49" r="1.8" fill="#382E2A"/>` +
        `<path d="M45 59c3 2.5 7 2.5 10 0" fill="none" stroke="#9E5641" stroke-width="2.2" stroke-linecap="round"/>` +
        `<circle cx="36" cy="54" r="3" fill="#E79C88" opacity="0.55"/><circle cx="64" cy="54" r="3" fill="#E79C88" opacity="0.55"/>`
      )
    },
    {
      id: 'ill_scholar', category: 'illustrated', name: 'Music Scholar', type: 'builtin',
      markup: svg('#E4ECDF',
        `<path d="M22 98c2-20 14-27 28-27s26 7 28 27z" fill="#C97961"/>` +
        `<rect x="44" y="61" width="12" height="14" rx="5" fill="#C9906F"/>` +
        `<path d="M26 49c0-17 10-29 24-29s24 12 24 29" fill="none" stroke="#382E2A" stroke-width="4.5" stroke-linecap="round"/>` +
        `<circle cx="50" cy="48" r="19" fill="#D9A07E"/>` +
        `<path d="M31 44c2-14 10-20 19-20s17 6 19 20c-6-5-13-7-19-7s-13 2-19 7z" fill="#2E221D"/>` +
        `<rect x="24" y="42" width="9" height="16" rx="4" fill="#4C3932"/>` +
        `<rect x="67" y="42" width="9" height="16" rx="4" fill="#4C3932"/>` +
        `<circle cx="43" cy="49" r="2.2" fill="#2E221D"/><circle cx="57" cy="49" r="2.2" fill="#2E221D"/>` +
        `<path d="M44 58c3.5 3 8.5 3 12 0" fill="none" stroke="#793D2D" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M38 76c4 4 20 4 24 0" fill="none" stroke="#FFFCF7" stroke-width="2.2" opacity="0.7"/>`
      )
    },
    {
      id: 'ill_dreamer', category: 'illustrated', name: 'Cozy Thinker', type: 'builtin',
      markup: svg('#FAF0CE',
        `<circle cx="34" cy="34" r="12" fill="#3B2922"/><circle cx="66" cy="34" r="12" fill="#3B2922"/>` +
        `<circle cx="50" cy="24" r="14" fill="#3B2922"/><circle cx="30" cy="50" r="10" fill="#3B2922"/><circle cx="70" cy="50" r="10" fill="#3B2922"/>` +
        `<path d="M22 98c3-19 14-27 28-27s25 8 28 27z" fill="#795548"/>` +
        `<ellipse cx="50" cy="73" rx="18" ry="8" fill="#E7B49C"/>` +
        `<rect x="44" y="60" width="12" height="13" rx="5" fill="#9E6A4C"/>` +
        `<circle cx="50" cy="47" r="19" fill="#B27A58"/>` +
        `<path d="M31 44c3-10 10-16 19-16s16 6 19 16c-5-4-11-6-19-6s-14 2-19 6z" fill="#3B2922"/>` +
        `<path d="M40 48c2-2.2 4-2.2 6 0M54 48c2-2.2 4-2.2 6 0" fill="none" stroke="#261A15" stroke-width="2.3" stroke-linecap="round"/>` +
        `<path d="M44 57c3.5 2.5 8.5 2.5 12 0" fill="none" stroke="#542E22" stroke-width="2.2" stroke-linecap="round"/>` +
        `<polygon points="73,74 75,78 79,78 76,81 77,85 73,83 69,85 70,81 67,78 71,78" fill="#F3DDA6"/>`
      )
    },
    {
      id: 'ill_artist', category: 'illustrated', name: 'Studio Artist', type: 'builtin',
      markup: svg('#F3E0E4',
        `<path d="M26 42h48v24c0 5-6 8-10 8H36c-4 0-10-3-10-8z" fill="#6D4334"/>` +
        `<path d="M22 98c3-20 14-27 28-27s25 7 28 27z" fill="#F3DDA6"/>` +
        `<path d="M34 73l16 16 16-16" fill="none" stroke="#C97961" stroke-width="3"/>` +
        `<rect x="44" y="61" width="12" height="13" rx="5" fill="#F1C7A8"/>` +
        `<circle cx="50" cy="49" r="18.5" fill="#F7D3B8"/>` +
        `<ellipse cx="50" cy="27" rx="24" ry="11" fill="#A96472" transform="rotate(-8 50 27)"/>` +
        `<rect x="47" y="13" width="5" height="6" rx="2.5" fill="#8C4A58" transform="rotate(-8 49 16)"/>` +
        `<circle cx="43" cy="49" r="2" fill="#382E2A"/><circle cx="57" cy="49" r="2" fill="#382E2A"/>` +
        `<path d="M46 58c2.5 2 5.5 2 8 0" fill="none" stroke="#A2523C" stroke-width="2" stroke-linecap="round"/>` +
        `<circle cx="37" cy="54" r="2.8" fill="#E79C88" opacity="0.6"/><circle cx="63" cy="54" r="2.8" fill="#E79C88" opacity="0.6"/>`
      )
    },
    {
      id: 'ill_thinker', category: 'illustrated', name: 'Focused Writer', type: 'builtin',
      markup: svg('#DCE8E8',
        `<path d="M22 98c2-20 14-27 28-27s26 7 28 27z" fill="#4C3932"/>` +
        `<rect x="42" y="63" width="16" height="13" rx="6" fill="#3B2B25"/>` +
        `<rect x="44" y="59" width="12" height="10" rx="4" fill="#F0C7A5"/>` +
        `<path d="M62 46l18-16 3 3-18 16z" fill="#E8B949"/>` +
        `<polygon points="60,48 62,46 65,49" fill="#F6DEC6"/>` +
        `<circle cx="50" cy="46" r="19" fill="#F5D0B1"/>` +
        `<path d="M31 44c0-15 8-22 19-22 10 0 19 6 19 20-3-8-10-12-19-10-8 2-14 4-19 12z" fill="#634232"/>` +
        `<circle cx="43" cy="48" r="2" fill="#2E221D"/><circle cx="57" cy="48" r="2" fill="#2E221D"/>` +
        `<path d="M40 42l5 1M55 43l5-1" stroke="#4F3325" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M46 57c3 1.5 5 1.5 8 0" fill="none" stroke="#9B5642" stroke-width="2" stroke-linecap="round"/>`
      )
    },
    {
      id: 'ill_stargazer', category: 'illustrated', name: 'Night Owl', type: 'builtin',
      markup: svg('#E4DFEE',
        `<rect x="30" y="54" width="8" height="28" rx="4" fill="#3D2B24"/>` +
        `<rect x="62" y="54" width="8" height="28" rx="4" fill="#3D2B24"/>` +
        `<path d="M22 98c2-20 14-27 28-27s26 7 28 27z" fill="#597A79"/>` +
        `<rect x="44" y="61" width="12" height="14" rx="5" fill="#E6B692"/>` +
        `<circle cx="50" cy="48" r="19" fill="#EFC3A0"/>` +
        `<path d="M28 42c1-18 10-27 22-27s21 9 22 27z" fill="#C97961"/>` +
        `<rect x="27" y="37" width="46" height="9" rx="4.5" fill="#B2624B"/>` +
        `<circle cx="43" cy="51" r="2" fill="#2E221D"/><circle cx="57" cy="51" r="2" fill="#2E221D"/>` +
        `<path d="M45 59c3 2.2 7 2.2 10 0" fill="none" stroke="#8C4835" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M72 56a4 4 0 1 1-3 6.6A3.2 3.2 0 1 0 72 56z" fill="#F3DDA6"/>`
      )
    },

    /* --- Category B: Minimal Avatars (6 unique geometric & abstract pieces) --- */
    {
      id: 'min_arch', category: 'minimal', name: 'Warm Arch', type: 'builtin',
      markup: svg('#FAF0E6',
        `<circle cx="50" cy="34" r="18" fill="#E7B49C"/>` +
        `<path d="M20 90V58a30 30 0 0 1 60 0v32z" fill="#C97961"/>` +
        `<path d="M35 90V62a15 15 0 0 1 30 0v28z" fill="#FFF8F1"/>` +
        `<circle cx="50" cy="64" r="7" fill="#F3DDA6"/>`
      )
    },
    {
      id: 'min_horizon', category: 'minimal', name: 'Quiet Hills', type: 'builtin',
      markup: svg('#F7E2C8',
        `<circle cx="68" cy="28" r="12" fill="#FFF8F1"/>` +
        `<path d="M0 64 Q26 42 54 60 T100 54 V100 H0 Z" fill="#B8C9AD"/>` +
        `<path d="M0 78 Q35 56 68 72 T100 68 V100 H0 Z" fill="#5E7B50"/>` +
        `<path d="M0 88 Q50 74 100 90 V100 H0 Z" fill="#4C3932"/>`
      )
    },
    {
      id: 'min_crescent', category: 'minimal', name: 'Crescent', type: 'builtin',
      markup: svg('#3A3130',
        `<circle cx="50" cy="50" r="24" fill="#F3DDA6"/>` +
        `<circle cx="60" cy="43" r="22" fill="#3A3130"/>` +
        `<circle cx="72" cy="28" r="2.6" fill="#FFD6C2"/>` +
        `<circle cx="76" cy="50" r="1.8" fill="#FFF8F1"/>` +
        `<circle cx="26" cy="70" r="2.2" fill="#B8C9AD"/>` +
        `<path d="M26 70 L52 78 L76 50" fill="none" stroke="#F3DDA6" stroke-width="1" opacity="0.45"/>`
      )
    },
    {
      id: 'min_terracotta', category: 'minimal', name: 'Line Contour', type: 'builtin',
      markup: svg('#F5E6DC',
        `<circle cx="62" cy="42" r="22" fill="#E7B49C" opacity="0.7"/>` +
        `<circle cx="38" cy="64" r="18" fill="#B8C9AD" opacity="0.65"/>` +
        `<path d="M40 24c14 0 22 10 22 24 0 6-3 10-8 12v14" fill="none" stroke="#382E2A" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M52 38l-6 14h7" fill="none" stroke="#382E2A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M41 44h6M45 63c4 2.5 8 1 10-1.5" fill="none" stroke="#382E2A" stroke-width="2.5" stroke-linecap="round"/>`
      )
    },
    {
      id: 'min_balance', category: 'minimal', name: 'Zen Stones', type: 'builtin',
      markup: svg('#E9EEE4',
        `<ellipse cx="50" cy="74" rx="28" ry="11" fill="#4C3932"/>` +
        `<ellipse cx="48" cy="56" rx="21" ry="10" fill="#C97961"/>` +
        `<ellipse cx="52" cy="40" rx="15" ry="8" fill="#E7B49C"/>` +
        `<ellipse cx="49" cy="27" rx="9" ry="5.5" fill="#F3DDA6"/>`
      )
    },
    {
      id: 'min_prism', category: 'minimal', name: 'Soft Prism', type: 'builtin',
      markup: svg('#FFF4EA',
        `<polygon points="50,14 82,50 50,86 18,50" fill="#B8C9AD" opacity="0.75"/>` +
        `<polygon points="50,24 74,56 26,56" fill="#C97961" opacity="0.88"/>` +
        `<circle cx="50" cy="50" r="14" fill="#F3DDA6"/>` +
        `<circle cx="50" cy="50" r="5" fill="#FFF8F1"/>`
      )
    },

    /* --- Category C: Nature & Creative (6 unique organic illustrations) --- */
    {
      id: 'nat_bloom', category: 'nature', name: 'Peach Bloom', type: 'builtin',
      markup: svg('#F9EEE5',
        `<rect x="48" y="54" width="4" height="36" rx="2" fill="#5D7D4E"/>` +
        `<path d="M50 72c-12 0-18-8-18-16 10 0 18 6 18 16z" fill="#82A071"/>` +
        `<g transform="translate(50,42)">` +
        `<ellipse cx="0" cy="-16" rx="9" ry="14" fill="#F2AE96"/>` +
        `<ellipse cx="15" cy="-5" rx="9" ry="14" fill="#E7B49C" transform="rotate(72 15 -5)"/>` +
        `<ellipse cx="10" cy="13" rx="9" ry="14" fill="#C97961" transform="rotate(144 10 13)"/>` +
        `<ellipse cx="-10" cy="13" rx="9" ry="14" fill="#C97961" transform="rotate(-144 -10 13)"/>` +
        `<ellipse cx="-15" cy="-5" rx="9" ry="14" fill="#E7B49C" transform="rotate(-72 -15 -5)"/>` +
        `<circle r="9" fill="#F3DDA6"/><circle r="4" fill="#B2624B"/>` +
        `</g>`
      )
    },
    {
      id: 'nat_monarch', category: 'nature', name: 'Butterfly', type: 'builtin',
      markup: svg('#E8F0E5',
        `<path d="M48 48c-16-24-36-22-30-4 3 9 16 12 30 6z" fill="#C97961"/>` +
        `<path d="M52 48c16-24 36-22 30-4-3 9-16 12-30 6z" fill="#C97961"/>` +
        `<path d="M48 54c-14 2-24 14-14 24 8 7 14-4 14-24z" fill="#E7B49C"/>` +
        `<path d="M52 54c14 2 24 14 14 24-8 7-14-4-14-24z" fill="#E7B49C"/>` +
        `<circle cx="30" cy="40" r="4" fill="#F3DDA6"/><circle cx="70" cy="40" r="4" fill="#F3DDA6"/>` +
        `<circle cx="34" cy="68" r="2.8" fill="#FFF8F1"/><circle cx="66" cy="68" r="2.8" fill="#FFF8F1"/>` +
        `<rect x="47.5" y="34" width="5" height="36" rx="2.5" fill="#382E2A"/>` +
        `<path d="M49 34c-4-9-9-11-12-10M51 34c4-9 9-11 12-10" fill="none" stroke="#382E2A" stroke-width="2" stroke-linecap="round"/>`
      )
    },
    {
      id: 'nat_leaf', category: 'nature', name: 'Potted Sprout', type: 'builtin',
      markup: svg('#FCF1DE',
        `<path d="M50 56V36" stroke="#4F6E42" stroke-width="4" stroke-linecap="round"/>` +
        `<path d="M50 42C36 42 26 30 28 18c14 2 22 10 22 24z" fill="#6F905F"/>` +
        `<path d="M50 38c14 0 24-12 22-24-14 2-22 10-22 24z" fill="#9BB38C"/>` +
        `<polygon points="32,56 68,56 63,86 37,86" fill="#C97961"/>` +
        `<rect x="28" y="52" width="44" height="9" rx="4" fill="#B2624B"/>` +
        `<circle cx="50" cy="72" r="4" fill="#FFD6C2" opacity="0.65"/>`
      )
    },
    {
      id: 'nat_sunflower', category: 'nature', name: 'Sunflower', type: 'builtin',
      markup: svg('#E3EDF0',
        `<g transform="translate(50,50)">` +
        Array.from({ length: 12 }, (_, i) =>
          `<ellipse cx="0" cy="-26" rx="6.5" ry="13" fill="${i % 2 === 0 ? '#E8B84A' : '#F3DDA6'}" transform="rotate(${i * 30})"/>`
        ).join('') +
        `<circle r="17" fill="#5E3E30"/>` +
        `<circle cx="-5" cy="-4" r="2" fill="#8C6351"/><circle cx="4" cy="-6" r="2" fill="#8C6351"/>` +
        `<circle cx="6" cy="4" r="2" fill="#8C6351"/><circle cx="-4" cy="6" r="2" fill="#8C6351"/>` +
        `<circle cx="0" cy="0" r="2" fill="#8C6351"/>` +
        `</g>`
      )
    },
    {
      id: 'nat_mushroom', category: 'nature', name: 'Woodland', type: 'builtin',
      markup: svg('#EBE4D8',
        `<path d="M40 52h20l3 30c0 3-4 6-13 6s-13-3-13-6z" fill="#FFF8F1"/>` +
        `<path d="M18 54c2-24 18-34 32-34s30 10 32 34z" fill="#C97961"/>` +
        `<circle cx="38" cy="36" r="6" fill="#FFF8F1"/><circle cx="60" cy="30" r="4.5" fill="#FFF8F1"/>` +
        `<circle cx="52" cy="44" r="5" fill="#FFF8F1"/>` +
        `<path d="M16 86c16-4 52-4 68 0" stroke="#6F8C61" stroke-width="5" stroke-linecap="round"/>`
      )
    },
    {
      id: 'nat_palette', category: 'nature', name: 'Art Palette', type: 'builtin',
      markup: svg('#F5E6EC',
        `<path d="M50 18C28 18 16 33 16 50c0 18 16 32 36 32 9 0 14-5 14-10 0-5-5-8-5-13 0-6 6-8 13-8 7 0 12-5 12-12 0-12-16-21-36-21z" fill="#F6DFC7" stroke="#A96472" stroke-width="2.5"/>` +
        `<circle cx="34" cy="42" r="5.5" fill="#C97961"/>` +
        `<circle cx="48" cy="31" r="5.5" fill="#F3DDA6"/>` +
        `<circle cx="64" cy="34" r="5.5" fill="#6F8C61"/>` +
        `<circle cx="32" cy="59" r="5.5" fill="#A96472"/>` +
        `<circle cx="50" cy="69" r="5" fill="#F5E6EC" stroke="#A96472" stroke-width="2"/>`
      )
    },

    /* --- Category D: Animals (6 unique friendly companions) --- */
    {
      id: 'ani_cat', category: 'animals', name: 'Ginger Cat', type: 'builtin',
      markup: svg('#FAF0E4',
        `<polygon points="24,46 28,16 46,34" fill="#D58760"/><polygon points="29,40 31,24 41,34" fill="#F4C3AE"/>` +
        `<polygon points="76,46 72,16 54,34" fill="#D58760"/><polygon points="71,40 69,24 59,34" fill="#F4C3AE"/>` +
        `<ellipse cx="50" cy="56" rx="28" ry="25" fill="#E39972"/>` +
        `<path d="M50 31v10M43 32l2 8M57 32l-2 8" stroke="#A85B3C" stroke-width="3" stroke-linecap="round"/>` +
        `<circle cx="39" cy="53" r="3" fill="#382E2A"/><circle cx="61" cy="53" r="3" fill="#382E2A"/>` +
        `<polygon points="46,61 54,61 50,66" fill="#A96472"/>` +
        `<path d="M44 69c2.5 2 4.5 1 6-1 1.5 2 3.5 3 6 1" fill="none" stroke="#382E2A" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M18 59h12M18 65l12-2M82 59H70M82 65l-12-2" stroke="#795548" stroke-width="1.8" stroke-linecap="round"/>`
      )
    },
    {
      id: 'ani_dog', category: 'animals', name: 'Sunny Pup', type: 'builtin',
      markup: svg('#E6EFE0',
        `<ellipse cx="22" cy="56" rx="11" ry="20" fill="#8C5F44" transform="rotate(14 22 56)"/>` +
        `<ellipse cx="78" cy="56" rx="11" ry="20" fill="#8C5F44" transform="rotate(-14 78 56)"/>` +
        `<circle cx="50" cy="52" r="25" fill="#E5BA85"/>` +
        `<ellipse cx="50" cy="64" rx="13" ry="10" fill="#FAF0DC"/>` +
        `<circle cx="40" cy="48" r="3" fill="#382E2A"/><circle cx="60" cy="48" r="3" fill="#382E2A"/>` +
        `<ellipse cx="50" cy="60" rx="5.5" ry="4" fill="#382E2A"/>` +
        `<path d="M44 67c3 4 9 4 12 0" fill="none" stroke="#382E2A" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M48 70h4v4a2 2 0 0 1-4 0z" fill="#E07D77"/>`
      )
    },
    {
      id: 'ani_panda', category: 'animals', name: 'Calm Panda', type: 'builtin',
      markup: svg('#F0EBE2',
        `<circle cx="28" cy="28" r="11" fill="#382E2A"/><circle cx="72" cy="28" r="11" fill="#382E2A"/>` +
        `<ellipse cx="50" cy="55" rx="28" ry="25" fill="#FFFCF7" stroke="#E0D5C8" stroke-width="2"/>` +
        `<ellipse cx="38" cy="51" rx="8" ry="10" fill="#382E2A" transform="rotate(-18 38 51)"/>` +
        `<ellipse cx="62" cy="51" rx="8" ry="10" fill="#382E2A" transform="rotate(18 62 51)"/>` +
        `<circle cx="39" cy="50" r="2.6" fill="#FFFCF7"/><circle cx="61" cy="50" r="2.6" fill="#FFFCF7"/>` +
        `<circle cx="39" cy="50" r="1.2" fill="#382E2A"/><circle cx="61" cy="50" r="1.2" fill="#382E2A"/>` +
        `<ellipse cx="50" cy="62" rx="4.5" ry="3" fill="#382E2A"/>` +
        `<path d="M44 67c3 3 9 3 12 0" fill="none" stroke="#382E2A" stroke-width="2" stroke-linecap="round"/>` +
        `<circle cx="30" cy="61" r="4" fill="#F2AE96" opacity="0.5"/><circle cx="70" cy="61" r="4" fill="#F2AE96" opacity="0.5"/>`
      )
    },
    {
      id: 'ani_bunny', category: 'animals', name: 'Linen Bunny', type: 'builtin',
      markup: svg('#F5E2E6',
        `<ellipse cx="38" cy="28" rx="7.5" ry="20" fill="#F7EFE7" transform="rotate(-6 38 28)"/>` +
        `<ellipse cx="38" cy="30" rx="4" ry="13" fill="#EBB6BA" transform="rotate(-6 38 30)"/>` +
        `<ellipse cx="62" cy="28" rx="7.5" ry="20" fill="#F7EFE7" transform="rotate(6 62 28)"/>` +
        `<ellipse cx="62" cy="30" rx="4" ry="13" fill="#EBB6BA" transform="rotate(6 62 30)"/>` +
        `<ellipse cx="50" cy="61" rx="25" ry="22" fill="#FBF5EE"/>` +
        `<circle cx="40" cy="58" r="2.6" fill="#382E2A"/><circle cx="60" cy="58" r="2.6" fill="#382E2A"/>` +
        `<ellipse cx="50" cy="64" rx="3.2" ry="2.2" fill="#D98B93"/>` +
        `<path d="M45 68c2.2 2.2 3.8 1.4 5-.5 1.2 1.9 2.8 2.7 5 .5" fill="none" stroke="#795548" stroke-width="1.8" stroke-linecap="round"/>` +
        `<circle cx="33" cy="65" r="4" fill="#F2B4B9" opacity="0.55"/><circle cx="67" cy="65" r="4" fill="#F2B4B9" opacity="0.55"/>`
      )
    },
    {
      id: 'ani_fox', category: 'animals', name: 'Clever Fox', type: 'builtin',
      markup: svg('#E3ECED',
        `<polygon points="22,50 26,18 46,36" fill="#C96B44"/><polygon points="27,43 29,26 40,36" fill="#382E2A"/>` +
        `<polygon points="78,50 74,18 54,36" fill="#C96B44"/><polygon points="73,43 71,26 60,36" fill="#382E2A"/>` +
        `<path d="M50 32c18 0 30 14 28 24-2 10-16 20-28 24-12-4-26-14-28-24-2-10 10-24 28-24z" fill="#D97A50"/>` +
        `<path d="M22 56c10-2 20 8 28 24-14-2-26-12-28-24z" fill="#FFF8F1"/>` +
        `<path d="M78 56c-10-2-20 8-28 24 14-2 26-12 28-24z" fill="#FFF8F1"/>` +
        `<circle cx="40" cy="54" r="2.7" fill="#382E2A"/><circle cx="60" cy="54" r="2.7" fill="#382E2A"/>` +
        `<circle cx="50" cy="74" r="4.5" fill="#382E2A"/>`
      )
    },
    {
      id: 'ani_owl', category: 'animals', name: 'Wise Owl', type: 'builtin',
      markup: svg('#F4EBD7',
        `<path d="M24 32l10 8-8 10zM76 32l-10 8 8 10z" fill="#6D5043"/>` +
        `<ellipse cx="50" cy="56" rx="26" ry="28" fill="#8C6755"/>` +
        `<path d="M32 68c6 12 30 12 36 0v14c-8 4-28 4-36 0z" fill="#E6CFB3"/>` +
        `<circle cx="39" cy="48" r="11" fill="#FFF8F1" stroke="#382E2A" stroke-width="2.2"/>` +
        `<circle cx="61" cy="48" r="11" fill="#FFF8F1" stroke="#382E2A" stroke-width="2.2"/>` +
        `<circle cx="40" cy="48" r="3.4" fill="#382E2A"/><circle cx="60" cy="48" r="3.4" fill="#382E2A"/>` +
        `<polygon points="46,56 54,56 50,65" fill="#E2A43B"/>`
      )
    },

    /* --- Category E: Initial Avatars (6 distinct typographic & framed styles) --- */
    {
      id: 'init_terracotta', category: 'initials', name: 'Terracotta Serif', type: 'initials',
      style: { bg: '#C97961', fg: '#FFFCF7', font: 'var(--font-serif)', weight: '700', italic: false, ring: '' }
    },
    {
      id: 'init_sage', category: 'initials', name: 'Sage Italic', type: 'initials',
      style: { bg: '#5D7D4E', fg: '#FFF8F1', font: 'var(--font-serif)', weight: '600', italic: true, ring: 'inset 0 0 0 3px rgba(255,248,241,0.32)' }
    },
    {
      id: 'init_espresso', category: 'initials', name: 'Espresso Classic', type: 'initials',
      style: { bg: '#4C3932', fg: '#F3DDA6', font: 'var(--font-serif)', weight: '700', italic: false, ring: '' }
    },
    {
      id: 'init_gold', category: 'initials', name: 'Amber Sans', type: 'initials',
      style: { bg: '#C49234', fg: '#FFFCF7', font: 'var(--font-sans)', weight: '700', italic: false, ring: 'inset 0 0 0 2.5px rgba(255,252,247,0.55)' }
    },
    {
      id: 'init_rose', category: 'initials', name: 'Rose Framed', type: 'initials',
      style: { bg: '#A96472', fg: '#FFFCF7', font: 'var(--font-serif)', weight: '600', italic: false, ring: 'inset 0 0 0 4px rgba(255,252,247,0.28), inset 0 0 0 6px rgba(169,100,114,0.9)' }
    },
    {
      id: 'init_slate', category: 'initials', name: 'Eucalyptus Modern', type: 'initials',
      style: { bg: '#597A79', fg: '#FFF8F1', font: 'var(--font-sans)', weight: '700', italic: false, ring: '' }
    }
  ];

  const DEFAULT_AVATAR_ID = 'init_terracotta';

  function getAvatarById(id) {
    return AVATARS.find((a) => a.id === id) || null;
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'S';
    if (parts.length === 1) return Array.from(parts[0])[0].toLocaleUpperCase();
    return (Array.from(parts[0])[0] + Array.from(parts[parts.length - 1])[0]).toLocaleUpperCase();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Render any built-in or initial avatar markup by ID
  function renderAvatarArt(avatarId, name) {
    const item = getAvatarById(avatarId) || getAvatarById(DEFAULT_AVATAR_ID);
    if (item.type === 'builtin') return item.markup;
    const st = item.style;
    const initials = escapeHtml(getInitials(name));
    const shadow = st.ring ? `box-shadow:${st.ring};` : '';
    const fontStyle = st.italic ? 'font-style:italic;' : '';
    return `<span class="sb-init-avatar" style="background:${st.bg};color:${st.fg};font-family:${st.font};font-weight:${st.weight};${fontStyle}${shadow}" aria-hidden="true">${initials}</span>`;
  }

  // Render active profile avatar (handles uploaded photo with automatic fallback!)
  function renderProfileHtml(profile, override = null) {
    const name = override?.name !== undefined ? override.name : profile?.name;
    const type = override?.avatarType || profile?.avatarType || 'initials';
    const id = override?.avatarId || profile?.avatarId || DEFAULT_AVATAR_ID;
    const fallbackId = override?.fallbackAvatarId || profile?.fallbackAvatarId || (type !== 'photo' ? id : DEFAULT_AVATAR_ID);
    const photoUrl = override?.photoUrl !== undefined ? override.photoUrl : cachedPhotoUrl;

    if (type === 'photo' && photoUrl) {
      const fbAttr = escapeHtml(fallbackId);
      const nameAttr = escapeHtml(name || 'Student');
      return `<img class="sb-photo-avatar" src="${escapeHtml(photoUrl)}" alt="${nameAttr} profile photo" data-sb-fallback="${fbAttr}" data-sb-name="${nameAttr}" />`;
    }
    return renderAvatarArt(type === 'photo' ? fallbackId : id, name);
  }

  // Attach safe fallback if an uploaded photo ever fails to decode
  function bindImageFallback(root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    root.querySelectorAll('img.sb-photo-avatar').forEach((img) => {
      if (img._sbFallbackBound) return;
      img._sbFallbackBound = true;
      img.addEventListener('error', () => {
        const wrap = img.parentElement;
        if (wrap) {
          wrap.innerHTML = renderAvatarArt(img.dataset.sbFallback || DEFAULT_AVATAR_ID, img.dataset.sbName || '');
        }
      }, { once: true });
    });
  }

  /* ========================================================================
     IndexedDB Private Local Photo Storage (Never uploaded externally)
     ======================================================================== */
  function openMediaDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Could not open local photo storage'));
    });
  }

  async function idbGet(key) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(key, value) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbDelete(key) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  function setCachedUrl(url) {
    if (cachedPhotoUrl && cachedPhotoUrl.startsWith('blob:') && cachedPhotoUrl !== url) {
      try { URL.revokeObjectURL(cachedPhotoUrl); } catch (e) {}
    }
    cachedPhotoUrl = url || null;
  }

  async function preloadPhoto() {
    if (preloadPromise) return preloadPromise;
    preloadPromise = (async () => {
      try {
        const stored = await idbGet(PHOTO_KEY);
        const isBlobLike = stored && typeof stored === 'object' && (
          (typeof Blob !== 'undefined' && stored instanceof Blob) ||
          (typeof stored.size === 'number' && typeof stored.type === 'string')
        );
        if (isBlobLike && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          setCachedUrl(URL.createObjectURL(stored));
        } else if (typeof stored === 'string' && stored.startsWith('data:image/')) {
          setCachedUrl(stored);
        } else {
          setCachedUrl(null);
        }
      } catch (e) {
        setCachedUrl(null);
      }
      cachedPhotoLoaded = true;
      return cachedPhotoUrl;
    })();
    return preloadPromise;
  }

  function validatePhotoFile(file) {
    if (!file) return { valid: false, error: 'Please select an image file.' };
    const typeOk = ALLOWED_TYPES.includes(file.type) || (!file.type && ALLOWED_EXT_RE.test(file.name || ''));
    if (!typeOk) {
      return { valid: false, error: 'Unsupported format. Please choose a JPG, JPEG, PNG, or WEBP image.' };
    }
    if (file.size > MAX_PHOTO_BYTES) {
      return { valid: false, error: 'Image is larger than 5 MB. Please choose a smaller photo.' };
    }
    if (file.size === 0) {
      return { valid: false, error: 'That image file appears empty.' };
    }
    return { valid: true, error: null };
  }

  // Center-crop square and compress to <= 256x256 WebP (or JPEG fallback)
  function compressPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const check = validatePhotoFile(file);
      if (!check.valid) {
        reject(new Error(check.error));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode this image. Please try another JPG, PNG, or WEBP file.'));
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = OUTPUT_PX;
            canvas.height = OUTPUT_PX;
            const ctx = canvas.getContext('2d');
            if (!ctx) { reject(new Error('Canvas compression unavailable.')); return; }

            // Square center crop to prevent stretching
            const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
            const sx = Math.floor(((img.naturalWidth || img.width) - side) / 2);
            const sy = Math.floor(((img.naturalHeight || img.height) - side) / 2);
            ctx.drawImage(img, sx, sy, side, side, 0, 0, OUTPUT_PX, OUTPUT_PX);

            if (typeof canvas.toBlob === 'function') {
              canvas.toBlob((blob) => {
                if (blob) resolve(blob);
                else canvas.toBlob((jb) => jb ? resolve(jb) : reject(new Error('Could not save compressed photo.')), 'image/jpeg', 0.86);
              }, 'image/webp', 0.86);
            } else {
              reject(new Error('Browser image compression is unavailable.'));
            }
          } catch (e) {
            reject(new Error('Could not process the selected image.'));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function savePhotoBlob(blob) {
    await idbPut(PHOTO_KEY, blob);
    const url = (typeof Blob !== 'undefined' && blob instanceof Blob && typeof URL.createObjectURL === 'function')
      ? URL.createObjectURL(blob)
      : blob;
    setCachedUrl(url);
    cachedPhotoLoaded = true;
    return cachedPhotoUrl;
  }

  async function removeStoredPhoto() {
    try { await idbDelete(PHOTO_KEY); } catch (e) {}
    setCachedUrl(null);
    return true;
  }

  function getLabelForSelection(avatarType, avatarId) {
    if (avatarType === 'photo') return 'Uploaded Photo';
    const item = getAvatarById(avatarId) || getAvatarById(DEFAULT_AVATAR_ID);
    const catName = CATEGORIES.find((c) => c.id === item.category)?.label || 'Avatar';
    return `${catName} · ${item.name}`;
  }

  /* ========================================================================
     Reusable Interactive Avatar Gallery & Live Preview Component
     ======================================================================== */
  function mountPicker(hostEl, opts = {}) {
    if (!hostEl) return null;

    const initType = opts.initialType || 'initials';
    const initId = getAvatarById(opts.initialId) ? opts.initialId : DEFAULT_AVATAR_ID;
    const initFallback = getAvatarById(opts.fallbackId) ? opts.fallbackId : (initType !== 'photo' ? initId : DEFAULT_AVATAR_ID);

    const draft = {
      name: String(opts.initialName || ''),
      avatarType: initType === 'photo' && cachedPhotoUrl ? 'photo' : (initType === 'photo' ? (getAvatarById(initFallback)?.type || 'initials') : initType),
      avatarId: initType === 'photo' ? initFallback : initId,
      fallbackAvatarId: initFallback,
      photoUrl: cachedPhotoUrl,
      stagedBlob: null,
      stagedRemoved: false,
      stagedPreviewUrl: null,
      activeCategory: 'all'
    };

    const uidSuffix = Math.random().toString(36).slice(2, 7);
    const fileInputId = `sbPhotoInput_${uidSuffix}`;

    hostEl.innerHTML = `
      <div class="av-picker">
        <div class="av-preview-card">
          <div class="avatar-ring av-preview-ring" id="avPreviewRing_${uidSuffix}"></div>
          <div class="av-preview-meta">
            <div class="av-preview-name" id="avPreviewName_${uidSuffix}"></div>
            <div class="av-preview-sub" id="avPreviewSub_${uidSuffix}"></div>
          </div>
          <span class="av-preview-tag">Live preview</span>
        </div>

        <div class="av-upload-bar">
          <input type="file" id="${fileInputId}" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden />
          <div class="av-upload-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="avUploadBtn_${uidSuffix}">
              <i data-lucide="upload"></i>
              <span id="avUploadLabel_${uidSuffix}">Upload Your Own Photo</span>
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="avRemovePhotoBtn_${uidSuffix}" hidden>
              <i data-lucide="trash-2"></i>
              <span>Remove Photo</span>
            </button>
          </div>
          <span class="av-upload-hint">JPG, PNG, or WEBP · max 5 MB · stored privately in this browser</span>
          <p class="form-error av-upload-err" id="avUploadErr_${uidSuffix}" role="alert" hidden></p>
        </div>

        <div class="av-cat-tabs" role="tablist" aria-label="Avatar categories">
          ${CATEGORIES.map((c) => `
            <button type="button" role="tab" class="av-cat-tab ${c.id === draft.activeCategory ? 'active' : ''}" data-av-cat="${c.id}" aria-selected="${c.id === draft.activeCategory ? 'true' : 'false'}">${escapeHtml(c.label)}</button>
          `).join('')}
        </div>

        <div class="av-grid" id="avGrid_${uidSuffix}" role="group" aria-label="Choose an avatar"></div>
      </div>
    `;

    const previewRing = hostEl.querySelector(`#avPreviewRing_${uidSuffix}`);
    const previewName = hostEl.querySelector(`#avPreviewName_${uidSuffix}`);
    const previewSub = hostEl.querySelector(`#avPreviewSub_${uidSuffix}`);
    const fileInput = hostEl.querySelector(`#${fileInputId}`);
    const uploadBtn = hostEl.querySelector(`#avUploadBtn_${uidSuffix}`);
    const uploadLabel = hostEl.querySelector(`#avUploadLabel_${uidSuffix}`);
    const removeBtn = hostEl.querySelector(`#avRemovePhotoBtn_${uidSuffix}`);
    const errEl = hostEl.querySelector(`#avUploadErr_${uidSuffix}`);
    const gridEl = hostEl.querySelector(`#avGrid_${uidSuffix}`);

    const getEffectivePhotoUrl = () => {
      if (draft.stagedRemoved) return null;
      return draft.stagedPreviewUrl || draft.photoUrl || null;
    };

    const syncPreview = () => {
      const effectiveUrl = getEffectivePhotoUrl();
      if (previewRing) {
        previewRing.innerHTML = renderProfileHtml(null, {
          name: draft.name.trim() || 'Your Name',
          avatarType: draft.avatarType,
          avatarId: draft.avatarId,
          fallbackAvatarId: draft.fallbackAvatarId,
          photoUrl: effectiveUrl
        });
        bindImageFallback(previewRing);
      }
      if (previewName) previewName.textContent = draft.name.trim() || 'Your Name';
      if (previewSub) previewSub.textContent = getLabelForSelection(draft.avatarType, draft.avatarId);
      if (uploadLabel) uploadLabel.textContent = effectiveUrl ? 'Replace Photo' : 'Upload Your Own Photo';
      if (removeBtn) removeBtn.hidden = !effectiveUrl;
    };

    const renderGrid = () => {
      const items = draft.activeCategory === 'all'
        ? AVATARS
        : AVATARS.filter((a) => a.category === draft.activeCategory);

      gridEl.innerHTML = items.map((a) => {
        const selected = draft.avatarType !== 'photo' && draft.avatarId === a.id;
        return `
          <button type="button" class="av-card ${selected ? 'selected' : ''}" data-av-pick="${a.id}" aria-pressed="${selected ? 'true' : 'false'}" title="${escapeHtml(a.name)}" aria-label="${escapeHtml(a.name)}">
            <span class="av-card-art">${renderAvatarArt(a.id, draft.name.trim() || 'S')}</span>
            <span class="av-check" aria-hidden="true">✓</span>
          </button>
        `;
      }).join('');

      gridEl.querySelectorAll('[data-av-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = getAvatarById(btn.dataset.avPick);
          if (!picked) return;
          draft.avatarType = picked.type;
          draft.avatarId = picked.id;
          draft.fallbackAvatarId = picked.id;
          if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
          syncPreview();
          renderGrid();
        });
      });
    };

    hostEl.querySelectorAll('[data-av-cat]').forEach((tab) => {
      tab.addEventListener('click', () => {
        draft.activeCategory = tab.dataset.avCat;
        hostEl.querySelectorAll('[data-av-cat]').forEach((t) => {
          const active = t === tab;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        renderGrid();
      });
    });

    uploadBtn?.addEventListener('click', () => fileInput?.click());

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }

      try {
        uploadBtn.disabled = true;
        const blob = await compressPhotoFile(file);
        if (draft.stagedPreviewUrl && draft.stagedPreviewUrl.startsWith('blob:')) {
          try { URL.revokeObjectURL(draft.stagedPreviewUrl); } catch (e) {}
        }
        draft.stagedBlob = blob;
        draft.stagedRemoved = false;
        draft.stagedPreviewUrl = URL.createObjectURL(blob);
        draft.avatarType = 'photo';
        syncPreview();
        renderGrid();
      } catch (err) {
        if (errEl) {
          errEl.textContent = err?.message || 'Could not upload this photo.';
          errEl.hidden = false;
        }
      } finally {
        uploadBtn.disabled = false;
      }
    });

    removeBtn?.addEventListener('click', () => {
      if (draft.stagedPreviewUrl && draft.stagedPreviewUrl.startsWith('blob:')) {
        try { URL.revokeObjectURL(draft.stagedPreviewUrl); } catch (e) {}
      }
      draft.stagedBlob = null;
      draft.stagedPreviewUrl = null;
      draft.stagedRemoved = true;
      const fb = getAvatarById(draft.fallbackAvatarId) || getAvatarById(DEFAULT_AVATAR_ID);
      draft.avatarType = fb.type;
      draft.avatarId = fb.id;
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      syncPreview();
      renderGrid();
    });

    syncPreview();
    renderGrid();
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      try { global.lucide.createIcons({ root: hostEl }); } catch (e) {}
    }

    return {
      setName(newName) {
        draft.name = String(newName || '');
        syncPreview();
        // Refresh initials inside category E / All without losing scroll
        hostEl.querySelectorAll('[data-av-pick]').forEach((btn) => {
          const item = getAvatarById(btn.dataset.avPick);
          if (item?.type === 'initials') {
            const art = btn.querySelector('.av-card-art');
            if (art) art.innerHTML = renderAvatarArt(item.id, draft.name.trim() || 'S');
          }
        });
      },
      async commitSelection() {
        if (draft.stagedBlob) {
          await savePhotoBlob(draft.stagedBlob);
          draft.stagedBlob = null;
          draft.stagedPreviewUrl = null;
        } else if (draft.stagedRemoved) {
          await removeStoredPhoto();
          draft.stagedRemoved = false;
        }
        const effectivePhoto = Boolean(cachedPhotoUrl && !draft.stagedRemoved);
        const finalType = (draft.avatarType === 'photo' && effectivePhoto) ? 'photo' : (getAvatarById(draft.avatarId)?.type || 'initials');
        return {
          avatarType: finalType,
          avatarId: finalType === 'photo' ? draft.fallbackAvatarId : draft.avatarId,
          fallbackAvatarId: draft.fallbackAvatarId,
          customPhotoRef: effectivePhoto ? PHOTO_KEY : null
        };
      },
      cleanup() {
        if (draft.stagedPreviewUrl && draft.stagedPreviewUrl.startsWith('blob:')) {
          try { URL.revokeObjectURL(draft.stagedPreviewUrl); } catch (e) {}
        }
        draft.stagedPreviewUrl = null;
      }
    };
  }

  global.StudyBloomAvatars = {
    CATEGORIES,
    AVATARS,
    DEFAULT_AVATAR_ID,
    PHOTO_KEY,
    MAX_PHOTO_BYTES,
    ALLOWED_TYPES,
    getAvatarById,
    getInitials,
    renderAvatarArt,
    renderProfileHtml,
    bindImageFallback,
    validatePhotoFile,
    compressPhotoFile,
    preloadPhoto,
    savePhotoBlob,
    removeStoredPhoto,
    getCachedPhotoUrl: () => cachedPhotoUrl,
    isPhotoLoaded: () => cachedPhotoLoaded,
    getLabelForSelection,
    mountPicker
  };
})(window);
