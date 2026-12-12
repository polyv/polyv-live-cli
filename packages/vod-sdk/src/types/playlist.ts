/**
 * Playlist (播放列表) types.
 *
 * @module types/playlist
 */

export type PlaylistVidStyle = 'LONG_STYLE' | 'SIMPLE';

export interface ListPlaylistsParams {
  playListIds?: string | string[];
  title?: string;
  vidStyle?: PlaylistVidStyle;
  page?: number;
  pageSize?: number;
}

export interface PlaylistVideo {
  vid?: string;
  title?: string;
  cateId?: number;
  cateName?: string;
  tags?: string;
  duration?: number;
  coverURL?: string;
  miniCoverURL?: string;
  largeCoverURL?: string;
  addTime?: number;
}

export interface Playlist {
  id: number;
  description?: string;
  tag?: string;
  title?: string;
  creationTime?: number;
  updateTime?: number;
  videoCount?: number;
  videoList?: PlaylistVideo[];
}

export interface PlaylistPage {
  pageNumber: number;
  totalPages: number;
  pageSize: number;
  contents: Playlist[];
  totalItems: number;
}
