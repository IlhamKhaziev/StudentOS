const CODES = {
  'auth/invalid-credential': 'wrongCredentials',
  'auth/wrong-password': 'wrongCredentials',
  'auth/user-not-found': 'wrongCredentials',
  'auth/invalid-email': 'invalidEmail',
  'auth/email-already-in-use': 'emailInUse',
  'auth/weak-password': 'weakPassword',
  'auth/too-many-requests': 'tooMany',
  'auth/network-request-failed': 'network',
  'auth/popup-closed-by-user': 'popupClosed',
  'auth/cancelled-popup-request': 'popupClosed',
  'auth/unauthorized-domain': 'domain',
  'auth/operation-not-allowed': 'disabled',
  'auth/user-disabled': 'userDisabled',
  'auth/account-exists-with-different-credential': 'otherMethod',
};

export const authErrorKey = (error) => `account.errors.${CODES[error?.code] || 'unknown'}`;
