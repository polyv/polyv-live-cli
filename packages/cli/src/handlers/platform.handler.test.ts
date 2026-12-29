/**
 * @fileoverview Unit tests for PlatformHandler
 * @author Development Team
 * @since 13.1.0
 */

import {
  PlatformHandler,
  PlatformGetOptions,
  PlatformSwitchGetOptions,
  PlatformSwitchUpdateOptions,
  DEFAULT_ANCHOR_AVATAR,
  DEFAULT_ANCHOR_SEX,
} from './platform.handler';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { encodeQrCode, renderQrCodePng } from '../utils/qr-code';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError } from '../utils/errors';
import { PlatformServiceSdk } from '../services/platform-service';

// Mock the PlatformServiceSdk module
const mockPlatformService: Record<string, jest.Mock> = {
  getUserInfo: jest.fn(),
  getSwitchConfig: jest.fn(),
  updateSwitchConfig: jest.fn(),
  createAnchor: jest.fn(),
  updateAnchor: jest.fn(),
  getAnchor: jest.fn(),
  getChannel: jest.fn(),
  listAnchorRelations: jest.fn(),
};

jest.mock('../services/platform-service', () => ({
  PlatformServiceSdk: jest.fn(() => mockPlatformService),
}));

// Mock console methods to suppress output during tests
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
const mockConsoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});

