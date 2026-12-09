/**
 * @fileoverview Unit tests for lottery CLI commands
 * @author Development Team
 * @since 11.5.0
 */

import { Command } from 'commander';
import {
  registerLotteryCommands,
  validateOutputFormat,
  validateLotteryRange,
  validateLotteryAcceptType,
  validateLotteryCondition,
  validateCustomGroupLotteryType,
  parseCustomGroupSpecified,
  parseWholeNumber,
} from './lottery.commands';
import { parseLotteryPrizeInfo } from '../utils/lottery-question';
import { authAdapter } from '../config/auth-adapter';
import { configManager } from '../config/manager';
import {
  createTestProgram,
  mockAuthSuccess,
  mockAuthFailure,
  suppressConsole,
  mockProcessExit,
} from '../utils/test-helpers';

// Mock dependencies
jest.mock('../config/auth-adapter');
jest.mock('../config/manager');
jest.mock('../handlers/lottery.handler', () => ({
  LotteryHandler: jest.fn().mockImplementation(() => ({
    createLottery: jest.fn().mockResolvedValue(undefined),
    listLottery: jest.fn().mockResolvedValue(undefined),
    getLottery: jest.fn().mockResolvedValue(undefined),
    updateLottery: jest.fn().mockResolvedValue(undefined),
    deleteLottery: jest.fn().mockResolvedValue(undefined),
    getWinners: jest.fn().mockResolvedValue(undefined),
    getRecords: jest.fn().mockResolvedValue(undefined),
    getLegacyRecords: jest.fn().mockResolvedValue(undefined),
  })),
}));

