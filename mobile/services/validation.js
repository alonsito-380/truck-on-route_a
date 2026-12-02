// Client-side checks with the same rules and Spanish messages as the API schemas.
import { passwordError } from './passwordRule';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The password rule is shared with the API and the panel (see passwordRule.js).
export { passwordError };

/** Name, phone and email, as in the sign-up and in Mi perfil. */
export function validateProfile({ fullName, phone, email }) {
  const errors = {};
  if (fullName.trim().length < 2) errors.fullName = 'Escribe tu nombre';
  const digits = phone.replace(/[\s()-]/g, '');
  if (!/^\d{10}$/.test(digits) && !/^\+\d{11,15}$/.test(digits)) {
    errors.phone = 'Escribe un teléfono de 10 dígitos';
  }
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Escribe un correo válido';
  return errors;
}

/** Same rules as the API, so most mistakes are caught before sending. */
export function validateRegister({ fullName, phone, email, password }) {
  const errors = validateProfile({ fullName, phone, email });
  const badPassword = passwordError(password);
  if (badPassword) errors.password = badPassword;
  return errors;
}
