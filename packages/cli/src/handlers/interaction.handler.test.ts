/**
 * @fileoverview Unit tests for the console-aligned limits of InteractionHandler's task reward commands
 */

import { InteractionHandler } from './interaction.handler';
import { InteractionServiceSdk } from '../services/interaction-service';
import { AuthConfig } from '../types/auth';
import { InteractionServiceConfig } from '../types/interaction';
import { confirmWrite } from '../utils/api-command';

jest.mock('../services/interaction-service');
jest.mock('../utils/api-command', () => ({
  ...jest.requireActual('../utils/api-command'),
  confirmWrite: jest.fn().mockResolvedValue(undefined),
}));
const MockedInteractionService = InteractionServiceSdk as jest.MockedClass<typeof InteractionServiceSdk>;

jest.spyOn(console, 'log').mockImplementation();

describe('InteractionHandler task reward limits', () => {
  const longName = '一二三四五六七八九十一二三四五六七八九十一';
  const maxLengthName = '一二三四五六七八九十一二三四五六七八九十';
  const sign = (amount: number) => [
    { reachCondition: { type: 'sign', amount }, rewardSetting: { type: 'nothing', amount: 0, limit: 0 } },
  ];
  const schedule = { channelId: '3151318', taskRule: 2, startTime: 1797000000000, endTime: 1797001800000 };
  const write = { force: true, output: 'json' as const };
  let interactionHandler: InteractionHandler;
  let mockInteractionService: Record<string, jest.Mock>;

  beforeEach(() => {
    jest.clearAllMocks();
    (confirmWrite as jest.Mock).mockResolvedValue(undefined);

    mockInteractionService = {
      createTaskRewardActivity: jest.fn().mockResolvedValue(65377),
      updateTaskRewardActivity: jest.fn().mockResolvedValue({ success: true }),
    };
    MockedInteractionService.mockImplementation(() => mockInteractionService as unknown as InteractionServiceSdk);

    const authConfig: AuthConfig = { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' };
    const serviceConfig: InteractionServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      debug: false,
    };
    interactionHandler = new InteractionHandler(authConfig, serviceConfig);
  });

  it('refuses a name over 20 characters on create and update before sending it', async () => {
    await expect(interactionHandler.createTaskRewardActivity({
      ...schedule, ...write, activityName: longName, tasks: sign(1),
    })).rejects.toThrow('Task reward create options validation failed: --activity-name must be at most 20 characters');
    await expect(interactionHandler.updateTaskRewardActivity({
      ...schedule, ...write, activityId: '65377', activityName: longName, tasks: sign(1),
    })).rejects.toThrow('Task reward update options validation failed: --activity-name must be at most 20 characters');

    expect(mockInteractionService.createTaskRewardActivity).not.toHaveBeenCalled();
    expect(mockInteractionService.updateTaskRewardActivity).not.toHaveBeenCalled();
  });

  it('sends a name of exactly 20 characters', async () => {
    await interactionHandler.createTaskRewardActivity({
      ...schedule, ...write, activityName: maxLengthName, tasks: sign(1),
    });
    await interactionHandler.updateTaskRewardActivity({
      ...schedule, ...write, activityId: '65377', activityName: maxLengthName, tasks: sign(1),
    });

    expect(mockInteractionService.createTaskRewardActivity).toHaveBeenCalledWith(
      expect.objectContaining({ activityName: maxLengthName })
    );
    expect(mockInteractionService.updateTaskRewardActivity).toHaveBeenCalledWith(
      expect.objectContaining({ activityName: maxLengthName })
    );
  });

  it('refuses an empty name on update before sending it, and sends an update without one', async () => {
    const emptyNameMessage = 'Task reward update options validation failed: '
      + '--activity-name cannot be empty; leave it out to keep the current name';
    const update = { ...schedule, ...write, activityId: '65377', tasks: sign(1) };

    await expect(interactionHandler.updateTaskRewardActivity({ ...update, activityName: '' })).rejects.toThrow(emptyNameMessage);
    await expect(interactionHandler.updateTaskRewardActivity({ ...update, activityName: '   ' })).rejects.toThrow(emptyNameMessage);
    expect(mockInteractionService.updateTaskRewardActivity).not.toHaveBeenCalled();

    await interactionHandler.updateTaskRewardActivity(update);
    expect(mockInteractionService.updateTaskRewardActivity).toHaveBeenCalledWith(
      expect.not.objectContaining({ activityName: expect.anything() })
    );
  });

  it('refuses a sign amount over 500 on create and update, naming the rule', async () => {
    await expect(interactionHandler.createTaskRewardActivity({
      ...schedule, ...write, activityName: '签到有礼', tasks: sign(501),
    })).rejects.toThrow('Task reward create options validation failed: tasks[0].reachCondition.amount must be at most 500 for sign');
    await expect(interactionHandler.updateTaskRewardActivity({
      ...schedule, ...write, activityId: '65377', tasks: [...sign(1), ...sign(501)],
    })).rejects.toThrow('Task reward update options validation failed: tasks[1].reachCondition.amount must be at most 500 for sign');

    expect(mockInteractionService.createTaskRewardActivity).not.toHaveBeenCalled();
    expect(mockInteractionService.updateTaskRewardActivity).not.toHaveBeenCalled();
  });

  it('leaves a sign amount of 500, a lower bound and the other condition types to the API', async () => {
    await interactionHandler.createTaskRewardActivity({ ...schedule, ...write, activityName: '签到有礼', tasks: sign(500) });
    await interactionHandler.createTaskRewardActivity({ ...schedule, ...write, activityName: '签到有礼', tasks: sign(0) });
    await interactionHandler.createTaskRewardActivity({
      ...schedule, ...write, activityName: '在线有礼',
      tasks: [{ reachCondition: { type: 'online', amount: 1441 }, rewardSetting: { type: 'nothing', amount: 0, limit: 0 } }],
    });

    expect(mockInteractionService.createTaskRewardActivity).toHaveBeenCalledTimes(3);
  });

  it('sends a comment condition without an amount on create and update', async () => {
    const comment = (speakContent: string) => [
      { reachCondition: { type: 'comment', speakContent }, rewardSetting: { type: 'nothing', amount: 0, limit: 0 } },
    ];

    await interactionHandler.createTaskRewardActivity({
      ...schedule, ...write, activityName: '评论有礼', tasks: comment('直播很精彩'),
    });
    await interactionHandler.updateTaskRewardActivity({
      ...schedule, ...write, activityId: '66249', tasks: comment('直播很精彩'),
    });

    expect(mockInteractionService.createTaskRewardActivity).toHaveBeenCalledWith(
      expect.objectContaining({ tasks: comment('直播很精彩') })
    );
    expect(mockInteractionService.updateTaskRewardActivity).toHaveBeenCalledWith(
      expect.objectContaining({ tasks: comment('直播很精彩') })
    );
  });
});
