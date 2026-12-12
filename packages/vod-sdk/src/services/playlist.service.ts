/**
 * Playlist (播放列表) endpoints.
 *
 * @module services/playlist
 */

import type { PolyVVodClient } from '../client.js';
import { PolyVVodError } from '../errors/index.js';
import type { ListPlaylistsParams, PlaylistPage, PlaylistVidStyle } from '../types/playlist.js';

const MAX_COUNT = 1000;

function pageOf(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isInteger(value) || value <= 0) {
    throw new PolyVVodError('validation', 'page must be a positive integer');
  }
  return value;
}

function pageSizeOf(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isInteger(value) || value <= 0 || value > MAX_COUNT) {
    throw new PolyVVodError('validation', 'pageSize must be a positive integer and at most 1000');
  }
  return value;
}

function vidStyleOf(value: string | undefined): PlaylistVidStyle | undefined {
  if (value === undefined) return undefined;
  if (value === 'LONG_STYLE' || value === 'SIMPLE') return value;
  throw new PolyVVodError('validation', 'vidStyle must be LONG_STYLE or SIMPLE');
}

function playListIdsOf(value: string | string[] | undefined): string | undefined {
  if (value === undefined) return undefined;
  const list = (Array.isArray(value) ? value : value.split(',')).map((id) => id.trim()).filter((id) => id.length > 0);
  if (list.length === 0) return undefined;
  if (list.length > MAX_COUNT) {
    throw new PolyVVodError('validation', `playListIds accepts at most 1000 ids, got ${list.length}`);
  }
  return list.join(',');
}

function titleOf(value: string | undefined): string | undefined {
  const title = value?.trim();
  return title ? title : undefined;
}

export class PlaylistService {
  constructor(private readonly client: PolyVVodClient) {}

  async listPlaylists(params: ListPlaylistsParams = {}): Promise<PlaylistPage> {
    return this.client.request<PlaylistPage>({
      method: 'GET',
      path: '/v2/play-list/list',
      params: {
        playListIds: playListIdsOf(params.playListIds),
        title: titleOf(params.title),
        vidStyle: vidStyleOf(params.vidStyle),
        page: pageOf(params.page),
        pageSize: pageSizeOf(params.pageSize)
      }
    });
  }
}
