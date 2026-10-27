// Client-side checks with the same rules and Spanish messages as the API schemas.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Password rule of the API: at least 8 characters, a letter and a number. */
export function passwordError(password) {
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(password) || !/\d/.test(password)) {
    return 'La contraseña debe tener al menos una letra y un número';
  }
  return null;
}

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