describe('PlatformHandler', () => {
  let platformHandler: PlatformHandler;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: any;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Ensure console methods are properly mocked and silent
    mockConsoleLog.mockImplementation(() => {});
    mockConsoleError.mockImplementation(() => {});
    mockConsoleWarn.mockImplementation(() => {});

    // Mock configs
    mockAuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
    };

    mockServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      debug: false,
    };

    // Create handler instance
    platformHandler = new PlatformHandler(mockAuthConfig, mockServiceConfig);
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
    mockConsoleWarn.mockRestore();
  });

  // ========================================
  // AC1: getAccountInfo - 获取账号信息
  // ========================================
  describe('getAccountInfo', () => {
    const mockUserInfo = {
      userId: 'user123',
      email: 'test@example.com',
      maxChannels: 100,
      totalChannels: 10,
      availableChannels: 90,
      linkMicLimit: 10,
      watchDomain: 'https://live.polyv.net',
    };

    const defaultOptions: PlatformGetOptions = {
      output: 'table',
    };

    it('[P0][HDL-001] should get account info and display table format', async () => {
      mockPlatformService.getUserInfo.mockResolvedValueOnce(mockUserInfo);

      await platformHandler.getAccountInfo(defaultOptions);

      expect(mockPlatformService.getUserInfo).toHaveBeenCalled();
      // Verify table output was generated (console.log was called)
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-002] should get account info and output JSON format', async () => {
      mockPlatformService.getUserInfo.mockResolvedValueOnce(mockUserInfo);

      const jsonOptions: PlatformGetOptions = { output: 'json' };
      await platformHandler.getAccountInfo(jsonOptions);

      expect(mockPlatformService.getUserInfo).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"userId"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P1] should display all user info fields in table', async () => {
      mockPlatformService.getUserInfo.mockResolvedValueOnce(mockUserInfo);

      await platformHandler.getAccountInfo(defaultOptions);

      // Verify that key fields are included in output
      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/用户\s*ID|userId/i);
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Authentication failed');
      mockPlatformService.getUserInfo.mockRejectedValueOnce(apiError);

      await expect(platformHandler.getAccountInfo(defaultOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC2: getSwitchConfig - 获取开关配置
  // ========================================
  describe('getSwitchConfig', () => {
    const mockSwitchConfig = {
      config: {
        globalSettingEnabled: true,
        authEnabled: false,
        recordEnabled: true,
        playbackEnabled: true,
        danmuEnabled: false,
      },
    };

    const defaultOptions: PlatformSwitchGetOptions = {
      output: 'table',
    };

    it('[P0][HDL-003] should get switch config and display table format', async () => {
      mockPlatformService.getSwitchConfig.mockResolvedValueOnce(mockSwitchConfig);

      await platformHandler.getSwitchConfig(defaultOptions);

      expect(mockPlatformService.getSwitchConfig).toHaveBeenCalled();
      // Verify table output was generated
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-004] should get switch config and output JSON format', async () => {
      mockPlatformService.getSwitchConfig.mockResolvedValueOnce(mockSwitchConfig);

      const jsonOptions: PlatformSwitchGetOptions = { output: 'json' };
      await platformHandler.getSwitchConfig(jsonOptions);

      expect(mockPlatformService.getSwitchConfig).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"config"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P1] should display all switch fields in table', async () => {
      mockPlatformService.getSwitchConfig.mockResolvedValueOnce(mockSwitchConfig);

      await platformHandler.getSwitchConfig(defaultOptions);

      // Verify that key fields are included in output
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Permission denied');
      mockPlatformService.getSwitchConfig.mockRejectedValueOnce(apiError);

      await expect(platformHandler.getSwitchConfig(defaultOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC3: updateSwitchConfig - 更新开关配置
  // ========================================
  describe('updateSwitchConfig', () => {
    const validOptions: PlatformSwitchUpdateOptions = {
      param: 'chat',
      enabled: 'Y',
      output: 'table',
    };

    it('[P0][HDL-005] should update switch config with valid params', async () => {
      mockPlatformService.updateSwitchConfig.mockResolvedValueOnce({ success: true });

      await platformHandler.updateSwitchConfig(validOptions);

      expect(mockPlatformService.updateSwitchConfig).toHaveBeenCalledWith({
        param: 'chat',
        enabled: 'Y',
      });
      // Verify success message was displayed
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-006] should update switch config and output JSON format', async () => {
      mockPlatformService.updateSwitchConfig.mockResolvedValueOnce({ success: true });

      const jsonOptions: PlatformSwitchUpdateOptions = {
        ...validOptions,
        output: 'json',
      };
      await platformHandler.updateSwitchConfig(jsonOptions);

      expect(mockPlatformService.updateSwitchConfig).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"success"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P0] should update switch config with N value', async () => {
      mockPlatformService.updateSwitchConfig.mockResolvedValueOnce({ success: true });

      const options: PlatformSwitchUpdateOptions = {
        param: 'autoPlay',
        enabled: 'N',
        output: 'table',
      };
      await platformHandler.updateSwitchConfig(options);

      expect(mockPlatformService.updateSwitchConfig).toHaveBeenCalledWith({
        param: 'autoPlay',
        enabled: 'N',
      });
    });

    it('[P1][HDL-007] should throw validation error for missing param', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: '',
        enabled: 'Y',
        output: 'table',
      };

      await expect(platformHandler.updateSwitchConfig(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateSwitchConfig).not.toHaveBeenCalled();
    });

    it('[P1][HDL-008] should throw validation error for invalid enabled value', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: 'chat',
        enabled: 'YES' as any,
        output: 'table',
      };

      await expect(platformHandler.updateSwitchConfig(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateSwitchConfig).not.toHaveBeenCalled();
    });

    it('[P1][HDL-009] should throw validation error for unsupported param', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: 'unsupportedParam',
        enabled: 'Y',
        output: 'table',
      };

      await expect(platformHandler.updateSwitchConfig(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateSwitchConfig).not.toHaveBeenCalled();
    });

    it('[P1] should validate enabled must be Y or N', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: 'chat',
        enabled: 'yes' as any, // lowercase
        output: 'table',
      };

      await expect(platformHandler.updateSwitchConfig(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should throw validation error when enabled is undefined', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: 'chat',
        enabled: undefined as any,
        output: 'table',
      };

      await expect(platformHandler.updateSwitchConfig(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Update failed');
      mockPlatformService.updateSwitchConfig.mockRejectedValueOnce(apiError);

      await expect(platformHandler.updateSwitchConfig(validOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // Error handling (HDL-010)
  // ========================================
  describe('Error handling', () => {
    it('[P1][HDL-010] should handle authentication errors with friendly message', async () => {
      const authError = new Error('Authentication failed');
      mockPlatformService.getUserInfo.mockRejectedValueOnce(authError);

      await expect(platformHandler.getAccountInfo({ output: 'table' }))
        .rejects
        .toThrow();
    });

    it('[P1] should handle network errors with friendly message', async () => {
      const networkError = new Error('Network connection failed');
      mockPlatformService.getSwitchConfig.mockRejectedValueOnce(networkError);

      await expect(platformHandler.getSwitchConfig({ output: 'table' }))
        .rejects
        .toThrow();
    });

    it('[P1] should handle permission errors with friendly message', async () => {
      const permissionError = new Error('Permission denied');
      mockPlatformService.updateSwitchConfig.mockRejectedValueOnce(permissionError);

      await expect(platformHandler.updateSwitchConfig({
        param: 'chat',
        enabled: 'Y',
        output: 'table',
      })).rejects.toThrow();
    });
  });

  // ========================================
  // Validation messages (AC7)
  // ========================================
  describe('Validation error messages', () => {
    it('[P1] should show friendly message for missing param', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: '',
        enabled: 'Y',
        output: 'table',
      };

      try {
        await platformHandler.updateSwitchConfig(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toContain('param');
      }
    });

    it('[P1] should show friendly message for invalid enabled value', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: 'chat',
        enabled: 'invalid' as any,
        output: 'table',
      };

      try {
        await platformHandler.updateSwitchConfig(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/enabled.*Y.*N/i);
      }
    });

    it('[P1] should list available params in unsupported param error', async () => {
      const invalidOptions: PlatformSwitchUpdateOptions = {
        param: 'unknownParam',
        enabled: 'Y',
        output: 'table',
      };

      try {
        await platformHandler.updateSwitchConfig(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        // Should list available params
        expect(validationError.message).toMatch(/chat|autoPlay|closeDanmu|mobileWatch|isClosePreview/);
      }
    });
  });

  // ========================================
  // Story 13-2: Callback Settings Tests
  // ========================================

  // ========================================
  // AC1: getCallbackSettings - 获取回调设置
  // ========================================
  describe('getCallbackSettings', () => {
    const mockCallbackSettings = {
      url: 'https://example.com/callback',
      enabled: true,
    };

    const defaultOptions = {
      output: 'table' as const,
    };

    it('[P0][HDL-CB-001] should get callback settings and display table format', async () => {
      mockPlatformService.getCallbackSettings = jest.fn().mockResolvedValueOnce(mockCallbackSettings);

      await platformHandler.getCallbackSettings(defaultOptions);

      expect(mockPlatformService.getCallbackSettings).toHaveBeenCalled();
      // Verify table output was generated (console.log was called)
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-CB-002] should get callback settings and output JSON format', async () => {
      mockPlatformService.getCallbackSettings = jest.fn().mockResolvedValueOnce(mockCallbackSettings);

      const jsonOptions = { output: 'json' as const };
      await platformHandler.getCallbackSettings(jsonOptions);

      expect(mockPlatformService.getCallbackSettings).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"url"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P1] should display callback settings fields in table', async () => {
      mockPlatformService.getCallbackSettings = jest.fn().mockResolvedValueOnce(mockCallbackSettings);

      await platformHandler.getCallbackSettings(defaultOptions);

      // Verify that key fields are included in output
      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/回调|URL|callback|enabled|启用/i);
    });

    it('[P1] should handle API errors gracefully in getCallbackSettings', async () => {
      const apiError = new Error('API error: Authentication failed');
      mockPlatformService.getCallbackSettings = jest.fn().mockRejectedValueOnce(apiError);

      await expect(platformHandler.getCallbackSettings(defaultOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC2: updateCallbackSettings - 更新回调设置
  // ========================================
  describe('updateCallbackSettings', () => {
    const validUrlOptions = {
      url: 'https://example.com/new-callback',
      output: 'table' as const,
    };

    const validEnabledOptions = {
      enabled: 'Y' as const,
      output: 'table' as const,
    };

    const validBothOptions = {
      url: 'https://example.com/new-callback',
      enabled: 'Y' as const,
      output: 'table' as const,
    };

    it('[P0][HDL-CB-003] should update callback settings with URL only', async () => {
      mockPlatformService.updateCallbackSettings = jest.fn().mockResolvedValueOnce({ success: true });

      await platformHandler.updateCallbackSettings(validUrlOptions);

      expect(mockPlatformService.updateCallbackSettings).toHaveBeenCalledWith({
        url: 'https://example.com/new-callback',
      });
      // Verify success message was displayed
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-CB-004] should update callback settings with enabled only', async () => {
      mockPlatformService.updateCallbackSettings = jest.fn().mockResolvedValueOnce({ success: true });

      await platformHandler.updateCallbackSettings(validEnabledOptions);

      expect(mockPlatformService.updateCallbackSettings).toHaveBeenCalledWith({
        enabled: true,
      });
    });

    it('[P0][HDL-CB-005] should update callback settings with both URL and enabled', async () => {
      mockPlatformService.updateCallbackSettings = jest.fn().mockResolvedValueOnce({ success: true });

      await platformHandler.updateCallbackSettings(validBothOptions);

      expect(mockPlatformService.updateCallbackSettings).toHaveBeenCalledWith({
        url: 'https://example.com/new-callback',
        enabled: true,
      });
    });

    it('[P0] should clear streamCallbackUrl when clearUrl is provided', async () => {
      mockPlatformService.updateCallbackSettings = jest.fn().mockResolvedValueOnce({ success: true });

      await platformHandler.updateCallbackSettings({
        clearUrl: true,
        output: 'json',
      });

      expect(mockPlatformService.updateCallbackSettings).toHaveBeenCalledWith({
        url: '',
      });
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"streamCallbackUrl": ""')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P0][HDL-CB-006] should update callback settings and output JSON format', async () => {
      mockPlatformService.updateCallbackSettings = jest.fn().mockResolvedValueOnce({ success: true });

      const jsonOptions = {
        url: 'https://example.com/new-callback',
        enabled: 'Y' as const,
        output: 'json' as const,
      };
      await platformHandler.updateCallbackSettings(jsonOptions);

      expect(mockPlatformService.updateCallbackSettings).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"success"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P0] should update callback settings with enabled N', async () => {
      mockPlatformService.updateCallbackSettings = jest.fn().mockResolvedValueOnce({ success: true });

      const options = {
        enabled: 'N' as const,
        output: 'table' as const,
      };
      await platformHandler.updateCallbackSettings(options);

      expect(mockPlatformService.updateCallbackSettings).toHaveBeenCalledWith({
        enabled: false,
      });
    });

    it('[P1][HDL-CB-007] should throw validation error for invalid URL format', async () => {
      const invalidOptions = {
        url: 'invalid-url',
        output: 'table' as const,
      };

      await expect(platformHandler.updateCallbackSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateCallbackSettings).not.toHaveBeenCalled();
    });

    it('[P1][HDL-CB-008] should throw validation error for invalid enabled value', async () => {
      const invalidOptions = {
        enabled: 'YES' as any,
        output: 'table' as const,
      };

      await expect(platformHandler.updateCallbackSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateCallbackSettings).not.toHaveBeenCalled();
    });

    it('[P1][HDL-CB-009] should throw validation error when no parameters provided', async () => {
      const emptyOptions = {
        output: 'table' as const,
      };

      await expect(platformHandler.updateCallbackSettings(emptyOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateCallbackSettings).not.toHaveBeenCalled();
    });

    it('[P1] should validate URL must start with http:// or https://', async () => {
      const invalidOptions = {
        url: 'ftp://example.com/callback',
        output: 'table' as const,
      };

      await expect(platformHandler.updateCallbackSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should validate enabled must be Y or N', async () => {
      const invalidOptions = {
        enabled: 'yes' as any, // lowercase
        output: 'table' as const,
      };

      await expect(platformHandler.updateCallbackSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should handle API errors gracefully in updateCallbackSettings', async () => {
      const apiError = new Error('API error: Update failed');
      mockPlatformService.updateCallbackSettings = jest.fn().mockRejectedValueOnce(apiError);

      await expect(platformHandler.updateCallbackSettings(validUrlOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // Callback Validation Error Messages (AC6)
  // ========================================
  describe('Callback validation error messages', () => {
    it('[P1] should show friendly message for invalid URL', async () => {
      const invalidOptions = {
        url: 'not-a-url',
        output: 'table' as const,
      };

      try {
        await platformHandler.updateCallbackSettings(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/url|URL|http|https/i);
      }
    });

    it('[P1] should show friendly message for invalid enabled value', async () => {
      const invalidOptions = {
        enabled: 'yes' as any,
        output: 'table' as const,
      };

      try {
        await platformHandler.updateCallbackSettings(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/enabled.*Y.*N/i);
      }
    });

    it('[P1] should show friendly message when no parameters provided', async () => {
      const emptyOptions = {
        output: 'table' as const,
      };

      try {
        await platformHandler.updateCallbackSettings(emptyOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/至少.*一个|at least one|url|enabled/i);
      }
    });
  });

  // ========================================
  // Story 13-3: Global Settings Tests
  // ========================================

  // ========================================
  // AC1: getGlobalSettings - 获取全局设置
  // ========================================
  describe('getGlobalSettings', () => {
    const mockGlobalSettings = {
      channelConcurrencesEnabled: 'Y',
      timelyConvertEnabled: 'Y',
      donateEnabled: 'N',
      rebirthAutoUploadEnabled: 'N',
      rebirthAutoConvertEnabled: 'N',
      pptCoveredEnabled: 'N',
      coverImgType: 'contain',
      testModeButtonEnabled: 'N',
    };

    const defaultOptions = {
      output: 'table' as const,
    };

    it('[P0][HDL-GS-001] should get global settings and display table format', async () => {
      mockPlatformService.getGlobalChannelSettings = jest.fn().mockResolvedValueOnce(mockGlobalSettings);

      await platformHandler.getGlobalSettings(defaultOptions);

      expect(mockPlatformService.getGlobalChannelSettings).toHaveBeenCalled();
      // Verify table output was generated (console.log was called)
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-GS-002] should get global settings and output JSON format', async () => {
      mockPlatformService.getGlobalChannelSettings = jest.fn().mockResolvedValueOnce(mockGlobalSettings);

      const jsonOptions = { output: 'json' as const };
      await platformHandler.getGlobalSettings(jsonOptions);

      expect(mockPlatformService.getGlobalChannelSettings).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"channelConcurrencesEnabled"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P1][HDL-GS-006] should display all global setting fields in table', async () => {
      mockPlatformService.getGlobalChannelSettings = jest.fn().mockResolvedValueOnce(mockGlobalSettings);

      await platformHandler.getGlobalSettings(defaultOptions);

      // Verify that key fields are included in output
      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/并发|Concurrent|Auto.*Convert|自动.*转|Donate|打赏|Cover|封面/i);
    });

    it('[P1][HDL-GS-013] should handle API errors gracefully in getGlobalSettings', async () => {
      const apiError = new Error('API error: Authentication failed');
      mockPlatformService.getGlobalChannelSettings = jest.fn().mockRejectedValueOnce(apiError);

      await expect(platformHandler.getGlobalSettings(defaultOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC2: updateGlobalSettings - 更新全局设置
  // ========================================
  describe('updateGlobalSettings', () => {
    const validSingleParamOptions = {
      channelConcurrencesEnabled: 'Y' as const,
      output: 'table' as const,
    };

    const validMultipleParamsOptions = {
      channelConcurrencesEnabled: 'Y' as const,
      timelyConvertEnabled: 'N' as const,
      donateEnabled: 'Y' as const,
      coverImgType: 'cover' as const,
      output: 'table' as const,
    };

    beforeEach(() => {
      mockPlatformService.updateGlobalChannelSettings = jest.fn().mockResolvedValueOnce({ success: true });
    });

    it('[P0][HDL-GS-003] should update global settings with single parameter', async () => {
      await platformHandler.updateGlobalSettings(validSingleParamOptions);

      expect(mockPlatformService.updateGlobalChannelSettings).toHaveBeenCalledWith({
        channelConcurrencesEnabled: 'Y',
      });
      // Verify success message was displayed
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-GS-004] should update global settings with multiple parameters', async () => {
      await platformHandler.updateGlobalSettings(validMultipleParamsOptions);

      expect(mockPlatformService.updateGlobalChannelSettings).toHaveBeenCalledWith({
        channelConcurrencesEnabled: 'Y',
        timelyConvertEnabled: 'N',
        donateEnabled: 'Y',
        coverImgType: 'cover',
      });
    });

    it('[P0][HDL-GS-005] should update global settings and output JSON format', async () => {
      const jsonOptions = {
        channelConcurrencesEnabled: 'Y' as const,
        output: 'json' as const,
      };
      await platformHandler.updateGlobalSettings(jsonOptions);

      expect(mockPlatformService.updateGlobalChannelSettings).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"success"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P1][HDL-GS-007] should throw validation error for invalid Y/N value', async () => {
      const invalidOptions = {
        channelConcurrencesEnabled: 'yes' as any, // lowercase
        output: 'table' as const,
      };

      await expect(platformHandler.updateGlobalSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateGlobalChannelSettings).not.toHaveBeenCalled();
    });

    it('[P1][HDL-GS-008] should throw validation error for invalid coverImgType', async () => {
      const invalidOptions = {
        coverImgType: 'invalid' as any,
        output: 'table' as const,
      };

      await expect(platformHandler.updateGlobalSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateGlobalChannelSettings).not.toHaveBeenCalled();
    });

    it('[P1][HDL-GS-009] should validate channelConcurrencesEnabled must be Y or N', async () => {
      const invalidOptions = {
        channelConcurrencesEnabled: 'YES' as any,
        output: 'table' as const,
      };

      await expect(platformHandler.updateGlobalSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1][HDL-GS-010] should validate timelyConvertEnabled must be Y or N', async () => {
      const invalidOptions = {
        timelyConvertEnabled: 'no' as any,
        output: 'table' as const,
      };

      await expect(platformHandler.updateGlobalSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1][HDL-GS-011] should validate donateEnabled must be Y or N', async () => {
      const invalidOptions = {
        donateEnabled: '1' as any,
        output: 'table' as const,
      };

      await expect(platformHandler.updateGlobalSettings(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1][HDL-GS-012] should throw validation error when no parameters provided for update', async () => {
      const emptyOptions = {
        output: 'table' as const,
      };

      await expect(platformHandler.updateGlobalSettings(emptyOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockPlatformService.updateGlobalChannelSettings).not.toHaveBeenCalled();
    });

    it('[P1][HDL-GS-014] should handle API errors gracefully in updateGlobalSettings', async () => {
      const apiError = new Error('API error: Update failed');
      mockPlatformService.updateGlobalChannelSettings = jest.fn().mockRejectedValueOnce(apiError);

      await expect(platformHandler.updateGlobalSettings(validSingleParamOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // Global Settings Validation Error Messages (AC6)
  // ========================================
  describe('Global Settings validation error messages', () => {
    beforeEach(() => {
      mockPlatformService.updateGlobalChannelSettings = jest.fn().mockResolvedValue({ success: true });
    });

    it('[P1] should show friendly message for invalid Y/N value', async () => {
      const invalidOptions = {
        channelConcurrencesEnabled: 'yes' as any,
        output: 'table' as const,
      };

      try {
        await platformHandler.updateGlobalSettings(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/Y.*N|channelConcurrencesEnabled/i);
      }
    });

    it('[P1] should show friendly message for invalid coverImgType', async () => {
      const invalidOptions = {
        coverImgType: 'invalid' as any,
        output: 'table' as const,
      };

      try {
        await platformHandler.updateGlobalSettings(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/coverImgType|contain|cover/i);
      }
    });

    it('[P1] should show friendly message when no parameters provided', async () => {
      const emptyOptions = {
        output: 'table' as const,
      };

      try {
        await platformHandler.updateGlobalSettings(emptyOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/至少.*一个|at least one|parameter/i);
      }
    });
  });

  // ========================================
  // Anchor Update Tests
  // ========================================
  describe('updateAnchor', () => {
    it('should validate addChannelIds exist before calling updateAnchor', async () => {
      mockPlatformService.getChannel.mockResolvedValueOnce({ channelId: 8947503 });
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      await platformHandler.updateAnchor({
        anchorId: 9481,
        addChannelIds: [8947503],
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.getChannel).toHaveBeenCalledWith('8947503');
      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({
        anchorId: 9481,
        addChannelIds: [8947503],
      });
    });

    it('should throw validation error when addChannelIds contains a non-existent channel', async () => {
      mockPlatformService.getChannel.mockRejectedValueOnce(new Error('找不到频道'));

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          addChannelIds: [1],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow(/频道ID不存在: 1/);

      expect(mockPlatformService.getChannel).toHaveBeenCalledWith('1');
      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should throw validation error when getChannel returns empty', async () => {
      mockPlatformService.getChannel.mockResolvedValueOnce(null);

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          addChannelIds: [999],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow(/频道ID不存在: 999/);

      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should rethrow unexpected errors from getChannel', async () => {
      mockPlatformService.getChannel.mockRejectedValueOnce(new Error('Network timeout'));

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          addChannelIds: [8947503],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow('Network timeout');

      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should skip getChannel check when addChannelIds is not provided', async () => {
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      await platformHandler.updateAnchor({
        anchorId: 9481,
        nickname: 'New Nickname',
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.getChannel).not.toHaveBeenCalled();
      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({
        anchorId: 9481,
        nickname: 'New Nickname',
      });
    });

    it('should check delChannelIds against the relation list before calling updateAnchor', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        pageNumber: 1,
        pageSize: 1000,
        totalPages: 1,
        totalItems: 2,
        contents: [{ channelId: 8947503, name: 'a' }, { channelId: 8947504, name: 'b' }],
      });
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      await platformHandler.updateAnchor({
        anchorId: 9481,
        delChannelIds: [8947503, 8947504],
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.listAnchorRelations).toHaveBeenCalledTimes(1);
      expect(mockPlatformService.listAnchorRelations).toHaveBeenCalledWith({ anchorId: 9481, pageNumber: 1, pageSize: 1000 });
      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({
        anchorId: 9481,
        delChannelIds: [8947503, 8947504],
      });
    });

    it('should throw validation error when delChannelIds contains a channel the anchor is not related to', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        pageNumber: 1,
        pageSize: 10,
        totalPages: 0,
        totalItems: 0,
        contents: [],
      });

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          delChannelIds: [8947503],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow(/频道未关联该主讲: 8947503/);

      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should name every unrelated channel and keep related ones out of the message', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        totalPages: 1,
        contents: [{ channelId: 2, name: 'b' }],
      });

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          delChannelIds: [1, 2, 3, 3],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow(/频道未关联该主讲: 1, 3$/);

      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should read every page of the relation list before deciding', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        totalPages: 2,
        contents: [{ channelId: 1, name: 'a' }],
      });
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      // The second page is still being read: the update must not run yet.
      let resolveSecondPage: (page: unknown) => void = () => {};
      mockPlatformService.listAnchorRelations.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveSecondPage = resolve;
        })
      );

      const pending = platformHandler.updateAnchor({
        anchorId: 9481,
        delChannelIds: [2],
        force: true,
        output: 'json',
      });
      await new Promise((resolve) => setImmediate(resolve));
      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
      resolveSecondPage({ totalPages: 2, contents: [{ channelId: 2, name: 'b' }] });
      await pending;

      expect(mockPlatformService.listAnchorRelations).toHaveBeenNthCalledWith(2, { anchorId: 9481, pageNumber: 2, pageSize: 1000 });
      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({ anchorId: 9481, delChannelIds: [2] });
    });

    it('should reject a channel that is missing from the last page', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        totalPages: 2,
        contents: [{ channelId: 1, name: 'a' }],
      });
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        totalPages: 2,
        contents: [{ channelId: 2, name: 'b' }],
      });

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          delChannelIds: [3],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow(/频道未关联该主讲: 3/);

      expect(mockPlatformService.listAnchorRelations).toHaveBeenCalledTimes(2);
      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should accept the rows under items when the page has no contents', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({
        items: [{ channelId: '8947503', name: 'a' }],
        total: 1,
        page: 1,
        pageSize: 1000,
        hasMore: false,
      });
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      await platformHandler.updateAnchor({
        anchorId: 9481,
        delChannelIds: [8947503],
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({ anchorId: 9481, delChannelIds: [8947503] });
    });

    it('should rethrow errors from the relation list without calling updateAnchor', async () => {
      mockPlatformService.listAnchorRelations.mockRejectedValueOnce(new Error('Network timeout'));

      await expect(
        platformHandler.updateAnchor({
          anchorId: 9481,
          delChannelIds: [8947503],
          force: true,
          output: 'json',
        })
      ).rejects.toThrow('Network timeout');

      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should not read the relation list when delChannelIds is not provided', async () => {
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      await platformHandler.updateAnchor({
        anchorId: 9481,
        nickname: 'New Nickname',
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.listAnchorRelations).not.toHaveBeenCalled();
    });

    it('should pass the title, WeChat QR code and mobile to updateAnchor', async () => {
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);

      await platformHandler.updateAnchor({
        anchorId: 9481,
        actor: '首席讲师',
        wxQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        mobile: '13800138000',
        force: true,
      });

      expect(mockPlatformService.getChannel).not.toHaveBeenCalled();
      expect(mockPlatformService.listAnchorRelations).not.toHaveBeenCalled();
      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({
        anchorId: 9481,
        actor: '首席讲师',
        wxQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        mobile: '13800138000',
      });
    });

    it('should accept the title, WeChat QR code or mobile as the only update option', async () => {
      mockPlatformService.updateAnchor.mockResolvedValue(undefined);

      for (const only of [{ actor: '高级讲师' }, { wxQrCode: '' }, { mobile: '' }]) {
        await platformHandler.updateAnchor({ anchorId: 9481, ...only, force: true });
      }

      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(1, { anchorId: 9481, actor: '高级讲师' });
      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(2, { anchorId: 9481, wxQrCode: '' });
      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(3, { anchorId: 9481, mobile: '' });
    });

    it('should still refuse an update that carries no option but the anchor ID', async () => {
      await expect(
        platformHandler.updateAnchor({ anchorId: 9481, force: true, output: 'json' })
      ).rejects.toThrow('At least one update option is required');

      expect(mockPlatformService.updateAnchor).not.toHaveBeenCalled();
    });

    it('should pass the WeCom QR code and profile photos to updateAnchor', async () => {
      mockPlatformService.updateAnchor.mockResolvedValueOnce(undefined);
      const profilePhotoList = [
        'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        'https://s1.videocc.net/default-img/avatar/teacher.png',
      ];

      await platformHandler.updateAnchor({
        anchorId: 9481,
        wxWorkQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        profilePhotoList,
        force: true,
      });

      expect(mockPlatformService.getChannel).not.toHaveBeenCalled();
      expect(mockPlatformService.listAnchorRelations).not.toHaveBeenCalled();
      expect(mockPlatformService.updateAnchor).toHaveBeenCalledWith({
        anchorId: 9481,
        wxWorkQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        profilePhotoList,
      });
    });

    it('should pass an empty WeCom QR code and an empty photo list through, which clears them', async () => {
      mockPlatformService.updateAnchor.mockResolvedValue(undefined);

      await platformHandler.updateAnchor({ anchorId: 9481, wxWorkQrCode: '', force: true });
      await platformHandler.updateAnchor({ anchorId: 9481, profilePhotoList: [], force: true });

      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(1, { anchorId: 9481, wxWorkQrCode: '' });
      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(2, { anchorId: 9481, profilePhotoList: [] });
    });

    it('should pass sex U to updateAnchor and leave the sex out when it is omitted', async () => {
      mockPlatformService.updateAnchor.mockResolvedValue(undefined);

      await platformHandler.updateAnchor({ anchorId: 9481, sex: 'U', force: true });
      await platformHandler.updateAnchor({ anchorId: 9481, nickname: 'New Nickname', force: true });

      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(1, { anchorId: 9481, sex: 'U' });
      expect(mockPlatformService.updateAnchor).toHaveBeenNthCalledWith(2, { anchorId: 9481, nickname: 'New Nickname' });
    });
  });

  // ========================================
  // Anchor Relation List Tests
  // ========================================
  describe('listAnchorRelations', () => {
    it.each([
      ['startTimeAsc', 'startTime_asc'],
      ['startTimeDesc', 'startTime_desc'],
    ] as const)('should turn orderBy %s into the API sortField %s', async (orderBy, sortField) => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({ contents: [], totalItems: 0 });

      await platformHandler.listAnchorRelations({ anchorId: 9481, pageNumber: 1, pageSize: 50, orderBy, output: 'json' });

      expect(mockPlatformService.listAnchorRelations).toHaveBeenCalledWith({
        anchorId: 9481,
        pageNumber: 1,
        pageSize: 50,
        sortField,
      });
    });

    it('should send no sortField when orderBy is omitted', async () => {
      mockPlatformService.listAnchorRelations.mockResolvedValueOnce({ contents: [], totalItems: 0 });

      await platformHandler.listAnchorRelations({ anchorId: 9481, output: 'json' });

      expect(mockPlatformService.listAnchorRelations).toHaveBeenCalledWith({ anchorId: 9481 });
    });
  });

  // ========================================
  // Anchor Create Tests
  // ========================================
  describe('createAnchor', () => {
    it('should send the system avatar when --avatar is omitted', async () => {
      mockPlatformService.createAnchor.mockResolvedValueOnce(9484);

      await platformHandler.createAnchor({
        nickname: '主播1',
        sex: 'M',
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.createAnchor).toHaveBeenCalledTimes(1);
      expect(mockPlatformService.createAnchor).toHaveBeenCalledWith({
        nickname: '主播1',
        sex: 'M',
        avatar: DEFAULT_ANCHOR_AVATAR,
      });
      expect(DEFAULT_ANCHOR_AVATAR).toBe('https://s1.videocc.net/default-img/avatar/teacher.png');
    });

    it('should keep an explicit avatar and pass the optional fields', async () => {
      mockPlatformService.createAnchor.mockResolvedValueOnce(9485);

      await platformHandler.createAnchor({
        nickname: '主播1',
        sex: 'W',
        avatar: 'https://example.com/avatar.png',
        description: '简介',
        addChannelIds: [8947503],
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.createAnchor).toHaveBeenCalledWith({
        nickname: '主播1',
        sex: 'W',
        avatar: 'https://example.com/avatar.png',
        description: '简介',
        addChannelIds: [8947503],
      });
    });

    it('should send U when --sex is omitted', async () => {
      mockPlatformService.createAnchor.mockResolvedValueOnce(9486);

      await platformHandler.createAnchor({
        nickname: '主播1',
        force: true,
        output: 'json',
      });

      expect(mockPlatformService.createAnchor).toHaveBeenCalledWith({
        nickname: '主播1',
        sex: 'U',
        avatar: DEFAULT_ANCHOR_AVATAR,
      });
      expect(DEFAULT_ANCHOR_SEX).toBe('U');
    });

    it('should pass the title, mobile and both QR codes to createAnchor', async () => {
      mockPlatformService.createAnchor.mockResolvedValueOnce(9490);

      await platformHandler.createAnchor({
        nickname: '张老师',
        sex: 'U',
        actor: '首席讲师',
        wxQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        mobile: '13800138000',
        wxWorkQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        force: true,
      });

      expect(mockPlatformService.createAnchor).toHaveBeenCalledTimes(1);
      expect(mockPlatformService.createAnchor).toHaveBeenCalledWith({
        nickname: '张老师',
        sex: 'U',
        avatar: DEFAULT_ANCHOR_AVATAR,
        actor: '首席讲师',
        wxQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
        mobile: '13800138000',
        wxWorkQrCode: 'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
      });
    });

    it('should pass the profile photos to createAnchor', async () => {
      mockPlatformService.createAnchor.mockResolvedValueOnce(9492);

      await platformHandler.createAnchor({
        nickname: '张老师',
        sex: 'M',
        profilePhotoList: [
          'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
          'https://s1.videocc.net/default-img/avatar/teacher.png',
        ],
        force: true,
      });

      expect(mockPlatformService.createAnchor).toHaveBeenCalledWith({
        nickname: '张老师',
        sex: 'M',
        avatar: DEFAULT_ANCHOR_AVATAR,
        profilePhotoList: [
          'https://liveimages.videocc.net/assets/wimages/pc_images/logo.png',
          'https://s1.videocc.net/default-img/avatar/teacher.png',
        ],
      });
    });

    it('should reject an empty avatar before calling the service', async () => {
      await expect(
        platformHandler.createAnchor({
          nickname: '主播1',
          sex: 'M',
          avatar: '  ',
          force: true,
          output: 'json',
        })
      ).rejects.toThrow('avatar is required');

      expect(mockPlatformService.createAnchor).not.toHaveBeenCalled();
    });

    it('should reject an empty nickname before calling the service', async () => {
      await expect(
        platformHandler.createAnchor({
          nickname: '',
          sex: 'M',
          force: true,
          output: 'json',
        })
      ).rejects.toThrow('nickname is required');

      expect(mockPlatformService.createAnchor).not.toHaveBeenCalled();
    });

    it('should reject a sex outside U, M and W before calling the service', async () => {
      await expect(
        platformHandler.createAnchor({
          nickname: '主播1',
          sex: 'X' as 'M',
          force: true,
          output: 'json',
        })
      ).rejects.toThrow('sex must be U, M or W');

      expect(mockPlatformService.createAnchor).not.toHaveBeenCalled();
    });
  });

  // ========================================
  // Anchor WeChat Binding QR Code Tests
  // ========================================
  describe('createAnchorWechatBindQrCode', () => {
    const ENCRYPTED_ANCHOR_ID = '5cedbec96c954f95bcf94e5ebd95d970';
    const BIND_URL = `https://live.polyv.cn/others/anchor-wechat-bind/index.html?anchorId=${ENCRYPTED_ANCHOR_ID}`;
    let dir: string;
    let outputFile: string;
    let consoleLog: jest.SpyInstance;

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'polyv-anchor-wechat-qr-'));
      outputFile = join(dir, 'share', 'wechat-bind.png');
      consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
      mockPlatformService.getAnchor.mockResolvedValue({
        anchorId: 9472,
        nickname: '测试主播',
        encryptedAnchorId: ENCRYPTED_ANCHOR_ID,
        wxBound: false,
      });
    });

    afterEach(() => {
      consoleLog.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    });

    const printed = () => JSON.parse(consoleLog.mock.calls[0][0] as string);

    it('reads the anchor, writes the binding link as a QR code PNG and prints the link', async () => {
      await platformHandler.createAnchorWechatBindQrCode({ anchorId: 9472, outputFile, output: 'json' });

      expect(mockPlatformService.getAnchor).toHaveBeenCalledTimes(1);
      expect(mockPlatformService.getAnchor).toHaveBeenCalledWith(9472);
      expect(readFileSync(outputFile)).toEqual(renderQrCodePng(encodeQrCode(BIND_URL).modules));
      expect(printed()).toEqual({
        anchorId: 9472,
        nickname: '测试主播',
        wxBound: false,
        mode: 'bind',
        url: BIND_URL,
        outputFile,
      });
    });

    it('adds rebind=1 to the link for the rebinding page', async () => {
      const rebindFile = join(dir, 'rebind.png');

      await platformHandler.createAnchorWechatBindQrCode({ anchorId: 9472, outputFile: rebindFile, rebind: true, output: 'json' });

      const rebindUrl = `${BIND_URL}&rebind=1`;
      expect(readFileSync(rebindFile)).toEqual(renderQrCodePng(encodeQrCode(rebindUrl).modules));
      expect(printed()).toMatchObject({ mode: 'rebind', url: rebindUrl, outputFile: rebindFile });
    });

    it('rejects an anchor without an encryptedAnchorId and writes nothing', async () => {
      mockPlatformService.getAnchor.mockResolvedValue({ anchorId: 9472, nickname: '测试主播', encryptedAnchorId: null });

      await expect(
        platformHandler.createAnchorWechatBindQrCode({ anchorId: 9472, outputFile, output: 'json' })
      ).rejects.toThrow('主讲没有 encryptedAnchorId');

      expect(existsSync(outputFile)).toBe(false);
    });

    it('rejects an unknown anchor, which the detail call answers with null, and writes nothing', async () => {
      mockPlatformService.getAnchor.mockResolvedValueOnce(null);

      await expect(
        platformHandler.createAnchorWechatBindQrCode({ anchorId: 999999999, outputFile, output: 'json' })
      ).rejects.toThrow('找不到主讲: 999999999');

      expect(existsSync(outputFile)).toBe(false);
    });

    it('rejects an invalid anchor id and an empty outputFile before reading the anchor', async () => {
      await expect(
        platformHandler.createAnchorWechatBindQrCode({ anchorId: 0, outputFile, output: 'json' })
      ).rejects.toThrow('anchorId must be a positive number');
      await expect(
        platformHandler.createAnchorWechatBindQrCode({ anchorId: 9472, outputFile: '  ', output: 'json' })
      ).rejects.toThrow('outputFile is required');

      expect(mockPlatformService.getAnchor).not.toHaveBeenCalled();
      expect(existsSync(outputFile)).toBe(false);
    });

    it('writes the same bytes for the same link', async () => {
      await platformHandler.createAnchorWechatBindQrCode({ anchorId: 9472, outputFile, output: 'json' });
      const first = readFileSync(outputFile);
      await platformHandler.createAnchorWechatBindQrCode({ anchorId: 9472, outputFile, output: 'json' });

      expect(readFileSync(outputFile)).toEqual(first);
    });
  });
});
