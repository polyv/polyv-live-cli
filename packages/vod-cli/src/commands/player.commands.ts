import { Command } from 'commander';

import { type CommandContext, executors } from '../core/context';
import { optionsOf } from '../core/options';
import { printRows, validateOutputFormat } from '../core/output';

const COLUMNS = ['playerId', 'playerName', 'isDefault', 'updateTime'];

export function registerPlayerCommands(program: Command, ctx: CommandContext): void {
  const { client } = executors(ctx);
  const player = program.command('player').description('List players');

  player
    .command('list')
    .description('List players')
    .option('-o, --output <format>', 'output format (table|json)', validateOutputFormat, 'table')
    .action(function (this: Command, ...args: unknown[]) {
      const options = optionsOf(this, args);
      return client(options, async (sdk) => {
        const players = await sdk.player.listPlayers();
        printRows(ctx.out, players as unknown as Record<string, unknown>[], COLUMNS, options.output);
      });
    });
}
