/**
 * @fileoverview Download a remote file to disk without leaving partial files
 */

import { createWriteStream } from 'fs';
import { mkdir, rename, stat, unlink } from 'fs/promises';
import { dirname } from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { randomUUID } from 'crypto';

/**
 * Downloads `url` to `targetPath`. The body is written to a temporary file in
 * the target directory and renamed into place on success, so a failed
 * download leaves no partial file. An existing target is refused unless
 * `force` is true.
 * @param url URL to download
 * @param targetPath Absolute path to save to (missing directories are created)
 * @param force Overwrite an existing target file
 * @returns The saved path
 * @throws When the target exists without `force`, the host is unreachable, or
 * the server responds with a non-2xx status
 */
export async function downloadFile(url: string, targetPath: string, force = false): Promise<string> {
  if (!force) {
    const exists = await stat(targetPath).then(
      () => true,
      () => false
    );
    if (exists) {
      throw new Error(`${targetPath} already exists (use --force to overwrite)`);
    }
  }

  await mkdir(dirname(targetPath), { recursive: true });

  const host = new URL(url).host;
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Download failed: could not reach ${host} (${reason})`);
  }
  if (!response.ok) {
    throw new Error(`Download failed: ${host} responded with status ${response.status}`);
  }
  if (!response.body) {
    throw new Error(`Download failed: ${host} returned an empty body`);
  }

  const tempPath = `${targetPath}.${randomUUID()}.tmp`;
  try {
    await pipeline(
      Readable.fromWeb(response.body as import('stream/web').ReadableStream),
      createWriteStream(tempPath)
    );
    await rename(tempPath, targetPath);
  } catch (error) {
    await unlink(tempPath).catch(() => undefined);
    throw error;
  }
  return targetPath;
}
