/**
 * @fileoverview Unit tests for V4ChannelService
 * @module services/v4/channel.service.test
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { V4ChannelService } from './channel.service.js';
import type { PolyVClient } from '../../client.js';
import { PolyVValidationError } from '../../errors/polyv-validation-error.js';

// Mock the PolyVClient
const mockHttpClient = {
  get: vi.fn(),
  post: vi.fn(),
};

const mockClient = {
  httpClient: mockHttpClient,
} as unknown as PolyVClient;

describe('V4ChannelService', () => {
  let service: V4ChannelService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new V4ChannelService(mockClient);
  });

  // ============================================
  // create Tests
  // ============================================

  describe('create', () => {
    it('[P0] should create channel successfully', async () => {
      const mockResponse = { channelId: '12345678', name: 'Test Channel' };
      mockHttpClient.post.mockResolvedValueOnce(mockResponse);

      const result = await service.create({ name: 'Test Channel', newScene: 'topclass', template: 'ppt' });

      expect(result).toEqual(mockResponse);
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/create',
        { name: 'Test Channel', newScene: 'topclass', template: 'ppt' }
      );
    });

    it('[P1] should throw error when name is empty', async () => {
      await expect(
        service.create({ name: '', newScene: 'topclass', template: 'ppt' })
      ).rejects.toThrow('name is required');
    });

    it('[P1] should send the seminar camera switch as given', async () => {
      mockHttpClient.post.mockResolvedValueOnce({ channelId: '12345679' });

      await service.create({
        name: 'Seminar',
        newScene: 'seminar',
        template: 'seminar',
        seminarPushPhotoStreamEnabled: 'N',
      });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/create',
        { name: 'Seminar', newScene: 'seminar', template: 'seminar', seminarPushPhotoStreamEnabled: 'N' }
      );
    });

    it('[P1] should send the proactive latency switch as given', async () => {
      mockHttpClient.post.mockResolvedValueOnce({ channelId: '12345680' });

      await service.create({ name: 'Training', newScene: 'train', template: 'portrait_ppt', highLatencyEnabled: 'Y' });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/create',
        { name: 'Training', newScene: 'train', template: 'portrait_ppt', highLatencyEnabled: 'Y' }
      );
    });
  });

  // ============================================
  // createBatch Tests
  // ============================================

  describe('createBatch', () => {
    it('[P0] should batch create channels successfully', async () => {
      const mockResponse = { createdCount: 2 };
      mockHttpClient.post.mockResolvedValueOnce(mockResponse);

      const result = await service.createBatch({
        channels: [{ name: 'Channel 1', newScene: 'topclass', template: 'ppt' }, { name: 'Channel 2', newScene: 'topclass', template: 'ppt' }],
      });

      expect(result).toEqual(mockResponse);
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/create-batch',
        [
          { name: 'Channel 1', newScene: 'topclass', template: 'ppt' },
          { name: 'Channel 2', newScene: 'topclass', template: 'ppt' },
        ]
      );
    });

    it('[P1] should send the seminar camera switch of a batch channel as given', async () => {
      mockHttpClient.post.mockResolvedValueOnce({ createdCount: 1 });
      const channels = [{ name: 'Seminar', newScene: 'seminar', template: 'seminar', seminarPushPhotoStreamEnabled: 'Y' }];

      await service.createBatch({ channels });

      expect(mockHttpClient.post).toHaveBeenCalledWith('/live/v4/channel/create-batch', channels);
    });

    it('[P1] should send the proactive latency switch of a batch channel as given', async () => {
      mockHttpClient.post.mockResolvedValueOnce({ createdCount: 1 });
      const channels = [{ name: 'Training', newScene: 'train', template: 'portrait_ppt', highLatencyEnabled: 'Y' }];

      await service.createBatch({ channels });

      expect(mockHttpClient.post).toHaveBeenCalledWith('/live/v4/channel/create-batch', channels);
    });

    it('[P1] should throw error when channels is empty', async () => {
      await expect(
        service.createBatch({ channels: [] })
      ).rejects.toThrow('channels is required and cannot be empty');
    });
  });

  // ============================================
  // update Tests
  // ============================================

  describe('update', () => {
    it('[P0] should update channel successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.update({ channelId: '12345678', name: 'Updated Channel' });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/update',
        { name: 'Updated Channel' },
        { params: { channelId: '12345678' } }
      );
    });

    it('[P1] should map channelPasswd to JSON body password', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.update({ channelId: '12345678', channelPasswd: 'abc12345' });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/update',
        { password: 'abc12345' },
        { params: { channelId: '12345678' } }
      );
    });

    it('[P1] should send linkMicLimit and seminar passwords in JSON body', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.update({
        channelId: '12345678',
        linkMicLimit: 6,
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: 'Join2026b',
      });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/update',
        {
          linkMicLimit: 6,
          seminarHostPassword: 'Host2026a',
          seminarAttendeePassword: 'Join2026b',
        },
        { params: { channelId: '12345678' } }
      );
    });

    it('[P1] should throw error when channelId is empty', async () => {
      await expect(
        service.update({ channelId: '', name: 'Test' })
      ).rejects.toThrow('channelId is required');
    });
  });

  // ============================================
  // getChannel Tests
  // ============================================

  describe('getChannel', () => {
    it('[P0] should get channel successfully', async () => {
      const mockResponse = { channelId: '12345678', name: 'Test Channel' };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getChannel({ channelId: '12345678' });

      expect(result).toEqual(mockResponse);
    });

    it('[P1] should throw error when channelId is empty', async () => {
      await expect(
        service.getChannel({ channelId: '' })
      ).rejects.toThrow('channelId is required');
    });
  });

  // ============================================
  // getChannelDetail Tests
  // ============================================

  describe('getChannelDetail', () => {
    it('[P0] should get channel detail successfully', async () => {
      const mockResponse = { channelId: '12345678', name: 'Test Channel', viewerCount: 100 };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getChannelDetail({ channelId: '12345678' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // listChannelBasic Tests
  // ============================================

  describe('listChannelBasic', () => {
    it('[P0] should list channels successfully', async () => {
      const mockResponse = { contents: [{ channelId: '12345678' }] };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.listChannelBasic({ pageNumber: 1, pageSize: 10 });

      expect(result).toEqual(mockResponse);
    });

    it('[P1] should throw error when pageNumber < 1', async () => {
      await expect(
        service.listChannelBasic({ pageNumber: 0, pageSize: 10 })
      ).rejects.toThrow('pageNumber must be >= 1');
    });
  });

  // ============================================
  // playbackList Tests
  // ============================================

  describe('playbackList', () => {
    it('[P0] should list playbacks successfully', async () => {
      const mockResponse = { contents: [{ videoId: '123' }], total: 1 };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.playbackList({ channelId: '12345678', pageNumber: 1, pageSize: 10 });

      expect(result).toEqual(mockResponse);
    });

    it('[P1] should throw error when channelId is empty', async () => {
      await expect(
        service.playbackList({ channelId: '', pageNumber: 1, pageSize: 10 })
      ).rejects.toThrow('channelId is required');
    });
  });

  // ============================================
  // sessionCreate Tests
  // ============================================

  describe('sessionCreate', () => {
    it('[P0] should create session successfully', async () => {
      const mockResponse = { sessionId: 'session123' };
      mockHttpClient.post.mockResolvedValueOnce(mockResponse);

      const result = await service.sessionCreate({ channelId: '12345678', name: 'Session 1' });

      expect(result).toEqual(mockResponse);
    });

    it('sends the pseudo-live source and the playback settings in the body', async () => {
      mockHttpClient.post.mockResolvedValueOnce({ sessionId: 'session123' });

      await service.sessionCreate({
        channelId: '12345678',
        name: 'Session 1',
        planStartTime: 1761201943000,
        planEndTime: 1761201953000,
        streamType: 'realDiskVideo',
        videoPoolId: 'v0123456789',
        videoSource: 'VideoPool',
        playbackEnabled: 'Y',
        playbackOrigin: 'vod',
        playbackVideoId: 'v0123456789'
      });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/session/new/create',
        expect.objectContaining({
          streamType: 'realDiskVideo',
          videoPoolId: 'v0123456789',
          videoSource: 'VideoPool',
          playbackEnabled: 'Y',
          playbackOrigin: 'vod',
          playbackVideoId: 'v0123456789'
        }),
        { params: { channelId: '12345678' } }
      );
    });

    it('[P1] should throw error when channelId is empty', async () => {
      await expect(
        service.sessionCreate({ channelId: '', name: 'Test' })
      ).rejects.toThrow('channelId is required');
    });
  });

  // ============================================
  // sessionInteractSubscribe Tests
  // ============================================

  describe('sessionInteractSubscribe', () => {
    it('posts the subscription as the body', async () => {
      mockHttpClient.post.mockResolvedValueOnce({ code: 200, status: 'success', data: { subscribeId: 'sub-1' } });
      const subscription = { roomId: '12345678', taskList: [{ type: 'loginCount' }], userDoneCallback: 'https://example.com/callback' };

      const result = await service.sessionInteractSubscribeSave(subscription);

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v5/chat/redirect/channel/session_interact_subscribe/save',
        subscription
      );
      expect(result.data.subscribeId).toBe('sub-1');
    });

    it('refuses an empty task list and an empty callback', async () => {
      await expect(
        service.sessionInteractSubscribeSave({ taskList: [], userDoneCallback: 'https://example.com/callback' })
      ).rejects.toThrow('taskList must hold at least one task');
      await expect(
        service.sessionInteractSubscribeSave({ taskList: [{ type: 'loginCount' }], userDoneCallback: '' })
      ).rejects.toThrow();
      expect(mockHttpClient.post).not.toHaveBeenCalled();
    });

    it('lists with the room as a query parameter, or without one for the account level', async () => {
      mockHttpClient.get.mockResolvedValue({ code: 200, status: 'success', data: { list: [] } });

      const result = await service.listSessionInteractSubscribe({ roomId: '12345678' });
      await service.listSessionInteractSubscribe();

      expect(mockHttpClient.get).toHaveBeenNthCalledWith(1, '/live/v5/chat/redirect/channel/session_interact_subscribe/list', {
        params: { roomId: '12345678' },
      });
      expect(mockHttpClient.get).toHaveBeenNthCalledWith(2, '/live/v5/chat/redirect/channel/session_interact_subscribe/list', {
        params: {},
      });
      expect(result.data.list).toEqual([]);
    });

    it('gets running subscriptions with roomId and optional sessionId', async () => {
      mockHttpClient.get.mockResolvedValue({
        code: 200,
        status: 'success',
        data: { sessionId: 'sess-1', list: [] },
      });

      const result = await service.getRunningSessionInteractSubscribe({ roomId: '12345678' });
      await service.getRunningSessionInteractSubscribe({ roomId: '12345678', sessionId: 'sess-1' });

      expect(mockHttpClient.get).toHaveBeenNthCalledWith(1, '/live/v5/chat/redirect/channel/session_interact_subscribe/running', {
        params: { roomId: '12345678' },
      });
      expect(mockHttpClient.get).toHaveBeenNthCalledWith(2, '/live/v5/chat/redirect/channel/session_interact_subscribe/running', {
        params: { roomId: '12345678', sessionId: 'sess-1' },
      });
      expect(result.data.list).toEqual([]);
    });

    it('refuses an empty roomId when getting running subscriptions', async () => {
      await expect(service.getRunningSessionInteractSubscribe({ roomId: '' })).rejects.toThrow();
      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });

    it('removes channel-level or account-level subscriptions', async () => {
      mockHttpClient.post.mockResolvedValue({ code: 200, status: 'success', data: '' });

      await service.sessionInteractSubscribeRemove({ roomId: '12345678', subscribeIds: ['sub-1'] });
      await service.sessionInteractSubscribeRemove({ subscribeIds: ['sub-2', 'sub-3'] });

      expect(mockHttpClient.post).toHaveBeenNthCalledWith(
        1,
        '/live/v5/chat/redirect/channel/session_interact_subscribe/remove',
        { roomId: '12345678', subscribeIds: ['sub-1'] }
      );
      expect(mockHttpClient.post).toHaveBeenNthCalledWith(
        2,
        '/live/v5/chat/redirect/channel/session_interact_subscribe/remove',
        { subscribeIds: ['sub-2', 'sub-3'] }
      );
    });

    it('refuses empty subscribeIds or blank roomId when removing subscriptions', async () => {
      await expect(service.sessionInteractSubscribeRemove({ subscribeIds: [] })).rejects.toThrow(
        'subscribeIds must hold at least one non-empty subscription ID'
      );
      await expect(service.sessionInteractSubscribeRemove({ subscribeIds: [' '] })).rejects.toThrow(
        'subscribeIds must hold at least one non-empty subscription ID'
      );
      await expect(service.sessionInteractSubscribeRemove({ roomId: ' ', subscribeIds: ['sub-1'] })).rejects.toThrow(
        'roomId must not be empty when provided'
      );
      expect(mockHttpClient.post).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // sessionList Tests
  // ============================================

  describe('sessionList', () => {
    it('[P0] should list sessions successfully', async () => {
      const mockResponse = { contents: [{ sessionId: 'session123' }], total: 1 };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.sessionList({ channelId: '12345678', pageNumber: 1, pageSize: 10 });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // sessionGet Tests
  // ============================================

  describe('sessionGet', () => {
    it('[P0] should get session successfully', async () => {
      const mockResponse = { sessionId: 'session123', name: 'Session 1' };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.sessionGet({ channelId: '12345678', sessionId: 'session123' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // sessionUpdate Tests
  // ============================================

  describe('sessionUpdate', () => {
    it('[P0] should update session successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.sessionUpdate({ channelId: '12345678', sessionId: 'session123', name: 'Updated' });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });

    it('sends the pseudo-live source and the playback settings in the body', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.sessionUpdate({
        channelId: '12345678',
        sessionId: 'session123',
        streamType: 'realDiskVideo',
        videoPoolId: 'v0123456789',
        videoSource: 'VideoPool',
        playbackEnabled: 'Y',
        playbackOrigin: 'vod',
        playbackVideoId: 'v0123456789'
      });

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        '/live/v4/channel/session/new/update',
        expect.objectContaining({
          streamType: 'realDiskVideo',
          videoPoolId: 'v0123456789',
          videoSource: 'VideoPool',
          playbackEnabled: 'Y',
          playbackOrigin: 'vod',
          playbackVideoId: 'v0123456789'
        }),
        { params: { channelId: '12345678', sessionId: 'session123' } }
      );
    });
  });

  // ============================================
  // sessionDelete Tests
  // ============================================

  describe('sessionDelete', () => {
    it('[P0] should delete session successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.sessionDelete({ channelId: '12345678', sessionId: 'session123' });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });

  // ============================================
  // getDecorate Tests
  // ============================================

  describe('getDecorate', () => {
    it('[P0] should get decorate settings successfully', async () => {
      const mockResponse = { enabled: 'Y' };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getDecorate({ channelId: '12345678' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // updateDecorate Tests
  // ============================================

  describe('updateDecorate', () => {
    it('[P0] should update decorate settings successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.updateDecorate({ channelId: '12345678', coverImg: 'https://example.com/cover.jpg', coverEnabled: 'Y' });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });

  // ============================================
  // blacklistAdd Tests
  // ============================================

  describe('blacklistAdd', () => {
    it('[P0] should add to blacklist successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.blacklistAdd({ channelId: '12345678', viewerIds: ['viewer1'] });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });

  // ============================================
  // blacklistPage Tests
  // ============================================

  describe('blacklistPage', () => {
    it('[P0] should list blacklist successfully', async () => {
      const mockResponse = { contents: [{ viewerId: 'viewer1' }] };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.blacklistPage({ channelId: '12345678', pageNumber: 1, pageSize: 10 });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // groupAdd Tests
  // ============================================

  describe('groupAdd', () => {
    it('[P0] should add group successfully', async () => {
      const mockResponse = { groupId: 'group123' };
      mockHttpClient.post.mockResolvedValueOnce(mockResponse);

      const result = await service.groupAdd({ channelId: '12345678', name: 'Group 1' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // groupList Tests
  // ============================================

  describe('groupList', () => {
    it('[P0] should list groups successfully', async () => {
      const mockResponse = [{ groupId: 'group123', name: 'Group 1' }];
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.groupList({ channelId: '12345678' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // liveSummary Tests
  // ============================================

  describe('liveSummary', () => {
    it('[P0] should get live summary successfully', async () => {
      const mockResponse = { totalViewers: 1000, maxConcurrent: 500 };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.liveSummary({ channelId: '12345678', startTime: 1678800000000, endTime: 1678999999999 });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // getAllLiveStatusList Tests
  // ============================================

  describe('getAllLiveStatusList', () => {
    it('[P0] should get all live status list successfully', async () => {
      const mockResponse = [{ channelId: '12345678', status: 'live' }];
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getAllLiveStatusList();

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // listAllLanguage Tests
  // ============================================

  describe('listAllLanguage', () => {
    it('[P0] should list all languages successfully', async () => {
      const mockResponse = [{ code: 'zh-CN', name: 'Chinese' }];
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.listAllLanguage();

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // viewerLogout Tests
  // ============================================

  describe('viewerLogout', () => {
    it('[P0] should logout viewer successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.viewerLogout({ channelId: '12345678', viewerId: 'viewer1' });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });

  // ============================================
  // getSubtitle Tests
  // ============================================

  describe('getSubtitle', () => {
    it('[P0] should get subtitle successfully', async () => {
      const mockResponse = { subtitleId: 'sub123', content: 'Hello' };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getSubtitle({ channelId: '12345678' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // updateSubtitle Tests
  // ============================================

  describe('updateSubtitle', () => {
    it('[P0] should update subtitle successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.updateSubtitle({ channelId: '12345678', videoId: 'video123', subtitleUrl: 'https://example.com/sub.vtt', language: 'zh-CN' });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });

  // ============================================
  // getByRole Tests
  // ============================================

  describe('getByRole', () => {
    it('[P0] should get by role successfully', async () => {
      const mockResponse = { roleId: 1, config: {} };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getByRole({ channelId: '12345678', role: 'admin' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // updateByRole Tests
  // ============================================

  describe('updateByRole', () => {
    it('[P0] should update by role successfully', async () => {
      mockHttpClient.post.mockResolvedValueOnce(undefined);

      await service.updateByRole({ channelId: '12345678', role: 'admin', config: {} });

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });

  // ============================================
  // getLiveSession Tests
  // ============================================

  describe('getLiveSession', () => {
    it('[P0] should get live session successfully', async () => {
      const mockResponse = { sessionId: 'session123', status: 'live' };
      mockHttpClient.get.mockResolvedValueOnce(mockResponse);

      const result = await service.getLiveSession({ channelId: '12345678' });

      expect(result).toEqual(mockResponse);
    });
  });

  // ============================================
  // getEnrollRecord Tests
  // ============================================

  describe('getEnrollRecord', () => {
    it('queries one viewer by channel ID and viewer ID', async () => {
      const record = { enabled: 'Y', auditEnabled: 'N', hasEnroll: 'Y', auditStatus: 'P' };
      mockHttpClient.get.mockResolvedValueOnce(record);

      const result = await service.getEnrollRecord('12345678', 'viewer001');

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/enroll/record/get',
        { params: { channelId: '12345678', viewerId: 'viewer001' } }
      );
      expect(result).toEqual(record);
    });

    it('rejects an empty viewer ID before it calls the API', async () => {
      await expect(service.getEnrollRecord('12345678', '')).rejects.toThrow(PolyVValidationError);

      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // getEnrollSetting Tests
  // ============================================

  describe('getEnrollSetting', () => {
    it('reads the enrollment form of the channel', async () => {
      const setting = {
        enabled: 'Y',
        auditEnabled: 'N',
        smsRemindEnabled: 'N',
        smsEnabled: 'N',
        title: '填表报名',
        entranceText: '报名观看',
        banner: null,
        fillTime: 'beforeEnter',
        fields: [{ id: 4085178, name: '手机号码', rank: 0, tips: '请填写手机号码', required: 'Y', type: 'mobile', options: '[]', authType: 'mobile' }],
      };
      mockHttpClient.get.mockResolvedValueOnce(setting);

      const result = await service.getEnrollSetting('12345678');

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/enroll/setting/get',
        { params: { channelId: '12345678' } }
      );
      expect(result).toEqual(setting);
    });

    it('rejects an empty channel ID before it calls the API', async () => {
      await expect(service.getEnrollSetting('')).rejects.toThrow(PolyVValidationError);

      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // getBookingStats Tests
  // ============================================

  describe('getBookingStats', () => {
    it('reads the booking counts of the channel', async () => {
      const stats = { total: 1280, realCount: 280, virtualCount: 1000 };
      mockHttpClient.get.mockResolvedValueOnce(stats);

      const result = await service.getBookingStats('12345678');

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/booking/stats',
        { params: { channelId: '12345678' } }
      );
      expect(result).toEqual(stats);
    });

    it('rejects an empty channel ID before it calls the API', async () => {
      await expect(service.getBookingStats('')).rejects.toThrow(PolyVValidationError);

      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // listRecordFiles Tests
  // ============================================

  describe('listRecordFiles', () => {
    const page = {
      pageNumber: 1,
      pageSize: 10,
      totalPages: 1,
      totalItems: 1,
      contents: [
        { fileId: 'f1', channelId: 12345678, name: '直播录制文件', startTime: '20260724074050', endTime: '20260724142655', duration: 24465, filesize: 0, origin: 'complete', permanentStorage: 'N', daysLeft: 53 },
      ],
    };

    it('lists the recordings of the channel', async () => {
      mockHttpClient.get.mockResolvedValueOnce(page);

      const result = await service.listRecordFiles({ channelId: '12345678' });

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/record-file/list',
        { params: { channelId: '12345678', pageNumber: undefined, pageSize: undefined } }
      );
      expect(result).toEqual(page);
    });

    it('sends page as pageNumber and keeps the page size', async () => {
      mockHttpClient.get.mockResolvedValueOnce(page);

      await service.listRecordFiles({ channelId: '12345678', page: 2, pageSize: 5 });

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/record-file/list',
        { params: { channelId: '12345678', pageNumber: 2, pageSize: 5 } }
      );
    });

    it('rejects a page number below 1 before it calls the API', async () => {
      await expect(service.listRecordFiles({ channelId: '12345678', page: 0 })).rejects.toThrow(PolyVValidationError);

      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // listRecordFileOutlines Tests
  // ============================================

  describe('listRecordFileOutlines', () => {
    const page = {
      pageNumber: 1,
      pageSize: 10,
      totalPages: 1,
      totalItems: 2,
      contents: [
        { fileId: 'f1', status: 'success', outlineUrl: 'https://example.com/outline.json', questionUrl: 'https://example.com/questions.json', failReason: '' },
        { fileId: 'f2', status: 'fail', outlineUrl: '', questionUrl: '', failReason: '字幕为空' },
      ],
    };

    it('lists the outline tasks of the channel without sending a file ID', async () => {
      mockHttpClient.get.mockResolvedValueOnce(page);

      const result = await service.listRecordFileOutlines({ channelId: '12345678', page: 2, pageSize: 5 });

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/record-file/subtitle/outline/list',
        { params: { channelId: '12345678', pageNumber: 2, pageSize: 5 } }
      );
      expect(result).toEqual(page);
    });

    it('narrows the list to one file when a file ID is given', async () => {
      mockHttpClient.get.mockResolvedValueOnce(page);

      await service.listRecordFileOutlines({ channelId: '12345678', fileId: 'f1' });

      expect(mockHttpClient.get).toHaveBeenCalledWith(
        '/live/v4/channel/record-file/subtitle/outline/list',
        { params: { channelId: '12345678', fileId: 'f1', pageNumber: undefined, pageSize: undefined } }
      );
    });

    it('rejects an empty file ID before it calls the API', async () => {
      await expect(service.listRecordFileOutlines({ channelId: '12345678', fileId: '' })).rejects.toThrow(PolyVValidationError);

      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });

    it('rejects an empty channel ID before it calls the API', async () => {
      await expect(service.listRecordFileOutlines({ channelId: '' })).rejects.toThrow(PolyVValidationError);

      expect(mockHttpClient.get).not.toHaveBeenCalled();
    });
  });
});
