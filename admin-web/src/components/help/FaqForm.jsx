import { useState } from 'react';
import { FormError, FormField } from '../FormField';
import { Button } from '../ui/Button';

/** Create or edit a frequently asked question. New ones go last. */
export function FaqForm({ faq, nextPosition, onSubmit, onCancel, saving, error }) {
  const [form, setForm] = useState({
    question: faq?.question ?? '',
    answer: faq?.answer ?? '',
    isPublished: faq?.isPublished ?? true,
  });
  const fields = error?.fields ?? {};

  function submit(event) {
    event.preventDefault();
    const body = {
      question: form.question.trim(),
      answer: form.answer.trim(),
      isPublished: form.isPublished,
    };
    if (!faq) body.position = nextPosition;
    onSubmit(body);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField
        id="faq-question"
        label="Pregunta"
        value={form.question}
        onChange={(event) => setForm((f) => ({ ...f, question: event.target.value }))}
        error={fields.question}
        required
      />
      <FormField
        id="faq-answer"
        as="textarea"
        rows={5}
        label="Respuesta"
        value={form.answer}
        onChange={(event) => setForm((f) => ({ ...f, answer: event.target.value }))}
        error={fields.answer}
        required
      />
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={form.isPublished}
          onChange={(event) => setForm((f) => ({ ...f, isPublished: event.target.checked }))}
        />
        Publicada (los ciudadanos la ven en la app)
      </label>
      {error && !error.fields ? <FormError error={error} /> : null}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          {faq ? 'Guardar cambios' : 'Agregar pregunta'}
        </Button>
      </div>
    </form>
  );
}
