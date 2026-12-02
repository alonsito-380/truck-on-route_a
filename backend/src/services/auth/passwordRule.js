// Password rule shared by the API, the app and the panel. The three copies must stay identical:
//   backend/src/services/auth/passwordRule.js
//   mobile/services/passwordRule.js
//   admin-web/src/utils/passwordRule.js
// (tests/unit/services/passwordRule.test.js in the backend checks that they match).
//
// A letter is a–z or A–Z, upper or lower case, or an accented Latin letter (á, É, ñ, Ü…).
// The accented ones are written as \u escapes so the rule never depends on the file encoding.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const PASSWORD_LETTER = /[A-Za-zÀ-ÖØ-öø-ÿ]/;
export const PASSWORD_DIGIT = /[0-9]/;

export const PASSWORD_MESSAGES = {
  required: 'Escribe una contraseña',
  min: 'La contraseña debe tener al menos 8 caracteres',
  max: 'La contraseña no puede tener más de 72 caracteres',
  letter: 'La contraseña debe tener al menos una letra',
  digit: 'La contraseña debe tener al menos un número',
};

/** The first rule the password breaks, as a message in Spanish, or null when it is valid. */
export function passwordError(password) {
  if (typeof password !== 'string') return PASSWORD_MESSAGES.required;
  if (password.length < PASSWORD_MIN_LENGTH) return PASSWORD_MESSAGES.min;
  if (password.length > PASSWORD_MAX_LENGTH) return PASSWORD_MESSAGES.max;
  if (!PASSWORD_LETTER.test(password)) return PASSWORD_MESSAGES.letter;
  if (!PASSWORD_DIGIT.test(password)) return PASSWORD_MESSAGES.digit;
  return null;
}
