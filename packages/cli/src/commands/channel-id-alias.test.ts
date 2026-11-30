import { Command } from 'commander';
import { registerAccountCommands } from './account.commands';
import { registerAiCommands } from './ai.commands';
import { registerCardPushCommands } from './card-push.commands';
import { registerChannelCommands } from './channel.commands';
import { registerChatCommands } from './chat.commands';
import { registerCheckinCommands } from './checkin.commands';
import { registerCouponCommands } from './coupon.commands';
import { registerCustomFieldCommands } from './custom-field.commands';
import { registerDocumentCommands } from './document.commands';
import { registerDonateCommands } from './donate.commands';
import { registerFinanceCommands } from './finance.commands';
import { registerGlobalCommands } from './global.commands';
import { registerGroupCommands } from './group.commands';
import { registerInteractionCommands } from './interaction.commands';
import { registerInviteSalesCommands } from './invite-sales.commands';
import { registerLotteryCommands } from './lottery.commands';
import { registerMaterialCommands } from './material.commands';
import { registerMonitorCommands } from './monitor.commands';
import { registerPartnerCommands } from './partner.commands';
import { registerPlatformCommands } from './platform.commands';
import { registerPlatformLabelCommands } from './platform-label.commands';
import { registerPlaybackCommands } from './playback.commands';
import { registerPlayerCommands } from './player.commands';
import { registerProductCommands } from './product.commands';
import { registerPromotionCommands } from './promotion.commands';
import { registerQaCommands } from './qa.commands';
import { registerQuestionnaireCommands } from './questionnaire.commands';
import { registerRecordCommands } from './record.commands';
import { registerRobotCommands } from './robot.commands';
import { registerSessionCommands } from './session.commands';
import { registerStatisticsCommands } from './statistics.commands';
import { registerStreamCommands } from './stream.commands';
import { registerTransmitCommands } from './transmit.commands';
import { registerUserCommands } from './user.commands';
import { registerViewerCommands } from './viewer.commands';
import { registerWatchConditionCommands } from './watch-condition.commands';
import { registerWebCommands } from './web.commands';
import { registerWebAppCommands } from './webapp.commands';
import { registerWhitelistCommands } from './whitelist.commands';

/**
 * Regression test for the --channel-id alias (commit 0498abc): every command
 * that requires --channelId must also accept --channel-id, which Commander
 * camelCases into the same channelId option value.
 */

function buildProgram(): Command {
  const program = new Command();
  registerAccountCommands(program);
  registerAiCommands(program);
  registerCardPushCommands(program);
  registerChannelCommands(program);
  registerChatCommands(program);
  registerCheckinCommands(program);
  registerCouponCommands(program);
  registerCustomFieldCommands(program);
  registerDocumentCommands(program);
  registerDonateCommands(program);
  registerFinanceCommands(program);
  registerGlobalCommands(program);
  registerGroupCommands(program);
  registerInteractionCommands(program);
  registerInviteSalesCommands(program);
  registerLotteryCommands(program);
  registerMaterialCommands(program);
  registerMonitorCommands(program);
  registerPartnerCommands(program);
  registerPlatformCommands(program);
  registerPlatformLabelCommands(program);
  registerPlaybackCommands(program);
  registerPlayerCommands(program);
  registerProductCommands(program);
  registerPromotionCommands(program);
  registerQaCommands(program);
  registerQuestionnaireCommands(program);
  registerRecordCommands(program);
  registerRobotCommands(program);
  registerSessionCommands(program);
  registerStatisticsCommands(program);
  registerStreamCommands(program);
  registerTransmitCommands(program);
  registerUserCommands(program);
  registerViewerCommands(program);
  registerWatchConditionCommands(program);
  registerWebCommands(program);
  registerWebAppCommands(program);
  registerWhitelistCommands(program);
  return program;
}

function collectCommands(command: Command, path: string[] = []): Array<{ command: Command; path: string[] }> {
  const currentPath = command.name() ? [...path, command.name()] : path;
  const own = command.name() ? [{ command, path: currentPath }] : [];
  return [
    ...own,
    ...command.commands.flatMap((child) => collectCommands(child, currentPath)),
  ];
}

function findCommand(program: Command, path: string[]): Command {
  let current = program;
  for (const name of path) {
    const next = current.commands.find((child) => child.name() === name);
    if (!next) {
      throw new Error(`command not found: ${path.join(' ')}`);
    }
    current = next;
  }
  return current;
}

describe('channel-id alias coverage', () => {
  it('defines --channel-id on every command that defines --channelId', () => {
    const program = buildProgram();
    const allCommands = collectCommands(program);

    const channelIdCommands = allCommands.filter(({ command }) =>
      command.options.some((option) => option.long === '--channelId')
    );

    // The walk must actually see the --channelId commands, otherwise the
    // assertion below would pass vacuously.
    expect(channelIdCommands.length).toBeGreaterThan(0);

    for (const { command, path } of channelIdCommands) {
      const hasAlias = command.options.some((option) => option.long === '--channel-id');
      if (!hasAlias) {
        throw new Error(
          `command "${path.join(' ')}" defines --channelId without the --channel-id alias`
        );
      }
      expect(hasAlias).toBe(true);
    }
  });

  describe('parses --channel-id into opts().channelId', () => {
    // Sample commands covering both spellings of the required option:
    // `-c, --channelId <id>` (channel get, stream get-key) and
    // `--channelId <id>` without a short flag (card-push list).
    const samples: string[][] = [
      ['channel', 'get'],
      ['card-push', 'list'],
      ['stream', 'get-key'],
    ];

    for (const path of samples) {
      it(`accepts --channel-id alone on "${path.join(' ')}"`, async () => {
        const program = buildProgram();
        program.exitOverride();

        const target = findCommand(program, path);
        // Required-option errors exit from the leaf command, so it needs its
        // own exitOverride to surface them as rejections.
        target.exitOverride();
        // Stub the action so nothing executes and nothing touches the network;
        // Commander still validates required options and dispatches to it.
        const actionHandler = jest.fn();
        (target as any)._actionHandler = actionHandler;

        // Resolving at all proves no "required option ... not specified" was raised.
        await program.parseAsync(['node', 'test', ...path, '--channel-id', '3151318']);

        expect(target.opts().channelId).toBe('3151318');
        expect(actionHandler).toHaveBeenCalledTimes(1);
      });
    }

    it('still rejects parsing when neither spelling is given', async () => {
      const program = buildProgram();
      program.exitOverride();

      const target = findCommand(program, ['channel', 'get']);
      target.exitOverride();
      const actionHandler = jest.fn();
      (target as any)._actionHandler = actionHandler;

      await expect(
        program.parseAsync(['node', 'test', 'channel', 'get'])
      ).rejects.toThrow(/required option.*not specified/i);

      expect(actionHandler).not.toHaveBeenCalled();
    });
  });
});