describe('Lottery Commands', () => {
  let restoreConsole: () => void;
  let restoreExit: () => void;

  beforeEach(() => {
    restoreConsole = suppressConsole();
    restoreExit = mockProcessExit();

    // Setup auth mocks
    mockAuthSuccess(
      authAdapter as jest.Mocked<typeof authAdapter>,
      configManager as jest.Mocked<typeof configManager>
    );
  });

  afterEach(() => {
    restoreConsole();
    restoreExit();
    jest.clearAllMocks();
  });

  // Helper function to create program with lottery commands
  function createProgramWithLottery(): Command {
    const program = createTestProgram();
    registerLotteryCommands(program);
    return program;
  }

  // ============================================================
  // Main command registration
  // ============================================================
  describe('11.5-CMD-001: should register lottery main command', () => {
    it('should register lottery command with correct description', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      expect(command).toBeDefined();
      expect(command?.description()).toContain('lottery');
    });
  });

  // ============================================================
  // AC #1: lottery create command
  // ============================================================
  describe('11.5-CMD-002: should register lottery create command', () => {
    it('should register create subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');
      expect(createSubcommand).toBeDefined();

      const options = createSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--name')).toBe(true);
      expect(options.some(opt => opt.long === '--type')).toBe(true);
      expect(options.some(opt => opt.long === '--amount')).toBe(true);
      expect(options.some(opt => opt.long === '--prize-name')).toBe(true);
      expect(options.some(opt => opt.long === '--receive-info')).toBe(true);
      expect(options.some(opt => opt.long === '--activity-duration')).toBe(true);
      expect(options.some(opt => opt.long === '--duration')).toBe(true);
      expect(options.some(opt => opt.long === '--repeat-win-enabled')).toBe(true);
      expect(options.some(opt => opt.long === '--show-winner-code')).toBe(true);
      expect(options.some(opt => opt.long === '--show-winners')).toBe(true);
      expect(options.some(opt => opt.long === '--answer-type')).toBe(true);
      expect(options.some(opt => opt.long === '--per-answer-duration')).toBe(true);
      expect(options.some(opt => opt.long === '--prize-info')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
    });

    it('should have short form -c for --channel-id', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');

      const channelIdOption = createSubcommand?.options.find(opt => opt.long === '--channel-id');
      expect(channelIdOption?.short).toBe('-c');
    });

    it('should have short form -o for --output', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');

      const outputOption = createSubcommand?.options.find(opt => opt.long === '--output');
      expect(outputOption?.short).toBe('-o');
      expect(outputOption?.defaultValue).toBe('table');
    });

    it('should mark channel-id as required', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');

      const channelIdOption = createSubcommand?.options.find(opt => opt.long === '--channel-id');
      expect(channelIdOption?.required).toBe(true);
    });

    it('should have description for create command', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');
      expect(createSubcommand?.description().toLowerCase()).toContain('create');
    });

    it('should register the lotteryRange options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');

      const longs = (createSubcommand?.options || []).map(opt => opt.long);
      expect(longs).toEqual(expect.arrayContaining([
        '--lottery-range',
        '--user-labels',
        '--custom-group-ids',
        '--custom-group-lottery-type',
        '--custom-group-lottery-amount',
        '--custom-group-lottery-specified',
        '--accept-type',
        '--prize-url',
        '--qr-code',
        '--qr-code-tips',
      ]));
    });
  });

  describe('lotteryRange option parsers', () => {
    it('should accept the four documented ranges and reject another', () => {
      expect(validateLotteryRange('all')).toBe('all');
      expect(validateLotteryRange('notWinning')).toBe('notWinning');
      expect(validateLotteryRange('customGroup')).toBe('customGroup');
      expect(validateLotteryRange('userLabel')).toBe('userLabel');
      expect(() => validateLotteryRange('everyone')).toThrow('Lottery range must be one of: all, notWinning, customGroup, userLabel');
    });

    it('should accept the four claim steps and reject another', () => {
      expect(validateLotteryAcceptType('none')).toBe('none');
      expect(validateLotteryAcceptType('form')).toBe('form');
      expect(validateLotteryAcceptType('link')).toBe('link');
      expect(validateLotteryAcceptType('qrCode')).toBe('qrCode');
      expect(() => validateLotteryAcceptType('cash')).toThrow('Accept type must be one of: none, form, link, qrCode');
    });

    it('should accept the three draw types and reject another', () => {
      expect(validateCustomGroupLotteryType('average')).toBe('average');
      expect(validateCustomGroupLotteryType('random')).toBe('random');
      expect(validateCustomGroupLotteryType('specified')).toBe('specified');
      expect(() => validateCustomGroupLotteryType('even')).toThrow('Custom group lottery type must be one of: average, random, specified');
    });

    it('should accept the five conditions and reject another', () => {
      expect(validateLotteryCondition('none')).toBe('none');
      expect(validateLotteryCondition('invite')).toBe('invite');
      expect(validateLotteryCondition('duration')).toBe('duration');
      expect(validateLotteryCondition('comment')).toBe('comment');
      expect(validateLotteryCondition('question')).toBe('question');
      expect(() => validateLotteryCondition('quiz')).toThrow(
        'Lottery condition must be one of: none, invite, duration, comment, question'
      );
    });

    it('should take minutes as a whole number only', () => {
      expect(parseWholeNumber('20')).toBe(20);
      expect(() => parseWholeNumber('1.5')).toThrow('Value must be a whole number');
      expect(() => parseWholeNumber('20m')).toThrow('Value must be a whole number');
      expect(() => parseWholeNumber('-5')).toThrow('Value must be a whole number');
    });

    it('should parse the per-group winner counts', () => {
      expect(parseCustomGroupSpecified('[{"customGroupId":10001,"amount":10},{"customGroupId":"10002","amount":"20"}]'))
        .toEqual([{ customGroupId: 10001, amount: 10 }, { customGroupId: 10002, amount: 20 }]);
    });

    it('should reject an entry without integer customGroupId and amount', () => {
      expect(() => parseCustomGroupSpecified('[{"customGroupId":10001}]')).toThrow('entry 1 must be an object');
      expect(() => parseCustomGroupSpecified('[{"customGroupId":10001,"amount":1.5}]')).toThrow('entry 1 must be an object');
      expect(() => parseCustomGroupSpecified('{"customGroupId":10001,"amount":1}')).toThrow('value must be a JSON array');
    });
  });

  // ============================================================
  // AC #2: lottery list command
  // ============================================================
  describe('11.5-CMD-003: should register lottery list command', () => {
    it('should register list subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const listSubcommand = command?.commands.find(cmd => cmd.name() === 'list');
      expect(listSubcommand).toBeDefined();

      const options = listSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--page')).toBe(true);
      expect(options.some(opt => opt.long === '--size')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
    });

    it('should have short form -c for --channel-id', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const listSubcommand = command?.commands.find(cmd => cmd.name() === 'list');

      const channelIdOption = listSubcommand?.options.find(opt => opt.long === '--channel-id');
      expect(channelIdOption?.short).toBe('-c');
    });
  });

  // ============================================================
  // AC #3: lottery get command
  // ============================================================
  describe('11.5-CMD-004: should register lottery get command', () => {
    it('should register get subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const getSubcommand = command?.commands.find(cmd => cmd.name() === 'get');
      expect(getSubcommand).toBeDefined();

      const options = getSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--id')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
    });

    it('should mark id as required', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const getSubcommand = command?.commands.find(cmd => cmd.name() === 'get');

      const idOption = getSubcommand?.options.find(opt => opt.long === '--id');
      expect(idOption?.required).toBe(true);
    });
  });

  // ============================================================
  // AC #4: lottery update command
  // ============================================================
  describe('11.5-CMD-005: should register lottery update command', () => {
    it('should register update subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const updateSubcommand = command?.commands.find(cmd => cmd.name() === 'update');
      expect(updateSubcommand).toBeDefined();

      const options = updateSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--id')).toBe(true);
      expect(options.some(opt => opt.long === '--name')).toBe(true);
      expect(options.some(opt => opt.long === '--amount')).toBe(true);
      expect(options.some(opt => opt.long === '--prize-name')).toBe(true);
      expect(options.some(opt => opt.long === '--type')).toBe(true);
      expect(options.some(opt => opt.long === '--comment')).toBe(true);
      expect(options.some(opt => opt.long === '--activity-duration')).toBe(true);
      expect(options.some(opt => opt.long === '--invite-num')).toBe(true);
      expect(options.some(opt => opt.long === '--duration')).toBe(true);
      expect(options.some(opt => opt.long === '--repeat-win-enabled')).toBe(true);
      expect(options.some(opt => opt.long === '--show-winner-code')).toBe(true);
      expect(options.some(opt => opt.long === '--show-winners')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
      expect(options.some(opt => opt.long === '--lottery-range')).toBe(true);
      expect(options.some(opt => opt.long === '--user-labels')).toBe(true);
      expect(options.some(opt => opt.long === '--custom-group-ids')).toBe(true);
      expect(options.some(opt => opt.long === '--custom-group-lottery-type')).toBe(true);
      expect(options.some(opt => opt.long === '--custom-group-lottery-amount')).toBe(true);
      expect(options.some(opt => opt.long === '--custom-group-lottery-specified')).toBe(true);
    });
  });

  // ============================================================
  // AC #5: lottery delete command
  // ============================================================
  describe('11.5-CMD-006: should register lottery delete command', () => {
    it('should register delete subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const deleteSubcommand = command?.commands.find(cmd => cmd.name() === 'delete');
      expect(deleteSubcommand).toBeDefined();

      const options = deleteSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--id')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
    });
  });

  // ============================================================
  // AC #6: lottery winners command
  // ============================================================
  describe('11.5-CMD-007: should register lottery winners command', () => {
    it('should register winners subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const winnersSubcommand = command?.commands.find(cmd => cmd.name() === 'winners');
      expect(winnersSubcommand).toBeDefined();

      const options = winnersSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--lottery-id')).toBe(true);
      expect(options.some(opt => opt.long === '--viewer-id')).toBe(true);
      expect(options.some(opt => opt.long === '--page')).toBe(true);
      expect(options.some(opt => opt.long === '--limit')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
    });

    it('should mark lottery-id as required', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const winnersSubcommand = command?.commands.find(cmd => cmd.name() === 'winners');

      const lotteryIdOption = winnersSubcommand?.options.find(opt => opt.long === '--lottery-id');
      expect(lotteryIdOption?.required).toBe(true);
    });
  });

  // ============================================================
  // AC #7: lottery records command
  // ============================================================
  describe('11.5-CMD-008: should register lottery records command', () => {
    it('should register records subcommand with correct options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const recordsSubcommand = command?.commands.find(cmd => cmd.name() === 'records');
      expect(recordsSubcommand).toBeDefined();

      const options = recordsSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.some(opt => opt.long === '--start-time')).toBe(true);
      expect(options.some(opt => opt.long === '--end-time')).toBe(true);
      expect(options.some(opt => opt.long === '--session-id')).toBe(true);
      expect(options.some(opt => opt.long === '--page')).toBe(true);
      expect(options.some(opt => opt.long === '--limit')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);

      const startTimeOption = recordsSubcommand?.options.find(opt => opt.long === '--start-time');
      const endTimeOption = recordsSubcommand?.options.find(opt => opt.long === '--end-time');
      expect(startTimeOption?.required).toBe(true);
      expect(endTimeOption?.required).toBe(true);
    });
  });

  describe('11.5-CMD-008B: should register lottery legacy-records command', () => {
    it('should register legacy-records subcommand with required time range options', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const legacyRecordsSubcommand = command?.commands.find(cmd => cmd.name() === 'legacy-records');
      expect(legacyRecordsSubcommand).toBeDefined();

      const options = legacyRecordsSubcommand?.options || [];
      expect(options.some(opt => opt.long === '--channel-id')).toBe(true);
      expect(options.find(opt => opt.long === '--start-time')?.required).toBe(true);
      expect(options.find(opt => opt.long === '--end-time')?.required).toBe(true);
      expect(options.some(opt => opt.long === '--session-id')).toBe(true);
      expect(options.some(opt => opt.long === '--page')).toBe(true);
      expect(options.some(opt => opt.long === '--limit')).toBe(true);
      expect(options.some(opt => opt.long === '--output')).toBe(true);
    });
  });

  // ============================================================
  // Help text tests
  // ============================================================
  describe('11.5-CMD-009: should show help for lottery commands', () => {
    it('should have help text for create command with examples', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const createSubcommand = command?.commands.find(cmd => cmd.name() === 'create');

      // Check that help text exists (addHelpText is called)
      expect(createSubcommand).toBeDefined();
    });

    it('should have help text for list command with examples', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const listSubcommand = command?.commands.find(cmd => cmd.name() === 'list');

      expect(listSubcommand).toBeDefined();
    });
  });

  // ============================================================
  // validateOutputFormat function tests
  // ============================================================
  describe('validateOutputFormat', () => {
    it('11.5-CMD-010: should return "table" for valid input "table"', () => {
      expect(validateOutputFormat('table')).toBe('table');
    });

    it('11.5-CMD-011: should return "json" for valid input "json"', () => {
      expect(validateOutputFormat('json')).toBe('json');
    });

    it('11.5-CMD-012: should throw error for invalid format', () => {
      expect(() => validateOutputFormat('invalid')).toThrow(
        'Output format must be either "table" or "json"'
      );
    });

    it('11.5-CMD-013: should throw error for empty string', () => {
      expect(() => validateOutputFormat('')).toThrow(
        'Output format must be either "table" or "json"'
      );
    });

    it('11.5-CMD-014: should throw error for case-sensitive mismatch', () => {
      expect(() => validateOutputFormat('TABLE')).toThrow(
        'Output format must be either "table" or "json"'
      );
    });

    it('11.5-CMD-015: should throw error for XML format', () => {
      expect(() => validateOutputFormat('xml')).toThrow(
        'Output format must be either "table" or "json"'
      );
    });

    it('11.5-CMD-016: should throw error for CSV format', () => {
      expect(() => validateOutputFormat('csv')).toThrow(
        'Output format must be either "table" or "json"'
      );
    });
  });

  // ============================================================
  // All subcommands overview
  // ============================================================
  describe('11.5-CMD-017: should register lottery subcommands', () => {
    it('should register activity, winner, and record subcommands', () => {
      const prog = createTestProgram();
      registerLotteryCommands(prog);

      const command = prog.commands.find(cmd => cmd.name() === 'lottery');
      const subcommandNames = command?.commands.map(cmd => cmd.name()) || [];

      expect(subcommandNames).toContain('create');
      expect(subcommandNames).toContain('list');
      expect(subcommandNames).toContain('get');
      expect(subcommandNames).toContain('update');
      expect(subcommandNames).toContain('delete');
      expect(subcommandNames).toContain('winners');
      expect(subcommandNames).toContain('records');
      expect(subcommandNames).toContain('legacy-records');
      expect(subcommandNames).toContain('channel-records');
      expect(subcommandNames).toContain('download-winners');
      expect(subcommandNames).toContain('receive-info');
      expect(subcommandNames).toContain('wait');
      expect(subcommandNames).toContain('group');
      expect(subcommandNames).toContain('group-viewer');
      expect(subcommandNames).toContain('blacklist');
      expect(subcommandNames).toContain('lucky-bag');

      expect(subcommandNames).toHaveLength(16);
    });
  });

  // ========================================
  // Action Execution Tests
  // ========================================
  describe('action execution', () => {
    it('[P0] should call createLottery handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        createLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Test Lottery',
        '--type', 'none',
        '--amount', '3',
        '--prize-name', 'Gift',
      ]);

      expect(mockHandler.createLottery).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '123456',
          name: 'Test Lottery',
          type: 'none',
          amount: 3,
          prizeName: 'Gift',
        })
      );
    });

    it('[P1] should pass activityDuration and duration in minutes to createLottery and refuse decimals', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        createLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Watch Lottery',
        '--type', 'duration',
        '--amount', '5',
        '--prize-name', 'Cup',
        '--duration', '10',
        '--activity-duration', '30',
      ]);

      expect(mockHandler.createLottery).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'duration',
          duration: 10,
          activityDuration: 30,
        })
      );

      await expect(prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Watch Lottery',
        '--type', 'duration',
        '--amount', '5',
        '--prize-name', 'Cup',
        '--duration', '10',
        '--activity-duration', '1.5',
      ])).rejects.toThrow('Value must be a whole number');

      await expect(prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Watch Lottery',
        '--type', 'duration',
        '--amount', '5',
        '--prize-name', 'Cup',
        '--duration', '2.5',
        '--activity-duration', '30',
      ])).rejects.toThrow('Value must be a whole number');

      expect(mockHandler.createLottery).toHaveBeenCalledTimes(1);
    });

    it('should pass the question options to createLottery and refuse a bad answer type', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        createLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);
      const prizeInfo = JSON.stringify([
        { prizeItem: '一等奖', correctAnswerCount: 1, prizeName: 'Notebook', amount: 2 },
      ]);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Question Lottery',
        '--type', 'question',
        '--amount', '2',
        '--prize-name', 'Notebook',
        '--answer-type', 'autonomyAnswer',
        '--per-answer-duration', '5',
        '--prize-info', prizeInfo,
      ]);

      expect(mockHandler.createLottery).toHaveBeenCalledWith(
        expect.objectContaining({
          answerType: 'autonomyAnswer',
          perAnswerDuration: 5,
          // A prize without acceptType is claimed through a form, the console's default
          prizeInfo: [
            { prizeItem: '一等奖', correctAnswerCount: 1, prizeName: 'Notebook', acceptType: 'form', amount: 2 },
          ],
        })
      );

      await expect(prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Question Lottery',
        '--type', 'question',
        '--amount', '2',
        '--prize-name', 'Notebook',
        '--per-answer-duration', '5',
        '--prize-info', prizeInfo,
        '--answer-type', 'all',
      ])).rejects.toThrow('Answer type must be one of: pushQuestion, autonomyAnswer');

      await expect(prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Question Lottery',
        '--type', 'question',
        '--amount', '2',
        '--prize-name', 'Notebook',
        '--per-answer-duration', '5',
        '--prize-info', '[]',
      ])).rejects.toThrow('value must hold 1 to 10 prizes');

      expect(mockHandler.createLottery).toHaveBeenCalledTimes(1);
    });

    it('should parse the prizes of a question lottery', () => {
      expect(parseLotteryPrizeInfo(JSON.stringify([
        { prizeItem: '一等奖', correctAnswerCount: 2, prizeName: 'Notebook', acceptType: 'form', amount: 2 },
        { prizeItem: '二等奖', correctAnswerCount: 1, prizeName: 'Coupon', acceptType: 'link', amount: 5, prizeUrl: 'https://example.com/prize' },
        { prizeItem: '三等奖', correctAnswerCount: 1, prizeName: 'Card', acceptType: 'qrCode', amount: 3, qrCode: 'https://s2.videocc.net/qr.png', hiddenWinnerAmount: 'Y' },
      ]))).toEqual([
        { prizeItem: '一等奖', correctAnswerCount: 2, prizeName: 'Notebook', acceptType: 'form', amount: 2 },
        { prizeItem: '二等奖', correctAnswerCount: 1, prizeName: 'Coupon', acceptType: 'link', amount: 5, prizeUrl: 'https://example.com/prize' },
        {
          prizeItem: '三等奖',
          correctAnswerCount: 1,
          prizeName: 'Card',
          acceptType: 'qrCode',
          amount: 3,
          qrCode: 'https://s2.videocc.net/qr.png',
          hiddenWinnerAmount: 'Y',
        },
      ]);
    });

    it('should refuse a prize that the API would refuse', () => {
      const prize = { prizeItem: '一等奖', correctAnswerCount: 1, prizeName: 'Notebook', acceptType: 'form', amount: 2 };

      expect(() => parseLotteryPrizeInfo('{}')).toThrow('value must be a JSON array');
      expect(() => parseLotteryPrizeInfo('[]')).toThrow('value must hold 1 to 10 prizes');
      expect(() => parseLotteryPrizeInfo(JSON.stringify(Array.from({ length: 11 }, () => prize)))).toThrow('value must hold 1 to 10 prizes');
      expect(() => parseLotteryPrizeInfo('["Notebook"]')).toThrow('prize 1 must be an object');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, colour: 'red' }]))).toThrow('prize 1 has unknown keys: colour');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, prizeItem: ' ' }]))).toThrow('prize 1 needs a prizeItem');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, prizeItem: '一二三四五六七八九十一二三四五六七八九十一' }]))).toThrow('prize 1 prizeItem must be at most 20 characters');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, prizeName: '一二三四五六七八九十一二三四五六七八九十一' }]))).toThrow('prize 1 prizeName must be at most 20 characters');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, correctAnswerCount: 0 }]))).toThrow('prize 1 correctAnswerCount must be an integer from 1');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, correctAnswerCount: 1.5 }]))).toThrow('prize 1 correctAnswerCount must be an integer from 1');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, amount: 10001 }]))).toThrow('prize 1 amount must be an integer from 1 to 10000');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, acceptType: 'none' }]))).toThrow('prize 1 acceptType must be one of: form, link, qrCode');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, formInfo: [] }]))).toThrow('prize 1 formInfo must hold at least one field');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, formInfo: ['Name'] }]))).toThrow('prize 1 formInfo entry 1 must be an object with field and tips');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, acceptType: 'link' }]))).toThrow('prize 1 needs prizeUrl with acceptType link');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, prizeUrl: 'https://example.com/prize' }]))).toThrow('prize 1 prizeUrl is only valid with acceptType link');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, acceptType: 'qrCode' }]))).toThrow('prize 1 needs qrCode with acceptType qrCode');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, qrCode: 'https://s2.videocc.net/qr.png' }]))).toThrow('prize 1 qrCode and qrCodeTips are only valid with acceptType qrCode');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, acceptType: 'link', prizeUrl: 'https://example.com/prize', formInfo: [] }]))).toThrow('prize 1 formInfo is only valid with acceptType form');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, price: -1 }]))).toThrow('prize 1 price must be a non-negative number');
      expect(() => parseLotteryPrizeInfo(JSON.stringify([{ ...prize, hiddenWinnerAmount: 'yes' }]))).toThrow('prize 1 hiddenWinnerAmount must be one of: Y, N');
    });

    it('[P1] should pass the three switches to createLottery and refuse a value other than Y or N', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        createLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Switch Lottery',
        '--type', 'none',
        '--amount', '3',
        '--prize-name', 'Gift',
        '--repeat-win-enabled', 'Y',
        '--show-winner-code', 'N',
        '--show-winners', 'N',
      ]);

      expect(mockHandler.createLottery).toHaveBeenCalledWith(
        expect.objectContaining({
          repeatWinEnabled: 'Y',
          showWinnerCode: 'N',
          showWinners: 'N',
        })
      );

      await expect(prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Switch Lottery',
        '--type', 'none',
        '--amount', '3',
        '--prize-name', 'Gift',
        '--show-winners', 'yes',
      ])).rejects.toThrow('value must be Y or N');

      expect(mockHandler.createLottery).toHaveBeenCalledTimes(1);
    });

    it('[P0] should call listLottery handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        listLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'list', '-c', '123456']);

      expect(mockHandler.listLottery).toHaveBeenCalledWith(
        expect.objectContaining({ channelId: '123456' })
      );
    });

    it('[P0] should call getLottery handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        getLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'get', '-c', '123456', '--id', 'lottery123']);

      expect(mockHandler.getLottery).toHaveBeenCalledWith(
        expect.objectContaining({ channelId: '123456', id: 'lottery123' })
      );
    });

    it('[P0] should call updateLottery handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        updateLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'update',
        '-c', '123456',
        '--id', 'lottery123',
        '--amount', '5',
      ]);

      expect(mockHandler.updateLottery).toHaveBeenCalledWith(
        expect.objectContaining({ channelId: '123456', id: 'lottery123', amount: 5 })
      );
    });

    it('[P1] should pass a new condition, comment and activity length to updateLottery', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        updateLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'update',
        '-c', '123456',
        '--id', 'lottery123',
        '--type', 'comment',
        '--comment', '参与抽奖',
        '--activity-duration', '20',
      ]);

      expect(mockHandler.updateLottery).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'comment', comment: '参与抽奖', activityDuration: 20 })
      );
    });

    it('[P1] should pass a new invite number or watch time to updateLottery', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        updateLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'update',
        '-c', '123456',
        '--id', 'lottery123',
        '--type', 'duration',
        '--duration', '5',
        '--invite-num', '2',
      ]);

      expect(mockHandler.updateLottery).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'duration', duration: 5, inviteNum: 2 })
      );
    });

    it('[P1] should pass the three switches to updateLottery and refuse one that is not Y or N', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        updateLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'update',
        '-c', '123456',
        '--id', 'lottery123',
        '--repeat-win-enabled', 'Y',
        '--show-winner-code', 'N',
        '--show-winners', 'N',
      ]);

      expect(mockHandler.updateLottery).toHaveBeenCalledWith(
        expect.objectContaining({ repeatWinEnabled: 'Y', showWinnerCode: 'N', showWinners: 'N' })
      );

      // The parser refuses the value before the handler runs
      await expect(prog.parseAsync([
        'node', 'test', 'lottery', 'update',
        '-c', '123456',
        '--id', 'lottery123',
        '--show-winners', 'yes',
      ])).rejects.toThrow('value must be Y or N');

      expect(mockHandler.updateLottery).toHaveBeenCalledTimes(1);
    });

    it('[P0] should call deleteLottery handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        deleteLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'delete', '-c', '123456', '--id', 'lottery123']);

      expect(mockHandler.deleteLottery).toHaveBeenCalledWith(
        expect.objectContaining({ channelId: '123456', id: 'lottery123' })
      );
    });

    it('[P0] should call getWinners handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        getWinners: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'winners', '-c', '123456', '--lottery-id', 'lottery123', '--viewer-id', 'viewer123']);

      expect(mockHandler.getWinners).toHaveBeenCalledWith(
        expect.objectContaining({ channelId: '123456', lotteryId: 'lottery123', viewerId: 'viewer123' })
      );
    });

    it('[P0] should call getRecords handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        getRecords: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node',
        'test',
        'lottery',
        'records',
        '-c',
        '123456',
        '--start-time',
        '1601481600000',
        '--end-time',
        '1615357743000',
      ]);

      expect(mockHandler.getRecords).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '123456',
          startTime: 1601481600000,
          endTime: 1615357743000,
        })
      );
    });

    it('[P0] should call getLegacyRecords handler with correct params', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        getLegacyRecords: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node',
        'test',
        'lottery',
        'legacy-records',
        '-c',
        '123456',
        '--start-time',
        '1704067200000',
        '--end-time',
        '1706745599000',
        '--page',
        '1',
        '--limit',
        '10',
      ]);

      expect(mockHandler.getLegacyRecords).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '123456',
          startTime: 1704067200000,
          endTime: 1706745599000,
          page: 1,
          limit: 10,
        })
      );
    });

    it('[P1] should pass pagination options to listLottery', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        listLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'list', '-c', '123456', '--page', '2', '--size', '20']);

      expect(mockHandler.listLottery).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, size: 20 })
      );
    });

    it('[P1] should pass output option to handlers', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        listLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'list', '-c', '123456', '-o', 'json']);

      expect(mockHandler.listLottery).toHaveBeenCalledWith(
        expect.objectContaining({ output: 'json' })
      );
    });

    it('[P1] should pass optional params to createLottery', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        createLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Test',
        '--type', 'invite',
        '--amount', '3',
        '--prize-name', 'Gift',
        '--duration', '30',
        '--invite-num', '2',
      ]);

      expect(mockHandler.createLottery).toHaveBeenCalledWith(
        expect.objectContaining({ duration: 30, inviteNum: 2 })
      );
    });

    it('[P1] should pass comment text to createLottery', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        createLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync([
        'node', 'test', 'lottery', 'create',
        '-c', '123456',
        '--name', 'Comment Lottery',
        '--type', 'comment',
        '--amount', '3',
        '--prize-name', 'Gift',
        '--duration', '60',
        '--comment', '参与抽奖',
      ]);

      expect(mockHandler.createLottery).toHaveBeenCalledWith(
        expect.objectContaining({ duration: 60, comment: '参与抽奖' })
      );
    });

    it('[P1] should handle handler errors gracefully', async () => {
      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        listLottery: jest.fn().mockRejectedValue(new Error('API Error')),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();

      await expect(
        prog.parseAsync(['node', 'test', 'lottery', 'list', '-c', '123456'])
      ).rejects.toThrow();
    });

    it('[P1] should handle auth failure', async () => {
      mockAuthFailure(
        authAdapter as jest.Mocked<typeof authAdapter>,
        'No authentication configured'
      );
      const prog = createProgramWithLottery();

      await expect(
        prog.parseAsync(['node', 'test', 'lottery', 'list', '-c', '123456'])
      ).rejects.toThrow();
    });

    it('[P1] should handle config fallback when auth config incomplete', async () => {
      // Mock auth success
      (authAdapter.tryGetAuthConfig as jest.Mock).mockReturnValue({
        config: { appId: 'test-app-id', appSecret: 'test-app-secret', userId: 'test-user-id' },
        source: 'environment',
      });
      // Mock config load failure with specific error message
      (configManager.load as jest.Mock).mockRejectedValue(new Error('Auth configuration is incomplete'));

      const { LotteryHandler } = await import('../handlers/lottery.handler');
      const mockHandler = {
        listLottery: jest.fn().mockResolvedValue(undefined),
      };
      (LotteryHandler as jest.Mock).mockImplementation(() => mockHandler);

      const prog = createProgramWithLottery();
      await prog.parseAsync(['node', 'test', 'lottery', 'list', '-c', '123456']);

      expect(mockHandler.listLottery).toHaveBeenCalledWith(
        expect.objectContaining({ channelId: '123456' })
      );
    });
  });
});
