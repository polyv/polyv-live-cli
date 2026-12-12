/**
 * `playlist` commands: playlists (播放列表).
 */
import { Command } from 'commander';

import { type PlaylistVidStyle } from 'polyv-vod-api-sdk';

import { type CommandContext, executors } from '../core/context';
import { optionsOf, optionalString, positiveInteger, stringList, ValidationError } from '../core/options';
import { formatJson, isJson, printRows, validateOutputFormat } from '../core/output';

const COLUMNS = ['id', 'title', 'videoCount', 'tag', 'creationTime'];

function vidStyle(value: string): PlaylistVidStyle {
  if (value !== 'LONG_STYLE' && value !== 'SIMPLE') {
    throw new ValidationError('vid style must be LONG_STYLE or SIMPLE');
  }
  return value;
}

export function registerPlaylistCommands(program: Command, ctx: CommandContext): void {
  const { client } = executors(ctx);
  const playlist = program.command('playlist').description('List playlists');
  const output = '-o, --output <format>';

  playlist
    .command('list')
    .description('List playlists')
    .option('--play-list-ids <ids>', 'comma-separated playlist ids, max 1000', stringList)
    .option('--title <text>', 'title')
    .option('--vid-style <style>', 'LONG_STYLE or SIMPLE', vidStyle)
    .option('--page <n>', 'page number', positiveInteger, 1)
    .option('--page-size <n>', 'page size (max 1000)', positiveInteger, 10)
    .option(output, 'output format (table|json)', validateOutputFormat, 'table')
    .action(function (this: Command, ...args: unknown[]) {
      const options = optionsOf(this, args);
      return client(options, async (sdk) => {
        const result = await sdk.playlist.listPlaylists({
          playListIds: options.playListIds as string[] | undefined,
          title: optionalString(options.title),
          vidStyle: options.vidStyle as PlaylistVidStyle | undefined,
          page: options.page as number,
          pageSize: options.pageSize as number
        });
        if (isJson(options.output)) {
          ctx.out(formatJson({
            totalItems: result.totalItems,
            pageNumber: result.pageNumber,
            totalPages: result.totalPages,
            pageSize: result.pageSize,
            playlists: result.contents
          }));
          return;
        }
        printRows(
          ctx.out,
          result.contents.map((item) => ({
            id: item.id,
            title: item.title,
            videoCount: item.videoCount,
            tag: item.tag,
            creationTime: item.creationTime
          })),
          COLUMNS,
          options.output
        );
        ctx.out(`${result.totalItems} playlist(s) in total, page ${result.pageNumber} of ${result.totalPages}`);
      });
    });
}
