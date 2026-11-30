/**
 * @fileoverview Unit tests for the statistics channel-session-stats default time window
 */

import { Command } from 'commander';
import { registerStatisticsCommands } from './statistics.commands';
import { StatisticsServiceSdk } from '../services/statistics.service.sdk';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../services/statistics.service.sdk', () => ({
  StatisticsServiceSdk: jest.fn().mockImplementation(() => ({
    getSessionStats: jest.fn().mockResolvedValue({ sessions: [] }),
  })),
}));

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function runSessionStats(args: string[]): Promise<Record<string, unknown>> {
  const program = new Command();
  registerStatisticsCommands(program);
  await program.parseAsync(['node', 'cli', 'statistics', 'channel-session-stats', ...args]);
  const service = (StatisticsServiceSdk as unknown as jest.Mock).mock.results[0].value;
  return service.getSessionStats.mock.calls[0][0] as Record<string, unknown>;
}

describe('statistics channel-session-stats default time window', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date('2026-01-15T12:00:00Z'));
    (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
      config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
      source: 'test',
      accountName: 'test-account',
    });
    (configManager.load as jest.Mock).mockResolvedValue({
      config: { baseUrl: 'https://api.polyv.net', timeout: 30000, debug: false },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('only the channel ID gives the service a 30-day window ending now', async () => {
    const params = await runSessionStats(['-c', '3151318']);
    const now = Date.now();
    expect(params).toEqual({
      channelId: '3151318',
      startTime: now - THIRTY_DAYS_MS,
      endTime: now,
    });
  });

  it('session IDs alone give the service no time fields', async () => {
    const params = await runSessionStats(['-c', '3151318', '--session-ids', 'abc,def']);
    expect(params).toEqual({ channelId: '3151318', sessionIds: 'abc,def' });
  });

  it('an explicit start with no end gets end = now', async () => {
    const params = await runSessionStats(['-c', '3151318', '--start-time', '1000']);
    expect(params).toEqual({ channelId: '3151318', startTime: 1000, endTime: Date.now() });
  });

  it('explicit start and end pass through unchanged', async () => {
    const params = await runSessionStats(['-c', '3151318', '--start-time', '1000', '--end-time', '2000']);
    expect(params).toEqual({ channelId: '3151318', startTime: 1000, endTime: 2000 });
  });
});
