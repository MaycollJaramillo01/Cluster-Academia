import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { Badge } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

// YouTube exige un Referer https://<id de la app>. Sin él el reproductor responde error 153.
const APP_ORIGIN = 'https://marketing.cluster.academia';

function isYouTube(url: string) {
  return /youtube\.com|youtube-nocookie\.com|youtu\.be/i.test(url);
}

function youtubePlayerHtml(url: string) {
  const embed = new URL(url);
  embed.searchParams.set('playsinline', '1');
  embed.searchParams.set('rel', '0');
  const src = embed.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<!DOCTYPE html><html><head><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;background:#0E0E0E}iframe{width:100%;height:100%;border:0}</style></head><body><iframe src="${src}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
}

interface VideoPlayerProps {
  title: string;
  sectionTitle: string;
  durationLabel: string;
  videoUrl: string;
  videoType?: 'embed' | 'direct' | 'none';
  tall?: boolean;
}

export function VideoPlayer({
  title,
  sectionTitle,
  durationLabel,
  videoUrl,
  videoType = 'none',
  tall = false,
}: VideoPlayerProps) {
  const { colors, styles } = useStyles();
  const height = tall ? 400 : 240;

  if (videoUrl) {
    if (Platform.OS === 'web') {
      if (videoType === 'direct') {
        return (
          <View style={[styles.playerWrap, { height }]}>
            {React.createElement('video', {
              src: videoUrl,
              controls: true,
              playsInline: true,
              style: { width: '100%', height: '100%', backgroundColor: '#0E0E0E', display: 'block' },
            })}
          </View>
        );
      }
      return (
        <View style={[styles.playerWrap, { height }]}>
          {React.createElement('iframe', {
            src: videoUrl,
            title,
            referrerPolicy: 'strict-origin-when-cross-origin',
            allow: 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture',
            allowFullScreen: true,
            style: { width: '100%', height: '100%', border: 0, backgroundColor: '#0E0E0E', display: 'block' },
          })}
        </View>
      );
    }

    // iOS / Android: reproducción nativa embebida dentro de la app (Bunny Stream, YouTube, Vimeo o MP4).
    const safeUrl = videoUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const youtube = videoType !== 'direct' && isYouTube(videoUrl);
    const source = youtube
      ? { html: youtubePlayerHtml(videoUrl), baseUrl: APP_ORIGIN }
      : videoType === 'direct'
        ? {
            html: `<!doctype html><html><body style="margin:0;background:#0E0E0E;display:flex;align-items:center;justify-content:center;height:100vh;"><video src="${safeUrl}" controls playsinline style="width:100%;height:100%;object-fit:contain;"></video></body></html>`,
            baseUrl: APP_ORIGIN,
          }
        : { uri: videoUrl, headers: { Referer: APP_ORIGIN } };

    return (
      <View style={[styles.playerWrap, { height }]}>
        <WebView
          source={source}
          style={styles.webview}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
        />
      </View>
    );
  }

  return (
    <View style={[styles.fallbackFrame, { height }]}>
      <Badge label={sectionTitle} tone="dark" />
      <View style={styles.playBtn}>
        <Ionicons name="play" size={28} color={colors.onBrand} />
      </View>
      <Text style={styles.caption}>{durationLabel || 'Clase práctica'}</Text>
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  playerWrap: {
    width: '100%',
    backgroundColor: colors.brand,
    overflow: 'hidden',
    borderRadius: radius.banner,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  fallbackFrame: {
    width: '100%',
    backgroundColor: colors.sky,
    padding: spacing.lg,
    justifyContent: 'space-between',
    borderRadius: radius.banner,
  },
  playBtn: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    ...typography.label,
    color: colors.onSky,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
