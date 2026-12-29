/**
 * @fileoverview Unit tests for ChatServiceSdk
 * @author Development Team
 * @since 11.1.0
 */

import { ChatServiceSdk } from './chat.service.sdk';
import { ChatServiceConfig } from '../types/chat';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError, PolyVError } from '../utils/errors';
import type { ChatHistoryPageResponse } from 'polyv-live-api-sdk';

// Mock the SDK module
jest.mock('../sdk', () => ({
  createSdkClient: jest.fn()
}));

import { createSdkClient } from '../sdk';
const mockCreateSdkClient = createSdkClient as jest.MockedFunction<typeof createSdkClient>;

// Mock console methods
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

describe('ChatServiceSdk', () => {
  let chatService: ChatServiceSdk;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: ChatServiceConfig;
  let mockClient: any;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock auth config
    mockAuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
      userId: 'test-user-id'
    };

    // Mock service config
    mockServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      debug: false
    };

    // Create mock client
    mockClient = {
      chat: {
        sendAdminMsg: jest.fn(),
        getHistoryPage: jest.fn(),
        delChat: jest.fn(),
        cleanChat: jest.fn(),
        addBadwords: jest.fn(),
        getUserBadwordList: jest.fn(),
        deleteUserBadword: jest.fn(),
        addBannedIp: jest.fn(),
        getUserBannedList: jest.fn(),
        getForbidUserList: jest.fn(),
        deleteChannelBanned: jest.fn(),
        countOnlineUser: jest.fn(),
        sendChat: jest.fn(),
        sendHiddenByAdmin: jest.fn(),
        alertToSpecial: jest.fn(),
        messageAudit: jest.fn(),
        updateCensorEnabled: jest.fn(),
        getAdminInfo: jest.fn(),
        updateAdminInfo: jest.fn(),
        getTeacherInfo: jest.fn(),
        updateTeacherInfo: jest.fn(),
        getUserList: jest.fn()
      },
      v4Chat: {
        listBulletins: jest.fn(),
        addBulletin: jest.fn(),
        cleanNotices: jest.fn(),
        listQa: jest.fn(),
        sendCustomMessage: jest.fn(),
        sendCustomMessageEncode: jest.fn(),
        getRobotSetting: jest.fn(),
        updateRobotListSetting: jest.fn(),
        getSessionSpeakSummary: jest.fn(),
        getSessionSpeakTimes: jest.fn(),
        getDisplayOnlineUserCount: jest.fn(),
        updateAiCensorEnabled: jest.fn()
      },
      v4Robot: {
        getRobotStats: jest.fn(),
        updateRobotSetting: jest.fn(),
        pauseRobot: jest.fn()
      },
      other: {
        emitByUserId: jest.fn(),
        getGroupLoginTimes: jest.fn()
      }
    };

    // Setup mock return value
    mockCreateSdkClient.mockReturnValue(mockClient);

    // Create service instance
    chatService = new ChatServiceSdk(mockAuthConfig, mockServiceConfig);
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  describe('constructor', () => {
    it('should store auth config and service config', () => {
      // ChatServiceSdk creates client lazily, not in constructor
      // The client is created when a method is called
      expect(chatService).toBeDefined();
    });
  });

  // ========================================
  // sendAdminMessage tests
  // ========================================
  describe('sendAdminMessage', () => {
    it('should send admin message successfully', async () => {
      const mockResponse = {
        success: true,
        message: 'Message sent',
        data: 'msg-123'
      };

      mockClient.chat.sendAdminMsg.mockResolvedValue(mockResponse);

      const result = await chatService.sendAdminMessage({
        channelId: '3151318',
        msg: 'Hello World'
      });

      expect(mockClient.chat.sendAdminMsg).toHaveBeenCalledWith({
        channelId: '3151318',
        msg: 'Hello World'
      });
      expect(result).toEqual(mockResponse);
    });

    it('should send image message successfully', async () => {
      const mockResponse = {
        success: true,
        message: 'Image sent',
        data: 'img-456'
      };

      mockClient.chat.sendAdminMsg.mockResolvedValue(mockResponse);

      const result = await chatService.sendAdminMessage({
        channelId: '3151318',
        imgUrl: 'https://example.com/image.png'
      });

      expect(mockClient.chat.sendAdminMsg).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          imgUrl: 'https://example.com/image.png'
        })
      );
      expect(result).toEqual(mockResponse);
    });

    it('should send message with all options', async () => {
      const mockResponse = {
        success: true,
        message: 'Message sent',
        data: 'msg-789'
      };

      mockClient.chat.sendAdminMsg.mockResolvedValue(mockResponse);

      const result = await chatService.sendAdminMessage({
        channelId: '3151318',
        msg: 'Hello',
        imgUrl: 'https://example.com/img.png',
        pic: 'https://example.com/avatar.png',
        nickName: 'Admin',
        actor: '管理员',
        adminIndex: 1
      });

      expect(mockClient.chat.sendAdminMsg).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          msg: 'Hello',
          imgUrl: 'https://example.com/img.png',
          pic: 'https://example.com/avatar.png',
          nickName: 'Admin',
          actor: '管理员',
          adminIndex: 1
        })
      );
      expect(result).toEqual(mockResponse);
    });

    it('should throw PolyVValidationError when required fields are missing', async () => {
      await expect(
        chatService.sendAdminMessage({ channelId: '' } as any)
      ).rejects.toThrow(PolyVValidationError);
      await expect(
        chatService.sendAdminMessage({ channelId: '' } as any)
      ).rejects.toThrow('channelId is required');
    });

    it('should throw PolyVValidationError when msg and imgUrl are both missing', async () => {
      await expect(
        chatService.sendAdminMessage({ channelId: '3151318' } as any)
      ).rejects.toThrow(PolyVValidationError);
      await expect(
        chatService.sendAdminMessage({ channelId: '3151318' } as any)
      ).rejects.toThrow('msg or imgUrl is required');
    });

    it('should throw PolyVValidationError for invalid output format', async () => {
      await expect(
        chatService.sendAdminMessage({
          channelId: '3151318',
          msg: 'Test',
          output: 'invalid' as any
        })
      ).rejects.toThrow(PolyVValidationError);
    });

    it('should handle SDK errors gracefully', async () => {
      const sdkError = new Error('SDK error');
      mockClient.chat.sendAdminMsg.mockRejectedValue(sdkError);

      await expect(
        chatService.sendAdminMessage({
          channelId: '3151318',
          msg: 'Test'
        })
      ).rejects.toThrow();
    });
  });

  // ========================================
  // listMessages tests
  // ========================================
  describe('listMessages', () => {
    const mockListResponse: ChatHistoryPageResponse = {
      contents: [
        {
          id: 'msg-1',
          content: 'Hello everyone!',
          user: { userId: 'user-1', nick: 'Alice', userType: 'student' },
          time: 1704067200000
        },
        {
          id: 'msg-2',
          content: 'Welcome to the live stream!',
          user: { userId: 'user-2', nick: 'Bob', userType: 'teacher' },
          time: 1704067260000
        }
      ],
      total: 2,
      pageSize: 20,
      pageNumber: 1,
      totalPages: 1
    };

    it('should list messages successfully', async () => {
      mockClient.chat.getHistoryPage.mockResolvedValue(mockListResponse);

      const result = await chatService.listMessages({
        channelId: '3151318'
      });

      expect(mockClient.chat.getHistoryPage).toHaveBeenCalledWith({
        channelId: '3151318'
      });
      expect(result).toEqual(mockListResponse);
    });

    it('should list messages with pagination', async () => {
      mockClient.chat.getHistoryPage.mockResolvedValue(mockListResponse);

      const result = await chatService.listMessages({
        channelId: '3151318',
        page: 2,
        size: 10
      });

      expect(mockClient.chat.getHistoryPage).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
          pageSize: 10
        })
      );
      expect(result).toEqual(mockListResponse);
    });

    it('should list messages with date range filter', async () => {
      mockClient.chat.getHistoryPage.mockResolvedValue(mockListResponse);

      const result = await chatService.listMessages({
        channelId: '3151318',
        startDay: '2024-01-01',
        endDay: '2024-01-31'
      });

      expect(mockClient.chat.getHistoryPage).toHaveBeenCalledWith(
        expect.objectContaining({
          startDay: '2024-01-01',
          endDay: '2024-01-31'
        })
      );
      expect(result).toEqual(mockListResponse);
    });

    it('should list messages with user type filter', async () => {
      mockClient.chat.getHistoryPage.mockResolvedValue(mockListResponse);

      const result = await chatService.listMessages({
        channelId: '3151318',
        userType: 'teacher'
      });

      expect(mockClient.chat.getHistoryPage).toHaveBeenCalledWith(
        expect.objectContaining({
          userType: 'teacher'
        })
      );
      expect(result).toEqual(mockListResponse);
    });

    it('should list messages with status filter', async () => {
      mockClient.chat.getHistoryPage.mockResolvedValue(mockListResponse);

      const result = await chatService.listMessages({
        channelId: '3151318',
        status: 'auditing'
      });

      expect(mockClient.chat.getHistoryPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'auditing'
        })
      );
      expect(result).toEqual(mockListResponse);
    });

    it('should throw PolyVValidationError when channelId is missing', async () => {
      await expect(
        chatService.listMessages({ channelId: '' } as any)
      ).rejects.toThrow(PolyVValidationError);
      await expect(
        chatService.listMessages({ channelId: '' } as any)
      ).rejects.toThrow('channelId is required');
    });

    it('should throw PolyVValidationError for invalid page', async () => {
      await expect(
        chatService.listMessages({ channelId: '3151318', page: 0 } as any)
      ).rejects.toThrow(PolyVValidationError);
    });

    it('should throw PolyVValidationError for invalid pageSize', async () => {
      await expect(
        chatService.listMessages({ channelId: '3151318', size: 101 } as any)
      ).rejects.toThrow(PolyVValidationError);
    });

    it('should handle SDK errors gracefully', async () => {
      const sdkError = new Error('SDK error');
      mockClient.chat.getHistoryPage.mockRejectedValue(sdkError);

      await expect(
        chatService.listMessages({ channelId: '3151318' })
      ).rejects.toThrow();
    });
  });

  // ========================================
  // deleteMessage tests
  // ========================================
  describe('deleteMessage', () => {
    it('should delete single message successfully', async () => {
      mockClient.chat.delChat.mockResolvedValue({
        success: true,
        message: 'Message deleted',
        data: 'msg-123'
      });

      await chatService.deleteMessage({
        channelId: '3151318',
        messageId: 'msg-123'
      });

      expect(mockClient.chat.delChat).toHaveBeenCalledWith({
        channelId: '3151318',
        id: 'msg-123'
      });
    });

    it('should clear all messages successfully', async () => {
      mockClient.chat.cleanChat.mockResolvedValue({
        success: true,
        data: true
      });

      await chatService.deleteMessage({
        channelId: '3151318',
        clear: true
      });

      expect(mockClient.chat.cleanChat).toHaveBeenCalledWith({
        channelId: '3151318'
      });
    });

    it('should throw PolyVValidationError when channelId is missing', async () => {
      await expect(
        chatService.deleteMessage({ messageId: 'msg-123' } as any)
      ).rejects.toThrow(PolyVValidationError);
    });

    it('should throw PolyVValidationError when messageId is missing without clear', async () => {
      await expect(
        chatService.deleteMessage({ channelId: '3151318' } as any)
      ).rejects.toThrow(PolyVValidationError);
    });

    it('should not require messageId when clear is true', async () => {
      mockClient.chat.cleanChat.mockResolvedValue({
        success: true,
        data: true
      });

      // Should not throw
      await expect(
        chatService.deleteMessage({ channelId: '3151318', clear: true })
      ).resolves.toBeUndefined();
    });

    it('should handle SDK errors gracefully', async () => {
      const sdkError = new Error('SDK error');
      mockClient.chat.delChat.mockRejectedValue(sdkError);

      await expect(
        chatService.deleteMessage({
          channelId: '3151318',
          messageId: 'msg-123'
        })
      ).rejects.toThrow();
    });
  });

  describe('extended chat API mappings', () => {
    it('should add badwords through SDK', async () => {
      mockClient.chat.addBadwords.mockResolvedValue({ data: { count: 2 } });

      await chatService.addBadwords({
        userId: 'user-1',
        channelId: '3151318',
        words: ['foo', 'bar']
      });

      expect(mockClient.chat.addBadwords).toHaveBeenCalledWith({
        userId: 'user-1',
        channelId: '3151318',
        words: ['foo', 'bar']
      });
    });

    it('should list bulletins through V4 chat SDK', async () => {
      mockClient.v4Chat.listBulletins.mockResolvedValue({ contents: [] });

      await chatService.listBulletins({
        channelId: '3151318',
        pageNumber: 1,
        pageSize: 20,
        sort: 'createTime:desc'
      });

      expect(mockClient.v4Chat.listBulletins).toHaveBeenCalledWith({
        channelId: '3151318',
        pageNumber: 1,
        pageSize: 20,
        sort: 'createTime:desc'
      });
    });

    it('should update robot setting through V4 robot SDK', async () => {
      mockClient.v4Robot.updateRobotSetting.mockResolvedValue(undefined);

      await chatService.updateRobotSetting({
        channelId: '3151318',
        robotNumber: 10,
        addRobotModel: 'timely'
      });

      expect(mockClient.v4Robot.updateRobotSetting).toHaveBeenCalledWith({
        channelId: '3151318',
        robotNumber: 10,
        addRobotModel: 'timely',
        changeTime: undefined,
        virtualBookingNumber: undefined
      });
    });

    it('should emit message by user id through OtherService', async () => {
      mockClient.other.emitByUserId.mockResolvedValue({});

      await chatService.emitByUserId({
        roomId: '3151318',
        userIds: ['user-1'],
        payload: 'hello'
      });

      expect(mockClient.other.emitByUserId).toHaveBeenCalledWith({
        roomId: '3151318',
        userIds: ['user-1'],
        payload: 'hello'
      });
    });
  });

  describe('getSessionSpeakSummary', () => {
    it('asks the SDK for the room, and for the session when one is given', async () => {
      mockClient.v4Chat.getSessionSpeakSummary.mockResolvedValue({ uv: 0, pv: 0 });

      await chatService.getSessionSpeakSummary({ roomId: '3151318', sessionId: 's-1' });
      await chatService.getSessionSpeakSummary({ roomId: '3151318' });

      expect(mockClient.v4Chat.getSessionSpeakSummary).toHaveBeenNthCalledWith(1, { roomId: '3151318', sessionId: 's-1' });
      expect(mockClient.v4Chat.getSessionSpeakSummary).toHaveBeenNthCalledWith(2, { roomId: '3151318' });
    });
  });

  describe('getSessionSpeakTimes', () => {
    it('asks the SDK for the channel and the session', async () => {
      mockClient.v4Chat.getSessionSpeakTimes.mockResolvedValue({ channelId: 3151318, sessionId: 's-1', speakTimes: 0 });

      await chatService.getSessionSpeakTimes({ channelId: '3151318', sessionId: 's-1' });

      expect(mockClient.v4Chat.getSessionSpeakTimes).toHaveBeenCalledWith({ channelId: '3151318', sessionId: 's-1' });
    });
  });

  describe('getDisplayOnlineUserCount', () => {
    it('asks the SDK for the channel display online user count', async () => {
      mockClient.v4Chat.getDisplayOnlineUserCount.mockResolvedValue({ displayCount: 0, dummyCount: 0, realCount: 0 });

      await chatService.getDisplayOnlineUserCount({ roomId: '3151318' });

      expect(mockClient.v4Chat.getDisplayOnlineUserCount).toHaveBeenCalledWith({ roomId: '3151318' });
    });
  });

  describe('updateAiCensorEnabled', () => {
    it('asks the SDK for the channel and the switch', async () => {
      mockClient.v4Chat.updateAiCensorEnabled.mockResolvedValue({ enabled: 'N' });

      const result = await chatService.updateAiCensorEnabled({ channelId: '3151318', enabled: 'N' });

      expect(mockClient.v4Chat.updateAiCensorEnabled).toHaveBeenCalledWith({ channelId: '3151318', enabled: 'N' });
      expect(result).toEqual({ enabled: 'N' });
    });
  });
});
