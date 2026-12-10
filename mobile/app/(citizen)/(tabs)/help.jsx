import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { AppButton } from '../../../components/ui/AppButton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Icon } from '../../../components/ui/Icon';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { api } from '../../../services/api';

// Icon of each question by its words; any other question gets the help icon.
const FAQ_ICONS = [
  [/ubicaci|actualiza|mapa/i, 'my-location'],
  [/señal/i, 'signal-cellular-off'],
  [/domicilio|direcci/i, 'home'],
  [/no pas|report/i, 'report-problem'],
  [/hora|d[ií]a|calendario/i, 'schedule'],
  [/aviso|notifica/i, 'notifications-none'],
];

const iconFor = (question) =>
  FAQ_ICONS.find(([pattern]) => pattern.test(question))?.[1] ?? 'help-outline';

const normalize = (text) =>
  String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

function FaqItem({ faq, open, onToggle }) {
  return (
    <View className="overflow-hidden rounded-card bg-surface shadow-sm shadow-black/10 dark:border dark:border-divider dark:shadow-none">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={faq.question}
        className="min-h-[60px] flex-row items-center gap-3 px-4 py-3 active:opacity-70"
      >
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-container">
          <Icon name={iconFor(faq.question)} size={22} className="text-primary" />
        </View>
        <Text className="flex-1 font-sans-bold text-body text-on-surface">{faq.question}</Text>
        <Icon name={open ? 'expand-more' : 'chevron-right'} size={28} className="text-primary" />
      </Pressable>
      {open ? (
        <Text className="px-4 pb-4 font-sans text-body text-on-surface-variant">{faq.answer}</Text>
      ) : null}
    </View>
  );
}

/** Ayuda (ayuda.jpeg, FR-038): search, questions with icon and arrow, and "Contactar soporte". */
export default function HelpScreen() {
  const faqs = useQuery({ queryKey: ['help', 'faqs'], queryFn: () => api.get('/help/faqs') });
  const contact = useQuery({
    queryKey: ['help', 'contact'],
    queryFn: () => api.get('/help/contact'),
  });
  const [openId, setOpenId] = useState(null);
  const [search, setSearch] = useState('');
  const faqList = Array.isArray(faqs.data) ? faqs.data : [];
  const needle = normalize(search.trim());
  const shown = needle
    ? faqList.filter((faq) => normalize(`${faq.question} ${faq.answer}`).includes(needle))
    : faqList;
  const phone = contact.data?.phone;
  const email = contact.data?.email;

  function contactSupport() {
    const call = () => Linking.openURL(`tel:${phone}`).catch(() => {});
    const write = () => Linking.openURL(`mailto:${email}`).catch(() => {});
    if (!phone && !email) {
      Alert.alert(
        'Contactar soporte',
        'El servicio de limpia todavía no registra un teléfono o correo de contacto. Inténtalo más tarde.',
      );
    } else if (phone && email) {
      Alert.alert(
        'Contactar soporte',
        contact.data.officeHours ? `Horario de atención: ${contact.data.officeHours}` : undefined,
        [
          { text: 'Llamar', onPress: call },
          { text: 'Escribir correo', onPress: write },
          { text: 'Cancelar', style: 'cancel' },
        ],
      );
    } else if (phone) call();
    else write();
  }

  return (
    <Screen scroll>
      <ScreenHeader icon="headset-mic" title="Ayuda" subtitle="Preguntas frecuentes y contacto" />
      {/* The search only makes sense when there are questions. */}
      {faqList.length > 0 ? (
        <View className="min-h-control flex-row items-center rounded-full bg-surface px-4 shadow-md shadow-black/10 dark:border dark:border-divider dark:shadow-none">
          <Icon name="search" size={26} className="mr-2 text-primary" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar una pregunta…"
            placeholderClassName="text-on-surface-variant"
            accessibilityLabel="Buscar una pregunta"
            returnKeyType="search"
            className="min-h-control flex-1 font-sans text-body text-on-surface"
          />
        </View>
      ) : null}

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
        <EmptyState
          icon="help-outline"
          title="Aún no hay preguntas frecuentes"
          message="Escríbenos o llámanos desde la tarjeta de abajo."
        />
      ) : shown.length === 0 ? (
        <EmptyState icon="search-off" title="No encontramos esa pregunta" />
      ) : (
        <View className="gap-3">
          {shown.map((faq) => (
            <FaqItem
              key={faq.id}
              faq={faq}
              open={openId === faq.id}
              onToggle={() => setOpenId((current) => (current === faq.id ? null : faq.id))}
            />
          ))}
        </View>
      )}

      {/* Always visible: without contact data the button explains it instead of doing nothing. */}
      {!faqs.isLoading ? (
        <View className="flex-row items-center gap-4 rounded-card bg-primary-container p-5">
          <Icon name="headset-mic" size={48} className="text-primary" />
          <View className="flex-1 gap-3">
            <Text className="font-sans-bold text-body text-on-primary-container">
              ¿No encontraste lo que buscabas? Estamos aquí para ayudarte.
            </Text>
            <AppButton
              label="Contactar soporte"
              iconRight="arrow-forward"
              accessibilityHint="Llamar o escribir al servicio de limpia"
              onPress={contactSupport}
            />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
