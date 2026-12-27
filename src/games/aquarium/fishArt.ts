import { DECORATION_DEFS, FISH_SPECIES, PLANT_DEFS } from './catalog';
import type { DecorationTypeId, FishSpeciesId, PlantTypeId } from './types';

export interface ColoredGlyphLine {
  chars: string;
  /** Role string same length as chars:
   * ' ' transparent
   * 'P' primary, 'S' secondary, 'F' fin, 'E' eye, 'A' accent
   */
  roles: string;
}

export interface FishSpriteFrame {
  lines: readonly ColoredGlyphLine[];
  width: number;
  height: number;
}

/**
 * Multi-frame right-facing ASCII art for all 9 species.
 * Left-facing frames are generated automatically by flipping chars cleanly.
 * Uses only pure ASCII characters present in the 8x16 VGA font.
 */
const RIGHT_FRAMES: Record<FishSpeciesId, readonly (readonly ColoredGlyphLine[])[]> = {
  guppy: [
    [
      { chars: '  /|    ', roles: '  FF    ' },
      { chars: '}><((o> ', roles: 'FFSPPE  ' },
      { chars: '  \\|    ', roles: '  FF    ' },
    ],
    [
      { chars: ' >|\\    ', roles: ' FFF    ' },
      { chars: '{><((o> ', roles: 'FFSPPE  ' },
      { chars: ' >|/    ', roles: ' FFF    ' },
    ],
    [
      { chars: '  \\|    ', roles: '  FF    ' },
      { chars: '|><((o> ', roles: 'FFSPPE  ' },
      { chars: '  /|    ', roles: '  FF    ' },
    ],
  ],
  'neon-tetra': [
    [
      { chars: '><==o>', roles: 'FPSSPE' },
    ],
    [
      { chars: '{<==o>', roles: 'FPSSPE' },
    ],
    [
      { chars: '|<==o>', roles: 'FPSSPE' },
    ],
  ],
  goldfish: [
    [
      { chars: '   __    ', roles: '   FF    ' },
      { chars: '}<(  o>  ', roles: 'FSPPPE   ' },
      { chars: '  (__)   ', roles: '  FAFF   ' },
    ],
    [
      { chars: ' _ __    ', roles: ' F FF    ' },
      { chars: '{<(  o>  ', roles: 'FSPPPE   ' },
      { chars: '  (__)   ', roles: '  FAFF   ' },
    ],
    [
      { chars: '   __    ', roles: '   FF    ' },
      { chars: '|<(  o>  ', roles: 'FSPPPE   ' },
      { chars: '  \\__)   ', roles: '  FAFF   ' },
    ],
  ],
  angelfish: [
    [
      { chars: '    /|   ', roles: '    FF   ' },
      { chars: '   / |   ', roles: '   F F   ' },
      { chars: '}><(| o> ', roles: 'FPPASPE  ' },
      { chars: '   \\_|   ', roles: '   FFF   ' },
    ],
    [
      { chars: '   /|    ', roles: '   FF    ' },
      { chars: '  / |    ', roles: '  F F    ' },
      { chars: '{><(| o> ', roles: 'FPPASPE  ' },
      { chars: '   \\_|   ', roles: '   FFF   ' },
    ],
    [
      { chars: '    /|   ', roles: '    FF   ' },
      { chars: '   / |   ', roles: '   F F   ' },
      { chars: '|><(| o> ', roles: 'FPPASPE  ' },
      { chars: '   \\_|   ', roles: '   FFF   ' },
    ],
  ],
  molly: [
    [
      { chars: '  _^_   ', roles: '  FFF   ' },
      { chars: '}<((o>  ', roles: 'FPPPE   ' },
      { chars: '  ~~~   ', roles: '  SSS   ' },
    ],
    [
      { chars: '  _^_   ', roles: '  FFF   ' },
      { chars: '{<((o>  ', roles: 'FPPPE   ' },
      { chars: '  ---   ', roles: '  SSS   ' },
    ],
    [
      { chars: '  _^_   ', roles: '  FFF   ' },
      { chars: '|<( o>  ', roles: 'FPPPE   ' },
      { chars: '  ~~~   ', roles: '  SSS   ' },
    ],
  ],
  betta: [
    [
      { chars: ' /\\//\\   ', roles: ' FFFFF   ' },
      { chars: '{{((=o>  ', roles: 'FFSPPE   ' },
      { chars: ' \\\\///   ', roles: ' FFAAA   ' },
    ],
    [
      { chars: ' \\///\\   ', roles: ' FFFFF   ' },
      { chars: '}}<(=o>  ', roles: 'FFSPPE   ' },
      { chars: ' ////\\   ', roles: ' FFAAA   ' },
    ],
    [
      { chars: ' //\\\\\\   ', roles: ' FFFFF   ' },
      { chars: '((<(=o>  ', roles: 'FFSPPE   ' },
      { chars: ' \\\\//\\   ', roles: ' FFAAA   ' },
    ],
  ],
  corydoras: [
    [
      { chars: '  /^\\    ', roles: '  FFF    ' },
      { chars: '><( .o>~ ', roles: 'FPPAPEA  ' },
    ],
    [
      { chars: '  /^\\    ', roles: '  FFF    ' },
      { chars: '{<( .o>- ', roles: 'FPPAPEA  ' },
    ],
    [
      { chars: '  /^\\    ', roles: '  FFF    ' },
      { chars: '|<( .o>~ ', roles: 'FPPAPEA  ' },
    ],
  ],
  swordtail: [
    [
      { chars: '    /^   ', roles: '    FF   ' },
      { chars: '  ><((o> ', roles: '  SPPPE  ' },
      { chars: '---/     ', roles: 'AAAF     ' },
    ],
    [
      { chars: '    /^   ', roles: '    FF   ' },
      { chars: '  {<((o> ', roles: '  SPPPE  ' },
      { chars: '==-/     ', roles: 'AAAF     ' },
    ],
    [
      { chars: '    /^   ', roles: '    FF   ' },
      { chars: '  |<((o> ', roles: '  SPPPE  ' },
      { chars: '---\\     ', roles: 'AAAF     ' },
    ],
  ],
  'zebra-danio': [
    [
      { chars: '><=|o>', roles: 'FPSSPE' },
    ],
    [
      { chars: '{<=|o>', roles: 'FPSSPE' },
    ],
    [
      { chars: '|<=|o>', roles: 'FPSSPE' },
    ],
  ],
};

