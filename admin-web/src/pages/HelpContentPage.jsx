import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  MdAdd,
  MdArrowDownward,
  MdArrowUpward,
  MdDelete,
  MdEdit,
  MdHelpOutline,
  MdPublic,
  MdVisibilityOff,
} from 'react-icons/md';
import { ConfirmDialog, Dialog } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { ContactForm } from '../components/help/ContactForm';
import { FaqForm } from '../components/help/FaqForm';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { api } from '../services/api';

const FAQS_KEY = ['admin', 'faqs'];
const CONTACT_KEY = ['admin', 'contactInfo'];

/** Ayuda (FR-038): FAQs with their order and visibility, and the service's contact data. */
export default function HelpContentPage() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // { type: 'create' | 'edit' | 'delete', faq? }
  const close = () => setDialog(null);

  const faqs = useQuery({ queryKey: FAQS_KEY, queryFn: () => api.get('/admin/faqs') });
  const contact = useQuery({ queryKey: CONTACT_KEY, queryFn: () => api.get('/admin/contactInfo') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: FAQS_KEY });
  const list = faqs.data ?? [];

  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api.patch(`/admin/faqs/${id}`, body) : api.post('/admin/faqs', body),
    onSuccess: () => {
      refresh();
      close();
    },
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/faqs/${id}`),
    onSuccess: () => {
      refresh();
      close();
    },
  });
  // Moving one row renumbers the whole list 0..n-1 and saves the rows whose number changed.
  const move = useMutation({
    mutationFn: async ({ index, offset }) => {
      const reordered = [...list];
      const [item] = reordered.splice(index, 1);
      reordered.splice(index + offset, 0, item);
      const changed = reordered.filter((faq, position) => faq.position !== position);
      for (const faq of changed) {
        await api.patch(`/admin/faqs/${faq.id}`, { position: reordered.indexOf(faq) });
      }
    },
    onSettled: refresh,
  });
  const saveContact = useMutation({
    mutationFn: (body) => api.put('/admin/contactInfo', body),
    onSuccess: (data) => queryClient.setQueryData(CONTACT_KEY, data),
  });

  const open = (type, faq) => {
    save.reset();
    remove.reset();
    setDialog({ type, faq });
  };

  const columns = [
    {
      key: 'order',
      header: 'Orden',
      render: (faq) => {
        const index = list.indexOf(faq);
        return (
          <div className="flex items-center gap-1">
            <span className="w-6 text-center font-bold">{index + 1}</span>
            <Button
              variant="ghost"
              icon={MdArrowUpward}
              aria-label={`Subir "${faq.question}"`}
              disabled={index === 0 || move.isPending}
              onClick={() => move.mutate({ index, offset: -1 })}
            />
            <Button
              variant="ghost"
              icon={MdArrowDownward}
              aria-label={`Bajar "${faq.question}"`}
              disabled={index === list.length - 1 || move.isPending}
              onClick={() => move.mutate({ index, offset: 1 })}
            />
          </div>
        );
      },
    },
    { key: 'question', header: 'Pregunta', render: (faq) => <b>{faq.question}</b> },
    {
      key: 'isPublished',
      header: 'Visibilidad',
      render: (faq) => <Badge status={faq.isPublished ? 'published' : 'hidden'} />,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'text-right',
      render: (faq) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" icon={MdEdit} onClick={() => open('edit', faq)}>
            Editar
          </Button>
          <Button
            variant="ghost"
            icon={faq.isPublished ? MdVisibilityOff : MdPublic}
            onClick={() => save.mutate({ id: faq.id, body: { isPublished: !faq.isPublished } })}
          >
            {faq.isPublished ? 'Ocultar' : 'Publicar'}
          </Button>
          <Button variant="ghost" icon={MdDelete} onClick={() => open('delete', faq)}>
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  return (
    <section className="flex flex-col gap-6" aria-labelledby="help-title">
      <PageHeader
        id="help-title"
        title="Ayuda"
        description="Preguntas frecuentes y contacto que ven los ciudadanos en la app."
        stats={
          faqs.data
            ? [
                { label: 'Preguntas', value: list.length, icon: MdHelpOutline },
                {
                  label: 'Publicadas',
                  value: list.filter((faq) => faq.isPublished).length,
                  icon: MdPublic,
                },
              ]
            : []
        }
        action={
          <Button variant="secondary" icon={MdAdd} onClick={() => open('create')}>
            Agregar pregunta
          </Button>
        }
      />

      <DataTable
        caption="Preguntas frecuentes"
        columns={columns}
        rows={list}
        loading={faqs.isLoading}
        error={faqs.error ?? move.error}
        empty={{
          icon: MdHelpOutline,
          title: 'Aún no hay preguntas frecuentes',
          message: 'Agrega las dudas más comunes de los ciudadanos.',
        }}
      />

      <div className="flex flex-col gap-3 rounded-card bg-surface p-5">
        <h2 className="text-xl font-bold">Datos de contacto del servicio de limpia</h2>
        {contact.isLoading ? (
          <p role="status">Cargando…</p>
        ) : (
          <ContactForm
            key={contact.dataUpdatedAt}
            contact={contact.data}
            onSubmit={(body) => saveContact.mutate(body)}
            saving={saveContact.isPending}
            saved={saveContact.isSuccess}
            error={saveContact.error}
          />
        )}
      </div>

      <Dialog
        open={dialog?.type === 'create' || dialog?.type === 'edit'}
        title={dialog?.type === 'edit' ? 'Editar pregunta' : 'Agregar pregunta'}
        onClose={close}
      >
        <FaqForm
          key={dialog?.faq?.id ?? 'new'}
          faq={dialog?.type === 'edit' ? dialog.faq : null}
          nextPosition={list.length}
          onSubmit={(body) => save.mutate({ id: dialog.faq?.id, body })}
          onCancel={close}
          saving={save.isPending}
          error={save.error}
        />
      </Dialog>

      <ConfirmDialog
        open={dialog?.type === 'delete'}
        title="Eliminar pregunta"
        message={`"${dialog?.faq?.question}" dejará de aparecer en la app. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        danger
        loading={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(dialog.faq.id)}
        onCancel={close}
      />
    </section>
  );
}
