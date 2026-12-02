import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { AppButton } from '../../../components/ui/AppButton';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Icon } from '../../../components/ui/Icon';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { api } from '../../../services/api';

function FaqItem({ faq, open, onToggle }) {
  return (
    <View className="border-b border-outline">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={faq.question}
        className="min-h-[56px] flex-row items-center gap-3 py-3 active:opacity-70"
      >
        <Text className="flex-1 font-sans-bold text-body text-on-surface">{faq.question}</Text>
        <Icon name={open ? 'expand-less' : 'expand-more'} className="text-primary" />
      </Pressable>
      {open ? (
        <Text className="pb-4 font-sans text-body text-on-surface-variant">{faq.answer}</Text>
      ) : null}
    </View>
  );
}

/** Ayuda (FR-038): FAQs as an accordion and the cleaning service's phone and email. */
export default function HelpScreen() {
  const faqs = useQuery({ queryKey: ['help', 'faqs'], queryFn: () => api.get('/help/faqs') });
  const contact = useQuery({
    queryKey: ['help', 'contact'],
    queryFn: () => api.get('/help/contact'),
  });
  const [openId, setOpenId] = useState(null);
  const faqList = Array.isArray(faqs.data) ? faqs.data : [];
  const phone = contact.data?.phone;
  const email = contact.data?.email;

  return (
    <Screen scroll>
      <ScreenHeader title="Ayuda" subtitle="Preguntas frecuentes y contacto" />
      {faqs.isLoading ? (
        <ActivityIndicator size="large" accessibilityLabel="Cargando la ayuda" />
      ) : faqs.error ? (
        <EmptyState
          icon="cloud-off"
          title="No pudimos cargar la ayuda"
          message={faqs.error.message}
          actionLabel="Reintentar"
          onAction={() => faqs.refetch()}
        />
      ) : faqList.length === 0 ? (
        <EmptyState icon="help-outline" title="Aún no hay preguntas frecuentes" />
      ) : (
        <Card className="py-1">
          {faqList.map((faq) => (
            <FaqItem
              key={faq.id}
              faq={faq}
              open={openId === faq.id}
              onToggle={() => setOpenId((current) => (current === faq.id ? null : faq.id))}
            />
          ))}
        </Card>
      )}

      {phone || email ? (
        <Card className="gap-3">
          <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
            Servicio de limpia
          </Text>
          {contact.data.officeHours ? (
            <Text className="font-sans text-body text-on-surface-variant">
              {`Horario de atención: ${contact.data.officeHours}`}
            </Text>
          ) : null}
          {phone ? (
            <AppButton
              label="Llamar"
              icon="call"
              accessibilityHint={`Llama al ${phone}`}
              onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
            />
          ) : null}
          {email ? (
            <AppButton
              label="Escribir correo"
              icon="mail-outline"
              variant="secondary"
              accessibilityHint={`Escribe a ${email}`}
              onPress={() => Linking.openURL(`mailto:${email}`).catch(() => {})}
            />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
