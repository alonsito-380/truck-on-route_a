// Client-side checks with the same rules and Spanish messages as the API schemas.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same rules as the API, so most mistakes are caught before sending. */
export function validateRegister({ fullName, phone, email, password }) {
  const errors = {};
  if (fullName.trim().length < 2) errors.fullName = 'Escribe tu nombre';
  const digits = phone.replace(/[\s()-]/g, '');
  if (!/^\d{10}$/.test(digits) && !/^\+\d{11,15}$/.test(digits)) {
    errors.phone = 'Escribe un teléfono de 10 dígitos';
  }
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Escribe un correo válido';
  if (password.length < 8) errors.password = 'La contraseña debe tener al menos 8 caracteres';
  else if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(password) || !/\d/.test(password)) {
    errors.password = 'La contraseña debe tener al menos una letra y un número';
  }
  return errors;
}
