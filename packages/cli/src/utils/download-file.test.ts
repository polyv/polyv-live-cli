/**
 * @fileoverview Unit tests for download file utility
 */

import { createServer, Server } from 'http';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import { downloadFile } from './download-file';

const FILE_BODY = Buffer.from([0x50, 0x4b, 0x00, 0xff, 0x0a, 0x0d, 0xe2, 0x9c, 0x93]);

describe('downloadFile', () => {
  let server: Server;
  let baseUrl: string;
  let host: string;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'polyv-download-'));
    server = createServer((req, res) => {
      if (req.url === '/files/video.mp4') {
        res.writeHead(200, { 'content-type': 'video/mp4' });
        res.end(FILE_BODY);
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    host = `127.0.0.1:${port}`;
    baseUrl = `http://${host}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(tempDir, { recursive: true, force: true });
  });

  it('saves a 200 response body byte for byte', async () => {
    const targetPath = path.join(tempDir, 'video.mp4');

    const saved = await downloadFile(`${baseUrl}/files/video.mp4`, targetPath);

    expect(saved).toBe(targetPath);
    expect(await readFile(targetPath)).toEqual(FILE_BODY);
  });

  it('throws on a non-2xx status and leaves no file', async () => {
    const targetPath = path.join(tempDir, 'missing.mp4');

    await expect(downloadFile(`${baseUrl}/files/missing.mp4`, targetPath)).rejects.toThrow(
      new RegExp(`${host.replace(/[.:]/g, '\\$&')} responded with status 404`)
    );
    expect(await readdir(tempDir)).toEqual([]);
  });

  it('refuses an existing target without force and replaces it with force', async () => {
    const targetPath = path.join(tempDir, 'video.mp4');
    const existing = Buffer.from('old-content');
    await writeFile(targetPath, existing);

    await expect(downloadFile(`${baseUrl}/files/video.mp4`, targetPath)).rejects.toThrow(/already exists/);
    expect(await readFile(targetPath)).toEqual(existing);

    await downloadFile(`${baseUrl}/files/video.mp4`, targetPath, true);
    expect(await readFile(targetPath)).toEqual(FILE_BODY);
  });

  it('creates a target directory that does not exist', async () => {
    const targetPath = path.join(tempDir, 'nested', 'dir', 'video.mp4');

    await downloadFile(`${baseUrl}/files/video.mp4`, targetPath);

    expect(await readFile(targetPath)).toEqual(FILE_BODY);
  });
});
