/**
 * @fileoverview Unit tests for CardPushHandler
 * @author Development Team
 * @since 14.2.0
 */

import { CardPushHandler, CardPushListOptions, CardPushCreateOptions, CardPushUpdateOptions, CardPushPushOptions, CardPushCancelOptions, CardPushDeleteOptions } from './card-push.handler';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError } from '../utils/errors';
import { CardPushServiceSdk } from '../services/card-push-service';

// Mock the CardPushServiceSdk module
const mockCardPushService = {
  listCardPushes: jest.fn(),
  createCardPush: jest.fn(),
  updateCardPush: jest.fn(),
  pushCard: jest.fn(),
  cancelPush: jest.fn(),
  deleteCardPush: jest.fn(),
  updateShare: jest.fn(),
};

jest.mock('../services/card-push-service', () => ({
  CardPushServiceSdk: jest.fn(() => mockCardPushService),
}));

// Mock console methods to suppress output during tests
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
const mockConsoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});

describe('CardPushHandler', () => {
  let cardPushHandler: CardPushHandler;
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
    cardPushHandler = new CardPushHandler(mockAuthConfig, mockServiceConfig);
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
    mockConsoleWarn.mockRestore();
  });

  // ========================================
  // AC1: listCardPushes - List card push configs
  // ========================================
  describe('listCardPushes', () => {
    const mockCardPushes = [
      {
        id: 123,
        channelId: 3151318,
        title: 'Test Card 1',
        cardType: 'common',
        imageType: 'giftbox',
        duration: 10,
        link: 'https://example.com',
        pushStatus: 'N',
        enterEnabled: 'Y',
        showCondition: 'PUSH',
        linkEnabled: 'Y',
        createdTime: 1616384611000,
      },
      {
        id: 456,
        channelId: 3151318,
        title: 'Test Card 2',
        cardType: 'qrCode',
        imageType: 'redpack',
        duration: 20,
        link: 'https://example.org',
        pushStatus: 'Y',
        enterEnabled: 'Y',
        showCondition: 'WATCH',
        linkEnabled: 'N',
        createdTime: 1616384156000,
      },
    ];

    const defaultOptions: CardPushListOptions = {
      channelId: '3151318',
      output: 'table',
    };

    it('[P0][HDL-001] should create CardPushServiceSdk with correct configuration', () => {
      expect(CardPushServiceSdk).toHaveBeenCalledWith(mockAuthConfig, mockServiceConfig);
    });

    it('[P0][HDL-002] should list card push configs with channelId', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      expect(mockCardPushService.listCardPushes).toHaveBeenCalledWith('3151318');
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-003] should output card pushes in JSON format', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      const jsonOptions: CardPushListOptions = { channelId: '3151318', output: 'json' };
      await cardPushHandler.listCardPushes(jsonOptions);

      expect(mockCardPushService.listCardPushes).toHaveBeenCalled();
      // Verify JSON output was generated
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"id"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P0][HDL-004] should output card pushes in table format', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      expect(mockCardPushService.listCardPushes).toHaveBeenCalled();
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-005] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Authentication failed');
      mockCardPushService.listCardPushes.mockRejectedValueOnce(apiError);

      await expect(cardPushHandler.listCardPushes(defaultOptions)).rejects.toThrow();
    });

    it('[P0][HDL-006] should display empty state when no card pushes exist', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce([]);

      await cardPushHandler.listCardPushes(defaultOptions);

      expect(mockCardPushService.listCardPushes).toHaveBeenCalledWith('3151318');
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P1] should validate channelId is required', async () => {
      const invalidOptions: CardPushListOptions = {
        channelId: '',
        output: 'table',
      };

      await expect(cardPushHandler.listCardPushes(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should validate output format must be table or json', async () => {
      const invalidOptions: CardPushListOptions = {
        channelId: '3151318',
        output: 'xml' as any,
      };

      await expect(cardPushHandler.listCardPushes(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should default to table output', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      const optionsWithoutOutput: CardPushListOptions = {
        channelId: '3151318',
        output: 'table',
      };

      await cardPushHandler.listCardPushes(optionsWithoutOutput);

      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P1] should display required fields in table output', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/卡片|id|title|pushStatus|showCondition|createdTime/i);
    });

    // Twelve cards as the API returns them, by ascending id, four pairs of them
    // created in the same second. The console lists the newest first and keeps the
    // lower id first within one second.
    const twelveCards = [0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 7, 7].map((secondsAgo, index) => ({
      ...mockCardPushes[0],
      id: 86140 + index,
      title: `翻页卡-${String(index + 1).padStart(2, '0')}`,
      createdTime: 1796529842000 + secondsAgo * 1000,
    }));
    const consoleOrder = [11, 12, 10, 8, 9, 7, 5, 6, 3, 4, 2, 1].map((number) => 86139 + number);
    const jsonOutput = (): any => {
      const printed = mockConsoleLog.mock.calls
        .map((args: any[]) => args[0])
        .filter((text: unknown) => typeof text === 'string' && /^[\[{]/.test(text.trim()));
      return JSON.parse(printed[printed.length - 1]);
    };

    it('should list the cards newest first, the cards of one second by id', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', output: 'json' });

      expect(jsonOutput().map((card: any) => card.id)).toEqual(consoleOrder);
    });

    it('should cut one page out of the cards and report its place in the list', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', page: 2, pageSize: 10, output: 'json' });

      expect(jsonOutput()).toEqual({
        pageNumber: 2,
        pageSize: 10,
        totalPages: 2,
        totalItems: 12,
        contents: [expect.objectContaining({ id: 86141 }), expect.objectContaining({ id: 86140 })],
      });
    });

    it('should read the first page with a larger page size', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', page: 1, pageSize: 20, output: 'json' });

      expect(jsonOutput()).toMatchObject({ pageNumber: 1, pageSize: 20, totalPages: 1, totalItems: 12 });
      expect(jsonOutput().contents.map((card: any) => card.id)).toEqual(consoleOrder);
    });

    it('should answer an empty page past the last one with the totals', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', page: 3, pageSize: 10, output: 'json' });

      expect(jsonOutput()).toEqual({ pageNumber: 3, pageSize: 10, totalPages: 2, totalItems: 12, contents: [] });
    });

    it('should default to the first page and to 10 cards per page', async () => {
      mockCardPushService.listCardPushes.mockResolvedValue(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', pageSize: 5, output: 'json' });
      expect(jsonOutput()).toMatchObject({ pageNumber: 1, pageSize: 5, totalPages: 3, totalItems: 12 });

      await cardPushHandler.listCardPushes({ channelId: '3151318', page: 2, output: 'json' });
      expect(jsonOutput()).toMatchObject({ pageNumber: 2, pageSize: 10, totalPages: 2, totalItems: 12 });
    });

    it('should print the page and the total with the table', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', page: 2, pageSize: 10, output: 'table' });

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toContain('Page 2/2 | Total: 12 cards');
      expect(logOutput).toContain('翻页卡-02');
      expect(logOutput).not.toContain('翻页卡-03');
    });

    it('should print an empty page past the last one with the table', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', page: 3, output: 'table' });

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toContain('No card-pushes on this page');
      expect(logOutput).toContain('Page 3/2 | Total: 12 cards');
    });

    it('should refuse a page or page size out of rule before calling the service', async () => {
      const outOfRule = [
        { page: 0 },
        { page: 1.5 },
        { page: Number.NaN },
        { pageSize: 0 },
        { pageSize: 1001 },
        { pageSize: 7.5 },
      ];

      for (const bad of outOfRule) {
        await expect(cardPushHandler.listCardPushes({ channelId: '3151318', ...bad }))
          .rejects
          .toThrow(PolyVValidationError);
      }

      expect(mockCardPushService.listCardPushes).not.toHaveBeenCalled();
    });

    it('should not ask for a page when neither option is given', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(twelveCards);

      await cardPushHandler.listCardPushes({ channelId: '3151318', output: 'json' });

      expect(Array.isArray(jsonOutput())).toBe(true);
      expect(jsonOutput()).toHaveLength(12);
    });
  });

  // ========================================
  // AC2: createCardPush - Create card push config
  // ========================================
  describe('createCardPush', () => {
    const mockCreatedCardPush = {
      id: 123,
      title: 'New Card',
    };

    const validOptions: CardPushCreateOptions = {
      channelId: '3151318',
      imageType: 'giftbox',
      title: 'New Card',
      link: 'https://example.com',
      duration: 10,
      showCondition: 'PUSH',
      output: 'table',
    };

    it('[P0][HDL-007] should create card push with required params', async () => {
      mockCardPushService.createCardPush.mockResolvedValueOnce(mockCreatedCardPush);

      await cardPushHandler.createCardPush(validOptions);

      expect(mockCardPushService.createCardPush).toHaveBeenCalledWith({
        channelId: '3151318',
        imageType: 'giftbox',
        title: 'New Card',
        link: 'https://example.com',
        duration: 10,
        showCondition: 'PUSH',
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-008] should validate imageType enum values', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        imageType: 'invalid' as any,
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P0][HDL-009] should validate title max 16 chars', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        title: 'This title is way too long and exceeds 16 chars',
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P0][HDL-010] should validate link format (http/https)', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        link: 'invalid-url',
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P0][HDL-011] should validate duration enum values (0,5,10,20,30)', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        duration: 15 as any,
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P0][HDL-012] should validate showCondition enum (PUSH/WATCH)', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        showCondition: 'INVALID' as any,
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P0][HDL-013] should validate channelId is required', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        channelId: '',
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockCardPushService.createCardPush).not.toHaveBeenCalled();
    });

    it('[P0][HDL-014] should validate title is required', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        title: '',
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should include optional params when provided', async () => {
      mockCardPushService.createCardPush.mockResolvedValueOnce(mockCreatedCardPush);

      const optionsWithOptional: CardPushCreateOptions = {
        ...validOptions,
        showCondition: 'WATCH',
        cardType: 'qrCode',
        conditionValue: 30,
        conditionUnit: 'SECONDS',
        countdownMsg: 'Coming',
        enterEnabled: 'N',
        linkEnabled: 'Y',
        redirectType: 'tab',
      };

      await cardPushHandler.createCardPush(optionsWithOptional);

      expect(mockCardPushService.createCardPush).toHaveBeenCalledWith(
        expect.objectContaining({
          cardType: 'qrCode',
          conditionValue: 30,
          conditionUnit: 'SECONDS',
          countdownMsg: 'Coming',
          enterEnabled: 'N',
          linkEnabled: 'Y',
          redirectType: 'tab',
        })
      );
    });

    it('[P1] should refuse a card without a link before calling the service unless it is a QR code card', async () => {
      const { link: _link, ...optionsWithoutLink } = validOptions;

      for (const options of [optionsWithoutLink, { ...validOptions, link: '' }, { ...validOptions, link: '   ' }]) {
        await expect(cardPushHandler.createCardPush(options as CardPushCreateOptions))
          .rejects
          .toThrow('--link is required unless --cardType is qrCode');
      }

      expect(mockCardPushService.createCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should still refuse a malformed link on a QR code card', async () => {
      await expect(cardPushHandler.createCardPush({ ...validOptions, cardType: 'qrCode', link: 'example.com' }))
        .rejects
        .toThrow('link must start with http:// or https://');

      expect(mockCardPushService.createCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should create a QR code card without a link, as the console does', async () => {
      mockCardPushService.createCardPush.mockResolvedValueOnce(mockCreatedCardPush);

      const { link: _link, ...optionsWithoutLink } = validOptions;
      await cardPushHandler.createCardPush({ ...optionsWithoutLink, cardType: 'qrCode', imageType: 'weixinWork' });

      expect(mockCardPushService.createCardPush).toHaveBeenCalledWith(
        expect.objectContaining({ cardType: 'qrCode', imageType: 'weixinWork', link: undefined })
      );
    });

    it('[P1] should pass the QR code image, trimmed, and the WeCom channel code id to the service', async () => {
      mockCardPushService.createCardPush.mockResolvedValueOnce(mockCreatedCardPush);
      const qrCodeImage = 'https://liveimages.videocc.net/uploaded/images/2026/12/qr.png';

      const { link: _link, ...optionsWithoutLink } = validOptions;
      await cardPushHandler.createCardPush({
        ...optionsWithoutLink,
        cardType: 'qrCode',
        qrCodeImage: `  ${qrCodeImage}  `,
        weixinWordQrCodeId: ' code-1 ',
      });

      expect(mockCardPushService.createCardPush).toHaveBeenCalledWith(
        expect.objectContaining({ qrCodeImage, weixinWordQrCodeId: 'code-1' })
      );
    });

    it('[P1] should take an address without a protocol for the QR code image, as web image-upload returns one', async () => {
      mockCardPushService.createCardPush.mockResolvedValue(mockCreatedCardPush);

      for (const qrCodeImage of ['//liveimages.videocc.net/uploaded/images/qr.png', 'http://example.com/qr.png']) {
        await cardPushHandler.createCardPush({ ...validOptions, cardType: 'qrCode', qrCodeImage });
      }

      expect(mockCardPushService.createCardPush).toHaveBeenCalledTimes(2);
    });

    it('[P1] should refuse a QR code image that is not an address before calling the service', async () => {
      // The API would store any text as the image and answer success.
      for (const qrCodeImage of ['/tmp/qr.png', 'qr.png', 'ftp://example.com/qr.png', 'liveimages.videocc.net/qr.png']) {
        await expect(cardPushHandler.createCardPush({ ...validOptions, cardType: 'qrCode', qrCodeImage }))
          .rejects
          .toThrow('--qrCodeImage must be an image address starting with http://, https:// or //; upload a local image with web image-upload first');
      }

      expect(mockCardPushService.createCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should refuse an empty QR code image or WeCom channel code id before calling the service', async () => {
      for (const field of ['qrCodeImage', 'weixinWordQrCodeId'] as const) {
        for (const value of ['', '   ']) {
          await expect(cardPushHandler.createCardPush({ ...validOptions, cardType: 'qrCode', [field]: value }))
            .rejects
            .toThrow(`--${field} cannot be empty; leave it out when it is not set`);
        }
      }

      expect(mockCardPushService.createCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should validate conditionUnit enum (SECONDS/MINUTES)', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        showCondition: 'WATCH',
        conditionUnit: 'HOURS' as any,
        conditionValue: 1,
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should validate countdownMsg max 8 chars', async () => {
      const invalidOptions: CardPushCreateOptions = {
        ...validOptions,
        showCondition: 'WATCH',
        conditionValue: 30,
        conditionUnit: 'SECONDS',
        countdownMsg: 'Too long message',
      };

      await expect(cardPushHandler.createCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should output created card push info', async () => {
      mockCardPushService.createCardPush.mockResolvedValueOnce(mockCreatedCardPush);

      const jsonOptions: CardPushCreateOptions = {
        ...validOptions,
        output: 'json',
      };
      await cardPushHandler.createCardPush(jsonOptions);

      expect(mockCardPushService.createCardPush).toHaveBeenCalled();
      const logCalls = mockConsoleLog.mock.calls;
      const jsonOutputCall = logCalls.find((call: any[]) =>
        typeof call[0] === 'string' && call[0].includes('"id"')
      );
      expect(jsonOutputCall).toBeDefined();
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Create failed');
      mockCardPushService.createCardPush.mockRejectedValueOnce(apiError);

      await expect(cardPushHandler.createCardPush(validOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC3: updateCardPush - Update card push config
  // ========================================
  describe('updateCardPush', () => {
    const mockUpdatedCardPush = {
      id: 123,
      title: 'Updated Card',
    };

    const validOptions: CardPushUpdateOptions = {
      channelId: '3151318',
      cardPushId: '123',
      title: 'Updated Card',
      output: 'table',
    };

    it('[P0][HDL-015] should update card push with cardPushId', async () => {
      mockCardPushService.updateCardPush.mockResolvedValueOnce(mockUpdatedCardPush);

      await cardPushHandler.updateCardPush(validOptions);

      expect(mockCardPushService.updateCardPush).toHaveBeenCalledWith({
        channelId: '3151318',
        cardPushId: '123',
        title: 'Updated Card',
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-016] should validate cardPushId is required', async () => {
      const invalidOptions: CardPushUpdateOptions = {
        ...validOptions,
        cardPushId: '',
      };

      await expect(cardPushHandler.updateCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockCardPushService.updateCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should validate channelId is required', async () => {
      const invalidOptions: CardPushUpdateOptions = {
        ...validOptions,
        channelId: '',
      };

      await expect(cardPushHandler.updateCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should validate title max 16 chars on update', async () => {
      const invalidOptions: CardPushUpdateOptions = {
        ...validOptions,
        title: 'This title is way too long and exceeds 16 chars',
      };

      await expect(cardPushHandler.updateCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should refuse an empty title on update before calling the service', async () => {
      for (const title of ['', '   ']) {
        await expect(cardPushHandler.updateCardPush({ ...validOptions, title }))
          .rejects
          .toThrow('title cannot be empty; leave --title out to keep the current title');
      }

      expect(mockCardPushService.updateCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should send an update that leaves the title out', async () => {
      mockCardPushService.updateCardPush.mockResolvedValueOnce(mockUpdatedCardPush);

      const { title: _title, ...optionsWithoutTitle } = validOptions;
      await cardPushHandler.updateCardPush(optionsWithoutTitle as CardPushUpdateOptions);

      expect(mockCardPushService.updateCardPush).toHaveBeenCalledWith({
        channelId: '3151318',
        cardPushId: '123',
        title: undefined,
      });
    });

    it('[P1] should pass the QR code image, trimmed, and the WeCom channel code id of an update to the service', async () => {
      mockCardPushService.updateCardPush.mockResolvedValueOnce(mockUpdatedCardPush);
      const qrCodeImage = 'https://liveimages.videocc.net/uploaded/images/2026/12/qr.png';

      await cardPushHandler.updateCardPush({
        ...validOptions,
        cardType: 'qrCode',
        qrCodeImage: `  ${qrCodeImage}  `,
        weixinWordQrCodeId: ' code-1 ',
      });

      expect(mockCardPushService.updateCardPush).toHaveBeenCalledWith(
        expect.objectContaining({ cardType: 'qrCode', qrCodeImage, weixinWordQrCodeId: 'code-1' })
      );
    });

    it('[P1] should refuse a QR code image that is empty or not an address on update before calling the service', async () => {
      for (const qrCodeImage of ['', '   ', '/tmp/qr.png', 'liveimages.videocc.net/qr.png']) {
        await expect(cardPushHandler.updateCardPush({ ...validOptions, cardType: 'qrCode', qrCodeImage }))
          .rejects
          .toThrow(qrCodeImage.trim() === ''
            ? '--qrCodeImage cannot be empty; leave it out to keep the current one'
            : '--qrCodeImage must be an image address starting with http://, https:// or //');
      }

      expect(mockCardPushService.updateCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should refuse an empty WeCom channel code id on update before calling the service', async () => {
      for (const weixinWordQrCodeId of ['', '   ']) {
        await expect(cardPushHandler.updateCardPush({ ...validOptions, cardType: 'qrCode', weixinWordQrCodeId }))
          .rejects
          .toThrow('--weixinWordQrCodeId cannot be empty; leave it out to keep the current one');
      }

      expect(mockCardPushService.updateCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should output updated card push info', async () => {
      mockCardPushService.updateCardPush.mockResolvedValueOnce(mockUpdatedCardPush);

      const jsonOptions: CardPushUpdateOptions = {
        ...validOptions,
        output: 'json',
      };
      await cardPushHandler.updateCardPush(jsonOptions);

      expect(mockCardPushService.updateCardPush).toHaveBeenCalled();
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Update failed');
      mockCardPushService.updateCardPush.mockRejectedValueOnce(apiError);

      await expect(cardPushHandler.updateCardPush(validOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC4: pushCard - Push card to viewers
  // ========================================
  describe('pushCard', () => {
    const validOptions: CardPushPushOptions = {
      channelId: '3151318',
      cardPushId: '123',
      output: 'table',
    };

    it('[P0][HDL-017] should push card with cardPushId', async () => {
      mockCardPushService.pushCard.mockResolvedValueOnce(undefined);

      await cardPushHandler.pushCard(validOptions);

      expect(mockCardPushService.pushCard).toHaveBeenCalledWith({
        channelId: '3151318',
        cardPushId: '123',
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-018] should validate cardPushId is required for push', async () => {
      const invalidOptions: CardPushPushOptions = {
        ...validOptions,
        cardPushId: '',
      };

      await expect(cardPushHandler.pushCard(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockCardPushService.pushCard).not.toHaveBeenCalled();
    });

    it('[P1] should validate channelId is required', async () => {
      const invalidOptions: CardPushPushOptions = {
        ...validOptions,
        channelId: '',
      };

      await expect(cardPushHandler.pushCard(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Push failed');
      mockCardPushService.pushCard.mockRejectedValueOnce(apiError);

      await expect(cardPushHandler.pushCard(validOptions)).rejects.toThrow();
    });

    it('[P1] should output success message', async () => {
      mockCardPushService.pushCard.mockResolvedValueOnce(undefined);

      await cardPushHandler.pushCard(validOptions);

      expect(mockConsoleLog).toHaveBeenCalled();
    });
  });

  // ========================================
  // AC5: cancelPush - Cancel card push
  // ========================================
  describe('cancelPush', () => {
    const validOptions: CardPushCancelOptions = {
      channelId: '3151318',
      cardPushId: '123',
      output: 'table',
    };

    it('[P0][HDL-019] should cancel push with cardPushId', async () => {
      mockCardPushService.cancelPush.mockResolvedValueOnce(undefined);

      await cardPushHandler.cancelPush(validOptions);

      expect(mockCardPushService.cancelPush).toHaveBeenCalledWith({
        channelId: '3151318',
        cardPushId: '123',
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-020] should validate cardPushId is required for cancel', async () => {
      const invalidOptions: CardPushCancelOptions = {
        ...validOptions,
        cardPushId: '',
      };

      await expect(cardPushHandler.cancelPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockCardPushService.cancelPush).not.toHaveBeenCalled();
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Cancel failed');
      mockCardPushService.cancelPush.mockRejectedValueOnce(apiError);

      await expect(cardPushHandler.cancelPush(validOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC6: deleteCardPush - Delete card push config
  // ========================================
  describe('deleteCardPush', () => {
    const validOptions: CardPushDeleteOptions = {
      channelId: '3151318',
      cardPushId: '123',
      output: 'table',
    };

    it('[P0][HDL-021] should delete card push with cardPushId', async () => {
      mockCardPushService.deleteCardPush.mockResolvedValueOnce(undefined);

      await cardPushHandler.deleteCardPush(validOptions);

      expect(mockCardPushService.deleteCardPush).toHaveBeenCalledWith({
        channelId: '3151318',
        cardPushId: '123',
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P0][HDL-022] should validate cardPushId is required for delete', async () => {
      const invalidOptions: CardPushDeleteOptions = {
        ...validOptions,
        cardPushId: '',
      };

      await expect(cardPushHandler.deleteCardPush(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);

      expect(mockCardPushService.deleteCardPush).not.toHaveBeenCalled();
    });

    it('[P1] should handle API errors gracefully', async () => {
      const apiError = new Error('API error: Delete failed');
      mockCardPushService.deleteCardPush.mockRejectedValueOnce(apiError);

      await expect(cardPushHandler.deleteCardPush(validOptions)).rejects.toThrow();
    });
  });

  // ========================================
  // AC8: Error handling (HDL-023 to HDL-030)
  // ========================================
  describe('Error handling', () => {
    const defaultOptions: CardPushListOptions = {
      channelId: '3151318',
      output: 'table',
    };

    it('[P1][HDL-023] should show friendly error for missing channelId', async () => {
      const invalidOptions: CardPushListOptions = {
        channelId: '',
        output: 'table',
      };

      try {
        await cardPushHandler.listCardPushes(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/channelId|频道.*ID/i);
      }
    });

    it('[P1][HDL-024] should show friendly error for missing cardPushId', async () => {
      const invalidOptions: CardPushUpdateOptions = {
        channelId: '3151318',
        cardPushId: '',
        output: 'table',
      };

      try {
        await cardPushHandler.updateCardPush(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/cardPushId|卡片.*ID/i);
      }
    });

    it('[P1][HDL-025] should show friendly error for invalid imageType', async () => {
      const invalidOptions: CardPushCreateOptions = {
        channelId: '3151318',
        imageType: 'invalid' as any,
        title: 'Test',
        link: 'https://example.com',
        duration: 10,
        showCondition: 'PUSH',
        output: 'table',
      };

      try {
        await cardPushHandler.createCardPush(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/imageType|图片.*类型/i);
      }
    });

    it('[P1][HDL-026] should show friendly error for title too long', async () => {
      const invalidOptions: CardPushCreateOptions = {
        channelId: '3151318',
        imageType: 'giftbox',
        title: 'This title is way too long and exceeds 16 chars',
        link: 'https://example.com',
        duration: 10,
        showCondition: 'PUSH',
        output: 'table',
      };

      try {
        await cardPushHandler.createCardPush(invalidOptions);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PolyVValidationError);
        const validationError = error as PolyVValidationError;
        expect(validationError.message).toMatch(/title|标题|16|字符/i);
      }
    });

    it('[P1][HDL-027] should handle API 401 error', async () => {
      const authError = new Error('Authentication failed');
      mockCardPushService.listCardPushes.mockRejectedValueOnce(authError);

      await expect(cardPushHandler.listCardPushes(defaultOptions))
        .rejects
        .toThrow();
    });

    it('[P1][HDL-028] should handle API 403 error', async () => {
      const permissionError = new Error('Permission denied');
      mockCardPushService.listCardPushes.mockRejectedValueOnce(permissionError);

      await expect(cardPushHandler.listCardPushes(defaultOptions))
        .rejects
        .toThrow();
    });

    it('[P1][HDL-029] should handle API 404 error (channel not found)', async () => {
      const notFoundError = new Error('Channel not found');
      mockCardPushService.listCardPushes.mockRejectedValueOnce(notFoundError);

      await expect(cardPushHandler.listCardPushes(defaultOptions))
        .rejects
        .toThrow();
    });

    it('[P1][HDL-030] should handle API 500 error', async () => {
      const serverError = new Error('Internal server error');
      mockCardPushService.listCardPushes.mockRejectedValueOnce(serverError);

      await expect(cardPushHandler.listCardPushes(defaultOptions))
        .rejects
        .toThrow();
    });
  });

  // ========================================
  // AC7: Table Output Format (HDL-031 to HDL-037)
  // ========================================
  describe('Table output format', () => {
    const mockCardPushes = [
      {
        id: 123,
        channelId: 3151318,
        title: 'Test Card',
        cardType: 'common',
        imageType: 'giftbox',
        duration: 10,
        link: 'https://example.com',
        pushStatus: 'N',
        enterEnabled: 'Y',
        showCondition: 'PUSH',
        linkEnabled: 'Y',
        createdTime: 1616384611000,
      },
    ];

    const defaultOptions: CardPushListOptions = {
      channelId: '3151318',
      output: 'table',
    };

    it('[P1][HDL-031] should display card pushes as formatted table', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('[P1][HDL-032] should show id column', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/id|ID|卡片.*ID/i);
    });

    it('[P1][HDL-033] should show title column', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/title|标题|卡片.*名/i);
    });

    it('[P1][HDL-034] should show pushStatus column', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/pushStatus|推送.*状态|状态/i);
    });

    it('[P1][HDL-035] should show showCondition column', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/showCondition|弹出.*方式|显示.*条件/i);
    });

    it('[P1][HDL-036] should show createdTime column', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce(mockCardPushes);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/createdTime|创建.*时间/i);
    });

    it('[P1][HDL-037] should show empty state message when no card pushes', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce([]);

      await cardPushHandler.listCardPushes(defaultOptions);

      const logOutput = mockConsoleLog.mock.calls.flat().join(' ');
      expect(logOutput).toMatch(/没有.*卡片|no.*card|empty|未找到/i);
    });
  });

  // ========================================
  // Output format validation (AC7)
  // ========================================
  describe('Output format validation', () => {
    it('[P0][HDL-038] should validate output must be table or json', async () => {
      const invalidOptions: CardPushListOptions = {
        channelId: '3151318',
        output: 'xml' as any,
      };

      await expect(cardPushHandler.listCardPushes(invalidOptions))
        .rejects
        .toThrow(PolyVValidationError);
    });

    it('[P0][HDL-039] should default to table output', async () => {
      mockCardPushService.listCardPushes.mockResolvedValueOnce([]);

      const optionsWithDefaultOutput: CardPushListOptions = {
        channelId: '3151318',
        output: 'table',
      };

      await cardPushHandler.listCardPushes(optionsWithDefaultOutput);

      expect(mockConsoleLog).toHaveBeenCalled();
    });
  });

  // ========================================
  // updateShare
  // ========================================
  describe('updateShare', () => {
    const validOptions = {
      channelId: '3151318',
      shareBtnEnable: 'Y' as const,
      titleType: 'follow',
      force: true,
    };

    it('[P1] should pass a WeChat share icon to the service, an empty one included', async () => {
      // The API clears the icon on an empty string and keeps it when the field is absent.
      for (const weixinShareCoverImg of ['https://liveimages.videocc.net/a.jpeg', '']) {
        await cardPushHandler.updateShare({ ...validOptions, weixinShareCoverImg });
      }

      expect(mockCardPushService.updateShare).toHaveBeenNthCalledWith(1, expect.objectContaining({ weixinShareCoverImg: 'https://liveimages.videocc.net/a.jpeg' }));
      expect(mockCardPushService.updateShare).toHaveBeenNthCalledWith(2, expect.objectContaining({ weixinShareCoverImg: '' }));
    });

    it('[P1] should refuse a WeChat share icon longer than 256 characters before calling the service', async () => {
      await expect(cardPushHandler.updateShare({ ...validOptions, weixinShareCoverImg: `https://liveimages.videocc.net/${'a'.repeat(240)}.jpeg` }))
        .rejects
        .toThrow('weixinShareCoverImg cannot exceed 256 characters');

      expect(mockCardPushService.updateShare).not.toHaveBeenCalled();
    });
  });
});
