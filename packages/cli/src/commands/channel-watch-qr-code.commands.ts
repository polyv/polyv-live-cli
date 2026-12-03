/**
 * @fileoverview Watch link QR code (观看链接二维码) command definitions for CLI
 */

import { Command } from 'commander';
import { ChannelWatchQrCodeHandler } from '../handlers/channel-watch-qr-code.handler';
import { logError } from '../utils/errors';
import {
  commandParentOptions,
  loadApiCommandConfig,
  validateOutputFormat,
} from '../utils/api-command';

function withChannelWatchQrCodeHandler(program: Command, run: (handler: ChannelWatchQrCodeHandler) => Promise<void>): Promise<void> {
  return (async () => {
    try {
      const { authConfig, serviceConfig } = await loadApiCommandConfig(commandParentOptions(program));
      await run(new ChannelWatchQrCodeHandler(authConfig, serviceConfig));
    } catch (error) {
      logError(error instanceof Error ? error : new Error(String(error)));
      process.exit(1);
    }
  })();
}

export function registerChannelWatchQrCodeCommands(program: Command): void {
  const channelCmd = program.commands.find((cmd) => cmd.name() === 'channel');
  if (!channelCmd) {
    throw new Error('Channel command not found. Channel watch QR code commands must be registered after channel commands.');
  }

  channelCmd.command('watch-qr-code')
    .description('Write the QR code image of the watch link (观看链接二维码) as a local PNG file')
    .requiredOption('-c, --channel-id <id>', 'channel ID')
    .requiredOption('--output-file <path>', 'PNG file to write; missing directories are created and an existing file is replaced')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action((options) => withChannelWatchQrCodeHandler(program, handler => handler.createWatchQrCode(options)));
}
