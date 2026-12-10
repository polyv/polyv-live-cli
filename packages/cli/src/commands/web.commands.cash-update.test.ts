/**
 * @fileoverview Unit tests for the help of web donate cash-update
 */

import { Command } from 'commander';
import { registerWebCommands } from './web.commands';

describe('web donate cash-update help', () => {
  it('says that leaving -c out sets the account-level global settings', () => {
    const program = new Command();
    registerWebCommands(program);

    const command = program.commands.find((cmd) => cmd.name() === 'web')
      ?.commands.find((cmd) => cmd.name() === 'donate')
      ?.commands.find((cmd) => cmd.name() === 'cash-update');
    const channelId = command?.options.find((opt) => opt.long === '--channel-id');

    expect(channelId?.description).toBe(
      "channel ID; omit it to set the account-level global cash donate settings instead of the channel's"
    );
  });
});
