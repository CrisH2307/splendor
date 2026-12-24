export type Sound =
  | 'tap' | 'gather' | 'return' | 'pin' | 'load' | 'gold' | 'turn' | 'deny'
  | 'kiln-shut' | 'kiln-roar' | 'kiln-open' | 'pot-home' | 'visit' | 'win' | 'lose';

/** All sound is made in the browser. Nothing plays before `wake` is called from a click or a key. */
export const audio = {
  wake(): void {},
  play(_sound: Sound): void {},
  setSound(_on: boolean): void {},
  setMusic(_on: boolean): void {},
};
