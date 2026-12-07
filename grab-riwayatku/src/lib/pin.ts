/** PIN yang diminta sebelum mengubah atau menghapus catatan. */
const DEFAULT_PIN = '0000';

export const PIN_LENGTH = DEFAULT_PIN.length;

export function isCorrectPin(pin: string) {
  return pin === DEFAULT_PIN;
}
