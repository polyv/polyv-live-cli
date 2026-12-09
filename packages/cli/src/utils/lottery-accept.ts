/**
 * @fileoverview The acceptType settings that `lottery create` and `lottery update` share
 */

import { LotteryAcceptOptions, ReceiveInfoItem } from '../types/lottery';

/**
 * The claim steps the docs list for acceptType
 */
const LOTTERY_ACCEPT_TYPES: readonly string[] = ['none', 'form', 'link', 'qrCode'];

/**
 * The form a conditional lottery makes the winner fill when none is given
 */
export const DEFAULT_ACCEPT_FORM_INFO: ReceiveInfoItem[] = [
  { type: 'userName', field: 'Name', tips: 'Please enter name', required: true },
];

/**
 * Checks the acceptType settings against each other and against the lottery
 * condition: the docs require acceptType for every condition but none, a link
 * needs its URL and a QR code needs its image
 * @param accept The accept settings that were given
 * @param condition The lottery condition; undefined while it is not known, as in `lottery update` before the activity is read
 * @returns The problems found; empty when the settings may be sent
 */
export function lotteryAcceptErrors(accept: LotteryAcceptOptions, condition?: string): string[] {
  const errors: string[] = [];
  const acceptType = accept.acceptType;

  if (acceptType === undefined) {
    if (accept.prizeUrl !== undefined) errors.push('--prize-url is only valid with --accept-type link');
    if (accept.qrCode !== undefined || accept.qrCodeTips !== undefined) {
      errors.push('--qr-code and --qr-code-tips are only valid with --accept-type qrCode');
    }
    return errors;
  }

  if (condition === 'none') errors.push('--accept-type applies only to a --type other than none');
  if (!LOTTERY_ACCEPT_TYPES.includes(acceptType)) {
    errors.push(`acceptType must be one of: ${LOTTERY_ACCEPT_TYPES.join(', ')}`);
  }

  if (acceptType === 'link') {
    if (!accept.prizeUrl) errors.push('--prize-url is required with --accept-type link');
  } else if (accept.prizeUrl !== undefined) {
    errors.push('--prize-url is only valid with --accept-type link');
  }

  if (acceptType === 'qrCode') {
    if (!accept.qrCode) errors.push('--qr-code is required with --accept-type qrCode');
  } else if (accept.qrCode !== undefined || accept.qrCodeTips !== undefined) {
    errors.push('--qr-code and --qr-code-tips are only valid with --accept-type qrCode');
  }

  return errors;
}

/**
 * The request fields of the acceptType settings. A form goes without its
 * field list: the service fills the form in
 * @param accept The accept settings that were given
 * @returns The fields to send; empty when no acceptType was given
 */
export function pickAcceptParams(accept: LotteryAcceptOptions): LotteryAcceptOptions {
  switch (accept.acceptType) {
    case undefined:
      return {};
    case 'form':
      return { acceptType: 'form' };
    case 'link':
      return { acceptType: 'link', ...(accept.prizeUrl !== undefined ? { prizeUrl: accept.prizeUrl } : {}) };
    case 'qrCode':
      return {
        acceptType: 'qrCode',
        ...(accept.qrCode !== undefined ? { qrCode: accept.qrCode } : {}),
        ...(accept.qrCodeTips !== undefined ? { qrCodeTips: accept.qrCodeTips } : {}),
      };
    default:
      return { acceptType: 'none' };
  }
}