const FLIP_CHAR_MAP: Record<string, string> = {
  '<': '>',
  '>': '<',
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '/': '\\',
  '\\': '/',
};

function flipLine(line: ColoredGlyphLine): ColoredGlyphLine {
  let chars = '';
  let roles = '';
  for (let i = line.chars.length - 1; i >= 0; i--) {
    const ch = line.chars[i];
    chars += FLIP_CHAR_MAP[ch] ?? ch;
    roles += line.roles[i] ?? ' ';
  }
  return { chars, roles };
}

export function getFishFrame(
  species: FishSpeciesId,
  facing: 1 | -1,
  frameIndex: number
): FishSpriteFrame {
  const frames = RIGHT_FRAMES[species] ?? RIGHT_FRAMES.guppy;
  const raw = frames[Math.abs(frameIndex) % frames.length];
  const lines = facing === 1 ? raw : raw.map(flipLine);
  const width = lines.reduce((m, l) => Math.max(m, l.chars.length), 0);
  return { lines, width, height: lines.length };
}

export function resolveFishRoleColor(
  species: FishSpeciesId,
  role: string,
  isSick: boolean
): string {
  const def = FISH_SPECIES[species];
  if (isSick) {
    // Muted pale olive/gray look so players visually spot a fish needing care
    switch (role) {
      case 'E':
        return '#FFFFAA';
      case 'F':
        return '#778877';
      case 'S':
        return '#99AA88';
      default:
        return '#AABB99';
    }
  }
  switch (role) {
    case 'P':
      return def.primaryColor;
    case 'S':
      return def.secondaryColor;
    case 'F':
      return def.finColor;
    case 'E':
      return def.eyeColor;
    case 'A':
      return def.accentColor;
    default:
      return def.primaryColor;
  }
}

export interface DecorationArtLine {
  text: string;
  color: string;
}

/**
 * Elaborate colored ASCII art assets for tank decorations (inspired by classic BBS/text-mode art).
 */
