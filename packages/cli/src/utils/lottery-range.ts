/**
 * @fileoverview The lotteryRange settings that `lottery create` and `lottery update` share
 */

import { LotteryRangeOptions } from '../types/lottery';

/**
 * The request fields that make up the lotteryRange settings
 */
export const RANGE_KEYS = [
  'lotteryRange',
  'userLabels',
  'customGroupIds',
  'customGroupLotteryType',
  'customGroupLotteryAmount',
  'customGroupLotterySpecified',
] as const;

/**
 * The most IDs the API takes for userLabels and for customGroupIds
 */
const RANGE_ID_LIMIT = 10;

/**
 * Checks the lotteryRange settings against each other: userLabels belongs to
 * the userLabel range, the custom-group options to the customGroup range, and a
 * specified draw must name every custom group exactly once (the API answers 40218 otherwise)
 * @param range The range settings that were given
 * @returns The problems found; empty when the settings may be sent
 */
export function lotteryRangeErrors(range: LotteryRangeOptions): string[] {
  const errors: string[] = [];
  const userLabelsGiven = range.userLabels !== undefined;
  const customGroupGiven = range.customGroupIds !== undefined
    || range.customGroupLotteryType !== undefined
    || range.customGroupLotteryAmount !== undefined
    || range.customGroupLotterySpecified !== undefined;
  const customGroupIds = range.customGroupIds ?? [];

  if (range.lotteryRange === undefined) {
    if (userLabelsGiven) errors.push('--user-labels is only valid with --lottery-range userLabel');
    if (customGroupGiven) errors.push('the --custom-group-* options are only valid with --lottery-range customGroup');
    return errors;
  }

  if (range.lotteryRange === 'userLabel') {
    if (!userLabelsGiven || range.userLabels!.length === 0) {
      errors.push('--user-labels is required with --lottery-range userLabel');
    } else if (range.userLabels!.length > RANGE_ID_LIMIT) {
      errors.push(`--user-labels takes at most ${RANGE_ID_LIMIT} IDs`);
    }
  } else if (userLabelsGiven) {
    errors.push('--user-labels is only valid with --lottery-range userLabel');
  }

  if (range.lotteryRange !== 'customGroup') {
    if (customGroupGiven) errors.push('the --custom-group-* options are only valid with --lottery-range customGroup');
    return errors;
  }

  if (customGroupIds.length === 0) {
    errors.push('--custom-group-ids is required with --lottery-range customGroup');
  } else if (customGroupIds.length > RANGE_ID_LIMIT) {
    errors.push(`--custom-group-ids takes at most ${RANGE_ID_LIMIT} IDs`);
  }

  const lotteryType = range.customGroupLotteryType;
  if (lotteryType === 'average' && (range.customGroupLotteryAmount === undefined || range.customGroupLotteryAmount < 1)) {
    errors.push('--custom-group-lottery-amount must be a positive integer with --custom-group-lottery-type average');
  } else if (range.customGroupLotteryAmount !== undefined) {
    errors.push('--custom-group-lottery-amount is only valid with --custom-group-lottery-type average');
  }

  const specified = range.customGroupLotterySpecified;
  if (lotteryType === 'specified') {
    if (!specified || specified.length === 0) {
      errors.push('--custom-group-lottery-specified is required with --custom-group-lottery-type specified');
      return errors;
    }
    const ids = new Set<number>(customGroupIds);
    const specifiedIds = new Set<number>(specified.map((item) => item.customGroupId));
    const missing = customGroupIds.filter((id) => !specifiedIds.has(id));
    const unknown = [...specifiedIds].filter((id) => !ids.has(id));
    if (missing.length > 0 || unknown.length > 0 || specified.length !== specifiedIds.size) {
      errors.push('--custom-group-lottery-specified must name every ID of --custom-group-ids exactly once');
    }
    if (specified.some((item) => !Number.isInteger(item.amount) || item.amount < 1 || item.amount > 10000)) {
      errors.push('--custom-group-lottery-specified amounts must be integers from 1 to 10000');
    }
  } else if (specified !== undefined) {
    errors.push('--custom-group-lottery-specified is only valid with --custom-group-lottery-type specified');
  }

  return errors;
}

/**
 * Copies the lotteryRange settings that were given, leaving the others out so
 * the API keeps its own defaults
 * @param range The range settings that were given
 * @returns The settings to send
 */
export function pickRangeParams(range: LotteryRangeOptions): LotteryRangeOptions {
  return {
    ...(range.lotteryRange !== undefined ? { lotteryRange: range.lotteryRange } : {}),
    ...(range.userLabels !== undefined ? { userLabels: range.userLabels } : {}),
    ...(range.customGroupIds !== undefined ? { customGroupIds: range.customGroupIds } : {}),
    ...(range.customGroupLotteryType !== undefined ? { customGroupLotteryType: range.customGroupLotteryType } : {}),
    ...(range.customGroupLotteryAmount !== undefined ? { customGroupLotteryAmount: range.customGroupLotteryAmount } : {}),
    ...(range.customGroupLotterySpecified !== undefined ? { customGroupLotterySpecified: range.customGroupLotterySpecified } : {}),
  };
}
