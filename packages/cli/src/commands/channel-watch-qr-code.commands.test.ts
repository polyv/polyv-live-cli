/**
 * @fileoverview Unit tests for channel watch-qr-code commands
 */

import { Command } from 'commander';
import { registerChannelWatchQrCodeCommands } from './channel-watch-qr-code.commands';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';
import { ChannelWatchQrCodeHandler } from '../handlers/channel-watch-qr-code.handler';
import { suppressConsole, mockProcessExit, mockAuthSuccess } from '../utils/test-helpers';

jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/channel-watch-qr-code.handler');
jest.mock('../utils/errors', () => ({
  logError: jest.fn(),
}));

function createProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program.command('channel').description('Channel management');
  registerChannelWatchQrCodeCommands(program);
  return program;
}

function watchQrCodeCommand(program: Command): Command | undefined {
  return program.commands.find((cmd) => cmd.name() === 'channel')?.commands.find((cmd) => cmd.name() === 'watch-qr-code');
}

describe('channel watch-qr-code commands', () => {
  describe('command registration', () => {
    it('registers watch-qr-code under channel with --channel-id and --output-file required', () => {
      const command = watchQrCodeCommand(createProgram());
      const options = command?.options || [];

      expect(command).toBeDefined();
      expect(command?.description()).toContain('watch link');
      expect(options.filter((opt) => opt.mandatory).map((opt) => opt.long)).toEqual(['--channel-id', '--output-file']);
      expect(options.some((opt) => opt.flags.startsWith('-c, --channel-id'))).toBe(true);
    });

    it('refuses to register when the channel command is missing', () => {
      expect(() => registerChannelWatchQrCodeCommands(new Command())).toThrow('Channel command not found');
    });
  });

  describe('action', () => {
    let MockHandler: jest.Mock;
    let restoreConsole: () => void;
    let restoreExit: () => void;

    beforeEach(() => {
      restoreConsole = suppressConsole();
      restoreExit = mockProcessExit();
      MockHandler = ChannelWatchQrCodeHandler as unknown as jest.Mock;
      MockHandler.mockClear();
      mockAuthSuccess(authAdapter as jest.Mocked<typeof authAdapter>, configManager as jest.Mocked<typeof configManager>);
    });

    afterEach(() => {
      restoreConsole();
      restoreExit();
    });

    it('passes the channel ID, the output file and the table output to createWatchQrCode', async () => {
      const handler = { createWatchQrCode: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'watch-qr-code', '-c', '8947393', '--output-file', '/tmp/watch.png']);

      expect(handler.createWatchQrCode).toHaveBeenCalledWith({
        channelId: '8947393',
        outputFile: '/tmp/watch.png',
        output: 'table',
      });
    });

    it('passes the json output through', async () => {
      const handler = { createWatchQrCode: jest.fn().mockResolvedValue(undefined) };
      MockHandler.mockImplementation(() => handler);

      await createProgram().parseAsync(['node', 'test', 'channel', 'watch-qr-code', '--channel-id', '8947393', '--output-file', '/tmp/watch.png', '-o', 'json']);

      expect(handler.createWatchQrCode).toHaveBeenCalledWith({
        channelId: '8947393',
        outputFile: '/tmp/watch.png',
        output: 'json',
      });
    });

    it('exits with 1 when --output-file is missing', async () => {
      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'watch-qr-code', '-c', '8947393'])
      ).rejects.toThrow("required option '--output-file <path>' not specified");
    });

    it('exits with 1 when --channel-id is missing', async () => {
      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'watch-qr-code', '--output-file', '/tmp/watch.png'])
      ).rejects.toThrow("required option '-c, --channel-id <id>' not specified");
    });

    it('exits with 1 when the handler fails', async () => {
      MockHandler.mockImplementation(() => ({
        createWatchQrCode: jest.fn().mockRejectedValue(new Error('找不到频道: 1')),
      }));

      await expect(
        createProgram().parseAsync(['node', 'test', 'channel', 'watch-qr-code', '-c', '1', '--output-file', '/tmp/watch.png'])
      ).rejects.toThrow('process.exit:1');
    });
  });
});