export function getDecorationArt(type: DecorationTypeId): readonly {
  chars: string;
  colors: string;
}[] {
  // Color code legend:
  // ' ' transparent
  // 'G' gray stone, 'D' dark stone, 'W' white/highlight, 'Y' gold/yellow
  // 'B' brown wood, 'b' dark brown, 'g' green moss, 'R' red/flag, 'M' magenta coral, 'C' cyan coral, 'O' orange
  switch (type) {
    case 'river-rocks':
      return [
        { chars: '   .___.   ', colors: '   gWWWg   ' },
        { chars: '  /::^::\\  ', colors: '  GGGGGWG  ' },
        { chars: ' /.,===,.\\ ', colors: ' GGDDDDDGG ' },
        { chars: '/_________\\', colors: 'DDDDDDDDDDD' },
      ];
    case 'driftwood':
      return [
        { chars: '    \\  //      ', colors: '    B  BB      ' },
        { chars: '  ___\\//___    ', colors: '  BBBBBBBBB    ' },
        { chars: ' /==~~=~~==\\   ', colors: ' BbbbbBbbbbB   ' },
        { chars: '/==/     \\==\\_ ', colors: 'bbb       bbbb ' },
        { chars: '=/         \\===', colors: 'bb         bbbb' },
        { chars: 'v           v==', colors: 'g           gbb' },
      ];
    case 'treasure-chest':
      return [
        { chars: '  .*$o$*.  ', colors: '  YYYYYYY  ' },
        { chars: ' /~#####~\\ ', colors: ' BbYYYYYbB ' },
        { chars: '|+=======+|', colors: 'BBYYYYYYYBB' },
        { chars: '|:  [#]  :|', colors: 'Bb  YYY  bB' },
        { chars: '|_________|', colors: 'BBBBBBBBBBB' },
      ];
    case 'coral-pillar':
      return [
        { chars: '  \\|   |/  ', colors: '  MM   CC  ' },
        { chars: ' \\\\| / |// ', colors: ' MMM O CCC ' },
        { chars: '  \\||*||/  ', colors: '  MMYYYCC  ' },
        { chars: '   |###|   ', colors: '   MMMMM   ' },
        { chars: '  /:\\|/:\\  ', colors: '  MMMMCCC  ' },
        { chars: ' /:  |  :\\ ', colors: ' MM  O  CC ' },
        { chars: '(___===___)', colors: 'GGGGDDDGGGG' },
      ];
    case 'ancient-ruins':
      return [
        { chars: '  ___________   ', colors: '  WWWWWWWWWWW   ' },
        { chars: ' |;::=====::;|  ', colors: ' GgGGWWWWWGGgG  ' },
        { chars: '  |||     |||   ', colors: '  GGG     GGG   ' },
        { chars: '  |||  ~  |||   ', colors: '  GGG  g  GGG   ' },
        { chars: '  |||     |||   ', colors: '  GGG     GGG   ' },
        { chars: '  |||    /~|    ', colors: '  GGG    ggG    ' },
        { chars: ' _|||___/|||__  ', colors: ' GGGGGGGGGGGGG  ' },
        { chars: '|=============| ', colors: 'DDDDDDDDDDDDDDD ' },
      ];
    case 'castle':
      return [
        { chars: '  ^    *    ^  ', colors: '  R    R    R  ' },
        { chars: ' |_|  |_|  |_| ', colors: ' GGG  GGG  GGG ' },
        { chars: ' |=|__|=|__|=| ', colors: ' GWGWWGWGWWGWG ' },
        { chars: ' |#|::|#|--|#| ', colors: ' GGGDDGGGDDGGG ' },
        { chars: ' |#|  ___  |#| ', colors: ' GGG  WWW  GGG ' },
        { chars: ' |#| /   \\ |#| ', colors: ' GGG D   D GGG ' },
        { chars: ' |~| |   | |~| ', colors: ' GgG D   D GgG ' },
        { chars: ' |#|_|___|_|#| ', colors: ' GGGGDGGGDGGGG ' },
        { chars: '|=============|', colors: 'DDDDDDDDDDDDDDD' },
      ];
    case 'shipwreck':
      return [
        { chars: '        |  /       ', colors: '        B  W       ' },
        { chars: '        |-/        ', colors: '        BWW        ' },
        { chars: '   \\    |    /     ', colors: '   B    B    b     ' },
        { chars: ' ___\\___|___/____  ', colors: ' BBBBBBBBBBBBBBBB  ' },
        { chars: '/:  o   o   o   :\\ ', colors: 'Bb  Y   Y   Y   bB ' },
        { chars: '\\================/ ', colors: 'BbbbbbbbbbbbbbbbbB ' },
        { chars: ' \\#============#/  ', colors: ' DbbbbbbbbbbbbbbD  ' },
        { chars: '  ~\\___________/~  ', colors: '  gBBBBBBBBBBBBBg  ' },
      ];
  }
}

