/**
 * @fileoverview Unit tests for LotteryServiceSdk
 * @author Development Team
 * @since 11.5.0
 */

import { LotteryServiceSdk } from './lottery-service';
import { PolyVClient } from 'polyv-live-api-sdk';
import { AuthConfig } from '../types/auth';
import { LotteryServiceConfig, CreateLotteryActivityParams } from '../types/lottery';
import { PolyVError } from '../utils/errors';

// Mock PolyVClient
jest.mock('polyv-live-api-sdk');
const MockedPolyVClient = PolyVClient as jest.MockedClass<typeof PolyVClient>;

describe('LotteryServiceSdk', () => {
  let lotteryService: LotteryServiceSdk;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: LotteryServiceConfig;
  let mockPolyVClient: jest.Mocked<PolyVClient>;
  let mockV4ChannelService: any;
  let mockLiveInteractionService: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockAuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
      userId: 'test-user-id',
    };

    mockServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      debug: false,
    };

    // Create mock services
    mockV4ChannelService = {
      lotteryActivityCreate: jest.fn(),
      lotteryActivityList: jest.fn(),
      lotteryActivityGet: jest.fn(),
      lotteryActivityUpdate: jest.fn(),
      lotteryActivityDelete: jest.fn(),
      queryWinnerViewer: jest.fn(),
      listLotteryActivityRecords: jest.fn(),
      createConditionWaitLottery: jest.fn(),
      listLotteryViewerGroups: jest.fn(),
      createLotteryViewerGroup: jest.fn(),
      updateLotteryViewerGroup: jest.fn(),
      deleteLotteryViewerGroup: jest.fn(),
      listLotteryGroupViewers: jest.fn(),
      createLotteryGroupViewers: jest.fn(),
      createLotteryGroupViewerNames: jest.fn(),
      deleteLotteryGroupViewers: jest.fn(),
      listLotteryBlacklistViewers: jest.fn(),
      createLotteryBlacklistViewers: jest.fn(),
      deleteLotteryBlacklistViewers: jest.fn(),
      listLuckyBagWinners: jest.fn(),
    };

    mockLiveInteractionService = {
      getWinnerDetail: jest.fn(),
      listLottery: jest.fn(),
    };

    // Create mock PolyVClient
    mockPolyVClient = {
      v4Channel: mockV4ChannelService,
      liveInteraction: mockLiveInteractionService,
    } as any;

    MockedPolyVClient.mockImplementation(() => mockPolyVClient);

    lotteryService = new LotteryServiceSdk(mockAuthConfig, mockServiceConfig);
  });

  describe('constructor', () => {
    it('11.5-SVC-001: should create LotteryServiceSdk with correct configuration', () => {
      expect(lotteryService).toBeDefined();
    });
  });

  // ============================================================
  // AC #1: createLotteryActivity (V4 API)
  // ============================================================
  describe('createLotteryActivity (AC #1)', () => {
    it('11.5-SVC-002: should create lottery activity with minimal parameters', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Test Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Test Prize',
      };

      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          id: '20521',
        },
      });

      const result = await lotteryService.createLotteryActivity(params);

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          activityName: 'Test Lottery',
          lotteryCondition: 'none',
          amount: 3,
          prizeName: 'Test Prize',
        })
      );
      expect(result.data.id).toBe('20521');
    });

    it('should send a claim step that was given as it is, without the default form', async () => {
      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20521' },
      });
      const conditional: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Test Prize',
        comment: '参与抽奖',
      };

      await lotteryService.createLotteryActivity({ ...conditional, acceptType: 'none' });
      await lotteryService.createLotteryActivity({ ...conditional, acceptType: 'form' });

      const [withoutClaim, withForm] = mockV4ChannelService.lotteryActivityCreate.mock.calls.map(call => call[0]);
      expect(withoutClaim).toEqual(expect.objectContaining({ acceptType: 'none' }));
      expect(withoutClaim).not.toHaveProperty('formInfo');
      expect(withForm).toEqual(
        expect.objectContaining({
          acceptType: 'form',
          formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
        })
      );
    });

    it('should send the answer settings and the prizes of a question lottery', async () => {
      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20531' },
      });

      await lotteryService.createLotteryActivity({
        channelId: '3151318',
        activityName: 'Question Lottery',
        lotteryCondition: 'question',
        amount: 2,
        prizeName: 'Notebook',
        activityDuration: 15,
        questionGroupId: 7,
        answerType: 'autonomyAnswer',
        perAnswerDuration: 5,
        prizeInfo: [
          { prizeItem: '一等奖', correctAnswerCount: 2, prizeName: 'Notebook', acceptType: 'form', amount: 2 },
          {
            prizeItem: '二等奖',
            correctAnswerCount: 1,
            prizeName: 'Coupon',
            acceptType: 'link',
            amount: 5,
            prizeUrl: 'https://example.com/prize',
          },
          {
            prizeItem: '三等奖',
            correctAnswerCount: 1,
            prizeName: 'Card',
            acceptType: 'form',
            amount: 3,
            formInfo: [{ type: 'userPhone', field: 'Phone', tips: 'Please enter phone', required: true }],
          },
        ],
      });

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          lotteryCondition: 'question',
          questionGroupId: 7,
          activityDuration: 15,
          activityDurationType: 'minute',
          answerType: 'autonomyAnswer',
          perAnswerDuration: 5,
          // A form prize goes without its field list: it gets the default form, a given one is sent as it is
          prizeInfo: [
            {
              prizeItem: '一等奖',
              correctAnswerCount: 2,
              prizeName: 'Notebook',
              acceptType: 'form',
              amount: 2,
              formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
            },
            {
              prizeItem: '二等奖',
              correctAnswerCount: 1,
              prizeName: 'Coupon',
              acceptType: 'link',
              amount: 5,
              prizeUrl: 'https://example.com/prize',
            },
            {
              prizeItem: '三等奖',
              correctAnswerCount: 1,
              prizeName: 'Card',
              acceptType: 'form',
              amount: 3,
              formInfo: [{ type: 'userPhone', field: 'Phone', tips: 'Please enter phone', required: true }],
            },
          ],
        })
      );
    });

    it('should refuse a question lottery that names no question template before sending it', async () => {
      await expect(lotteryService.createLotteryActivity({
        channelId: '3151318',
        activityName: 'Question Lottery',
        lotteryCondition: 'question',
        amount: 2,
        prizeName: 'Notebook',
        perAnswerDuration: 5,
        prizeInfo: [
          { prizeItem: '一等奖', correctAnswerCount: 1, prizeName: 'Notebook', acceptType: 'form', amount: 2 },
        ],
      })).rejects.toThrow(
        '--type question needs a question template (questionGroupId); no public API creates one and lottery create has no option for its ID, so a question lottery cannot be created yet'
      );

      expect(mockV4ChannelService.lotteryActivityCreate).not.toHaveBeenCalled();
    });

    it('11.5-SVC-003: should create lottery activity with receiveInfo', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Test Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Test Prize',
        receiveEnabled: 'Y',
        receiveInfo: JSON.stringify([
          { type: 'userName', field: 'Name', tips: 'Please enter name', required: true },
        ]),
      };

      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20521' },
      });

      await lotteryService.createLotteryActivity(params);

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          receiveEnabled: 'Y',
        })
      );
    });

    it('11.5-SVC-004: should create invite-type lottery activity', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Invite Lottery',
        lotteryCondition: 'invite',
        amount: 5,
        prizeName: 'Invite Prize',
        activityDuration: 30,
        inviteNum: 3,
      };

      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20522' },
      });

      await lotteryService.createLotteryActivity(params);

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          lotteryCondition: 'invite',
          activityDuration: 30,
          activityDurationType: 'minute',
          inviteType: 'poster',
          inviteNum: 3,
        })
      );
      expect(mockV4ChannelService.lotteryActivityCreate.mock.calls[0][0]).not.toHaveProperty('duration');
    });

    it('11.5-SVC-005: should create duration-type lottery activity', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Duration Lottery',
        lotteryCondition: 'duration',
        amount: 2,
        prizeName: 'Duration Prize',
        duration: 10,
        activityDuration: 30,
      };

      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20523' },
      });

      await lotteryService.createLotteryActivity(params);

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          lotteryCondition: 'duration',
          duration: 10,
          activityDuration: 30,
          activityDurationType: 'minute',
        })
      );
    });

    it('should send activityDuration in minutes for comment-type lottery activity', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Comment Prize',
        activityDuration: 20,
        comment: '参与抽奖',
      };

      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20524' },
      });

      await lotteryService.createLotteryActivity(params);

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          lotteryCondition: 'comment',
          comment: '参与抽奖',
          activityDuration: 20,
          activityDurationType: 'minute',
        })
      );
      expect(mockV4ChannelService.lotteryActivityCreate.mock.calls[0][0]).not.toHaveProperty('duration');
    });

    it('should pass repeatWinEnabled, showWinnerCode and showWinners when provided', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Switch Lottery',
        lotteryCondition: 'duration',
        amount: 5,
        prizeName: 'Cup',
        duration: 10,
        activityDuration: 30,
        repeatWinEnabled: 'Y',
        showWinnerCode: 'N',
        showWinners: 'N',
      };

      mockV4ChannelService.lotteryActivityCreate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { id: '20529' },
      });

      await lotteryService.createLotteryActivity(params);

      expect(mockV4ChannelService.lotteryActivityCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          repeatWinEnabled: 'Y',
          showWinnerCode: 'N',
          showWinners: 'N',
        })
      );
    });

    it('11.5-SVC-006: should handle API errors', async () => {
      const params: CreateLotteryActivityParams = {
        channelId: '3151318',
        activityName: 'Test Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Test Prize',
      };

      mockV4ChannelService.lotteryActivityCreate.mockRejectedValue(
        new Error('API Error: Authentication failed')
      );

      await expect(lotteryService.createLotteryActivity(params)).rejects.toThrow();
    });
  });

  // ============================================================
  // AC #2: listLotteryActivities (V4 API)
  // ============================================================
  describe('listLotteryActivities (AC #2)', () => {
    it('11.5-SVC-007: should list lottery activities with minimal parameters', async () => {
      mockV4ChannelService.lotteryActivityList.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          contents: [
            {
              id: '20521',
              activityName: 'Test Lottery',
              lotteryCondition: 'none',
              status: 'ended',
              amount: 3,
              prizeName: 'Test Prize',
            },
          ],
          pageSize: 10,
          pageNumber: 1,
          totalItems: 1,
          totalPages: 1,
        },
      });

      const result = await lotteryService.listLotteryActivities({
        channelId: '3151318',
      });

      expect(mockV4ChannelService.lotteryActivityList).toHaveBeenCalledWith({
        channelId: '3151318',
      });
      expect(result.data.contents).toHaveLength(1);
    });

    it('11.5-SVC-008: should list lottery activities with pagination', async () => {
      mockV4ChannelService.lotteryActivityList.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          contents: [],
          pageSize: 20,
          pageNumber: 1,
          totalItems: 0,
          totalPages: 0,
        },
      });

      await lotteryService.listLotteryActivities({
        channelId: '3151318',
        pageNumber: 1,
        pageSize: 20,
      });

      expect(mockV4ChannelService.lotteryActivityList).toHaveBeenCalledWith(
        expect.objectContaining({
          pageNumber: 1,
          pageSize: 20,
        })
      );
    });
  });

  // ============================================================
  // AC #3: getLotteryActivity (V4 API)
  // ============================================================
  describe('getLotteryActivity (AC #3)', () => {
    it('11.5-SVC-009: should get lottery activity details', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          id: '20521',
          activityName: 'Test Lottery',
          lotteryCondition: 'none',
          status: 'ended',
          amount: 3,
          prizeName: 'Test Prize',
        },
      });

      const result = await lotteryService.getLotteryActivity({
        channelId: '3151318',
        id: '20521',
      });

      expect(mockV4ChannelService.lotteryActivityGet).toHaveBeenCalledWith({
        channelId: '3151318',
        id: '20521',
      });
      expect(result.data.id).toBe('20521');
    });
  });

  // ============================================================
  // AC #4: updateLotteryActivity (V4 API)
  // ============================================================
  describe('updateLotteryActivity (AC #4)', () => {
    it('11.5-SVC-010: should update lottery activity', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Original Name',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Original Prize',
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        activityName: 'Updated Name',
        amount: 5,
        prizeName: 'Updated Prize',
      });

      expect(mockV4ChannelService.lotteryActivityGet).toHaveBeenCalledWith({
        channelId: '3151318',
        id: '20521',
      });
      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          id: '20521',
          activityName: 'Updated Name',
          lotteryCondition: 'none',
          amount: 5,
          prizeName: 'Updated Prize',
        })
      );
    });

    it('should keep the labels and the per-group counts of the activity it updates', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Label Lottery',
        lotteryCondition: 'none',
        amount: 30,
        prizeName: 'Prize',
        lotteryRange: 'customGroup',
        customGroupIds: [10001, 10002],
        customGroupLotteryType: 'specified',
        customGroupLotterySpecified: [
          { customGroupId: 10001, amount: 10 },
          { customGroupId: 10002, amount: 20 },
        ],
        userLabels: [1049, 1408],
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        activityName: 'Renamed',
      });

      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          activityName: 'Renamed',
          lotteryRange: 'customGroup',
          customGroupLotterySpecified: [
            { customGroupId: 10001, amount: 10 },
            { customGroupId: 10002, amount: 20 },
          ],
          userLabels: [1049, 1408],
        })
      );
    });

    it('should replace the range as a whole instead of keeping the fields of the old one', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Label Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
        lotteryRange: 'userLabel',
        userLabels: [1049, 1408],
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        lotteryRange: 'notWinning',
      });

      const sent = mockV4ChannelService.lotteryActivityUpdate.mock.calls[0][0];
      expect(sent).toEqual(expect.objectContaining({ lotteryRange: 'notWinning' }));
      expect(sent).not.toHaveProperty('userLabels');
    });

    it('should replace the claim settings as a whole instead of keeping the fields of the old one', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        acceptType: 'form',
        formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
        prizeUrl: 'https://old.example.com/prize',
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', acceptType: 'none' });

      const sent = mockV4ChannelService.lotteryActivityUpdate.mock.calls[0][0];
      expect(sent).toEqual(expect.objectContaining({ acceptType: 'none' }));
      expect(sent).not.toHaveProperty('formInfo');
      expect(sent).not.toHaveProperty('prizeUrl');
    });

    it('should refuse a claim step on an unconditional lottery', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
      });

      await expect(
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', acceptType: 'none' })
      ).rejects.toThrow('--accept-type applies only to a --type other than none');
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();
    });

    it('should change an unconditional lottery into a comment lottery', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 0,
        activityDurationType: 'minute',
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        lotteryCondition: 'comment',
        comment: '参与抽奖',
        activityDuration: 20,
      });

      // The activity had no claim step, so it gets the form `lottery create` sends
      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledWith({
        channelId: '3151318',
        id: '20521',
        activityName: 'Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 20,
        activityDurationType: 'minute',
        comment: '参与抽奖',
        acceptType: 'form',
        formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
      });
    });

    it('should change the comment and the activity length and keep the rest of a comment lottery', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        lotteryRange: 'all',
        activityDuration: 10,
        activityDurationType: 'minute',
        comment: '参与抽奖',
        acceptType: 'link',
        prizeUrl: 'https://example.com/prize',
        repeatWinEnabled: 'N',
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        comment: '666',
        activityDuration: 30,
      });

      const sent = mockV4ChannelService.lotteryActivityUpdate.mock.calls[0][0];
      expect(sent).toEqual(
        expect.objectContaining({
          lotteryCondition: 'comment',
          comment: '666',
          activityDuration: 30,
          activityDurationType: 'minute',
          lotteryRange: 'all',
          acceptType: 'link',
          prizeUrl: 'https://example.com/prize',
          repeatWinEnabled: 'N',
        })
      );
      expect(sent).not.toHaveProperty('formInfo');
    });

    it('should drop the settings of the condition an activity leaves', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        lotteryRange: 'all',
        activityDuration: 10,
        activityDurationType: 'minute',
        comment: '参与抽奖',
        acceptType: 'link',
        prizeUrl: 'https://example.com/prize',
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', lotteryCondition: 'none' });

      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledWith({
        channelId: '3151318',
        id: '20521',
        activityName: 'Comment Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
        lotteryRange: 'all',
      });
    });

    it('should refuse a condition the given options cannot complete', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 0,
        activityDurationType: 'minute',
      });

      const update = (params: Record<string, unknown>) =>
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', ...params } as any);

      await expect(update({ lotteryCondition: 'comment' })).rejects.toThrow(
        'Lottery update options validation failed: --activity-duration is required with a --type other than none when the activity has no activity length yet, --comment is required with --type comment'
      );
      await expect(update({ lotteryCondition: 'invite', activityDuration: 20 })).rejects.toThrow(
        '--invite-num is required with --type invite'
      );
      await expect(update({ lotteryCondition: 'duration', activityDuration: 20 })).rejects.toThrow(
        '--duration is required with --type duration'
      );
      await expect(update({ lotteryCondition: 'question', activityDuration: 20 })).rejects.toThrow(
        '--type question is not supported by lottery update yet'
      );
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();
    });

    it('should not reuse the watch time or the invite number another condition left behind', async () => {
      // A comment lottery made with --duration keeps that number, and leaving
      // the invite condition keeps the invite number
      const current = {
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 10,
        activityDurationType: 'minute',
        comment: '参与抽奖',
        duration: 60,
        inviteNum: 3,
      };
      const update = (params: Record<string, unknown>) =>
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', ...params } as any);
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue(current);

      await expect(update({ lotteryCondition: 'duration' })).rejects.toThrow('--duration is required with --type duration');
      await expect(update({ lotteryCondition: 'invite' })).rejects.toThrow('--invite-num is required with --type invite');
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();

      // Given, they replace the old numbers
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });
      await update({ lotteryCondition: 'duration', duration: 5 });
      await update({ lotteryCondition: 'invite', inviteNum: 2 });

      const watch = mockV4ChannelService.lotteryActivityUpdate.mock.calls[0][0];
      expect(watch).toEqual(expect.objectContaining({ lotteryCondition: 'duration', duration: 5 }));
      expect(watch).not.toHaveProperty('inviteNum');
      expect(watch).not.toHaveProperty('comment');
      const invite = mockV4ChannelService.lotteryActivityUpdate.mock.calls[1][0];
      expect(invite).toEqual(expect.objectContaining({ lotteryCondition: 'invite', inviteNum: 2, inviteType: 'poster' }));
      expect(invite).not.toHaveProperty('duration');
      expect(invite).not.toHaveProperty('comment');
    });

    it('should change an invite lottery into a duration lottery and keep its claim step', async () => {
      const formInfo = [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }];
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Invite Lottery',
        lotteryCondition: 'invite',
        amount: 5,
        prizeName: 'Prize',
        activityDuration: 15,
        activityDurationType: 'minute',
        inviteType: 'poster',
        inviteNum: 3,
        acceptType: 'form',
        formInfo,
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        lotteryCondition: 'duration',
        duration: 5,
      });

      const sent = mockV4ChannelService.lotteryActivityUpdate.mock.calls[0][0];
      expect(sent).toEqual(
        expect.objectContaining({
          lotteryCondition: 'duration',
          duration: 5,
          activityDuration: 15,
          activityDurationType: 'minute',
          acceptType: 'form',
          formInfo,
        })
      );
      expect(sent).not.toHaveProperty('inviteNum');
      expect(sent).not.toHaveProperty('inviteType');
    });

    it('should change the invite number or the watch time of a lottery that keeps its condition', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Invite Lottery',
        lotteryCondition: 'invite',
        amount: 5,
        prizeName: 'Prize',
        activityDuration: 15,
        activityDurationType: 'minute',
        inviteType: 'poster',
        inviteNum: 3,
        acceptType: 'form',
        formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', inviteNum: 5 });

      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ lotteryCondition: 'invite', inviteNum: 5, inviteType: 'poster' })
      );

      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Watch Lottery',
        lotteryCondition: 'duration',
        amount: 2,
        prizeName: 'Prize',
        activityDuration: 15,
        activityDurationType: 'minute',
        duration: 10,
        acceptType: 'form',
        formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
      });

      await lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', duration: 8 });

      expect(mockV4ChannelService.lotteryActivityUpdate.mock.calls[1][0]).toEqual(
        expect.objectContaining({ lotteryCondition: 'duration', duration: 8, activityDuration: 15 })
      );
    });

    it('should refuse an invite number or a watch time outside its condition', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 10,
        activityDurationType: 'minute',
        comment: '参与抽奖',
      });

      await expect(
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', inviteNum: 2 })
      ).rejects.toThrow('--invite-num is only valid with --type invite');
      await expect(
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', duration: 5 })
      ).rejects.toThrow('--duration is only valid with --type duration');
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();
    });

    it('should refuse a watch time longer than the activity', async () => {
      const watchLottery = {
        activityName: 'Watch Lottery',
        lotteryCondition: 'duration',
        amount: 2,
        prizeName: 'Prize',
        activityDuration: 15,
        activityDurationType: 'minute',
        duration: 10,
        acceptType: 'form',
        formInfo: [{ type: 'userName', field: 'Name', tips: 'Please enter name', required: true }],
      };
      const update = (params: Record<string, unknown>) =>
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', ...params } as any);
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue(watchLottery);
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await expect(update({ duration: 20 })).rejects.toThrow(
        '--duration is longer than --activity-duration, so nobody can watch long enough to enter'
      );
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();

      // As long as the activity is allowed
      await update({ duration: 15 });
      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledTimes(1);

      // The length may be stored in hours
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        ...watchLottery,
        activityDuration: 1,
        activityDurationType: 'hour',
      });
      await expect(update({ duration: 61 })).rejects.toThrow('--duration is longer than --activity-duration');
      await update({ duration: 60 });
      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledTimes(2);

      // A new watch time and a new length in one call are checked against each other
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 1,
        activityDurationType: 'minute',
        comment: '参与抽奖',
      });
      await expect(
        update({ lotteryCondition: 'duration', duration: 5, activityDuration: 2 })
      ).rejects.toThrow('--duration is longer than --activity-duration');
      await update({ lotteryCondition: 'duration', duration: 5, activityDuration: 5 });
      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenCalledTimes(3);
    });

    it('should refuse a comment or an activity length outside their condition', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 0,
        activityDurationType: 'minute',
      });

      await expect(
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', comment: '参与抽奖' })
      ).rejects.toThrow('--comment is only valid with --type comment');
      await expect(
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', activityDuration: 20 })
      ).rejects.toThrow('--activity-duration is only valid with a --type other than none');

      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 10,
        activityDurationType: 'minute',
        comment: '参与抽奖',
      });

      await expect(
        lotteryService.updateLotteryActivity({
          channelId: '3151318',
          id: '20521',
          lotteryCondition: 'none',
          comment: '参与抽奖',
        })
      ).rejects.toThrow('--comment is only valid with --type comment');
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();
    });

    it('should set the three switches and keep them when they are left out', async () => {
      const lottery = {
        activityName: 'Lottery',
        lotteryCondition: 'none',
        amount: 3,
        prizeName: 'Prize',
      };
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        ...lottery,
        repeatWinEnabled: null,
        showWinnerCode: null,
        showWinners: null,
      });
      mockV4ChannelService.lotteryActivityUpdate.mockResolvedValue({ code: 200, status: 'success', data: null });

      await lotteryService.updateLotteryActivity({
        channelId: '3151318',
        id: '20521',
        repeatWinEnabled: 'Y',
        showWinnerCode: 'N',
        showWinners: 'N',
      });

      expect(mockV4ChannelService.lotteryActivityUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ repeatWinEnabled: 'Y', showWinnerCode: 'N', showWinners: 'N' })
      );

      // Stored switches stay with an update that does not name them, and one
      // given alone leaves the other two alone
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        ...lottery,
        repeatWinEnabled: 'Y',
        showWinnerCode: 'N',
        showWinners: 'N',
      });
      await lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', activityName: 'Renamed' });
      await lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', repeatWinEnabled: 'N' });

      const kept = mockV4ChannelService.lotteryActivityUpdate.mock.calls[1][0];
      expect(kept).toEqual(
        expect.objectContaining({ activityName: 'Renamed', repeatWinEnabled: 'Y', showWinnerCode: 'N', showWinners: 'N' })
      );
      const alone = mockV4ChannelService.lotteryActivityUpdate.mock.calls[2][0];
      expect(alone).toEqual(expect.objectContaining({ repeatWinEnabled: 'N', showWinnerCode: 'N', showWinners: 'N' }));
    });

    it('should refuse a claim step on an activity that becomes unconditional', async () => {
      mockV4ChannelService.lotteryActivityGet.mockResolvedValue({
        activityName: 'Comment Lottery',
        lotteryCondition: 'comment',
        amount: 3,
        prizeName: 'Prize',
        activityDuration: 10,
        activityDurationType: 'minute',
        comment: '参与抽奖',
        acceptType: 'form',
      });

      await expect(
        lotteryService.updateLotteryActivity({ channelId: '3151318', id: '20521', lotteryCondition: 'none', acceptType: 'none' })
      ).rejects.toThrow('--accept-type applies only to a --type other than none');
      expect(mockV4ChannelService.lotteryActivityUpdate).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // AC #5: deleteLotteryActivity (V4 API)
  // ============================================================
  describe('deleteLotteryActivity (AC #5)', () => {
    it('11.5-SVC-011: should delete lottery activity', async () => {
      mockV4ChannelService.lotteryActivityDelete.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await lotteryService.deleteLotteryActivity({
        channelId: '3151318',
        id: '20521',
      });

      expect(mockV4ChannelService.lotteryActivityDelete).toHaveBeenCalledWith({
        channelId: '3151318',
        id: '20521',
      });
    });
  });

  // ============================================================
  // AC #6: getWinnerDetail
  // ============================================================
  describe('getWinnerDetail (AC #6)', () => {
    it('11.5-SVC-012: should get winner detail list', async () => {
      mockLiveInteractionService.getWinnerDetail.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [
          {
            viewerId: 'viewer123',
            nick: 'Winner1',
            winnerCode: 'ABC123',
            winTime: 1616150400000,
          },
        ],
      });

      const result = await lotteryService.getWinnerDetail({
        channelId: '3151318',
        lotteryId: 'fv3mao43u6',
      });

      expect(mockLiveInteractionService.getWinnerDetail).toHaveBeenCalledWith({
        channelId: '3151318',
        lotteryId: 'fv3mao43u6',
        page: undefined,
        limit: undefined,
      });
      expect(result.data).toHaveLength(1);
    });

    it('11.5-SVC-013: should get winner detail with pagination', async () => {
      mockLiveInteractionService.getWinnerDetail.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [],
      });

      await lotteryService.getWinnerDetail({
        channelId: '3151318',
        lotteryId: 'fv3mao43u6',
        page: 1,
        limit: 20,
      });

      expect(mockLiveInteractionService.getWinnerDetail).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          limit: 20,
        })
      );
    });

    it('11.5-SVC-013b: should query viewer-specific winner record when viewerId is provided', async () => {
      mockV4ChannelService.queryWinnerViewer.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [],
      });

      await lotteryService.getWinnerDetail({
        channelId: '3151318',
        lotteryId: 'fv3mao43u6',
        viewerId: 'viewer123',
        page: 1,
        limit: 20,
      });

      expect(mockV4ChannelService.queryWinnerViewer).toHaveBeenCalledWith({
        channelId: '3151318',
        lotteryId: 'fv3mao43u6',
        viewerId: 'viewer123',
        pageNumber: 1,
        pageSize: 20,
      });
    });
  });

  // ============================================================
  // AC #7: listLottery (V4 Channel API)
  // ============================================================
  describe('listLottery (AC #7)', () => {
    it('11.5-SVC-014: should list lottery records', async () => {
      mockV4ChannelService.listLotteryActivityRecords.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [
          {
            lotteryId: 'fv3mao43u6',
            channelId: '3151318',
            sessionId: 'fwly13xczv',
            prize: 'Test Prize',
            amount: 3,
            winnerCount: 3,
            createdTime: 1616150400000,
          },
        ],
      });

      const result = await lotteryService.listLottery({
        channelId: '3151318',
      });

      expect(mockV4ChannelService.listLotteryActivityRecords).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          startTimeBegin: expect.any(Number),
          startTimeEnd: expect.any(Number),
        })
      );
      expect(result.data).toHaveLength(1);
    });

    it('11.5-SVC-015: should list lottery records with time range', async () => {
      mockV4ChannelService.listLotteryActivityRecords.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [],
      });

      await lotteryService.listLottery({
        channelId: '3151318',
        startTime: 1615772426000,
        endTime: 1615773566000,
      });

      expect(mockV4ChannelService.listLotteryActivityRecords).toHaveBeenCalledWith(
        expect.objectContaining({
          startTimeBegin: 1615772426000,
          startTimeEnd: 1615773566000,
        })
      );
    });

    it('11.5-SVC-016: should list lottery records with sessionId filter', async () => {
      mockV4ChannelService.listLotteryActivityRecords.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [],
      });

      await lotteryService.listLottery({
        channelId: '3151318',
        sessionId: 'fwly13xczv',
      });

      expect(mockV4ChannelService.listLotteryActivityRecords).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: 'fwly13xczv',
        })
      );
    });

    it('11.5-SVC-017: should list lottery records with pagination', async () => {
      mockV4ChannelService.listLotteryActivityRecords.mockResolvedValue({
        code: 200,
        status: 'success',
        data: [],
      });

      await lotteryService.listLottery({
        channelId: '3151318',
        page: 1,
        limit: 20,
      });

      expect(mockV4ChannelService.listLotteryActivityRecords).toHaveBeenCalledWith(
        expect.objectContaining({
          pageNumber: 1,
          pageSize: 20,
        })
      );
    });
  });

  describe('v4 channel interaction lottery helpers', () => {
    it('maps viewer group and member methods to V4ChannelService', async () => {
      mockV4ChannelService.listLotteryViewerGroups.mockResolvedValue({ data: { contents: [] } });
      mockV4ChannelService.createLotteryViewerGroup.mockResolvedValue({ id: 1 });
      mockV4ChannelService.updateLotteryViewerGroup.mockResolvedValue({ id: 1 });
      mockV4ChannelService.deleteLotteryViewerGroup.mockResolvedValue(undefined);
      mockV4ChannelService.listLotteryGroupViewers.mockResolvedValue({ data: { contents: [] } });
      mockV4ChannelService.createLotteryGroupViewers.mockResolvedValue([]);
      mockV4ChannelService.createLotteryGroupViewerNames.mockResolvedValue([]);
      mockV4ChannelService.deleteLotteryGroupViewers.mockResolvedValue(undefined);

      await lotteryService.listLotteryViewerGroups({ channelId: '3151318' });
      await lotteryService.createLotteryViewerGroup({ channelId: '3151318', title: 'VIP' });
      await lotteryService.updateLotteryViewerGroup({ channelId: '3151318', id: 1, title: 'VIP 2' });
      await lotteryService.deleteLotteryViewerGroup({ channelId: '3151318', id: 1 });
      await lotteryService.listLotteryGroupViewers({ channelId: '3151318', groupId: 1 });
      await lotteryService.createLotteryGroupViewers({ channelId: '3151318', groupId: 1, viewerIds: ['viewer-1'] });
      await lotteryService.createLotteryGroupViewerNames({
        channelId: '3151318',
        groupId: 1,
        viewerNames: [{ viewerId: 'viewer-1', viewerName: 'Nick' }],
      });
      await lotteryService.deleteLotteryGroupViewers({ channelId: '3151318', groupId: 1, ids: [1] });

      expect(mockV4ChannelService.listLotteryViewerGroups).toHaveBeenCalledWith({ channelId: '3151318' });
      expect(mockV4ChannelService.createLotteryViewerGroup).toHaveBeenCalledWith({ channelId: '3151318', title: 'VIP' });
      expect(mockV4ChannelService.updateLotteryViewerGroup).toHaveBeenCalledWith({ channelId: '3151318', id: 1, title: 'VIP 2' });
      expect(mockV4ChannelService.deleteLotteryViewerGroup).toHaveBeenCalledWith({ channelId: '3151318', id: 1 });
      expect(mockV4ChannelService.listLotteryGroupViewers).toHaveBeenCalledWith({ channelId: '3151318', groupId: 1 });
      expect(mockV4ChannelService.createLotteryGroupViewers).toHaveBeenCalledWith({ channelId: '3151318', groupId: 1, viewerIds: ['viewer-1'] });
      expect(mockV4ChannelService.createLotteryGroupViewerNames).toHaveBeenCalledWith(expect.objectContaining({ viewerNames: expect.any(Array) }));
      expect(mockV4ChannelService.deleteLotteryGroupViewers).toHaveBeenCalledWith({ channelId: '3151318', groupId: 1, ids: [1] });
    });

    it('maps blacklist, lucky bag, and wait lottery methods to V4ChannelService', async () => {
      mockV4ChannelService.listLotteryBlacklistViewers.mockResolvedValue({ data: { contents: [] } });
      mockV4ChannelService.createLotteryBlacklistViewers.mockResolvedValue([]);
      mockV4ChannelService.deleteLotteryBlacklistViewers.mockResolvedValue(undefined);
      mockV4ChannelService.listLuckyBagWinners.mockResolvedValue({ data: { contents: [] } });
      mockV4ChannelService.createConditionWaitLottery.mockResolvedValue({ success: true });

      await lotteryService.listLotteryBlacklistViewers({ channelId: '3151318' });
      await lotteryService.createLotteryBlacklistViewers({ channelId: '3151318', viewerIds: ['viewer-1'] });
      await lotteryService.deleteLotteryBlacklistViewers({ channelId: '3151318', ids: [1] });
      await lotteryService.listLuckyBagWinners({ activityId: 123, currentPage: 1, pageSize: 10 });
      await lotteryService.createConditionWaitLottery({ channelId: '3151318', id: 1, lotteryTime: 1704067200000 });

      expect(mockV4ChannelService.listLotteryBlacklistViewers).toHaveBeenCalledWith({ channelId: '3151318' });
      expect(mockV4ChannelService.createLotteryBlacklistViewers).toHaveBeenCalledWith({ channelId: '3151318', viewerIds: ['viewer-1'] });
      expect(mockV4ChannelService.deleteLotteryBlacklistViewers).toHaveBeenCalledWith({ channelId: '3151318', ids: [1] });
      expect(mockV4ChannelService.listLuckyBagWinners).toHaveBeenCalledWith({ activityId: 123, currentPage: 1, pageSize: 10 });
      expect(mockV4ChannelService.createConditionWaitLottery).toHaveBeenCalledWith({ channelId: '3151318', id: 1, lotteryTime: 1704067200000 });
    });
  });

  // ============================================================
  // Error Handling
  // ============================================================
  describe('Error Handling', () => {
    it('11.5-SVC-018: should wrap SDK errors with PolyVError', async () => {
      mockV4ChannelService.lotteryActivityCreate.mockRejectedValue(
        new Error('Network error')
      );

      await expect(
        lotteryService.createLotteryActivity({
          channelId: '3151318',
          activityName: 'Test',
          lotteryCondition: 'none',
          amount: 1,
          prizeName: 'Prize',
        })
      ).rejects.toThrow(PolyVError);
    });
  });
});
