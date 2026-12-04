import { PolyVValidationError } from './errors';

/**
 * The rule that `channel create -p` and `channel update -p` apply to the channel
 * password: 6-16 characters, letters and digits only.
 *
 * The password endpoints (`channel password-update`, the teacher password of
 * `chat role teacher-update`) answer success for a value that the console's form
 * refuses and store it, so every command that writes a channel password applies
 * the rule here, before the request.
 *
 * The error carries the length only, never the refused value.
 */
export function validateChannelPassword(password: unknown): void {
  if (typeof password !== 'string') {
    throw new PolyVValidationError('Password must be a string', 'passwd', typeof password, 'validation_failed');
  }
  const length = password.length;
  if (length < 6 || length > 16) {
    throw new PolyVValidationError('Password must be 6-16 characters long', 'passwd', length, 'validation_failed');
  }
  if (!/^[a-zA-Z0-9]+$/.test(password)) {
    throw new PolyVValidationError('Password must contain only alphanumeric characters', 'passwd', length, 'validation_failed');
  }
}
