import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { HiddenText } from '@/components/ui/hidden-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { isPreviewCapture } from '@/config/design-preview';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { placeProblems, type FaceMap } from '@/services/face-map';
import { SCORE_RED } from '@/utils/score-color';

const ASPECT = 1.15;
/** Hauteur de photo autour du visage (en nombre de hauteurs de visage). */
const FACE_ZOOM = 1.9;
const MAX_MARKERS = 6;

/**
 * La photo de l'utilisateur avec ses problemes poses dessus (points rouges).
 * Gratuit : on voit ou sont les problemes, mais leurs noms sont floutes.
 */
export function FaceProblemsMap({
  source,
  faceMap,
  problems,
  locked,
  onPress,
}: {
  source: ImageSourcePropType;
  faceMap: FaceMap;
  problems: string[];
  locked: boolean;
  onPress?: () => void;
}) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [width, setWidth] = useState(0);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (typeof source === 'number') {
      const asset = Image.resolveAssetSource(source);
      if (asset) setImageSize({ width: asset.width, height: asset.height });
      return;
    }
    const uri = !Array.isArray(source) && typeof source === 'object' ? source.uri : undefined;
    if (!uri) return;
    Image.getSize(uri, (w, h) => setImageSize({ width: w, height: h }), () => setImageSize(null));
  }, [source]);

  const placed = useMemo(() => placeProblems(problems.slice(0, MAX_MARKERS)), [problems]);

  const height = width * ASPECT;
  const layout = useMemo(() => {
    if (!width || !imageSize) return null;
    const { rect } = faceMap;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Zoom sur le visage, sans jamais laisser de vide autour de la photo.
    const scale = Math.max(height / (rect.height * FACE_ZOOM), width / imageSize.width, height / imageSize.height);
    const imgW = imageSize.width * scale;
    const imgH = imageSize.height * scale;
    const offsetX = Math.min(0, Math.max(width - imgW, width / 2 - cx * scale));
    const offsetY = Math.min(0, Math.max(height - imgH, height / 2 - cy * scale));
    return { scale, imgW, imgH, offsetX, offsetY };
  }, [width, height, imageSize, faceMap]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}>
      <Card style={styles.card}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Où sont tes problèmes</Text>
          {locked && <IconSymbol name="lock.fill" size={14} color={colors.textSecondary} />}
        </View>
        <View style={[styles.photo, { height: height || undefined, backgroundColor: colors.backgroundSecondary }]} onLayout={onLayout}>
          {layout && (
            <>
              <Image
                source={source}
                style={{ position: 'absolute', left: layout.offsetX, top: layout.offsetY, width: layout.imgW, height: layout.imgH }}
              />
              {placed.map((p, i) => {
                const point = faceMap.spots[p.spot];
                const x = point.x * layout.scale + layout.offsetX;
                const y = point.y * layout.scale + layout.offsetY;
                return <Marker key={`${p.spot}-${i}`} x={x} y={y} index={i + 1} delay={400 + i * 250} />;
              })}
            </>
          )}
        </View>
        <View style={styles.list}>
          {placed.map((p, i) => (
            <View
              key={`${p.spot}-row-${i}`}
              style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
            >
              <View style={styles.listIndex}>
                <Text style={styles.listIndexText}>{i + 1}</Text>
              </View>
              {locked ? (
                <View style={styles.listHidden}>
                  <HiddenText text={p.label} />
                </View>
              ) : (
                <Text style={[styles.listText, { color: colors.text }]} numberOfLines={1}>
                  {p.label}
                </Text>
              )}
              {locked && <IconSymbol name="lock.fill" size={13} color={colors.textSecondary} />}
            </View>
          ))}
        </View>
        {locked && (
          <Text style={[styles.footnote, { color: colors.textSecondary }]}>
            Débloque tes résultats pour voir chaque problème et comment le corriger.
          </Text>
        )}
      </Card>
    </Pressable>
  );
}

function Marker({ x, y, index, delay }: { x: number; y: number; index: number; delay: number }) {
  const appear = useRef(new Animated.Value(isPreviewCapture() ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(appear, { toValue: 1, duration: 350, delay, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, delay, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [appear, pulse, delay]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.marker, { left: x - DOT / 2, top: y - DOT / 2, opacity: appear }]}
    >
      <Animated.View style={[styles.ring, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      <View style={styles.dot}>
        <Text style={styles.dotText}>{index}</Text>
      </View>
    </Animated.View>
  );
}

const DOT = 22;

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  photo: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
  },
  footnote: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  marker: {
    position: 'absolute',
    width: DOT,
    height: DOT,
  },
  ring: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: DOT / 2,
    backgroundColor: SCORE_RED,
  },
  dot: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: DOT / 2,
    backgroundColor: SCORE_RED,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  list: {
    marginTop: 8,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  listIndex: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: SCORE_RED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listIndexText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  listText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  listHidden: {
    flex: 1,
  },
});
