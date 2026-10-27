import { useState } from 'react';
import { FormError, FormField } from '../FormField';
import { Button } from '../ui/Button';

/** Phone, email and office hours of the cleaning service, shown in the app's Ayuda tab. */
export function ContactForm({ contact, onSubmit, saving, saved, error }) {
  const [form, setForm] = useState({
    phone: contact?.phone ?? '',
    email: contact?.email ?? '',
    officeHours: contact?.officeHours ?? '',
  });
  const fields = error?.fields ?? {};
  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  function submit(event) {
    event.preventDefault();
    const body = { phone: form.phone.trim(), email: form.email.trim() };
    if (form.officeHours.trim()) body.officeHours = form.officeHours.trim();
    onSubmit(body);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 md:grid-cols-3">
      <FormField
        id="contact-phone"
        label="Teléfono"
        type="tel"
        value={form.phone}
        onChange={update('phone')}
        error={fields.phone}
        required
      />
      <FormField
        id="contact-email"
        label="Correo electrónico"
        type="email"
        value={form.email}
        onChange={update('email')}
        error={fields.email}
        required
      />
      <FormField
        id="contact-hours"
        label="Horario de atención"
        hint="Opcional. Por ejemplo: lunes a viernes de 8:00 a 15:00"
        value={form.officeHours}
        onChange={update('officeHours')}
        error={fields.officeHours}
      />
      <div className="flex items-center gap-3 md:col-span-3">
        <Button type="submit" loading={saving}>
          Guardar datos de contacto
        </Button>
        {saved ? (
          <p role="status" className="text-primary">
            Datos guardados
          </p>
        ) : null}
      </div>
      {error && !error.fields ? (
        <div className="md:col-span-3">
          <FormError error={error} />
        </div>
      ) : null}
    </form>
  );
}
