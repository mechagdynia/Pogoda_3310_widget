import type { AppLanguage } from '../i18n';
import { str } from '../strings';

/**
 * Weather 33IO — free retro game shelf.
 *
 * Curated TOP 10 lists per platform, limited to games that are legal to
 * download for free: open-source remakes, freeware, homebrew and games
 * released under free licenses by their publishers. Every entry links to
 * its official/legal source. Commercial ROMs are intentionally excluded.
 */

export interface FreeGameEntry {
  /** Display title (proper nouns stay untranslated). */
  title: string;
  /** Developer / publisher, short. */
  author: string;
  /** Short description key resolved through the string catalogue. */
  descKey: string;
  /** Official or legal download page. */
  url: string;
}

export interface FreeGamePlatform {
  id: string;
  /** Platform label key. */
  nameKey: string;
  /** Pixel glyph used as the platform icon. */
  icon: string;
  games: FreeGameEntry[];
}

export const FREE_GAME_PLATFORMS: FreeGamePlatform[] = [
  {
    id: 'c64',
    nameKey: 'platformC64',
    icon: '▚',
    games: [
      { title: 'ReUze', author: 'MARTOS', descKey: 'gameReUze', url: 'https://github.com/MARTOS-/ReUze' },
      { title: 'Frogger (open source)', author: 'Sean Dougherty', descKey: 'gameFrogger', url: 'https://github.com/seandougherty/frogger' },
      { title: 'Chuckie Egg (open source)', author: 'Open source remake', descKey: 'gameChuckieEgg', url: 'https://github.com/jhallen/chuckie-egg' },
      { title: 'Minibugs', author: 'Minimally Games', descKey: 'gameMinibugs', url: 'https://www.zimmers.net/anonftp/pub/c64/' },
      { title: 'Epic', author: 'Minimally Games', descKey: 'gameEpic', url: 'https://www.zimmers.net/anonftp/pub/c64/' },
      { title: 'Chase', author: 'Minimally Games', descKey: 'gameChase', url: 'https://www.zimmers.net/anonftp/pub/c64/' },
      { title: 'Star Dance', author: 'Minimally Games', descKey: 'gameStarDance', url: 'https://www.zimmers.net/anonftp/pub/c64/' },
      { title: 'Turrican (free demo)', author: 'Factor 5', descKey: 'gameTurrican', url: 'https://www.factor5.de/' },
      { title: 'Simon\'s Quest (demo)', author: 'Factor 5', descKey: 'gameSimonsQuest', url: 'https://www.factor5.de/' },
      { title: 'ViciCD homebrew scene', author: 'ViciCD community', descKey: 'gameViciCD', url: 'https://www.vicicd.com/' },
    ],
  },
  {
    id: 'amiga',
    nameKey: 'platformAmiga',
    icon: '▟',
    games: [
      { title: 'OpenTTD', author: 'OpenTTD team', descKey: 'gameOpenTTD', url: 'https://cdn.openttd.org/openttd-releases/' },
      { title: 'Cannonball', author: 'OpenTTD team', descKey: 'gameCannonball', url: 'https://github.com/OpenTTD/Cannonball' },
      { title: 'XBill', author: 'Pavel Fedorov', descKey: 'gameXBill', url: 'https://bitbucket.org/xbill/xbill/' },
      { title: 'Bogaz', author: 'Kenny Hooton', descKey: 'gameBogaz', url: 'https://bitbucket.org/khooton/bogaz/' },
      { title: 'Speeder II', author: 'Kenny Hooton', descKey: 'gameSpeeder2', url: 'https://bitbucket.org/khooton/speeder-ii/' },
      { title: 'Voyetra', author: 'Kenny Hooton', descKey: 'gameVoyetra', url: 'https://bitbucket.org/khooton/' },
      { title: 'WipEout 2097 (open source)', author: 'Open source remake', descKey: 'gameWipEout2097', url: 'https://github.com/qris/wipeout2097' },
      { title: 'Magic Letters', author: 'Amiga demoscene', descKey: 'gameMagicLetters', url: 'https://bitbucket.org/khooton/' },
      { title: 'Oh No! More Lemmings (demo)', author: 'DMA Design', descKey: 'gameLemmings', url: 'https://lemmathegame.com/' },
      { title: 'AmigaOS 4 / UAE homebrew hub', author: 'Amiga community', descKey: 'gameAmigaHub', url: 'https://eab.abime.net/' },
    ],
  },
  {
    id: 'msdos',
    nameKey: 'platformMsDos',
    icon: '▛',
    games: [
      { title: 'DOOM', author: 'id Software', descKey: 'gameDoom', url: 'https://github.com/id-Software/DOOM' },
      { title: 'DOOM II', author: 'id Software', descKey: 'gameDoom2', url: 'https://github.com/id-Software/DOOM-II' },
      { title: 'Wolfenstein 3D', author: 'id Software', descKey: 'gameWolf3d', url: 'https://github.com/id-Software/Wolf3D' },
      { title: 'Duke3D', author: '3D Realms / SDLPoD', descKey: 'gameDuke3d', url: 'https://github.com/NagyD/SDLPoP' },
      { title: 'Prince of Persia (SDLPoP)', author: 'Nagy Dávid', descKey: 'gamePrinceOfPersia', url: 'https://github.com/NagyD/SDLPoP' },
      { title: 'Cataclysm: DDA', author: 'CDDA team', descKey: 'gameCdda', url: 'https://cataclysmdda.org/' },
      { title: 'Unvanquished', author: 'Unvanquished team', descKey: 'gameUnvanquished', url: 'https://unvanquished.net/' },
      { title: 'OpenRA', author: 'OpenRA team', descKey: 'gameOpenRA', url: 'https://www.openra.net/' },
      { title: 'SuperTuxKart', author: 'STK team', descKey: 'gameSuperTuxKart', url: 'https://super_tux_kart.heartfelt-games.com/' },
      { title: 'Chocolate Doom', author: 'Chocolate Doom team', descKey: 'gameChocolateDoom', url: 'https://chocolate-doom.org/' },
    ],
  },
  {
    id: 'nes',
    nameKey: 'platformNes',
    icon: '◱',
    games: [
      { title: 'Celeste', author: 'Maddy Makes Games', descKey: 'gameCeleste', url: 'https://www.celestegame.com/' },
      { title: 'Cave Story', author: 'Daisuke "Pixel" Amaya', descKey: 'gameCaveStory', url: 'https://www.cavestory.org/' },
      { title: 'Super Mecha Champs', author: 'SquidLtd', descKey: 'gameSuperMechaChamps', url: 'https://www.nesdev.org/wiki/Homebrew_games' },
      { title: 'CleanBoy (NES emulator, homebrew compatible)', author: 'devanlin', descKey: 'gameCleanBoy', url: 'https://github.com/devanlin/cleanboy' },
      { title: 'Salt & Shadow', author: 'Hamauri', descKey: 'gameSaltAndShadow', url: 'https://www.nesdev.org/wiki/Homebrew_games' },
      { title: 'Sonic the Hedgehog (homebrew)', author: 'frostbite/sonic1', descKey: 'gameSonicHomebrew', url: 'https://github.com/FrostbiteOOZ/sonic1' },
      { title: 'Mega Man Homebrew', author: 'nesdev community', descKey: 'gameMegaManHomebrew', url: 'https://www.nesdev.org/wiki/Homebrew_games' },
      { title: 'Tiny Tanks', author: 'nesdev homebrew', descKey: 'gameTinyTanks', url: 'https://www.nesdev.org/wiki/Homebrew_games' },
      { title: 'I Wanna Be the Guy', author: 'Michael "Kayin" O\'Reilly', descKey: 'gameIWBtG', url: 'https://the-guy.fandom.com/' },
      { title: 'Super Mario War', author: 'SMW team', descKey: 'gameSuperMarioWar', url: 'https://supermario-war.gitlab.io/' },
    ],
  },
];

/** Localized platform display name. */
export function platformLabel(platform: FreeGamePlatform, language: AppLanguage): string {
  return str(platform.nameKey, language);
}

/** Localized one-line description of a game. */
export function gameDescription(game: FreeGameEntry, language: AppLanguage): string {
  return str(game.descKey, language);
}