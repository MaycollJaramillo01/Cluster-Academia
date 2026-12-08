import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useApplicationMutation } from '@/features/content/hooks/useContent';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const SECTIONS: { title: string; detail: string; fields: { name: string; label: string; long?: boolean }[] }[] = [
  {
    title: 'Datos básicos',
    detail: 'Nombre y correo son obligatorios.',
    fields: [
      { name: 'photo_url', label: 'Foto (URL)' },
      { name: 'birth_date', label: 'Fecha de nacimiento' },
      { name: 'birth_place', label: 'Lugar de nacimiento' },
      { name: 'nationality', label: 'Nacionalidad' },
      { name: 'identity_number', label: 'Identidad' },
      { name: 'gender', label: 'Género' },
      { name: 'marital_status', label: 'Estado civil' },
    ],
  },
  {
    title: 'Contacto',
    detail: 'Cómo te localiza el equipo.',
    fields: [
      { name: 'phone', label: 'Teléfono' },
      { name: 'alt_contact', label: 'Contacto alterno' },
      { name: 'address', label: 'Dirección' },
      { name: 'social_media', label: 'Redes' },
    ],
  },
  {
    title: 'Formación y trabajo',
    detail: 'Tu experiencia y lo que aportas.',
    fields: [
      { name: 'education_level', label: 'Nivel de estudios' },
      { name: 'profession', label: 'Profesión' },
      { name: 'occupation', label: 'Ocupación' },
      { name: 'workplace', label: 'Lugar de trabajo' },
      { name: 'skills', label: 'Habilidades', long: true },
      { name: 'org_value', label: 'Qué aportas a la organización', long: true },
    ],
  },
  {
    title: 'Salud',
    detail: 'Opcional. Solo lo ve el equipo de la academia.',
    fields: [
      { name: 'blood_type', label: 'Tipo de sangre' },
      { name: 'height_weight', label: 'Estatura y peso' },
      { name: 'medical_condition', label: 'Condición médica' },
      { name: 'allergies', label: 'Alergias' },
    ],
  },
  {
    title: 'Sobre ti',
    detail: 'Para conocerte mejor.',
    fields: [
      { name: 'favorite_colors', label: 'Colores favoritos' },
      { name: 'favorite_food', label: 'Comida favorita' },
      { name: 'favorite_dessert', label: 'Postre favorito' },
      { name: 'hobby', label: 'Pasatiempo' },
    ],
  },
  {
    title: 'Declaración',
    detail: 'Confirma que los datos son correctos.',
    fields: [
      { name: 'signature', label: 'Firma' },
      { name: 'declaration_date', label: 'Fecha de la declaración' },
    ],
  },
];

export default function FichaScreen() {
  const { colors, styles } = useStyles();
  const apply = useApplicationMutation();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const setField = (name: string, value: string) => setFields((current) => ({ ...current, [name]: value }));

  return (
    <Screen>
      <SectionHeader
        eyebrow="Registro de asociados · Cluster"
        title="Ficha de asociado"
        subtitle="Solicita tu alta como asociado. El equipo revisa cada ficha. Solo el nombre y el correo son obligatorios."
      />
      {sent ? (
        <Card>
          <Text style={styles.title}>Ficha enviada.</Text>
          <Text style={styles.detail}>El equipo de la academia la revisará.</Text>
        </Card>
      ) : (
        <View style={styles.stack}>
          <Card style={styles.card}>
            <Text style={styles.title}>Datos de contacto</Text>
            <Field label="Nombre completo" value={fullName} onChange={setFullName} />
            <Field label="Correo" value={email} onChange={setEmail} />
          </Card>
          {SECTIONS.map((section) => (
            <Card key={section.title} style={styles.card}>
              <Text style={styles.title}>{section.title}</Text>
              <Text style={styles.detail}>{section.detail}</Text>
              {section.fields.map((field) => (
                <Field
                  key={field.name}
                  label={field.label}
                  value={fields[field.name] || ''}
                  long={field.long}
                  onChange={(value) => setField(field.name, value)}
                />
              ))}
            </Card>
          ))}
          <Button
            label="Enviar ficha"
            variant="primary"
            loading={apply.isPending}
            onPress={() =>
              apply.mutate(
                { email: email.trim(), fullName: fullName.trim(), fields },
                { onSuccess: () => setSent(true) },
              )
            }
          />
        </View>
      )}
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  long,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  long?: boolean;
}) {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline={long}
        placeholder={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, long && styles.long]}
      />
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  stack: { gap: spacing.lg },
  card: { gap: spacing.md },
  title: { ...typography.h3, color: colors.ink },
  detail: { ...typography.bodySm, color: colors.muted },
  field: { gap: spacing.xs },
  label: { ...typography.label, color: colors.ink },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.ink,
  },
  long: { minHeight: 96, textAlignVertical: 'top' },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