export function resolveDecorColor(code: string): string {
  switch (code) {
    case 'G': return '#9AA0A6';
    case 'D': return '#5F6670';
    case 'W': return '#E0E6ED';
    case 'Y': return '#FFDD44';
    case 'B': return '#AA7744';
    case 'b': return '#774D2A';
    case 'g': return '#44BB55';
    case 'R': return '#FF5555';
    case 'M': return '#FF66CC';
    case 'C': return '#55EEFF';
    case 'O': return '#FF9933';
    default: return '#AAAAAA';
  }
}

export function getDecorWidth(type: DecorationTypeId): number {
  return DECORATION_DEFS[type].width;
}

export interface PlantGlyphCell {
  dx: number;
  dy: number; // 0 = bottom above substrate, positive = upward
  ch: string;
  color: string;
}

/**
 * Generates swaying ASCII foliage for each plant species.
 */
export function buildPlantCells(
  type: PlantTypeId,
  height: number,
  timeSec: number,
  swayPhase: number
): PlantGlyphCell[] {
  const def = PLANT_DEFS[type];
  const cells: PlantGlyphCell[] = [];
  const h = Math.max(2, Math.round(height));

  for (let i = 0; i < h; i++) {
    const ratio = i / Math.max(1, h - 1);
    const sway = Math.round(Math.sin(timeSec * (1.2 + (type === 'thin-cabomba' ? 0.5 : 0)) + swayPhase + i * 0.45) * ratio * 1.15);
    const col = i === h - 1 || i % 3 === 2 ? def.accentColor : def.color;

    switch (type) {
      case 'short-grass': {
        cells.push({ dx: sway - 1, dy: i, ch: i === h - 1 ? '\\' : '/', color: col });
        if (i < h - 1 || i % 2 === 0) {
          cells.push({ dx: sway, dy: i, ch: '|', color: def.color });
        }
        cells.push({ dx: sway + 1, dy: i, ch: i === h - 1 ? '/' : '\\', color: col });
        break;
      }
      case 'tall-val': {
        const ch = sway > 0 ? ')' : sway < 0 ? '(' : '|';
        cells.push({ dx: sway, dy: i, ch, color: col });
        if (i < h - 1 && i % 2 === 0) {
          cells.push({ dx: sway + 1, dy: i, ch: sway >= 0 ? '/' : '\\', color: def.accentColor });
        }
        break;
      }
      case 'amazon-sword': {
        cells.push({ dx: sway, dy: i, ch: '|', color: def.color });
        if (i >= 1) {
          cells.push({ dx: sway - 1, dy: i, ch: '(', color: col });
          cells.push({ dx: sway + 1, dy: i, ch: ')', color: col });
        }
        if (i === h - 1) {
          cells.push({ dx: sway, dy: i, ch: '^', color: def.accentColor });
        }
        break;
      }
      case 'thin-cabomba': {
        cells.push({ dx: sway, dy: i, ch: ':', color: def.color });
        cells.push({ dx: sway + (i % 2 === 0 ? -1 : 1), dy: i, ch: i % 2 === 0 ? '{' : '}', color: col });
        break;
      }
      case 'hornwort': {
        cells.push({ dx: sway, dy: i, ch: i % 2 === 0 ? '/' : '\\', color: col });
        if (i % 2 === 1) {
          cells.push({ dx: sway + 1, dy: i, ch: '*', color: def.accentColor });
        }
        break;
      }
      case 'red-ludwigia': {
        cells.push({ dx: sway, dy: i, ch: '|', color: def.color });
        cells.push({ dx: sway - 1, dy: i, ch: i % 2 === 0 ? '/' : ',', color: col });
        cells.push({ dx: sway + 1, dy: i, ch: i % 2 === 0 ? '\\' : '`', color: col });
        break;
      }
    }
  }
  return cells;
}

export function getFishSpeciesWidth(species: FishSpeciesId): number {
  return getFishFrame(species, 1, 0).width;
}
