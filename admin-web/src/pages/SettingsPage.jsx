import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormError, FormField } from '../components/FormField';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { api } from '../services/api';

const SETTINGS_KEY = ['admin', 'settings'];

function SettingsForm({ settings, onSubmit, saving, saved, error }) {
  const [form, setForm] = useState({
    defaultAvgSpeedKmh: String(settings.defaultAvgSpeedKmh),
    privacyNoticeVersion: settings.privacyNoticeVersion,
    privacyNoticeText: settings.privacyNoticeText,
  });
  const fields = error?.fields ?? {};
  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  // Only what changed is sent; a new notice text needs a new version (the API checks it).
  function submit(event) {
    event.preventDefault();
    const body = {};
    const speed = Number(form.defaultAvgSpeedKmh);
    if (speed !== settings.defaultAvgSpeedKmh) body.defaultAvgSpeedKmh = speed;
    if (form.privacyNoticeVersion.trim() !== settings.privacyNoticeVersion) {
      body.privacyNoticeVersion = form.privacyNoticeVersion.trim();
    }
    if (form.privacyNoticeText.trim() !== settings.privacyNoticeText.trim()) {
      body.privacyNoticeText = form.privacyNoticeText.trim();
    }
    onSubmit(body);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-card bg-surface p-5">
        <h2 className="text-xl font-bold">Cálculo del tiempo de llegada</h2>
        <div className="max-w-xs">
          <FormField
            id="settings-speed"
            label="Velocidad promedio predeterminada (km/h)"
            type="number"
            min={3}
            max={60}
            step={0.5}
            hint="Se usa cuando aún no hay suficientes posiciones del camión y para el calendario."
            value={form.defaultAvgSpeedKmh}
            onChange={update('defaultAvgSpeedKmh')}
            error={fields.defaultAvgSpeedKmh}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-card bg-surface p-5">
        <h2 className="text-xl font-bold">Aviso de privacidad</h2>
        <p className="text-on-surface-variant">
          Al publicar una versión nueva, quienes se registren deberán aceptarla. Antes de usarlo con
          el público, el texto debe revisarlo el área jurídica del municipio.
        </p>
        <div className="max-w-xs">
          <FormField
            id="settings-notice-version"
            label="Versión"
            hint="Por ejemplo: 2026-11"
            value={form.privacyNoticeVersion}
            onChange={update('privacyNoticeVersion')}
            error={fields.privacyNoticeVersion}
          />
        </div>
        <FormField
          id="settings-notice-text"
          as="textarea"
          rows={16}
          label="Texto del aviso"
          value={form.privacyNoticeText}
          onChange={update('privacyNoticeText')}
          error={fields.privacyNoticeText}
        />
      </div>

      {error && !error.fields ? <FormError error={error} /> : null}
      <div className="flex items-center gap-3">
        <Button type="submit" loading={saving}>
          Guardar configuración
        </Button>
        {saved ? (
          <p role="status" className="text-primary">
            Configuración guardada
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** Configuración: default speed for the ETA and the privacy notice (version and text). */
export default function SettingsPage() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: () => api.get('/admin/settings') });
  const save = useMutation({
    mutationFn: (body) => api.patch('/admin/settings', body),
    onSuccess: (data) => queryClient.setQueryData(SETTINGS_KEY, data),
  });

  return (
    <section className="flex flex-col gap-4" aria-labelledby="settings-title">
      <PageHeader
        id="settings-title"
        title="Configuración"
        description="Velocidad estimada de los camiones y aviso de privacidad."
      />
      {settings.isLoading ? (
        <p role="status">Cargando…</p>
      ) : settings.error ? (
        <FormError error={settings.error} />
      ) : (
        <SettingsForm
          key={settings.dataUpdatedAt}
          settings={settings.data}
          onSubmit={(body) => save.mutate(body)}
          saving={save.isPending}
          saved={save.isSuccess}
          error={save.error}
        />
      )}
    </section>
  );
}
