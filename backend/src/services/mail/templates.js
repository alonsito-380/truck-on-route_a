import { PASSWORD_RESET_MINUTES } from '../../config/constants.js';

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Email with the 6-digit code to reset the password (FR-004). */
export function passwordResetCode({ fullName, code }) {
  const greeting = fullName ? `Hola, ${fullName}:` : 'Hola:';
  const text = [
    greeting,
    '',
    `Tu código para restablecer la contraseña es ${code}; vence en ${PASSWORD_RESET_MINUTES} minutos.`,
    '',
    'Si tú no lo pediste, ignora este correo: tu contraseña no cambia.',
    '',
    'Truck On Route',
  ].join('\n');
  const html = `<p>${escapeHtml(greeting)}</p>
<p>Tu código para restablecer la contraseña es
<strong style="font-size:24px;letter-spacing:4px">${code}</strong>;
vence en ${PASSWORD_RESET_MINUTES} minutos.</p>
<p>Si tú no lo pediste, ignora este correo: tu contraseña no cambia.</p>
<p>Truck On Route</p>`;
  return { subject: 'Tu código para restablecer la contraseña', text, html };
}
