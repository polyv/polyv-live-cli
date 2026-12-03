/**
 * @fileoverview Unit tests for ChannelWatchQrCodeHandler
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ChannelWatchQrCodeHandler } from './channel-watch-qr-code.handler';
import { encodeQrCode, renderQrCodePng } from '../utils/qr-code';

const mockChannelService: Record<string, jest.Mock> = {
  listAllChannelBasic: jest.fn(),
};

jest.mock('../services/channel.service.sdk', () => ({
  ChannelServiceSdk: jest.fn(() => mockChannelService),
}));

const authConfig = { appId: 'app', appSecret: 'secret' } as any;
const serviceConfig = { baseUrl: 'https://api.polyv.net' } as any;
const WATCH_URL = 'https://live.polyv.cn/watch/8947393';

describe('ChannelWatchQrCodeHandler', () => {
  let handler: ChannelWatchQrCodeHandler;
  let consoleLog: jest.SpyInstance;
  let printed: () => any[];
  let dir: string;
  let outputFile: string;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLog = jest.spyOn(console, 'log').mockImplementation();
    printed = () => consoleLog.mock.calls.map((call) => call[0]);
    handler = new ChannelWatchQrCodeHandler(authConfig, serviceConfig);
    dir = mkdtempSync(join(tmpdir(), 'polyv-watch-qr-'));
    outputFile = join(dir, 'share', 'watch.png');
  });

  afterEach(() => {
    consoleLog.mockRestore();
    rmSync(dir, { recursive: true, force: true });
  });

  it('reads the watch link and writes its QR code as a PNG, creating the directory', async () => {
    mockChannelService.listAllChannelBasic.mockResolvedValueOnce({ contents: [{ channelId: '8947393', watchUrl: WATCH_URL }] });

    await handler.createWatchQrCode({ channelId: '8947393', outputFile, output: 'json' });

    expect(mockChannelService.listAllChannelBasic).toHaveBeenCalledWith({ channelIds: '8947393' });
    expect(readFileSync(outputFile)).toEqual(renderQrCodePng(encodeQrCode(WATCH_URL).modules));
    expect(JSON.parse(printed()[0])).toEqual({ channelId: '8947393', watchUrl: WATCH_URL, outputFile });
  });

  it('reports a relative output path as the absolute path it wrote', async () => {
    mockChannelService.listAllChannelBasic.mockResolvedValueOnce({ contents: [{ channelId: 8947393, watchUrl: WATCH_URL }] });
    const cwd = process.cwd();
    process.chdir(dir);
    // macOS resolves /var to /private/var, so the directory is read back after the change
    const workingDir = process.cwd();

    try {
      await handler.createWatchQrCode({ channelId: '8947393', outputFile: 'watch.png', output: 'json' });
    } finally {
      process.chdir(cwd);
    }

    expect(JSON.parse(printed()[0]).outputFile).toBe(join(workingDir, 'watch.png'));
    expect(readFileSync(join(workingDir, 'watch.png'))).toEqual(renderQrCodePng(encodeQrCode(WATCH_URL).modules));
  });

  it('prints a table by default', async () => {
    mockChannelService.listAllChannelBasic.mockResolvedValueOnce({ contents: [{ channelId: '8947393', watchUrl: WATCH_URL }] });

    await handler.createWatchQrCode({ channelId: '8947393', outputFile });

    expect(printed()).toHaveLength(1);
    expect(printed()[0]).toContain(WATCH_URL);
  });

  it('finds the channel when the list carries other rows too', async () => {
    mockChannelService.listAllChannelBasic.mockResolvedValueOnce({
      contents: [{ channelId: '1', watchUrl: 'https://live.polyv.cn/watch/1' }, { channelId: 8947393, watchUrl: WATCH_URL }],
    });

    await handler.createWatchQrCode({ channelId: '8947393', outputFile, output: 'json' });

    expect(JSON.parse(printed()[0]).watchUrl).toBe(WATCH_URL);
  });

  it('replaces a file that already exists', async () => {
    const existing = join(dir, 'watch.png');
    writeFileSync(existing, 'old content');
    mockChannelService.listAllChannelBasic.mockResolvedValue({ contents: [{ channelId: '8947393', watchUrl: WATCH_URL }] });

    await handler.createWatchQrCode({ channelId: '8947393', outputFile: existing, output: 'json' });

    expect(readFileSync(existing)).toEqual(renderQrCodePng(encodeQrCode(WATCH_URL).modules));
  });

  it('refuses a channel ID that is not a positive integer before any request', async () => {
    for (const channelId of ['', 'abc', '0', '-1', '12a']) {
      await expect(
        handler.createWatchQrCode({ channelId, outputFile, output: 'json' })
      ).rejects.toThrow('channelId must be a positive integer');
    }

    expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
  });

  it('refuses a blank output file before any request', async () => {
    for (const outputFileOption of [undefined, '', '   ']) {
      await expect(
        handler.createWatchQrCode({ channelId: '8947393', outputFile: outputFileOption as string, output: 'json' })
      ).rejects.toThrow('outputFile is required');
    }

    expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
  });

  it('fails with 找不到频道 when the server lists no such channel and writes nothing', async () => {
    for (const result of [{ contents: [] }, { contents: null }, {}]) {
      mockChannelService.listAllChannelBasic.mockResolvedValueOnce(result);

      await expect(
        handler.createWatchQrCode({ channelId: '1', outputFile, output: 'json' })
      ).rejects.toThrow('找不到频道: 1');
    }

    expect(mockChannelService.listAllChannelBasic).toHaveBeenCalledTimes(3);
    expect(consoleLog).not.toHaveBeenCalled();
    expect(() => readFileSync(outputFile)).toThrow('ENOENT');
  });

  it('fails with 频道没有观看链接 when the row carries no watchUrl and writes nothing', async () => {
    mockChannelService.listAllChannelBasic.mockResolvedValueOnce({ contents: [{ channelId: '8947393', name: 'live' }] });

    await expect(
      handler.createWatchQrCode({ channelId: '8947393', outputFile, output: 'json' })
    ).rejects.toThrow('频道没有观看链接: 8947393');

    expect(consoleLog).not.toHaveBeenCalled();
    expect(() => readFileSync(outputFile)).toThrow('ENOENT');
  });
});
