import type { PolyVVodClient } from '../client.js';
import type { VodPlayer } from '../types/player.js';

export class PlayerService {
  constructor(private readonly client: PolyVVodClient) {}

  async listPlayers(): Promise<VodPlayer[]> {
    const data = await this.client.request<unknown>({
      method: 'GET',
      path: '/v2/player/list'
    });
    return Array.isArray(data) ? data as VodPlayer[] : [];
  }
}
