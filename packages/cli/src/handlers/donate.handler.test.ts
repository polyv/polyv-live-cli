/**
 * @fileoverview Unit tests for DonateHandler
 * @author Development Team
 * @since 11.6.0
 *
 * ATDD RED PHASE - These tests will fail until donate.handler.ts is implemented
 */

// @ts-expect-error - Module not implemented yet
import { DonateHandler } from './donate.handler';
// @ts-expect-error - Module not implemented yet
import { DonateServiceSdk } from '../services/donate-service';
// @ts-expect-error - Module not implemented yet
import {
  DonateServiceConfig,
  DonateConfigGetOptions,
  DonateConfigUpdateOptions,
  DonateListOptions,
} from '../types/donate';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError, PolyVError } from '../utils/errors';

// Mock DonateServiceSdk
jest.mock('../services/donate-service');
const MockedDonateService = DonateServiceSdk as jest.MockedClass<typeof DonateServiceSdk>;

// Mock console methods
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

describe('DonateHandler (ATDD RED PHASE)', () => {
  let donateHandler: DonateHandler;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: DonateServiceConfig;
  let mockDonateService: jest.Mocked<DonateServiceSdk>;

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

    mockDonateService = {
      getDonateConfig: jest.fn(),
      updateDonateConfig: jest.fn(),
      listRewardGift: jest.fn(),
    } as any;

    try {
      MockedDonateService.mockImplementation(() => mockDonateService);
      donateHandler = new DonateHandler(mockAuthConfig, mockServiceConfig);
    } catch {
      // Expected to fail in RED phase
    }
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  describe('constructor', () => {
    it('11.6-UNIT-001: should create DonateServiceSdk with correct configuration', () => {
      expect(MockedDonateService).toHaveBeenCalledWith(mockAuthConfig, mockServiceConfig);
    });
  });

  // ============================================================
  // AC #1: donate config get command
  // ============================================================
  describe('getConfig (AC #1)', () => {
    it('11.6-UNIT-002: should get donate config with minimal parameters', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'table',
      };

      mockDonateService.getDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          globalSettingEnabled: 'Y',
          donateCashEnabled: 'Y',
          donateGoodEnabled: 'Y',
          donateTips: 'Thanks for donating',
          cashMin: 0.01,
          cashes: [0.88, 6.66, 8.88, 18.88, 66.6, 88.8],
          donatePointEnabled: 'N',
          pointUnit: null,
          goods: [],
        },
      });

      await donateHandler.getConfig(options);

      expect(mockDonateService.getDonateConfig).toHaveBeenCalledWith({
        channelId: '3151318',
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('11.6-UNIT-003: should validate channelId is required', async () => {
      const options = {
        channelId: '',
        output: 'table' as const,
      };

      await expect(donateHandler.getConfig(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.getConfig(options)).rejects.toThrow('channelId is required');
    });

    it('11.6-UNIT-004: should output in JSON format when specified', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'json',
      };

      mockDonateService.getDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          globalSettingEnabled: 'Y',
          donateCashEnabled: 'Y',
          donateGoodEnabled: 'Y',
          donateTips: 'Thanks',
          cashMin: 0.01,
          cashes: [0.88],
          donatePointEnabled: 'N',
          pointUnit: null,
          goods: [],
        },
      });

      await donateHandler.getConfig(options);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('donateCashEnabled')
      );
    });

    it('11.6-UNIT-004a: should output unwrapped SDK donate config response', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'json',
      };

      mockDonateService.getDonateConfig.mockResolvedValue({
        donateCashEnabled: 'Y',
        donateGiftEnabled: 'Y',
        cashDonate: {
          cashs: [0.88, 6.66, 8.88, 18.88, 66.6, 88.8],
          cashMin: 0.01,
        },
        giftDonate: {
          payWay: 'CASH',
          cashPays: [
            {
              name: '0.88',
              price: 0.88,
              enabled: 'Y',
              img: '//s1.videocc.net/default-img/donate/666.png',
            },
          ],
          pointPays: [],
        },
      });

      await donateHandler.getConfig(options);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('donateGiftEnabled')
      );
      expect(mockConsoleLog).not.toHaveBeenCalledWith(
        expect.stringContaining('No donate configuration found')
      );
    });

    it('11.6-UNIT-005: should output in table format by default', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'table',
      };

      mockDonateService.getDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          globalSettingEnabled: 'Y',
          donateCashEnabled: 'Y',
          donateGoodEnabled: 'Y',
          donateTips: 'Thanks',
          cashMin: 0.01,
          cashes: [0.88],
          donatePointEnabled: 'N',
          pointUnit: null,
          goods: [],
        },
      });

      await donateHandler.getConfig(options);

      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('prints the pay way and the point unit of the gift settings in table format', async () => {
      mockDonateService.getDonateConfig.mockResolvedValue({
        channelId: '3151318',
        donateCashEnabled: 'Y',
        donateGiftEnabled: 'Y',
        cashDonate: { cashs: [0.88], cashMin: 0.01 },
        giftDonate: {
          payWay: 'POINT',
          cashUnit: '元',
          pointUnit: '积分',
          cashPays: [],
          pointPays: [{ name: '100', price: 100, enabled: 'Y' }],
        },
      });

      await donateHandler.getConfig({ channelId: '3151318', output: 'table' });

      expect(mockConsoleLog).toHaveBeenCalledWith('Gift Donate Enabled: Y');
      expect(mockConsoleLog).toHaveBeenCalledWith('Pay Way: POINT');
      expect(mockConsoleLog).toHaveBeenCalledWith('Point Unit: 积分');
      expect(mockConsoleLog).toHaveBeenCalledWith('Point Pay Gifts:');
      expect(mockConsoleLog).toHaveBeenCalledWith('  - 100 (100) - Enabled');
    });

    it('11.6-UNIT-006: should handle API errors gracefully', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'table',
      };

      const apiError = new PolyVError('API Error: Authentication failed', 'AUTH_ERROR', 401);
      mockDonateService.getDonateConfig.mockRejectedValue(apiError);

      await expect(donateHandler.getConfig(options)).rejects.toThrow(PolyVError);
    });
  });

  // ============================================================
  // AC #2: donate config update command
  // ============================================================
  describe('updateConfig (AC #2)', () => {
    it('11.6-UNIT-007: should update donate config with cash settings', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        cashEnabled: 'Y',
        giftEnabled: 'Y',
        amounts: [1, 5, 10],
        force: true,
        output: 'table',
      };

      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig(options);

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateEnabled: 'Y',
          donateAmounts: [1, 5, 10],
        })
      );
      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('Donate config updated successfully')
      );
    });

    it('11.6-UNIT-008: should update donate config with gift settings', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        giftEnabled: 'Y',
        force: true,
        output: 'table',
      };

      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig(options);

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
        })
      );
    });

    it('11.6-UNIT-009: should update donate config with amounts', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        giftEnabled: 'Y',
        amounts: [0.88, 6.66, 8.88, 18.88],
        force: true,
        output: 'table',
      };

      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig(options);

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateAmounts: [0.88, 6.66, 8.88, 18.88],
        })
      );
    });

    it('11.6-UNIT-010: should update all settings at once', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        cashEnabled: 'Y',
        giftEnabled: 'Y',
        amounts: [1, 5, 10],
        force: true,
        output: 'json',
      };

      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig(options);

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateEnabled: 'Y',
          donateGiftEnabled: 'Y',
          donateAmounts: [1, 5, 10],
        })
      );
    });

    it('11.6-UNIT-011: should validate channelId is required', async () => {
      const options = {
        channelId: '',
        output: 'table' as const,
      };

      await expect(donateHandler.updateConfig(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.updateConfig(options)).rejects.toThrow('channelId is required');
    });

    it('11.6-UNIT-012: should validate cashEnabled must be Y or N', async () => {
      const options = {
        channelId: '3151318',
        cashEnabled: 'invalid' as any,
        giftEnabled: 'Y',
        amounts: [1],
        output: 'table' as const,
      };

      await expect(donateHandler.updateConfig(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.updateConfig(options)).rejects.toThrow(
        'cashEnabled must be either "Y" or "N"'
      );
    });

    it('11.6-UNIT-013: should validate giftEnabled must be Y or N', async () => {
      const options = {
        channelId: '3151318',
        giftEnabled: 'yes' as any,
        output: 'table' as const,
      };

      await expect(donateHandler.updateConfig(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.updateConfig(options)).rejects.toThrow(
        'giftEnabled must be either "Y" or "N"'
      );
    });

    it('11.6-UNIT-014: should parse amounts from comma-separated string', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        giftEnabled: 'Y',
        amounts: '0.88,6.66,8.88,18.88,66.6,88.8',
        force: true,
        output: 'table',
      };

      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig(options);

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          donateAmounts: [0.88, 6.66, 8.88, 18.88, 66.6, 88.8],
        })
      );
    });

    it('11.6-UNIT-015: should handle API errors gracefully', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        cashEnabled: 'Y',
        giftEnabled: 'Y',
        amounts: [1],
        force: true,
        output: 'table',
      };

      const apiError = new PolyVError('API Error: Permission denied', 'FORBIDDEN', 403);
      mockDonateService.updateDonateConfig.mockRejectedValue(apiError);

      await expect(donateHandler.updateConfig(options)).rejects.toThrow(PolyVError);
    });
  });

  describe('updateConfig pay way options', () => {
    it('hands the pay way, the point unit and the parsed point amounts to the service', async () => {
      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        payWay: 'POINT',
        pointUnit: '积分',
        pointAmounts: '100,500',
        force: true,
        output: 'json',
      });

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateGiftEnabled: 'Y',
          donatePayWay: 'POINT',
          donatePointUnit: '积分',
          donatePointAmounts: [100, 500],
        })
      );
    });

    it('prints the pay way, the point unit and the point amounts in the JSON result', async () => {
      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        payWay: 'CASH',
        pointUnit: '积分',
        pointAmounts: [100, 500],
        force: true,
        output: 'json',
      });

      expect(mockConsoleLog).toHaveBeenCalledWith(expect.stringContaining('"payWay": "CASH"'));
      expect(mockConsoleLog).toHaveBeenCalledWith(expect.stringContaining('"pointUnit": "积分"'));
      expect(mockConsoleLog).toHaveBeenCalledWith(expect.stringContaining('"pointAmounts": [\n    100,\n    500\n  ]'));
    });

    it('refuses an invalid pay way, an empty point unit and point amounts that are not numbers', async () => {
      const base = { channelId: '3151318', giftEnabled: 'Y' as const, force: true, output: 'json' as const };

      await expect(donateHandler.updateConfig({ ...base, payWay: 'maybe' as any })).rejects.toThrow(
        'payWay must be either "CASH" or "POINT"'
      );
      await expect(donateHandler.updateConfig({ ...base, pointUnit: '  ' })).rejects.toThrow(
        'pointUnit cannot be empty'
      );
      await expect(donateHandler.updateConfig({ ...base, pointAmounts: '100,abc' })).rejects.toThrow(
        'pointAmounts must be numbers separated by commas'
      );
      await expect(donateHandler.updateConfig({ ...base, pointAmounts: '' })).rejects.toThrow(
        'pointAmounts must be numbers separated by commas'
      );
      await expect(
        donateHandler.updateConfig({ ...base, pointAmounts: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21' })
      ).rejects.toThrow('pointAmounts takes at most 20 amounts');

      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();
    });
  });

  describe('updateConfig gift switch', () => {
    it('refuses a call without --gift-enabled before the service, whatever else it gives', async () => {
      const base = { channelId: '3151318', force: true, output: 'json' as const };
      const calls = [
        {},
        { amounts: '1,2,3' },
        { payWay: 'POINT' as const, pointAmounts: '100' },
        { pointUnit: '积分' },
      ];

      for (const call of calls) {
        await expect(donateHandler.updateConfig({ ...base, ...call })).rejects.toThrow(
          'Donate config update options validation failed: --gift-enabled is required on every call: Y turns gift donate on, N keeps it off'
        );
      }

      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();
    });

    it('refuses --gift-enabled N together with a gift option before the service, and takes N alone', async () => {
      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });
      const base = { channelId: '3151318', giftEnabled: 'N' as const, force: true, output: 'json' as const };
      const calls = [
        { amounts: '1,2,3' },
        { cashEnabled: 'Y' as const, amounts: '1' },
        { payWay: 'POINT' as const, pointAmounts: '100' },
        { pointUnit: '积分' },
        { pointAmounts: '100' },
      ];

      for (const call of calls) {
        await expect(donateHandler.updateConfig({ ...base, ...call })).rejects.toThrow(
          'Donate config update options validation failed: --gift-enabled N cannot be combined with a gift option: the API turns gift donate on whenever gifts are written'
        );
      }
      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();

      await donateHandler.updateConfig({ ...base, output: 'table' });
      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledTimes(1);
      expect(mockDonateService.updateDonateConfig).toHaveBeenLastCalledWith({ channelId: '3151318', donateGiftEnabled: 'N' });
    });

    it('reports the gift settings a call replaces in table form', async () => {
      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        amounts: '3.33',
        force: true,
        output: 'table',
      });

      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledWith(
        expect.objectContaining({ donateGiftEnabled: 'Y', donateAmounts: [3.33] })
      );
      expect(mockConsoleLog).toHaveBeenCalledWith(
        'Gift settings replaced as a whole: pay way CASH, cash gifts 1, point gifts 0, point unit none'
      );
      expect(mockConsoleLog).toHaveBeenCalledWith(
        '(a gift list or the point unit this call did not give is now empty)'
      );
    });

    it('reports the gift settings a call replaces in the JSON result, and nothing for the switch alone', async () => {
      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });

      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        payWay: 'POINT',
        pointUnit: '积分',
        pointAmounts: '100,500',
        force: true,
        output: 'json',
      });
      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('"giftSettings": {\n    "payWay": "POINT",\n    "cashGifts": 0,\n    "pointGifts": 2,\n    "pointUnit": "积分"\n  }')
      );

      await donateHandler.updateConfig({ channelId: '3151318', giftEnabled: 'N', force: true, output: 'json' });
      const last = mockConsoleLog.mock.calls[mockConsoleLog.mock.calls.length - 1][0] as string;
      expect(last).not.toContain('giftSettings');
    });
  });

  describe('updateConfig gift lists', () => {
    const IMG = 'https://liveimages.videocc.net/uploaded/images/2026/12/flower.png';
    const UPLOAD = 'upload it with web image-upload --type goodImage and give the address it returns';

    beforeEach(() => {
      mockDonateService.updateDonateConfig.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {},
      });
    });

    it('hands both gift lists to the service, and a list alone is a gift option', async () => {
      const gifts = [{ name: '鲜花', price: 1.99, img: IMG }];
      const pointGifts = [{ name: '咖啡', price: 5, img: IMG, enabled: 'N' }];

      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        gifts,
        pointUnit: '积分',
        pointGifts,
        force: true,
        output: 'json',
      });

      expect(mockDonateService.updateDonateConfig).toHaveBeenLastCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateGifts: gifts,
        donatePointUnit: '积分',
        donatePointGifts: pointGifts,
      });

      // A gift list typed as a JSON string is parsed the same way
      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        pointGifts: JSON.stringify(pointGifts),
        force: true,
        output: 'json',
      });
      expect(mockDonateService.updateDonateConfig).toHaveBeenLastCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donatePointGifts: pointGifts,
      });
    });

    it('refuses a gift that lacks its name, price or image, or that cannot be sent as typed, before the service', async () => {
      const base = { channelId: '3151318', giftEnabled: 'Y' as const, force: true, output: 'json' as const };
      const cases: Array<[unknown[], string]> = [
        [[{ price: 1.99, img: IMG }], 'gifts[0].name is required'],
        [[{ name: '  ', price: 1.99, img: IMG }], 'gifts[0].name is required'],
        [[{ name: '鲜花', img: IMG }], 'gifts[0].price is required and must be a number from 0 up'],
        [[{ name: '鲜花', price: -1, img: IMG }], 'gifts[0].price is required and must be a number from 0 up'],
        [[{ name: '鲜花', price: '1,99', img: IMG }], 'gifts[0].price is required and must be a number from 0 up'],
        [[{ name: '鲜花', price: 1.99 }], `gifts[0].img is required: ${UPLOAD}`],
        [[{ name: '鲜花', price: 1.99, img: '/tmp/gift.png' }], `gifts[0].img must be an address that starts with https://, http:// or //, not a local path: ${UPLOAD}`],
        [[{ name: '鲜花', price: 1.99, img: IMG, enabled: 'maybe' }], 'gifts[0].enabled must be "Y" or "N"'],
        [[{ name: '鲜花', price: 1.99, img: IMG, imgType: 'GIF' }], 'gifts[0].imgType must be "STATIC" or "DYNAMIC"'],
        [
          [{ name: '鲜花', price: 1.99, imgType: 'DYNAMIC' }],
          `gifts[0].dynamicImg is required for a dynamic gift (a PNG thumbnail of 500 x 500): ${UPLOAD}`,
        ],
        [
          [{ name: '鲜花', price: 1.99, imgType: 'DYNAMIC', dynamicImg: IMG }],
          'gifts[0].dynamicFile is required for a dynamic gift (an SVGA file): the public API has no upload for SVGA files: add the gift in the console, then give the addresses back as donate config get reads them',
        ],
        [['鲜花'], 'gifts[0] must be an object with name, price, img and enabled'],
        [[null], 'gifts[0] must be an object with name, price, img and enabled'],
        [
          [{ goodName: '鲜花', goodImg: IMG, goodPrice: 1.99, goodEnabled: 'Y' }],
          'gifts[0] has goodName: the fields of a gift are name, price, img and enabled (the good* names belong to web donate good-update, which writes the old storage the new console does not show)',
        ],
      ];

      for (const [gifts, message] of cases) {
        await expect(donateHandler.updateConfig({ ...base, gifts })).rejects.toThrow(
          `Donate config update options validation failed: ${message}`
        );
      }
      await expect(
        donateHandler.updateConfig({ ...base, pointGifts: [{ name: '咖啡', price: 5 }] })
      ).rejects.toThrow(`Donate config update options validation failed: pointGifts[0].img is required: ${UPLOAD}`);

      const tooMany = Array.from({ length: 21 }, (_, index) => ({ name: `礼物${index}`, price: index, img: IMG }));
      await expect(donateHandler.updateConfig({ ...base, gifts: tooMany })).rejects.toThrow(
        'Donate config update options validation failed: gifts takes at most 20 gifts'
      );

      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();
    });

    it('refuses a gift list with the option that builds the same gifts, with N, without the switch, or not as a JSON array, before the service', async () => {
      const gift = [{ name: '鲜花', price: 1.99, img: IMG }];
      const base = { channelId: '3151318', force: true, output: 'json' as const };

      await expect(
        donateHandler.updateConfig({ ...base, giftEnabled: 'Y', gifts: gift, amounts: '1,5' })
      ).rejects.toThrow('Donate config update options validation failed: --gifts and --amounts both give the cash gifts: give one of them');
      await expect(
        donateHandler.updateConfig({ ...base, giftEnabled: 'Y', pointGifts: gift, pointAmounts: '100' })
      ).rejects.toThrow('Donate config update options validation failed: --point-gifts and --point-amounts both give the point gifts: give one of them');

      const refused = 'Donate config update options validation failed: --gift-enabled N cannot be combined with a gift option: the API turns gift donate on whenever gifts are written';
      await expect(donateHandler.updateConfig({ ...base, giftEnabled: 'N', gifts: gift })).rejects.toThrow(refused);
      await expect(donateHandler.updateConfig({ ...base, giftEnabled: 'N', pointGifts: gift })).rejects.toThrow(refused);

      const required = 'Donate config update options validation failed: --gift-enabled is required on every call: Y turns gift donate on, N keeps it off';
      await expect(donateHandler.updateConfig({ ...base, gifts: gift })).rejects.toThrow(required);
      await expect(donateHandler.updateConfig({ ...base, pointGifts: gift })).rejects.toThrow(required);

      const notAnArray = 'Donate config update options validation failed: gifts must be a JSON array of gifts';
      await expect(donateHandler.updateConfig({ ...base, giftEnabled: 'Y', gifts: 'not json' })).rejects.toThrow(notAnArray);
      await expect(donateHandler.updateConfig({ ...base, giftEnabled: 'Y', gifts: '{"name":"鲜花"}' })).rejects.toThrow(notAnArray);

      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();
    });

    it('reports the stored gift lists in table form and in the JSON result', async () => {
      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        gifts: [{ name: '鲜花', price: 1.99, img: IMG }, { name: '火箭', price: 66, img: IMG, enabled: 'N' }],
        pointGifts: [],
        force: true,
        output: 'table',
      });

      expect(mockConsoleLog).toHaveBeenCalledWith('Cash Gifts: 鲜花 (1.99) enabled, 火箭 (66) disabled');
      expect(mockConsoleLog).toHaveBeenCalledWith('Point Gifts: -');
      expect(mockConsoleLog).toHaveBeenCalledWith(
        'Gift settings replaced as a whole: pay way CASH, cash gifts 2, point gifts 0, point unit none'
      );

      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        payWay: 'POINT',
        pointUnit: '积分',
        pointGifts: [{ name: '咖啡', price: 5, img: IMG }],
        force: true,
        output: 'json',
      });
      const last = mockConsoleLog.mock.calls[mockConsoleLog.mock.calls.length - 1][0] as string;
      expect(last).toContain('"pointGifts": [\n    {\n      "name": "咖啡",\n      "price": 5,\n      "img": "https://liveimages.videocc.net/uploaded/images/2026/12/flower.png"\n    }\n  ]');
      expect(last).not.toContain('"gifts"');
      expect(last).toContain('"giftSettings": {\n    "payWay": "POINT",\n    "cashGifts": 0,\n    "pointGifts": 1,\n    "pointUnit": "积分"\n  }');
    });

    it('should refuse a new or renamed gift name over 5 characters while keeping existing longer names', async () => {
      mockDonateService.getDonateConfig.mockResolvedValue({
        giftDonate: {
          cashPays: [{ name: '玫瑰', price: 6.6, img: IMG, enabled: 'Y' }],
          pointPays: [{ name: '积分礼物测试1', price: 888, img: IMG, enabled: 'Y' }],
        },
      } as any);
      mockDonateService.updateDonateConfig.mockResolvedValue(undefined);

      // New cash gift with 6 characters is refused; existing 7-character point gift is allowed
      await expect(
        donateHandler.updateConfig({
          channelId: '3151318',
          giftEnabled: 'Y',
          gifts: [
            { name: '小小的鲜花朵', price: 6.6, img: IMG },
            { name: '玫瑰', price: 6.6, img: IMG },
          ],
          pointUnit: '积分',
          pointGifts: [{ name: '积分礼物测试1', price: 888, img: IMG }],
          force: true,
        })
      ).rejects.toThrow(/gifts\[0\]\.name must be at most 5 characters/);
      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();

      // New point gift with 6 characters is also refused
      await expect(
        donateHandler.updateConfig({
          channelId: '3151318',
          giftEnabled: 'Y',
          payWay: 'POINT',
          pointUnit: '积分',
          pointGifts: [{ name: '超级大礼盒装', price: 100, img: IMG }],
          force: true,
        })
      ).rejects.toThrow(/pointGifts\[0\]\.name must be at most 5 characters/);
      expect(mockDonateService.updateDonateConfig).not.toHaveBeenCalled();

      // Carrying back the existing 7-character point gift alongside valid cash gifts succeeds
      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        gifts: [{ name: '玫瑰', price: 6.6, img: IMG }],
        pointUnit: '积分',
        pointGifts: [{ name: '积分礼物测试1', price: 888, img: IMG }],
        force: true,
      });
      expect(mockDonateService.updateDonateConfig).toHaveBeenCalledTimes(1);

      // When all gift names are 5 characters or fewer, getDonateConfig is not called
      mockDonateService.getDonateConfig.mockClear();
      await donateHandler.updateConfig({
        channelId: '3151318',
        giftEnabled: 'Y',
        gifts: [{ name: '五字小礼物', price: 6.6, img: IMG }],
        force: true,
      });
      expect(mockDonateService.getDonateConfig).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // AC #3: donate list command
  // ============================================================
  describe('listRecords (AC #3)', () => {
    it('11.6-UNIT-016: should list donate records with required parameters', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table',
      };

      mockDonateService.listRewardGift.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          pageNumber: 1,
          pageSize: 10,
          totalPages: 1,
          totalItems: 2,
          contents: [
            {
              userId: 'user123',
              nickName: 'Test User',
              timestamp: 1615772426000,
              name: 'Flower',
              type: '1',
              amount: 6.66,
              sessionId: 'session001',
            },
            {
              userId: 'user456',
              nickName: 'Another User',
              timestamp: 1615772526000,
              name: 'Cash',
              type: '2',
              amount: 8.88,
              sessionId: 'session001',
            },
          ],
        },
      });

      await donateHandler.listRecords(options);

      expect(mockDonateService.listRewardGift).toHaveBeenCalledWith({
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        pageNumber: 1,
        pageSize: 10,
      });
      expect(mockConsoleLog).toHaveBeenCalled();
    });

    it('11.6-UNIT-017: should list donate records with pagination', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        page: 2,
        size: 20,
        output: 'table',
      };

      mockDonateService.listRewardGift.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          pageNumber: 2,
          pageSize: 20,
          totalPages: 5,
          totalItems: 100,
          contents: [],
        },
      });

      await donateHandler.listRecords(options);

      expect(mockDonateService.listRewardGift).toHaveBeenCalledWith(
        expect.objectContaining({
          pageNumber: 2,
          pageSize: 20,
        })
      );
    });

    it('11.6-UNIT-018: should validate channelId is required', async () => {
      const options = {
        channelId: '',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table' as const,
      };

      await expect(donateHandler.listRecords(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.listRecords(options)).rejects.toThrow('channelId is required');
    });

    it('11.6-UNIT-019: should validate start is required', async () => {
      const options = {
        channelId: '3151318',
        start: undefined as any,
        end: 1615858826000,
        output: 'table' as const,
      };

      await expect(donateHandler.listRecords(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.listRecords(options)).rejects.toThrow('start is required');
    });

    it('11.6-UNIT-020: should validate end is required', async () => {
      const options = {
        channelId: '3151318',
        start: 1615772426000,
        end: undefined as any,
        output: 'table' as const,
      };

      await expect(donateHandler.listRecords(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.listRecords(options)).rejects.toThrow('end is required');
    });

    it('11.6-UNIT-021: should validate start must be before end', async () => {
      const options = {
        channelId: '3151318',
        start: 1615858826000,
        end: 1615772426000,
        output: 'table' as const,
      };

      await expect(donateHandler.listRecords(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.listRecords(options)).rejects.toThrow('start must be before end');
    });

    it('11.6-UNIT-022: should output results in table format', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table',
      };

      mockDonateService.listRewardGift.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          pageNumber: 1,
          pageSize: 10,
          totalPages: 1,
          totalItems: 1,
          contents: [
            {
              userId: 'user123',
              nickName: 'Test User',
              timestamp: 1615772426000,
              name: 'Flower',
              type: '1',
              amount: 6.66,
              sessionId: 'session001',
            },
          ],
        },
      });

      await donateHandler.listRecords(options);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('User ID')
      );
    });

    it('11.6-UNIT-023: should output results in JSON format', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'json',
      };

      mockDonateService.listRewardGift.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          pageNumber: 1,
          pageSize: 10,
          totalPages: 1,
          totalItems: 1,
          contents: [
            {
              userId: 'user123',
              nickName: 'Test User',
              timestamp: 1615772426000,
              name: 'Flower',
              type: '1',
              amount: 6.66,
              sessionId: 'session001',
            },
          ],
        },
      });

      await donateHandler.listRecords(options);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('userId')
      );
    });

    it('11.6-UNIT-024: should display empty message when no records found', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table',
      };

      mockDonateService.listRewardGift.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          pageNumber: 1,
          pageSize: 10,
          totalPages: 0,
          totalItems: 0,
          contents: [],
        },
      });

      await donateHandler.listRecords(options);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('No donate records found')
      );
    });

    it('11.6-UNIT-025: should display pagination info in table format', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table',
      };

      mockDonateService.listRewardGift.mockResolvedValue({
        code: 200,
        status: 'success',
        data: {
          pageNumber: 1,
          pageSize: 10,
          totalPages: 5,
          totalItems: 50,
          contents: [],
        },
      });

      await donateHandler.listRecords(options);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        expect.stringContaining('50')
      );
    });

    it('11.6-UNIT-026: should handle API errors gracefully', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table',
      };

      const apiError = new PolyVError('API Error: Invalid time range', 'VALIDATION_ERROR', 400);
      mockDonateService.listRewardGift.mockRejectedValue(apiError);

      await expect(donateHandler.listRecords(options)).rejects.toThrow(PolyVError);
    });
  });

  // ============================================================
  // AC #4: Output format tests
  // ============================================================
  describe('Output Format (AC #4)', () => {
    it('11.6-UNIT-030: should validate output format must be table or json', async () => {
      const options = {
        channelId: '3151318',
        output: 'xml' as any,
      };

      await expect(donateHandler.getConfig(options)).rejects.toThrow(PolyVValidationError);
      await expect(donateHandler.getConfig(options)).rejects.toThrow(
        'output must be either "table" or "json"'
      );
    });
  });

  // ============================================================
  // AC #7: Error handling tests
  // ============================================================
  describe('Error Handling (AC #7)', () => {
    it('11.6-UNIT-040: should handle API 401 error (authentication failed)', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'table',
      };

      const apiError = new PolyVError('Request failed with status code 401', 'AUTH_ERROR', 401);
      mockDonateService.getDonateConfig.mockRejectedValue(apiError);

      await expect(donateHandler.getConfig(options)).rejects.toThrow();
    });

    it('11.6-UNIT-041: should handle API 403 error (permission denied)', async () => {
      const options: DonateConfigUpdateOptions = {
        channelId: '3151318',
        cashEnabled: 'Y',
        force: true,
        output: 'table',
      };

      const apiError = new PolyVError('Request failed with status code 403', 'FORBIDDEN', 403);
      mockDonateService.updateDonateConfig.mockRejectedValue(apiError);

      await expect(donateHandler.updateConfig(options)).rejects.toThrow();
    });

    it('11.6-UNIT-042: should handle API 404 error (resource not found)', async () => {
      const options: DonateConfigGetOptions = {
        channelId: 'nonexistent',
        output: 'table',
      };

      const apiError = new PolyVError('Request failed with status code 404', 'NOT_FOUND', 404);
      mockDonateService.getDonateConfig.mockRejectedValue(apiError);

      await expect(donateHandler.getConfig(options)).rejects.toThrow();
    });

    it('11.6-UNIT-043: should handle API 500 error (internal server error)', async () => {
      const options: DonateListOptions = {
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        output: 'table',
      };

      const apiError = new PolyVError('Request failed with status code 500', 'SERVER_ERROR', 500);
      mockDonateService.listRewardGift.mockRejectedValue(apiError);

      await expect(donateHandler.listRecords(options)).rejects.toThrow();
    });

    it('11.6-UNIT-044: should handle network timeout errors', async () => {
      const options: DonateConfigGetOptions = {
        channelId: '3151318',
        output: 'table',
      };

      const apiError = new PolyVError('timeout of 30000ms exceeded', 'TIMEOUT', -1);
      mockDonateService.getDonateConfig.mockRejectedValue(apiError);

      await expect(donateHandler.getConfig(options)).rejects.toThrow();
    });
  });
});
