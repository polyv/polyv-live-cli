export interface PlayerSkin {
  skinTheme?: string;
  skinColor?: string;
  skinColorApplyType?: string;
  skinControlLocation?: string | number;
}

export interface PlayerLogo {
  logoImageUrl?: string;
  logoLinkUrl?: string;
  logoOpacity?: number;
  logoDisplayLocation?: 0 | 1 | 2 | 3 | 4;
}

export interface PlayerTeaserTrailer {
  teaserShow?: number;
  teaserMediaUrl?: string;
  teaserPlayTime?: number;
  trailerShow?: number;
  trailerMediaUrl?: string;
  trailerPlayTime?: number;
}

export interface VodPlayer {
  playerId: string;
  playerName: string;
  isDefault: 0 | 1;
  updateTime: string;
  skin?: PlayerSkin;
  logo?: PlayerLogo;
  teaserTrailer?: PlayerTeaserTrailer;
}
