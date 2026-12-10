/**
 * @fileoverview The question settings of `lottery create`: answerType, perAnswerDuration and prizeInfo
 */

import { LotteryAnswerType, LotteryPrizeInfo, ReceiveInfoItem } from '../types/lottery';
import { parseJsonArray } from './api-command';

/**
 * The answer types the docs list for a question lottery
 */
const LOTTERY_ANSWER_TYPES: readonly string[] = ['pushQuestion', 'autonomyAnswer'];

/**
 * The claim steps a prize may have; the console's default is form
 */
const PRIZE_ACCEPT_TYPES: readonly string[] = ['form', 'link', 'qrCode'];

/**
 * The keys of a prize the API takes
 */
const PRIZE_KEYS: readonly string[] = [
  'prizeItem',
  'correctAnswerCount',
  'prizeName',
  'acceptType',
  'amount',
  'formInfo',
  'prizeUrl',
  'qrCode',
  'qrCodeTips',
  'thumbnail',
  'realPrice',
  'price',
  'hiddenWinnerAmount',
];

/**
 * The most prizes a question lottery takes (the console's dialog stops at ten)
 */
export const LOTTERY_PRIZE_LIMIT = 10;

/**
 * The most seconds to answer a question (the console's input stops here)
 */
export const LOTTERY_PER_ANSWER_DURATION_MAX_SECONDS = 9999;

/**
 * The most characters a prize grade or prize name takes (the console's inputs)
 */
const PRIZE_TEXT_MAX_LENGTH = 20;

export function validateLotteryAnswerType(value: string): LotteryAnswerType {
  if (!LOTTERY_ANSWER_TYPES.includes(value)) {
    throw new Error(`Answer type must be one of: ${LOTTERY_ANSWER_TYPES.join(', ')}`);
  }
  return value as LotteryAnswerType;
}

/**
 * Parses --prize-info: a JSON array of the prizes of a question lottery. A
 * prize is { prizeItem, correctAnswerCount, prizeName, amount } and the
 * settings of its claim step, which is form when acceptType is left out
 * @param value The JSON text
 * @returns The parsed prizes
 */
export function parseLotteryPrizeInfo(value: string): LotteryPrizeInfo[] {
  const parsed = parseJsonArray(value);
  if (parsed.length === 0 || parsed.length > LOTTERY_PRIZE_LIMIT) {
    throw new Error(`value must hold 1 to ${LOTTERY_PRIZE_LIMIT} prizes`);
  }
  return parsed.map((item, index) => parsePrize(item, `prize ${index + 1}`));
}

function parsePrize(item: unknown, name: string): LotteryPrizeInfo {
  const entry = item as Record<string, unknown> | null;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error(`${name} must be an object`);
  }
  const unknown = Object.keys(entry).filter((key) => !PRIZE_KEYS.includes(key));
  if (unknown.length > 0) {
    throw new Error(`${name} has unknown keys: ${unknown.join(', ')}`);
  }

  const acceptType = entry['acceptType'] === undefined
    ? 'form'
    : oneOf(entry['acceptType'], PRIZE_ACCEPT_TYPES, `${name} acceptType`);
  const prize: LotteryPrizeInfo = {
    prizeItem: text(entry, 'prizeItem', name),
    correctAnswerCount: count(entry, 'correctAnswerCount', name, 1),
    prizeName: text(entry, 'prizeName', name),
    acceptType: acceptType as LotteryPrizeInfo['acceptType'],
    amount: count(entry, 'amount', name, 1, 10000),
  };

  if (acceptType === 'form') {
    if (entry['formInfo'] !== undefined) prize.formInfo = formFields(entry['formInfo'], `${name} formInfo`);
  } else if (entry['formInfo'] !== undefined) {
    throw new Error(`${name} formInfo is only valid with acceptType form`);
  }

  if (acceptType === 'link') {
    if (!entry['prizeUrl']) throw new Error(`${name} needs prizeUrl with acceptType link`);
    prize.prizeUrl = String(entry['prizeUrl']);
  } else if (entry['prizeUrl'] !== undefined) {
    throw new Error(`${name} prizeUrl is only valid with acceptType link`);
  }

  if (acceptType === 'qrCode') {
    if (!entry['qrCode']) throw new Error(`${name} needs qrCode with acceptType qrCode`);
    prize.qrCode = String(entry['qrCode']);
    if (entry['qrCodeTips'] !== undefined) prize.qrCodeTips = String(entry['qrCodeTips']);
  } else if (entry['qrCode'] !== undefined || entry['qrCodeTips'] !== undefined) {
    throw new Error(`${name} qrCode and qrCodeTips are only valid with acceptType qrCode`);
  }

  if (entry['thumbnail'] !== undefined) prize.thumbnail = String(entry['thumbnail']);
  if (entry['realPrice'] !== undefined) prize.realPrice = price(entry['realPrice'], `${name} realPrice`);
  if (entry['price'] !== undefined) prize.price = price(entry['price'], `${name} price`);
  if (entry['hiddenWinnerAmount'] !== undefined) {
    prize.hiddenWinnerAmount = oneOf(entry['hiddenWinnerAmount'], ['Y', 'N'], `${name} hiddenWinnerAmount`) as 'Y' | 'N';
  }

  return prize;
}

function oneOf(value: unknown, allowed: readonly string[], label: string): string {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new Error(`${label} must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

function text(entry: Record<string, unknown>, key: string, name: string): string {
  const value = entry[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} needs a ${key}`);
  }
  if (value.trim().length > PRIZE_TEXT_MAX_LENGTH) {
    throw new Error(`${name} ${key} must be at most ${PRIZE_TEXT_MAX_LENGTH} characters`);
  }
  return value;
}

function count(entry: Record<string, unknown>, key: string, name: string, minimum: number, maximum?: number): number {
  const value = entry[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || (maximum !== undefined && value > maximum)) {
    throw new Error(maximum === undefined
      ? `${name} ${key} must be an integer from ${minimum}`
      : `${name} ${key} must be an integer from ${minimum} to ${maximum}`);
  }
  return value;
}

function price(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative number`);
  }
  return value;
}

function formFields(value: unknown, label: string): ReceiveInfoItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${label} must hold at least one field`);
  }
  return value.map((field, index) => {
    const item = field as Record<string, unknown> | null;
    if (!item || typeof item !== 'object' || Array.isArray(item)
      || typeof item['field'] !== 'string' || item['field'].trim() === ''
      || typeof item['tips'] !== 'string' || item['tips'].trim() === '') {
      throw new Error(`${label} entry ${index + 1} must be an object with field and tips`);
    }
    return item as unknown as ReceiveInfoItem;
  });
}
