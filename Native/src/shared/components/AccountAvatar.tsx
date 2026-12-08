import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { type AppColors, colors } from '@/shared/theme/tokens';

function initialsFrom(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function AccountAvatar({
  name,
  photoUrl,
  size,
}: {
  name?: string;
  photoUrl?: string;
  size: number;
}) {
  const { colors, styles } = useStyles();
  const photo = photoUrl && /^https?:\/\//i.test(photoUrl) ? photoUrl : '';
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  if (photo) {
    return <Image source={{ uri: photo }} style={[styles.photo, dimension]} accessibilityLabel={name || 'Foto de perfil'} />;
  }

  const initials = initialsFrom(name || '');
  if (!initials) {
    return <Ionicons name="person-outline" size={size} color={colors.muted} />;
  }

  return (
    <View style={[styles.fallback, dimension]}>
      <Text style={[styles.initials, { fontSize: Math.max(10, Math.round(size * 0.38)) }]}>{initials}</Text>
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  photo: {
    backgroundColor: colors.primarySoft,
  },
  fallback: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.white,
    fontWeight: '700',
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
