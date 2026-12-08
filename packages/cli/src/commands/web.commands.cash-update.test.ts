/**
 * @fileoverview Unit tests for the help of web donate cash-update
 */

import { Command } from 'commander';
import { registerWebCommands } from './web.commands';

describe('web donate cash-update help', () => {
  it('says that the command writes the account-level global settings whether or not -c is given', () => {
    const program = new Command();
    registerWebCommands(program);

    const command = program.commands.find((cmd) => cmd.name() === 'web')
      ?.commands.find((cmd) => cmd.name() === 'donate')
      ?.commands.find((cmd) => cmd.name() === 'cash-update');
    const channelId = command?.options.find((opt) => opt.long === '--channel-id');

    expect(channelId?.description).toBe(
      'channel ID; at present the command writes the account-level global settings whether or not it is given, so do not use it on an account with data'
    );
  });
});
