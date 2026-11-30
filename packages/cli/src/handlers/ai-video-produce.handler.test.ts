/**
 * @fileoverview Unit tests for AI video production handler
 */

import { createServer, Server } from 'http';
import { mkdtemp, readFile, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import { AIVideoProduceHandler } from './ai-video-produce.handler';
import { AIVideoProduceServiceSdk } from '../services/ai-video-produce-service';
import { confirmDeletion } from '../utils/confirmation';

jest.mock('../services/ai-video-produce-service');
jest.mock('../utils/confirmation', () => ({
  confirmDeletion: jest.fn(),
}));

const mockConfirmDeletion = confirmDeletion as jest.MockedFunction<typeof confirmDeletion>;

function startFileServer(routes: Record<string, Buffer>): Promise<{ prefix: string; close: () => Promise<void> }> {
  const server: Server = createServer((req, res) => {
    const route = req.url?.split('?')[0] || '';
    res.writeHead(200);
    res.end(routes[route] || Buffer.alloc(0));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        prefix: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
      });
    });
  });
}

describe('AIVideoProduceHandler', () => {
  let handler: AIVideoProduceHandler;
  let mockService: jest.Mocked<AIVideoProduceServiceSdk>;
  let fileServer: { prefix: string; close: () => Promise<void> } | undefined;
  let tempDirs: string[];

  const mockAuthConfig = {
    appId: 'test-app-id',
    appSecret: 'test-app-secret',
    userId: 'test-user-id',
  };

  const mockTask = (overrides: Record<string, unknown> = {}) => ({
    id: 100,
    videoName: 'demo',
    type: 1,
    status: 20,
    videoPath: null,
    videoImage: null,
    videoFileSize: null,
    duration: null,
    digitalHumanId: null,
    dealTime: null,
    createTime: 1700000000000,
    modifyTime: 1700000000000,
    subtitlePath: null,
    tags: [],
    ...overrides,
  });

  beforeEach(() => {
    handler = new AIVideoProduceHandler(mockAuthConfig);
    mockService = {
      listTtsVoices: jest.fn(),
      listVideoProduces: jest.fn(),
      getVideoProduce: jest.fn(),
      batchCreateVideoProduces: jest.fn(),
      deleteVideoProduce: jest.fn(),
      listVideoProducePpts: jest.fn(),
      getVideoProducePpt: jest.fn(),
      uploadVideoProducePpt: jest.fn(),
      asyncUploadVideoProducePpt: jest.fn(),
    } as unknown as jest.Mocked<AIVideoProduceServiceSdk>;
    (handler as unknown as { aiVideoProduceService: typeof mockService }).aiVideoProduceService = mockService;
    mockConfirmDeletion.mockResolvedValue(true);
    tempDirs = [];
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    if (fileServer) await fileServer.close();
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it('lists TTS voices in JSON output', async () => {
    mockService.listTtsVoices.mockResolvedValue([
      { id: 1, voiceName: 'Xiaoxiao', voiceDemoUrl: 'https://example.com/demo.wav', tag: 'FEMALE_VOICE' as any },
    ]);
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler.listTtsVoices({ page: 1, size: 10, output: 'json' });

    expect(mockService.listTtsVoices).toHaveBeenCalledWith(1, 10);
    expect(() => JSON.parse(consoleSpy.mock.calls[0][0])).not.toThrow();
  });

  it('lists video production tasks with filters', async () => {
    mockService.listVideoProduces.mockResolvedValue({
      pageNumber: 1,
      pageSize: 10,
      totalPages: 1,
      totalItems: 1,
      contents: [{
        id: 100,
        videoName: 'demo',
        type: 1,
        status: 20 as any,
        videoPath: null,
        videoImage: null,
        videoFileSize: null,
        duration: null,
        digitalHumanId: null,
        dealTime: null,
        createTime: 1700000000000,
        modifyTime: 1700000000000,
        subtitlePath: null,
        tags: [],
      }],
    });
    jest.spyOn(console, 'log').mockImplementation();

    await handler.listVideoProduces({
      page: 1,
      size: 10,
      status: 20,
      tags: 'tag-a,tag-b',
      output: 'table',
    });

    expect(mockService.listVideoProduces).toHaveBeenCalledWith({
      pageNumber: 1,
      pageSize: 10,
      status: 20,
      tags: ['tag-a', 'tag-b'],
    });
  });

  it('gets a video production task', async () => {
    mockService.getVideoProduce.mockResolvedValue({ id: 100, videoName: 'demo' } as any);
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler.getVideoProduce({ id: 100, output: 'json' });

    expect(mockService.getVideoProduce).toHaveBeenCalledWith(100);
    expect(() => JSON.parse(consoleSpy.mock.calls[0][0])).not.toThrow();
  });

  it('downloads the video of a task with a sanitized file name', async () => {
    const body = Buffer.from('fake-video-bytes');
    fileServer = await startFileServer({ '/files/a.mp4': body });
    const dir = await mkdtemp(path.join(tmpdir(), 'polyv-ai-video-'));
    tempDirs.push(dir);
    mockService.getVideoProduce.mockResolvedValue(mockTask({
      id: 100,
      videoName: 'my: video',
      videoPath: `${fileServer.prefix}/files/a.mp4?sign=x`,
    }));
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler.downloadVideoProduce({ id: 100, type: 'video', dir, output: 'json' });

    expect(mockService.getVideoProduce).toHaveBeenCalledWith(100);
    const expectedPath = path.join(dir, 'my_ video-video.mp4');
    // console.log is a shared mock across this file (jest.setup.js), so read the last call.
    const lastOutput = consoleSpy.mock.calls[consoleSpy.mock.calls.length - 1][0];
    expect(lastOutput).toBe(JSON.stringify({ id: 100, files: { video: expectedPath } }, null, 2));
    expect(await readFile(expectedPath)).toEqual(body);
  });

  it('downloads video and cover for type all and reports the missing subtitle', async () => {
    const videoBody = Buffer.from('fake-video-bytes');
    const coverBody = Buffer.from('fake-cover-bytes');
    fileServer = await startFileServer({ '/v/p.mp4': videoBody, '/img/cover': coverBody });
    const dir = await mkdtemp(path.join(tmpdir(), 'polyv-ai-video-'));
    tempDirs.push(dir);
    mockService.getVideoProduce.mockResolvedValue(mockTask({
      id: 200,
      videoPath: `${fileServer.prefix}/v/p.mp4`,
      videoImage: `${fileServer.prefix}/img/cover`,
    }));

    await expect(handler.downloadVideoProduce({ id: 200, type: 'all', dir })).rejects.toThrow(
      /no subtitle to download \(status 20\)/
    );
    expect(await readFile(path.join(dir, 'demo-video.mp4'))).toEqual(videoBody);
    expect(await readFile(path.join(dir, 'demo-cover.jpg'))).toEqual(coverBody);
  });

  it('refuses an expired task before any download', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'polyv-ai-video-'));
    tempDirs.push(dir);
    // On the real service an expired task still lists its paths, but every download answers 404.
    fileServer = await startFileServer({ '/v/p.mp4': Buffer.from('fake-video-bytes') });
    mockService.getVideoProduce.mockResolvedValue(mockTask({
      id: 400,
      status: 50,
      videoPath: `${fileServer.prefix}/v/p.mp4`,
    }));

    await expect(handler.downloadVideoProduce({ id: 400, type: 'all', dir })).rejects.toThrow(
      /Task 400 expired \(status 50\): its files are no longer available/
    );
    expect(await readdir(dir)).toEqual([]);
  });

  it('fails on an unfinished task without writing files', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'polyv-ai-video-'));
    tempDirs.push(dir);
    mockService.getVideoProduce.mockResolvedValue(mockTask({ id: 300, status: 15 }));

    await expect(handler.downloadVideoProduce({ id: 300, type: 'all', dir })).rejects.toThrow(
      /no video to download \(status 15\)/
    );
    expect(await readdir(dir)).toEqual([]);
  });

  it('creates video production tasks with force', async () => {
    mockService.batchCreateVideoProduces.mockResolvedValue({ success: true, createdCount: 1 });
    jest.spyOn(console, 'log').mockImplementation();
    const tasks = JSON.stringify([{
      videoName: 'demo',
      hasDigitalHuman: false,
      ttsVoiceInfo: { ttsVoiceId: 1, rate: 1 },
      subtitleInfo: { enableSubtitle: true },
    }]);

    await handler.createVideoProduces({ tasks, force: true, output: 'table' });

    expect(mockConfirmDeletion).not.toHaveBeenCalled();
    expect(mockService.batchCreateVideoProduces).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ videoName: 'demo' }),
    ]));
  });

  it('cancels create when confirmation is declined', async () => {
    mockConfirmDeletion.mockResolvedValue(false);
    jest.spyOn(console, 'log').mockImplementation();

    await handler.createVideoProduces({
      tasks: JSON.stringify([{ videoName: 'demo' }]),
      output: 'json',
    });

    expect(mockService.batchCreateVideoProduces).not.toHaveBeenCalled();
  });

  it('deletes video production task with confirmation', async () => {
    mockService.deleteVideoProduce.mockResolvedValue(true);
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    await handler.deleteVideoProduce({ id: 100, output: 'json' });

    expect(mockConfirmDeletion).toHaveBeenCalled();
    expect(mockService.deleteVideoProduce).toHaveBeenCalledWith(100);
    expect(() => JSON.parse(consoleSpy.mock.calls[0][0])).not.toThrow();
  });

  it('handles PPT list, get, upload, and async upload', async () => {
    mockService.listVideoProducePpts.mockResolvedValue({
      pageNumber: 1,
      pageSize: 10,
      totalPages: 0,
      totalItems: 0,
      contents: [],
    });
    mockService.getVideoProducePpt.mockResolvedValue({ fileId: 'file-1' } as any);
    mockService.uploadVideoProducePpt.mockResolvedValue({ fileId: 'file-1', fileName: 'demo.pptx' });
    mockService.asyncUploadVideoProducePpt.mockResolvedValue({ fileId: 'file-2' });
    jest.spyOn(console, 'log').mockImplementation();

    await handler.listVideoProducePpts({ page: 1, size: 10, output: 'table' });
    await handler.getVideoProducePpt({ fileId: 'file-1', output: 'json' });
    await handler.uploadVideoProducePpt({ url: 'https://example.com/demo.pptx', docName: 'demo', force: true, output: 'json' });
    await handler.asyncUploadVideoProducePpt({
      url: 'https://example.com/demo.pptx',
      type: 'animate',
      callbackUrl: 'https://example.com/callback',
      childUserId: 'child-1',
      force: true,
      output: 'json',
    });

    expect(mockService.listVideoProducePpts).toHaveBeenCalledWith(1, 10);
    expect(mockService.getVideoProducePpt).toHaveBeenCalledWith('file-1');
    expect(mockService.uploadVideoProducePpt).toHaveBeenCalledWith({
      url: 'https://example.com/demo.pptx',
      docName: 'demo',
    });
    expect(mockService.asyncUploadVideoProducePpt).toHaveBeenCalledWith({
      url: 'https://example.com/demo.pptx',
      type: 'animate',
      callbackUrl: 'https://example.com/callback',
      childUserId: 'child-1',
    });
  });

  it('validates create task JSON', () => {
    expect(() => handler.parseCreateTasks('not-json')).toThrow();
    expect(() => handler.parseCreateTasks('[]')).toThrow();
    expect(handler.parseCreateTasks('[{"videoName":"demo"}]')).toHaveLength(1);
  });
});
