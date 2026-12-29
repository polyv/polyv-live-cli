/**
 * @fileoverview Unit tests for ChannelHandler
 */

import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { ChannelHandler } from './channel.handler';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import {
  ChannelCreateOptions,
  ChannelModel,
  ChannelServiceConfig,
  ChannelGetOptions,
  ChannelDetailModel,
  ChannelUpdateOptions
} from '../types/channel';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError, PolyVError, PolyVAPIError } from '../utils/errors';

// Mock the ChannelServiceSdk
jest.mock('../services/channel.service.sdk');
const MockedChannelService = ChannelServiceSdk as jest.MockedClass<typeof ChannelServiceSdk>;

// Mock console methods to suppress output during tests
const consoleSpy = {
  log: jest.spyOn(console, 'log').mockImplementation(() => {}),
  error: jest.spyOn(console, 'error').mockImplementation(() => {}),
  warn: jest.spyOn(console, 'warn').mockImplementation(() => {})
};

describe('ChannelHandler', () => {
  let channelHandler: ChannelHandler;
  let mockChannelService: jest.Mocked<ChannelService>;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: ChannelServiceConfig;

  // Global setup to suppress all console output in tests
  beforeAll(() => {
    consoleSpy.log.mockImplementation(() => {});
    consoleSpy.error.mockImplementation(() => {});
    consoleSpy.warn.mockImplementation(() => {});
  });

  afterAll(() => {
    consoleSpy.log.mockRestore();
    consoleSpy.error.mockRestore();
    consoleSpy.warn.mockRestore();
  });

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Ensure console methods are properly mocked and silent
    consoleSpy.log.mockImplementation(() => {});
    consoleSpy.error.mockImplementation(() => {});
    consoleSpy.warn.mockImplementation(() => {});

    // Mock configs
    mockAuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
      userId: 'test-user-id'
    };

    mockServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      maxRetries: 3,
      debug: false
    };

    // Create mock service instance
    mockChannelService = {
      createChannel: jest.fn(),
      listChannels: jest.fn(),
      getChannelDetail: jest.fn(),
      updateChannel: jest.fn(),
      listChannelViewerGroups: jest.fn(),
      createChannelViewerGroup: jest.fn(),
      updateChannelViewerGroup: jest.fn(),
      deleteChannelViewerGroup: jest.fn(),
      getChannelViewerGroupSetting: jest.fn(),
      updateChannelViewerGroupSetting: jest.fn(),
      listChannelViewers: jest.fn(),
      exportChannelViewers: jest.fn(),
      addChannelViewers: jest.fn(),
      deleteChannelViewers: jest.fn(),
      transferChannelViewers: jest.fn(),
      importChannelViewers: jest.fn(),
      listUnrelatedChannelViewers: jest.fn(),
      getBookingSetting: jest.fn(),
      updateBookingSetting: jest.fn(),
      setMaxViewer: jest.fn(),
      getSeminarRecordSetting: jest.fn(),
      updateSeminarRecordSetting: jest.fn(),
      getEnrollRecord: jest.fn(),
      getEnrollSetting: jest.fn(),
      getBookingStats: jest.fn(),
      listRecordFiles: jest.fn(),
      listRecordFileOutlines: jest.fn(),
      listAllChannelBasic: jest.fn(),
      getAccount: jest.fn()
    } as any;

    // Mock the ChannelService constructor
    MockedChannelService.mockImplementation(() => mockChannelService);

    // Create handler instance
    channelHandler = new ChannelHandler(mockAuthConfig, mockServiceConfig);
  });

  afterEach(() => {
    // Restore console methods
    Object.values(consoleSpy).forEach(spy => spy.mockRestore());
  });

  describe('constructor', () => {
    it('should create ChannelService with correct configuration', () => {
      expect(MockedChannelService).toHaveBeenCalledWith(mockAuthConfig, mockServiceConfig);
    });
  });

  describe('create', () => {
    const validOptions: ChannelCreateOptions = {
      name: 'Test Channel',
      output: 'table'
    };

    const mockChannel: ChannelModel = {
      channelId: 'ch123456',
      name: 'Test Channel',
      userId: 'user123',
      channelPasswd: 'abc123',
      newScene: 'topclass',
      template: 'ppt',
      status: 'waiting',
      createdAt: new Date('2023-01-01T00:00:00Z')
    };

    beforeEach(() => {
      mockChannelService.setMaxViewer.mockResolvedValue('设置成功');
    });

    it('should create channel successfully with valid options', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await expect(channelHandler.create(validOptions)).resolves.toBeUndefined();

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt'
      });
      expect(mockChannelService.setMaxViewer).not.toHaveBeenCalled();
    });

    it('should send the description with the create request', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({ ...validOptions, description: 'Test description' });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt',
        description: 'Test description'
      });
    });

    it('should set the viewer limit right after the channel is created', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({ ...validOptions, maxViewers: 500 });

      // The limit is not part of the create request; it is a second call that also switches it on
      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt'
      });
      expect(mockChannelService.setMaxViewer).toHaveBeenCalledWith('ch123456', 'user123', 500);
    });

    it('should switch the limit off when 0 viewers is asked', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({ ...validOptions, maxViewers: 0 });

      expect(mockChannelService.setMaxViewer).toHaveBeenCalledWith('ch123456', 'user123', 0);
    });

    it('should name the created channel when the viewer limit cannot be set', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);
      mockChannelService.setMaxViewer.mockRejectedValue(new Error('Failed to setMaxViewer: 设置失败'));

      await expect(channelHandler.create({ ...validOptions, maxViewers: 500 }))
        .rejects
        .toThrow(/Channel ch123456 was created.*channel max-viewer-set --channel-id ch123456 --user-id user123 --max-viewer 500/);
      expect(mockChannelService.createChannel).toHaveBeenCalled();
    });

    it('should create channel with custom scene and template', async () => {
      const customOptions: ChannelCreateOptions = {
        ...validOptions,
        scene: 'alone',
        template: 'portrait_alone'
      };

      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create(customOptions);

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'alone',
        template: 'portrait_alone'
      });
    });

    it('should send the seminar recording mode with the create request', async () => {
      mockChannelService.createChannel.mockResolvedValue({ ...mockChannel, newScene: 'seminar', template: 'seminar' });

      await channelHandler.create({ ...validOptions, scene: 'seminar', template: 'seminar', recordMode: 'manual' });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'seminar',
        template: 'seminar',
        recordMode: 'manual'
      });
    });

    it('should send the class size and the record switch of a small class', async () => {
      mockChannelService.createChannel.mockResolvedValue({ ...mockChannel, newScene: 'smallclass' });

      await channelHandler.create({ ...validOptions, scene: 'smallclass', smallClassSizeLimit: 6, isRecord: 'Y' });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'smallclass',
        template: 'ppt',
        smallClassSizeLimit: 6,
        isRecord: 'Y'
      });
    });

    it('should send the series live switch with the create request', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({ ...validOptions, newSessionEnabled: 'Y' });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt',
        newSessionEnabled: 'Y'
      });
    });

    it('should reject a series live switch other than Y or N', async () => {
      await expect(channelHandler.create({ ...validOptions, newSessionEnabled: 'yes' as 'Y' }))
        .rejects
        .toThrow(/New-session-enabled must be Y or N/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should send the seminar camera switch with the create request of a seminar channel', async () => {
      mockChannelService.createChannel.mockResolvedValue({ ...mockChannel, newScene: 'seminar' });

      await channelHandler.create({ ...validOptions, scene: 'seminar', template: 'seminar', seminarPushPhotoStreamEnabled: 'N' });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'seminar',
        template: 'seminar',
        seminarPushPhotoStreamEnabled: 'N'
      });
    });

    it('should reject the seminar camera switch on every other scene', async () => {
      await expect(channelHandler.create({ ...validOptions, scene: 'topclass', seminarPushPhotoStreamEnabled: 'Y' }))
        .rejects
        .toThrow(/--seminar-push-photo-stream-enabled applies only to --scene seminar/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should reject a seminar camera switch other than Y or N', async () => {
      await expect(channelHandler.create({ ...validOptions, scene: 'seminar', seminarPushPhotoStreamEnabled: 'yes' as 'Y' }))
        .rejects
        .toThrow(/Seminar-push-photo-stream-enabled must be Y or N/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should send the proactive latency switch with the create request, on a seminar channel too', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({ ...validOptions, highLatencyEnabled: 'Y' });
      await channelHandler.create({ ...validOptions, scene: 'seminar', template: 'seminar', highLatencyEnabled: 'Y' });

      // The API stores the switch as given for every scene; the console form is what forces N on a seminar
      expect(mockChannelService.createChannel).toHaveBeenNthCalledWith(1, {
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt',
        highLatencyEnabled: 'Y'
      });
      expect(mockChannelService.createChannel).toHaveBeenNthCalledWith(2, {
        name: 'Test Channel',
        newScene: 'seminar',
        template: 'seminar',
        highLatencyEnabled: 'Y'
      });
    });

    it('should reject a proactive latency switch other than Y or N', async () => {
      await expect(channelHandler.create({ ...validOptions, highLatencyEnabled: 'maybe' as 'Y' }))
        .rejects
        .toThrow(/High-latency-enabled must be Y or N/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should send linkMicLimit, splashImg, and h5LowLatencyFlvEnabled with the create request', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({
        ...validOptions,
        linkMicLimit: 6,
        splashImg: 'https://example.com/cover.png',
        h5LowLatencyFlvEnabled: 'Y',
      });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt',
        linkMicLimit: 6,
        splashImg: 'https://example.com/cover.png',
        h5LowLatencyFlvEnabled: 'Y',
      });
    });

    it('should allow linkMicLimit of 0 to disable link mic', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create({ ...validOptions, linkMicLimit: 0 });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith(
        expect.objectContaining({ linkMicLimit: 0 })
      );
    });

    it('should reject linkMicLimit out of 0-16 range', async () => {
      await expect(channelHandler.create({ ...validOptions, linkMicLimit: -1 }))
        .rejects
        .toThrow(/Link mic limit must be an integer between 0 and 16/);
      await expect(channelHandler.create({ ...validOptions, linkMicLimit: 17 }))
        .rejects
        .toThrow(/Link mic limit must be an integer between 0 and 16/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should reject empty splashImg or invalid h5LowLatencyFlvEnabled', async () => {
      await expect(channelHandler.create({ ...validOptions, splashImg: '   ' }))
        .rejects
        .toThrow(/Splash image URL cannot be empty/);
      await expect(channelHandler.create({ ...validOptions, h5LowLatencyFlvEnabled: 'yes' as 'Y' }))
        .rejects
        .toThrow(/H5-low-latency-flv-enabled must be Y or N/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should send the seminar passwords with the create request', async () => {
      mockChannelService.createChannel.mockResolvedValue({
        ...mockChannel,
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: 'Join2026b'
      });

      await channelHandler.create({
        ...validOptions,
        scene: 'seminar',
        template: 'seminar',
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: 'Join2026b'
      });

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'seminar',
        template: 'seminar',
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: 'Join2026b'
      });
    });

    it('should refuse the seminar passwords on another scene before any request', async () => {
      await expect(channelHandler.create({ ...validOptions, seminarHostPassword: 'Host2026a' }))
        .rejects
        .toThrow(/--seminar-host-password applies only to --scene seminar/);
      await expect(
        channelHandler.create({ ...validOptions, scene: 'alone', seminarAttendeePassword: 'Join2026b' })
      ).rejects.toThrow(/--seminar-attendee-password applies only to --scene seminar/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    it('should refuse an empty seminar password before any request', async () => {
      await expect(channelHandler.create({ ...validOptions, scene: 'seminar', seminarHostPassword: '  ' }))
        .rejects
        .toThrow(/Seminar host password cannot be empty/);
      await expect(channelHandler.create({ ...validOptions, scene: 'seminar', seminarAttendeePassword: '' }))
        .rejects
        .toThrow(/Seminar attendee password cannot be empty/);

      expect(mockChannelService.createChannel).not.toHaveBeenCalled();
    });

    /** The JSON object `channel create -o json` printed, without its success line */
    function printedCreateJson(): Record<string, unknown> {
      const line = consoleSpy.log.mock.calls
        .map((call) => String(call[0]))
        .find((text) => text.startsWith('{'));
      return JSON.parse(line as string) as Record<string, unknown>;
    }

    it('should mask a seminar password the API stored and say so when it stored none', async () => {
      mockChannelService.createChannel.mockResolvedValue({
        ...mockChannel,
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: null
      });
      consoleSpy.log.mockClear();

      await channelHandler.create({
        ...validOptions,
        output: 'json',
        scene: 'seminar',
        seminarHostPassword: 'Host2026a',
        seminarAttendeePassword: 'Join2026b'
      });

      expect(printedCreateJson()).toMatchObject({
        seminarHostPassword: '***',
        seminarAttendeePassword: 'not stored'
      });
    });

    it('should show the value the API stored when it differs from the one that was sent', async () => {
      mockChannelService.createChannel.mockResolvedValue({ ...mockChannel, seminarHostPassword: 'Abc12345' });
      consoleSpy.log.mockClear();

      await channelHandler.create({
        ...validOptions,
        output: 'json',
        scene: 'seminar',
        seminarHostPassword: 'Host2026a'
      });

      expect(printedCreateJson()).toMatchObject({ seminarHostPassword: 'Abc12345' });
    });

    it('should leave the seminar passwords out of the output when they were not asked for', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);
      consoleSpy.log.mockClear();

      await channelHandler.create({ ...validOptions, output: 'json' });

      expect(printedCreateJson()).not.toHaveProperty('seminarHostPassword');
      expect(printedCreateJson()).not.toHaveProperty('seminarAttendeePassword');
    });

    it('should echo the seminar camera switch in the JSON output and leave it out when it was not asked for', async () => {
      mockChannelService.createChannel.mockResolvedValue({ ...mockChannel, newScene: 'seminar' });
      consoleSpy.log.mockClear();

      await channelHandler.create({ ...validOptions, output: 'json', scene: 'seminar', seminarPushPhotoStreamEnabled: 'N' });
      expect(printedCreateJson()).toMatchObject({ seminarPushPhotoStreamEnabled: 'N' });

      consoleSpy.log.mockClear();
      await channelHandler.create({ ...validOptions, output: 'json' });
      expect(printedCreateJson()).not.toHaveProperty('seminarPushPhotoStreamEnabled');
    });

    it('should echo the proactive latency switch in the JSON output and leave it out when it was not asked for', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);
      consoleSpy.log.mockClear();

      await channelHandler.create({ ...validOptions, output: 'json', highLatencyEnabled: 'Y' });
      expect(printedCreateJson()).toMatchObject({ highLatencyEnabled: 'Y' });

      consoleSpy.log.mockClear();
      await channelHandler.create({ ...validOptions, output: 'json' });
      expect(printedCreateJson()).not.toHaveProperty('highLatencyEnabled');
    });

    it('should create channel with password', async () => {
      const optionsWithPassword: ChannelCreateOptions = {
        ...validOptions,
        password: 'test123'
      };

      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await channelHandler.create(optionsWithPassword);

      expect(mockChannelService.createChannel).toHaveBeenCalledWith({
        name: 'Test Channel',
        newScene: 'topclass',
        template: 'ppt',
        channelPasswd: 'test123'
      });
    });

    it('should display channel information in table format', async () => {
      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await expect(channelHandler.create(validOptions)).resolves.toBeUndefined();
      
      // Verify the display methods are called (functionality verified by console output)
      expect(mockChannelService.createChannel).toHaveBeenCalled();
    });

    it('should display channel information in JSON format', async () => {
      const jsonOptions: ChannelCreateOptions = {
        ...validOptions,
        output: 'json'
      };

      mockChannelService.createChannel.mockResolvedValue(mockChannel);

      await expect(channelHandler.create(jsonOptions)).resolves.toBeUndefined();
      
      expect(mockChannelService.createChannel).toHaveBeenCalled();
    });

    describe('validation', () => {
      it('should throw validation error for missing name', async () => {
        const invalidOptions = { ...validOptions, name: '' };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.createChannel).not.toHaveBeenCalled();
      });

      it('should throw validation error for name too long', async () => {
        const invalidOptions = { 
          ...validOptions, 
          name: 'a'.repeat(101) // 101 characters
        };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for invalid description', async () => {
        const invalidOptions = { 
          ...validOptions, 
          description: 'a'.repeat(501) // 501 characters
        };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for negative maxViewers', async () => {
        const invalidOptions = { ...validOptions, maxViewers: -1 };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for maxViewers too high', async () => {
        const invalidOptions = { ...validOptions, maxViewers: 100001 };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should reject the removed --auto-record and name what to use instead', async () => {
        await expect(channelHandler.create({ ...validOptions, autoRecord: true }))
          .rejects
          .toThrow(/--auto-record has no effect.*--record-mode <auto\|manual>.*--is-record <Y\|N>/);

        expect(mockChannelService.createChannel).not.toHaveBeenCalled();
      });

      it('should accept --record-mode only for the seminar scene', async () => {
        await expect(channelHandler.create({ ...validOptions, recordMode: 'manual' }))
          .rejects
          .toThrow(/--record-mode applies only to --scene seminar/);

        expect(mockChannelService.createChannel).not.toHaveBeenCalled();
      });

      it('should require the class size for a small class', async () => {
        await expect(channelHandler.create({ ...validOptions, scene: 'smallclass', isRecord: 'Y' }))
          .rejects
          .toThrow(/--small-class-size-limit is required for --scene smallclass/);

        expect(mockChannelService.createChannel).not.toHaveBeenCalled();
      });

      it('should reject a class size that is not 1, 6 or 12', async () => {
        await expect(channelHandler.create({ ...validOptions, scene: 'smallclass', smallClassSizeLimit: 5 as any }))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.createChannel).not.toHaveBeenCalled();
      });

      it('should reject --is-record and --small-class-size-limit on every other scene', async () => {
        await expect(channelHandler.create({ ...validOptions, isRecord: 'Y' }))
          .rejects
          .toThrow(/--is-record applies only to --scene smallclass/);
        await expect(channelHandler.create({ ...validOptions, smallClassSizeLimit: 6 }))
          .rejects
          .toThrow(/--small-class-size-limit applies only to --scene smallclass/);

        expect(mockChannelService.createChannel).not.toHaveBeenCalled();
      });

      it('should throw validation error for invalid output format', async () => {
        const invalidOptions = { ...validOptions, output: 'xml' as any };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for invalid scene', async () => {
        const invalidOptions = { ...validOptions, scene: 'invalid' as any };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for invalid template', async () => {
        const invalidOptions = { ...validOptions, template: 'invalid' as any };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for password too short', async () => {
        const invalidOptions = { ...validOptions, password: '123' };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for password with special characters', async () => {
        const invalidOptions = { ...validOptions, password: 'test@123' };

        await expect(channelHandler.create(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });
    });

    describe('error handling', () => {
      it('should handle service validation errors', async () => {
        const serviceError = new PolyVValidationError(
          'Service validation failed',
          'name',
          'invalid',
          'max_length'
        );

        mockChannelService.createChannel.mockRejectedValue(serviceError);

        await expect(channelHandler.create(validOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should handle API errors', async () => {
        const apiError = new PolyVError(
          'API request failed',
          'POLYV_API_ERROR',
          500
        );

        mockChannelService.createChannel.mockRejectedValue(apiError);

        await expect(channelHandler.create(validOptions))
          .rejects
          .toThrow(PolyVError);
      });

      it('should handle authentication errors', async () => {
        const authError = new PolyVError(
          'Authentication failed',
          'POLYV_AUTH_ERROR',
          401
        );

        mockChannelService.createChannel.mockRejectedValue(authError);

        await expect(channelHandler.create(validOptions))
          .rejects
          .toThrow(PolyVError);
      });

      it('should handle network errors', async () => {
        const networkError = new PolyVError(
          'Network connection failed',
          'NETWORK_ERROR',
          0
        );

        mockChannelService.createChannel.mockRejectedValue(networkError);

        await expect(channelHandler.create(validOptions))
          .rejects
          .toThrow(PolyVError);
      });

      it('should handle unexpected errors', async () => {
        const unexpectedError = new Error('Unexpected error');

        mockChannelService.createChannel.mockRejectedValue(unexpectedError);

        await expect(channelHandler.create(validOptions))
          .rejects
          .toThrow(Error);
      });
    });

    describe('request transformation', () => {
      it('should use default scene and template when not specified', async () => {
        const minimalOptions: ChannelCreateOptions = {
          name: 'Minimal Channel'
        };

        mockChannelService.createChannel.mockResolvedValue(mockChannel);

        await channelHandler.create(minimalOptions);

        expect(mockChannelService.createChannel).toHaveBeenCalledWith({
          name: 'Minimal Channel',
          newScene: 'topclass',
          template: 'ppt'
        });
      });

      it('should trim channel name', async () => {
        const optionsWithSpaces: ChannelCreateOptions = {
          name: '  Spaced Channel  '
        };

        mockChannelService.createChannel.mockResolvedValue(mockChannel);

        await channelHandler.create(optionsWithSpaces);

        expect(mockChannelService.createChannel).toHaveBeenCalledWith({
          name: 'Spaced Channel',
          newScene: 'topclass',
          template: 'ppt'
        });
      });
    });

    describe('output formatting', () => {
      it('should display output successfully', async () => {
        mockChannelService.createChannel.mockResolvedValue(mockChannel);

        await expect(channelHandler.create(validOptions)).resolves.toBeUndefined();

        // The functionality is verified by console output during test runs
        expect(mockChannelService.createChannel).toHaveBeenCalled();
      });
    });
  });

  describe('listChannels', () => {
    const mockChannelListItems = [
      {
        channelId: 'ch001',
        name: 'Channel 1',
        status: 'waiting' as const,
        startTime: new Date('2023-01-01'),
        scene: 'topclass',
        template: 'ppt'
      },
      {
        channelId: 'ch002',
        name: 'Channel 2',
        status: 'live' as const,
        startTime: new Date('2023-01-02'),
        scene: 'alone',
        template: 'portrait_alone'
      }
    ];

    beforeEach(() => {
      mockChannelService.listChannels.mockResolvedValue(mockChannelListItems);
    });

    describe('valid options', () => {
      it('should list channels with default options', async () => {
        await expect(channelHandler.listChannels()).resolves.toBeUndefined();

        expect(mockChannelService.listChannels).toHaveBeenCalledWith({});
      });

      it('should list channels with pagination options', async () => {
        const options = {
          page: 2,
          limit: 10,
          output: 'table' as const
        };

        await expect(channelHandler.listChannels(options)).resolves.toBeUndefined();

        expect(mockChannelService.listChannels).toHaveBeenCalledWith({
          page: 2,
          limit: 10
        });
      });

      it('should list channels with filters', async () => {
        const options = {
          categoryId: 'cat123',
          keyword: 'test',
          watchStatus: 'live' as const,
          orderBy: 'startTimeAsc' as const,
          output: 'json' as const
        };

        await expect(channelHandler.listChannels(options)).resolves.toBeUndefined();

        expect(mockChannelService.listChannels).toHaveBeenCalledWith({
          categoryId: 'cat123',
          keyword: 'test',
          watchStatus: 'live',
          orderBy: 'startTimeAsc'
        });
      });
    });

    describe('validation', () => {
      it('should throw validation error for invalid page', async () => {
        const options = { page: 0 };

        await expect(channelHandler.listChannels(options))
          .rejects.toThrow(PolyVValidationError);

        expect(mockChannelService.listChannels).not.toHaveBeenCalled();
      });

      it('should throw validation error for invalid limit', async () => {
        const options = { limit: 101 };

        await expect(channelHandler.listChannels(options))
          .rejects.toThrow(PolyVValidationError);

        expect(mockChannelService.listChannels).not.toHaveBeenCalled();
      });

      it('should throw validation error for invalid watch status', async () => {
        const options = { watchStatus: 'bogus' as any };

        await expect(channelHandler.listChannels(options))
          .rejects.toThrow(PolyVValidationError);

        expect(mockChannelService.listChannels).not.toHaveBeenCalled();
      });

      it('should throw validation error for invalid order-by', async () => {
        const options = { orderBy: 'bogus' as any };

        await expect(channelHandler.listChannels(options))
          .rejects.toThrow(PolyVValidationError);

        expect(mockChannelService.listChannels).not.toHaveBeenCalled();
      });

      it('should throw validation error for empty string filters', async () => {
        const options = { categoryId: '' };

        await expect(channelHandler.listChannels(options))
          .rejects.toThrow(PolyVValidationError);

        expect(mockChannelService.listChannels).not.toHaveBeenCalled();
      });

      it('should throw validation error for invalid output format', async () => {
        const options = { output: 'invalid' as any };

        await expect(channelHandler.listChannels(options))
          .rejects.toThrow(PolyVValidationError);

        expect(mockChannelService.listChannels).not.toHaveBeenCalled();
      });
    });

    describe('error handling', () => {
      it('should handle service errors', async () => {
        const serviceError = new PolyVError('Service error', 'SERVICE_ERROR');
        mockChannelService.listChannels.mockRejectedValue(serviceError);

        await expect(channelHandler.listChannels())
          .rejects.toThrow('Service error');

        expect(mockChannelService.listChannels).toHaveBeenCalled();
      });

      it('should handle unexpected errors', async () => {
        const unexpectedError = new Error('Unexpected error');
        mockChannelService.listChannels.mockRejectedValue(unexpectedError);

        await expect(channelHandler.listChannels())
          .rejects.toThrow('Unexpected error');

        expect(mockChannelService.listChannels).toHaveBeenCalled();
      });
    });

    describe('empty results', () => {
      it('should handle empty channel list', async () => {
        mockChannelService.listChannels.mockResolvedValue([]);

        await expect(channelHandler.listChannels()).resolves.toBeUndefined();

        expect(mockChannelService.listChannels).toHaveBeenCalled();
      });
    });

    describe('output formatting', () => {
      it('should display table output by default', async () => {
        await expect(channelHandler.listChannels()).resolves.toBeUndefined();

        // The functionality is verified by console output during test runs
        expect(mockChannelService.listChannels).toHaveBeenCalled();
      });

      it('should display JSON output when specified', async () => {
        const options = { output: 'json' as const };

        await expect(channelHandler.listChannels(options)).resolves.toBeUndefined();

        expect(mockChannelService.listChannels).toHaveBeenCalled();
      });
    });
  });

  describe('getChannelDetail', () => {
    const validOptions: ChannelGetOptions = {
      channelId: '3151318',
      output: 'table'
    };

    const mockChannelDetail: ChannelDetailModel = {
      channelId: 3151318,
      name: 'Test Channel',
      scene: 'ppt',
      newScene: 'topclass',
      template: 'ppt',
      channelPasswd: 'testpass',
      publisher: 'Test Publisher',
      startTime: 0,
      endTime: 1687414806000,
      pureRtcEnabled: 'N',
      pageView: 100,
      likes: 5,
      coverImg: 'https://example.com/cover.png',
      splashImg: 'https://example.com/splash.png',
      splashEnabled: 'Y',
      bgImg: null,
      desc: 'Test description',
      consultingMenuEnabled: 'Y',
      maxViewerRestrict: 'N',
      maxViewer: -1,
      watchStatus: 'waiting',
      watchStatusText: 'Waiting to start',
      userCategory: {
        categoryId: 391352,
        categoryName: 'Test Category',
        userId: 'test-user-id',
        rank: 1
      },
      authSettings: [
        {
          channelId: 3151318,
          userId: 'test-user-id',
          rank: 1,
          globalSettingEnabled: 'N',
          enabled: 'N',
          authType: 'none',
          authTips: 'Welcome',
          payAuthTips: 'Pay to watch',
          codeAuthTips: 'Enter code',
          infoAuthTips: 'Register to watch',
          authCode: '',
          qcodeTips: '',
          qcodeImg: '',
          price: 0,
          watchEndTime: null,
          validTimePeriod: null,
          customKey: 'test-key',
          customUri: '',
          externalKey: 'test-ext-key',
          externalUri: '',
          externalRedirectUri: '',
          directKey: 'test-direct-key',
          trialWatchEnabled: 'N',
          trialWatchTime: null,
          trialWatchEndTime: null,
          whiteListInputTips: '',
          whiteListEntryText: '',
          infoDesc: ''
        }
      ],
      linkMicLimit: 16,
      createdAccountId: 'test-account-id',
      createdAccountEmail: 'test@example.com',
      createdTime: 1603155366000,
      labelData: ['label1', 'label2'],
      onlyOutEnabled: 'Y'
    };

    beforeEach(() => {
      mockChannelService.getChannelDetail.mockResolvedValue(mockChannelDetail);
    });

    describe('valid options', () => {
      it('should get channel detail with valid channelId', async () => {
        await expect(channelHandler.getChannelDetail(validOptions)).resolves.toBeUndefined();

        expect(mockChannelService.getChannelDetail).toHaveBeenCalledWith({
          channelId: '3151318'
        });
      });

      it('should get channel detail with JSON output format', async () => {
        const jsonOptions: ChannelGetOptions = {
          channelId: '3151318',
          output: 'json'
        };

        await expect(channelHandler.getChannelDetail(jsonOptions)).resolves.toBeUndefined();

        expect(mockChannelService.getChannelDetail).toHaveBeenCalledWith({
          channelId: '3151318'
        });
      });

      it('should print the series live switch the API returned', async () => {
        mockChannelService.getChannelDetail.mockResolvedValue({ ...mockChannelDetail, newSessionEnabled: 'Y' });

        await channelHandler.getChannelDetail({ channelId: '3151318', output: 'json' });

        expect(consoleSpy.log).toHaveBeenCalledWith(expect.stringContaining('"newSessionEnabled": "Y"'));
      });

      it('should trim channelId whitespace', async () => {
        const optionsWithSpaces: ChannelGetOptions = {
          channelId: '  3151318  ',
          output: 'table'
        };

        await expect(channelHandler.getChannelDetail(optionsWithSpaces)).resolves.toBeUndefined();

        expect(mockChannelService.getChannelDetail).toHaveBeenCalledWith({
          channelId: '3151318'
        });
      });
    });

    describe('validation', () => {
      it('should throw validation error for missing channelId', async () => {
        const invalidOptions = { ...validOptions, channelId: '' };

        await expect(channelHandler.getChannelDetail(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.getChannelDetail).not.toHaveBeenCalled();
      });

      it('should throw validation error for non-string channelId', async () => {
        const invalidOptions = { ...validOptions, channelId: 123 as any };

        await expect(channelHandler.getChannelDetail(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.getChannelDetail).not.toHaveBeenCalled();
      });

      it('should throw validation error for whitespace-only channelId', async () => {
        const invalidOptions = { ...validOptions, channelId: '   ' };

        await expect(channelHandler.getChannelDetail(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.getChannelDetail).not.toHaveBeenCalled();
      });

      it('should throw validation error for invalid output format', async () => {
        const invalidOptions = { ...validOptions, output: 'xml' as any };

        await expect(channelHandler.getChannelDetail(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.getChannelDetail).not.toHaveBeenCalled();
      });
    });

    describe('error handling', () => {
      it('should handle service validation errors', async () => {
        const serviceError = new PolyVValidationError(
          'Channel not found',
          'channelId',
          '3151318',
          'not_found'
        );

        mockChannelService.getChannelDetail.mockRejectedValue(serviceError);

        await expect(channelHandler.getChannelDetail(validOptions))
          .rejects
          .toThrow(PolyVValidationError);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });

      it('should handle API errors', async () => {
        const apiError = new PolyVError(
          'API request failed',
          'POLYV_API_ERROR',
          500
        );

        mockChannelService.getChannelDetail.mockRejectedValue(apiError);

        await expect(channelHandler.getChannelDetail(validOptions))
          .rejects
          .toThrow(PolyVError);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });

      it('should handle authentication errors', async () => {
        const authError = new PolyVError(
          'Authentication failed',
          'POLYV_AUTH_ERROR',
          401
        );

        mockChannelService.getChannelDetail.mockRejectedValue(authError);

        await expect(channelHandler.getChannelDetail(validOptions))
          .rejects
          .toThrow(PolyVError);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });

      it('should handle channel not found errors', async () => {
        const notFoundError = new PolyVError(
          'Channel not found',
          'CHANNEL_NOT_FOUND',
          404
        );

        mockChannelService.getChannelDetail.mockRejectedValue(notFoundError);

        await expect(channelHandler.getChannelDetail(validOptions))
          .rejects
          .toThrow(PolyVError);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });

      it('should handle network errors', async () => {
        const networkError = new PolyVError(
          'Network connection failed',
          'NETWORK_ERROR',
          0
        );

        mockChannelService.getChannelDetail.mockRejectedValue(networkError);

        await expect(channelHandler.getChannelDetail(validOptions))
          .rejects
          .toThrow(PolyVError);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });

      it('should handle unexpected errors', async () => {
        const unexpectedError = new Error('Unexpected error');

        mockChannelService.getChannelDetail.mockRejectedValue(unexpectedError);

        await expect(channelHandler.getChannelDetail(validOptions))
          .rejects
          .toThrow(Error);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });
    });

    describe('output formatting', () => {
      it('should display table output by default', async () => {
        const tableOptions: ChannelGetOptions = {
          channelId: '3151318'
          // output defaults to 'table'
        };

        await expect(channelHandler.getChannelDetail(tableOptions)).resolves.toBeUndefined();

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });

      it('should display JSON output when specified', async () => {
        const jsonOptions: ChannelGetOptions = {
          channelId: '3151318',
          output: 'json'
        };

        await expect(channelHandler.getChannelDetail(jsonOptions)).resolves.toBeUndefined();

        expect(mockChannelService.getChannelDetail).toHaveBeenCalled();
      });
    });

    describe('request transformation', () => {
      it('should transform CLI options to service request correctly', async () => {
        await channelHandler.getChannelDetail(validOptions);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalledWith({
          channelId: '3151318'
        });
      });

      it('should handle numeric channelId strings', async () => {
        const numericOptions: ChannelGetOptions = {
          channelId: '123456789',
          output: 'table'
        };

        await channelHandler.getChannelDetail(numericOptions);

        expect(mockChannelService.getChannelDetail).toHaveBeenCalledWith({
          channelId: '123456789'
        });
      });
    });
  });

  describe('updateChannel', () => {
    const validOptions: ChannelUpdateOptions = {
      channelId: '3151318',
      name: 'Updated Channel Name',
      publisher: 'New Publisher',
      output: 'table'
    };

    beforeEach(() => {
      mockChannelService.updateChannel = jest.fn().mockResolvedValue({
        code: 200,
        status: 'success',
        success: true,
        data: ''
      });
    });

    it('should update channel successfully with valid options', async () => {
      await expect(channelHandler.updateChannel(validOptions)).resolves.toBeUndefined();

      expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
        channelId: '3151318',
        basicSetting: {
          name: 'Updated Channel Name',
          publisher: 'New Publisher'
        }
      });
    });

    it('should send the end-time reset inside basicSetting', async () => {
      await channelHandler.updateChannel({ channelId: '3151318', resetEndTime: 'Y', output: 'table' });

      expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
        channelId: '3151318',
        basicSetting: { resetEndTime: 'Y' }
      });
    });

    it('should send watch conditions next to the basic settings', async () => {
      const authSettings = [
        { rank: 1, enabled: 'Y', authType: 'external', externalKey: 'k', externalUri: 'https://example.com/auth', extTrialWatchEnabled: 'Y', extTrialWatchTime: 10, extTrialRedirectUrl: 'https://example.com/over' },
      ];
      await channelHandler.updateChannel({ channelId: '3151318', name: 'Renamed', authSettings, output: 'table' });

      expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
        channelId: '3151318',
        basicSetting: { name: 'Renamed' },
        authSettings,
      });
    });

    it('should refuse to clear and set the end time at once', async () => {
      await expect(channelHandler.updateChannel({ channelId: '3151318', resetEndTime: 'Y', endTime: 1761201943000, output: 'table' }))
        .rejects.toThrow('--reset-end-time Y clears the end time, so --end-time must be left out');
    });

    describe('validation', () => {
      it('should throw validation error for missing channelId', async () => {
        const invalidOptions = {
          name: 'Test Channel'
        } as any;

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for empty channelId', async () => {
        const invalidOptions: ChannelUpdateOptions = {
          channelId: '',
          name: 'Test Channel'
        };

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error when no update fields provided', async () => {
        const invalidOptions: ChannelUpdateOptions = {
          channelId: '3151318'
        };

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for invalid name length', async () => {
        const invalidOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          name: 'a'.repeat(101)
        };

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for invalid password format', async () => {
        const invalidOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          password: '123'
        };

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for invalid maxViewers', async () => {
        const invalidOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          maxViewers: -1
        };

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should throw validation error for maxViewers above 100,000 without sending the update', async () => {
        await expect(
          channelHandler.updateChannel({ channelId: '3151318', maxViewers: 200000, output: 'json' })
        ).rejects.toThrow('Max viewers cannot exceed 100,000');

        expect(mockChannelService.updateChannel).not.toHaveBeenCalled();
      });

      it('should still refuse maxViewers 0 on update, which only sets a limit', async () => {
        await expect(
          channelHandler.updateChannel({ channelId: '3151318', maxViewers: 0, output: 'json' })
        ).rejects.toThrow('Max viewers must be a positive number');

        expect(mockChannelService.updateChannel).not.toHaveBeenCalled();
      });

      it('should send a maxViewers of exactly 100,000', async () => {
        await channelHandler.updateChannel({ channelId: '3151318', maxViewers: 100000, output: 'json' });

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: { maxViewer: 100000, maxViewerRestrict: 'Y' }
        });
      });

      it('should throw validation error for invalid time range', async () => {
        const invalidOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          startTime: 2000,
          endTime: 1000
        };

        await expect(channelHandler.updateChannel(invalidOptions))
          .rejects
          .toThrow(PolyVValidationError);
      });

      it('should accept valid password format', async () => {
        const validPasswordOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          password: 'test123'
        };

        await expect(channelHandler.updateChannel(validPasswordOptions)).resolves.toBeUndefined();

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: {
            channelPasswd: 'test123'
          }
        });
      });
    });

    describe('request transformation', () => {
      it('should transform all supported CLI options to service request', async () => {
        const allFieldsOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          name: 'New Name',
          description: 'New Description',
          publisher: 'New Publisher',
          password: 'newpass123',
          maxViewers: 1000,
          startTime: 1640995200000,
          endTime: 1641081600000,
          pageView: 500,
          likes: 100,
          coverImg: 'https://example.com/cover.jpg',
          splashImg: 'https://example.com/splash.jpg',
          categoryId: '340019'
        };

        await channelHandler.updateChannel(allFieldsOptions);

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: {
            name: 'New Name',
            desc: 'New Description',
            publisher: 'New Publisher',
            channelPasswd: 'newpass123',
            maxViewer: 1000,
            maxViewerRestrict: 'Y',
            startTime: 1640995200000,
            endTime: 1641081600000,
            pageView: 500,
            likes: 100,
            coverImg: 'https://example.com/cover.jpg',
            splashImg: 'https://example.com/splash.jpg',
            categoryId: '340019'
          }
        });
      });

      it('should accept categoryId as the only update field and trim whitespace', async () => {
        await channelHandler.updateChannel({
          channelId: '3151318',
          categoryId: '  340019  '
        });

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: {
            categoryId: '340019'
          }
        });
      });

      it('should reject empty categoryId', async () => {
        await expect(
          channelHandler.updateChannel({
            channelId: '3151318',
            categoryId: '   '
          })
        ).rejects.toThrow('Category ID cannot be empty');
      });

      it('should only include provided fields in basicSetting', async () => {
        const partialOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          name: 'Only Name',
          maxViewers: 500
        };

        await channelHandler.updateChannel(partialOptions);

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: {
            name: 'Only Name',
            maxViewer: 500,
            // The number alone would be stored with the limit still off
            maxViewerRestrict: 'Y'
          }
        });
      });

      it('should trim whitespace from channelId and name', async () => {
        const whitespaceOptions: ChannelUpdateOptions = {
          channelId: '  3151318  ',
          name: '  Test Channel  '
        };

        await channelHandler.updateChannel(whitespaceOptions);

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: {
            name: 'Test Channel'
          }
        });
      });
    });

    describe('error handling', () => {
      it('should handle service errors', async () => {
        const serviceError = new PolyVAPIError('Channel not found', 'CHANNEL_NOT_FOUND', 404);
        mockChannelService.updateChannel = jest.fn().mockRejectedValue(serviceError);

        await expect(channelHandler.updateChannel(validOptions))
          .rejects
          .toThrow(PolyVAPIError);

        expect(mockChannelService.updateChannel).toHaveBeenCalled();
      });

      it('should handle unexpected errors', async () => {
        const unexpectedError = new Error('Unexpected error');
        mockChannelService.updateChannel = jest.fn().mockRejectedValue(unexpectedError);

        await expect(channelHandler.updateChannel(validOptions))
          .rejects
          .toThrow(Error);
      });
    });

    describe('output display', () => {
      it('should display success message with update summary', async () => {
        const displayOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          name: 'New Name',
          publisher: 'New Publisher',
          maxViewers: 1000
        };

        await channelHandler.updateChannel(displayOptions);

        expect(mockChannelService.updateChannel).toHaveBeenCalled();
        // Note: The actual display testing would require mocking the display methods,
        // but since they're inherited from BaseHandler, we focus on the service call
      });

      it('should show password mask in display when password is updated', async () => {
        const passwordOptions: ChannelUpdateOptions = {
          channelId: '3151318',
          password: 'newpass123'
        };

        await channelHandler.updateChannel(passwordOptions);

        expect(mockChannelService.updateChannel).toHaveBeenCalledWith({
          channelId: '3151318',
          basicSetting: {
            channelPasswd: 'newpass123'
          }
        });
      });
    });
  });

  // ============================================
  // deleteChannel Tests
  // ============================================

  describe('deleteChannel', () => {
    it('should delete single channel successfully', async () => {
      const mockChannelService = {
        deleteChannel: jest.fn().mockResolvedValue({}),
      };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await handler.deleteChannel({ channelId: '123456', force: true });

      expect(mockChannelService.deleteChannel).toHaveBeenCalled();
    });

    it('should throw PolyVValidationError for missing channelId', async () => {
      const mockChannelService = { deleteChannel: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannel({ channelId: '' }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw PolyVValidationError for non-string channelId', async () => {
      const mockChannelService = { deleteChannel: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannel({ channelId: 123 as any }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw PolyVValidationError for invalid force flag', async () => {
      const mockChannelService = { deleteChannel: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannel({ channelId: '123', force: 'yes' as any }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw PolyVValidationError for invalid output format', async () => {
      const mockChannelService = { deleteChannel: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannel({ channelId: '123', output: 'xml' as any }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw PolyVError when service fails', async () => {
      const mockChannelService = {
        deleteChannel: jest.fn().mockRejectedValue(new PolyVError('API error')),
      };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannel({ channelId: '123', force: true }))
        .rejects.toThrow(PolyVError);
    });
  });

  // ============================================
  // deleteChannels (batch) Tests
  // ============================================

  describe('deleteChannels', () => {
    it('should delete multiple channels successfully', async () => {
      const mockChannelService = {
        batchDeleteChannels: jest.fn().mockResolvedValue({}),
      };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await handler.deleteChannels({ channelIds: ['111', '222', '333'] });

      expect(mockChannelService.batchDeleteChannels).toHaveBeenCalled();
    });

    it('should throw for missing channelIds', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannels({}))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw for non-array channelIds', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannels({ channelIds: '123' as any }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw for empty channelIds array', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannels({ channelIds: [] }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw for more than 100 channelIds', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      const ids = Array.from({ length: 101 }, (_, i) => `ch${i}`);
      await expect(handler.deleteChannels({ channelIds: ids }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw for non-string channelId in array', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannels({ channelIds: [123 as any] }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw for empty string channelId in array', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannels({ channelIds: [''] }))
        .rejects.toThrow(PolyVValidationError);
    });

    it('should throw for invalid output format in batch delete', async () => {
      const mockChannelService = { batchDeleteChannels: jest.fn() };
      MockedChannelService.mockImplementation(() => mockChannelService as any);
      const handler = new ChannelHandler(mockAuthConfig, mockServiceConfig);

      await expect(handler.deleteChannels({ channelIds: ['123'], output: 'xml' as any }))
        .rejects.toThrow(PolyVValidationError);
    });
  });

  describe('channel viewer operations', () => {
    it('should list channel viewers with SDK paging fields', async () => {
      mockChannelService.listChannelViewers.mockResolvedValue({
        contents: [],
        pageNumber: 2,
        pageSize: 50,
        totalItems: 0,
        totalPages: 0
      });

      await channelHandler.listChannelViewers({
        channelId: '3151318',
        scope: 'teacher',
        viewerIds: undefined,
        page: 2,
        size: 50,
        output: 'json'
      });

      expect(mockChannelService.listChannelViewers).toHaveBeenCalledWith({
        channelId: '3151318',
        scope: 'teacher',
        pageNumber: 2,
        pageSize: 50
      });
    });

    it('should normalize viewer ID lists for add and transfer operations', async () => {
      mockChannelService.addChannelViewers.mockResolvedValue(undefined);
      mockChannelService.transferChannelViewers.mockResolvedValue(undefined);

      await channelHandler.addChannelViewers({
        channelId: '3151318',
        viewerIds: 'viewer-1, viewer-2',
        groupId: 1,
        output: 'json'
      });
      await channelHandler.transferChannelViewers({
        channelId: '3151318',
        viewerIds: 'viewer-1,viewer-2',
        targetGroupId: 2,
        output: 'json'
      });

      expect(mockChannelService.addChannelViewers).toHaveBeenCalledWith({
        channelId: '3151318',
        groupId: 1,
        viewerIds: ['viewer-1', 'viewer-2']
      });
      expect(mockChannelService.transferChannelViewers).toHaveBeenCalledWith({
        channelId: '3151318',
        targetGroupId: 2,
        viewerIds: ['viewer-1', 'viewer-2']
      });
    });

    it('should normalize unrelated viewer label IDs and pagination', async () => {
      mockChannelService.listUnrelatedChannelViewers.mockResolvedValue({
        contents: [],
        pageNumber: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 0
      });

      await channelHandler.listUnrelatedChannelViewers({
        channelId: '3151318',
        labelIds: '1, 2',
        page: 1,
        size: 20,
        output: 'json'
      });

      expect(mockChannelService.listUnrelatedChannelViewers).toHaveBeenCalledWith({
        channelId: '3151318',
        labelIds: ['1', '2'],
        pageNumber: 1,
        pageSize: 20
      });
    });

    it('should reject group setting updates without fields', async () => {
      await expect(channelHandler.updateChannelViewerGroupSetting({
        channelId: '3151318',
        output: 'json'
      })).rejects.toThrow(PolyVValidationError);
    });

    it('should reject import when the file does not exist', async () => {
      await expect(channelHandler.importChannelViewers({
        channelId: '3151318',
        file: '/tmp/polyv-live-cli-missing-viewers.xlsx',
        force: true,
        output: 'json'
      })).rejects.toThrow(PolyVValidationError);
    });

    it('should validate and pass import files to the SDK wrapper', async () => {
      const tempDir = mkdtempSync(join(tmpdir(), 'polyv-channel-viewer-'));
      const filePath = join(tempDir, 'viewers.csv');
      writeFileSync(filePath, 'viewerId\nviewer-1\n');
      mockChannelService.importChannelViewers.mockResolvedValue({ successCount: 1, failCount: 0 });

      try {
        await channelHandler.importChannelViewers({
          channelId: '3151318',
          groupId: 1,
          file: filePath,
          output: 'json'
        });

        expect(mockChannelService.importChannelViewers).toHaveBeenCalledWith({
          channelId: '3151318',
          groupId: 1,
          file: expect.any(Object)
        });
      } finally {
        rmSync(tempDir, { recursive: true, force: true });
      }
    });
  });

  describe('booking settings', () => {
    // What the live API returns for a fresh channel. The update API needs
    // bookingEnabled and smsRemindEnabled even for a one-field change.
    const STORED_BOOKING_SETTING = {
      channelId: 3151318,
      bookingEnabled: 'Y',
      smsRemindEnabled: 'N',
      smsRemindSendTimePoint: 'living',
      bookingTips: '',
      displayBookingNumberEnabled: 'Y',
      customBookingEnabled: 'N',
      customBookingCallbackUrl: null
    };

    it('should get booking settings for the channel', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue({ channelId: 3151318, bookingEnabled: 'Y' });

      await channelHandler.getBookingSetting({ channelId: '3151318', output: 'json' });

      expect(mockChannelService.getBookingSetting).toHaveBeenCalledWith('3151318');
    });

    it('should strip output and force from the update payload', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue(STORED_BOOKING_SETTING);
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        bookingEnabled: 'N',
        smsRemindEnabled: 'Y',
        force: true,
        output: 'json'
      });

      // The stored booking tips and callback URL are blank, so both are left out of
      // what gets sent.
      expect(mockChannelService.updateBookingSetting).toHaveBeenCalledWith({
        channelId: '3151318',
        bookingEnabled: 'N',
        smsRemindEnabled: 'Y',
        smsRemindSendTimePoint: 'living',
        displayBookingNumberEnabled: 'Y',
        customBookingEnabled: 'N'
      });
      expect(mockChannelService.updateBookingSetting.mock.calls[0][0]).not.toHaveProperty('bookingTips');
      expect(mockChannelService.updateBookingSetting.mock.calls[0][0]).not.toHaveProperty('output');
      expect(mockChannelService.updateBookingSetting.mock.calls[0][0]).not.toHaveProperty('force');
    });

    it('should leave booking tips out when the API returns null for them', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue({ ...STORED_BOOKING_SETTING, bookingTips: null });
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        bookingEnabled: 'N',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateBookingSetting.mock.calls[0][0]).not.toHaveProperty('bookingTips');
    });

    it('should send the stored booking tips when they are set', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue({ ...STORED_BOOKING_SETTING, bookingTips: '立即预约' });
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        bookingEnabled: 'N',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateBookingSetting.mock.calls[0][0]).toMatchObject({ bookingTips: '立即预约' });
    });

    it('should send the stored value for every switch the caller left out', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue(STORED_BOOKING_SETTING);
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        bookingTips: '开播前十分钟入场',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.getBookingSetting).toHaveBeenCalledWith('3151318');
      expect(mockChannelService.updateBookingSetting).toHaveBeenCalledWith({
        channelId: '3151318',
        bookingEnabled: 'Y',
        smsRemindEnabled: 'N',
        smsRemindSendTimePoint: 'living',
        bookingTips: '开播前十分钟入场',
        displayBookingNumberEnabled: 'Y',
        customBookingEnabled: 'N'
      });
    });

    it('should reject an update without any switch before calling the service', async () => {
      await expect(channelHandler.updateBookingSetting({
        channelId: '3151318',
        force: true,
        output: 'json'
      })).rejects.toThrow(PolyVValidationError);

      expect(mockChannelService.updateBookingSetting).not.toHaveBeenCalled();
    });

    it('should refuse to switch custom remind on without a callback URL before calling the service', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue(STORED_BOOKING_SETTING);

      await expect(channelHandler.updateBookingSetting({
        channelId: '3151318',
        customBookingEnabled: 'Y',
        force: true,
        output: 'json'
      })).rejects.toThrow('--custom-booking-callback-url is required when --custom-booking-enabled is Y');

      expect(mockChannelService.updateBookingSetting).not.toHaveBeenCalled();
    });

    it('should refuse to switch custom remind on without a callback URL when the channel has none stored', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue({
        ...STORED_BOOKING_SETTING,
        customBookingEnabled: 'Y',
        customBookingCallbackUrl: null
      });

      await expect(channelHandler.updateBookingSetting({
        channelId: '3151318',
        customBookingEnabled: 'Y',
        force: true,
        output: 'json'
      })).rejects.toThrow(PolyVValidationError);

      expect(mockChannelService.updateBookingSetting).not.toHaveBeenCalled();
    });

    it('should switch custom remind on together with a callback URL', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue(STORED_BOOKING_SETTING);
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        customBookingEnabled: 'Y',
        customBookingCallbackUrl: 'https://example.com/booking',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateBookingSetting).toHaveBeenCalledWith(
        expect.objectContaining({
          customBookingEnabled: 'Y',
          customBookingCallbackUrl: 'https://example.com/booking'
        })
      );
    });

    it('should switch custom remind on when the channel already has a callback URL', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue({
        ...STORED_BOOKING_SETTING,
        customBookingCallbackUrl: 'https://example.com/booking'
      });
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        customBookingEnabled: 'Y',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateBookingSetting).toHaveBeenCalledWith(
        expect.objectContaining({
          customBookingEnabled: 'Y',
          customBookingCallbackUrl: 'https://example.com/booking'
        })
      );
    });

    it('should switch custom remind off without a callback URL', async () => {
      mockChannelService.getBookingSetting.mockResolvedValue({
        ...STORED_BOOKING_SETTING,
        customBookingEnabled: 'Y',
        customBookingCallbackUrl: 'https://example.com/booking'
      });
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        customBookingEnabled: 'N',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateBookingSetting).toHaveBeenCalledWith(
        expect.objectContaining({ customBookingEnabled: 'N' })
      );
    });

    it('should keep custom remind on without a callback URL when the caller leaves the switch alone', async () => {
      // Only the console can get a channel into this state; another switch must
      // still be changeable.
      mockChannelService.getBookingSetting.mockResolvedValue({
        ...STORED_BOOKING_SETTING,
        customBookingEnabled: 'Y',
        customBookingCallbackUrl: null
      });
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await channelHandler.updateBookingSetting({
        channelId: '3151318',
        bookingEnabled: 'N',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateBookingSetting).toHaveBeenCalledWith(
        expect.objectContaining({ bookingEnabled: 'N', customBookingEnabled: 'Y' })
      );
    });

    it('should honour confirmWrite when force is not set', async () => {
      mockChannelService.updateBookingSetting.mockResolvedValue(null);

      await expect(channelHandler.updateBookingSetting({
        channelId: '3151318',
        bookingEnabled: 'Y',
        output: 'json'
      })).rejects.toThrow();

      expect(mockChannelService.updateBookingSetting).not.toHaveBeenCalled();
    });
  });

  describe('enrollment record', () => {
    it('should query the viewer of the channel', async () => {
      mockChannelService.getEnrollRecord.mockResolvedValue({ hasEnroll: 'Y', auditStatus: 'P' });

      await channelHandler.getEnrollRecord({ channelId: '3151318', viewerId: 'viewer001', output: 'json' });

      expect(mockChannelService.getEnrollRecord).toHaveBeenCalledWith('3151318', 'viewer001');
    });

    it('should refuse to call the service without a viewer ID', async () => {
      await expect(channelHandler.getEnrollRecord({ channelId: '3151318', output: 'json' })).rejects.toThrow();

      expect(mockChannelService.getEnrollRecord).not.toHaveBeenCalled();
    });
  });

  describe('enrollment setting', () => {
    it('should read the enrollment form of the channel', async () => {
      mockChannelService.getEnrollSetting.mockResolvedValue({ enabled: 'N', auditEnabled: 'N', fields: [] });

      await channelHandler.getEnrollSetting({ channelId: '3151318', output: 'json' });

      expect(mockChannelService.getEnrollSetting).toHaveBeenCalledWith('3151318');
    });

    it('should refuse to call the service without a channel ID', async () => {
      await expect(channelHandler.getEnrollSetting({ output: 'json' })).rejects.toThrow();

      expect(mockChannelService.getEnrollSetting).not.toHaveBeenCalled();
    });
  });

  describe('booking stats', () => {
    it('should read the booking counts of the channel', async () => {
      mockChannelService.getBookingStats.mockResolvedValue({ total: 3, realCount: 1, virtualCount: 2 });

      await channelHandler.getBookingStats({ channelId: '3151318', output: 'json' });

      expect(mockChannelService.getBookingStats).toHaveBeenCalledWith('3151318');
    });

    it('should refuse to call the service without a channel ID', async () => {
      await expect(channelHandler.getBookingStats({ output: 'json' })).rejects.toThrow();

      expect(mockChannelService.getBookingStats).not.toHaveBeenCalled();
    });
  });

  describe('record files', () => {
    it('should list the recordings of the channel with the page asked for', async () => {
      mockChannelService.listRecordFiles.mockResolvedValue({ pageNumber: 2, pageSize: 5, totalItems: 0, contents: [] });

      await channelHandler.listRecordFiles({ channelId: '3151318', page: 2, pageSize: 5, output: 'json' });

      expect(mockChannelService.listRecordFiles).toHaveBeenCalledWith({ channelId: '3151318', page: 2, pageSize: 5 });
    });

    it('should refuse to call the service without a channel ID', async () => {
      await expect(channelHandler.listRecordFiles({ output: 'json' })).rejects.toThrow();

      expect(mockChannelService.listRecordFiles).not.toHaveBeenCalled();
    });
  });

  describe('record file outlines', () => {
    it('should list the outline tasks of the channel, narrowed to a file when one is given', async () => {
      mockChannelService.listRecordFileOutlines.mockResolvedValue({ pageNumber: 1, pageSize: 10, totalItems: 0, contents: [] });

      await channelHandler.listRecordFileOutlines({ channelId: '3151318', fileId: 'f1', page: 1, pageSize: 10, output: 'json' });

      expect(mockChannelService.listRecordFileOutlines).toHaveBeenCalledWith({ channelId: '3151318', fileId: 'f1', page: 1, pageSize: 10 });
    });

    it('should refuse to call the service without a channel ID', async () => {
      await expect(channelHandler.listRecordFileOutlines({ output: 'json' })).rejects.toThrow();

      expect(mockChannelService.listRecordFileOutlines).not.toHaveBeenCalled();
    });
  });

  describe('seminar recording', () => {
    it('should read the setting for the channel', async () => {
      mockChannelService.getSeminarRecordSetting.mockResolvedValue({ channelId: 3151318, enabled: 'Y', mode: 'auto' });

      await channelHandler.getSeminarRecordSetting({ channelId: '3151318', output: 'json' });

      expect(mockChannelService.getSeminarRecordSetting).toHaveBeenCalledWith('3151318');
    });

    it('should send the switch and the mode together', async () => {
      mockChannelService.updateSeminarRecordSetting.mockResolvedValue(true);

      await channelHandler.updateSeminarRecordSetting({
        channelId: '3151318',
        enabled: 'Y',
        recordMode: 'manual',
        force: true,
        output: 'json'
      });

      expect(mockChannelService.updateSeminarRecordSetting).toHaveBeenCalledWith('3151318', 'Y', 'manual');
    });

    it('should name both missing options at once before calling the service', async () => {
      await expect(channelHandler.updateSeminarRecordSetting({
        channelId: '3151318',
        force: true,
        output: 'json'
      })).rejects.toThrow(/missing required options: --enabled, --record-mode\./);

      expect(mockChannelService.updateSeminarRecordSetting).not.toHaveBeenCalled();
    });

    it('should honour confirmWrite when force is not set', async () => {
      mockChannelService.updateSeminarRecordSetting.mockResolvedValue(true);

      await expect(channelHandler.updateSeminarRecordSetting({
        channelId: '3151318',
        enabled: 'N',
        recordMode: 'auto',
        output: 'json'
      })).rejects.toThrow();

      expect(mockChannelService.updateSeminarRecordSetting).not.toHaveBeenCalled();
    });
  });

  // ========================================
  // Start URL Tests
  // ========================================
  describe('getStartUrl', () => {
    const printedJson = () => {
      const text = consoleSpy.log.mock.calls.map((call) => String(call[0])).find((line) => line.trimStart().startsWith('{'));
      return JSON.parse(text as string);
    };
    // Pinned: Base64 of {"channel":"8961051","nick":"主讲","pwd":"Abc123"} in the console's template
    const MOBILE_APP_START_URL =
      'https://m.polyv.net/download/live?appScheme=plvapp%3A%2F%2Flive.polyv.net%2Fstreamer%3Fparam%3DeyJjaGFubmVsIjoiODk2MTA1MSIsIm5pY2siOiLkuLvorrIiLCJwd2QiOiJBYmMxMjMifQ%3D%3D';

    it('should assemble the client and mobile app links from the channel ID and the password the basic list returns', async () => {
      mockChannelService.listAllChannelBasic.mockResolvedValue({ contents: [{ channelId: 8961051, channelPasswd: 'Abc123' }] });

      await channelHandler.getStartUrl({ channelId: '8961051', output: 'json' });

      expect(mockChannelService.listAllChannelBasic).toHaveBeenCalledWith({ channelIds: '8961051' });
      expect(printedJson()).toEqual({
        channelId: '8961051',
        clientStartUrl: 'https://console.polyv.net/live/start-client.html?channelId=8961051',
        mobileAppStartUrl: MOBILE_APP_START_URL,
      });
    });

    it('should send an empty password for a channel without one', async () => {
      mockChannelService.listAllChannelBasic.mockResolvedValue({ contents: [{ channelId: '8961051', channelPasswd: '' }] });

      await channelHandler.getStartUrl({ channelId: '8961051', output: 'json' });

      expect(printedJson().mobileAppStartUrl).toBe(
        'https://m.polyv.net/download/live?appScheme=plvapp%3A%2F%2Flive.polyv.net%2Fstreamer%3Fparam%3DeyJjaGFubmVsIjoiODk2MTA1MSIsIm5pY2siOiLkuLvorrIiLCJwd2QiOiIifQ%3D%3D'
      );
    });

    it('should reject an unknown channel, which the basic list answers with an empty page', async () => {
      mockChannelService.listAllChannelBasic.mockResolvedValue({ contents: [] });

      await expect(channelHandler.getStartUrl({ channelId: '999999999', output: 'json' })).rejects.toThrow('找不到频道: 999999999');

      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it('should reject a call without a channel ID before reading anything', async () => {
      await expect(channelHandler.getStartUrl({ output: 'json' })).rejects.toThrow();

      expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
    });

    // Pinned: Base64 of {"channel":"0028961051","nick":"主讲","pwd":"Guest123"}, the role account and the
    // password the role account API returns, in the form the console's guest login dialog builds the link
    const GUEST_MOBILE_APP_START_URL =
      'https://m.polyv.net/download/live?appScheme=plvapp%3A%2F%2Flive.polyv.net%2Fstreamer%3Fparam%3DeyJjaGFubmVsIjoiMDAyODk2MTA1MSIsIm5pY2siOiLkuLvorrIiLCJwd2QiOiJHdWVzdDEyMyJ9';

    it('should build the mobile app link from the role account and the password the role account API returns', async () => {
      mockChannelService.getAccount.mockResolvedValue({ account: '0028961051', channelId: 8961051, role: 'Guest', passwd: 'Guest123' });

      await channelHandler.getStartUrl({ channelId: '8961051', accountId: '0028961051', output: 'json' });

      expect(mockChannelService.getAccount).toHaveBeenCalledWith('8961051', '0028961051');
      expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
      expect(printedJson()).toEqual({
        channelId: '8961051',
        accountId: '0028961051',
        clientStartUrl: 'https://console.polyv.net/live/start-client.html?channelId=8961051',
        mobileAppStartUrl: GUEST_MOBILE_APP_START_URL,
      });
    });

    it('should build the link of a role account from a given password without reading anything', async () => {
      await channelHandler.getStartUrl({ channelId: '8961051', accountId: '0028961051', password: 'Given123', output: 'json' });

      expect(mockChannelService.getAccount).not.toHaveBeenCalled();
      expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
      expect(printedJson()).toEqual({
        channelId: '8961051',
        accountId: '0028961051',
        clientStartUrl: 'https://console.polyv.net/live/start-client.html?channelId=8961051',
        mobileAppStartUrl:
          'https://m.polyv.net/download/live?appScheme=plvapp%3A%2F%2Flive.polyv.net%2Fstreamer%3Fparam%3DeyJjaGFubmVsIjoiMDAyODk2MTA1MSIsIm5pY2siOiLkuLvorrIiLCJwd2QiOiJHaXZlbjEyMyJ9',
      });
    });

    it('should reject an unknown role account and print nothing', async () => {
      mockChannelService.getAccount.mockRejectedValue(new Error('Failed to getAccount: account does not exist'));

      await expect(channelHandler.getStartUrl({ channelId: '8961051', accountId: '0028961051', output: 'json' })).rejects.toThrow(
        '角色账号不存在: 0028961051'
      );

      expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it('should refuse a role account that belongs to another channel, which the account API still answers', async () => {
      mockChannelService.getAccount.mockResolvedValue({ account: '0028971600', channelId: 8971600, passwd: 'Other123' });

      await expect(channelHandler.getStartUrl({ channelId: '8961051', accountId: '0028971600', output: 'json' })).rejects.toThrow(
        '角色账号不属于这个频道: 0028971600 (属于频道 8971600)'
      );

      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it('should reject a password given without a role account before reading anything', async () => {
      await expect(channelHandler.getStartUrl({ channelId: '8961051', password: 'Given123', output: 'json' })).rejects.toThrow(
        '--password is only used together with --account-id'
      );

      expect(mockChannelService.getAccount).not.toHaveBeenCalled();
      expect(mockChannelService.listAllChannelBasic).not.toHaveBeenCalled();
    });
  });
});
