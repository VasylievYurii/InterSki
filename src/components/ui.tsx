import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { fonts, palette, space, useTheme } from '@/theme';

// ---------- Text ----------

const variants = {
  hero: { size: 34, font: fonts.black, lh: 1.05 },
  title: { size: 26, font: fonts.bold, lh: 1.15 },
  heading: { size: 19, font: fonts.bold, lh: 1.2 },
  body: { size: 16, font: fonts.regular, lh: 1.4 },
  label: { size: 15, font: fonts.semibold, lh: 1.3 },
  caption: { size: 13, font: fonts.regular, lh: 1.3 },
} as const;

export type TxtVariant = keyof typeof variants;

export function Txt({
  variant = 'body',
  color,
  muted,
  style,
  ...rest
}: TextProps & { variant?: TxtVariant; color?: string; muted?: boolean }) {
  const t = useTheme();
  const v = variants[variant];
  const size = Math.round(v.size * t.fontScale);
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: v.font,
          fontSize: size,
          lineHeight: Math.round(size * v.lh),
          color: color ?? (muted ? t.textMuted : t.text),
        },
        style,
      ]}
    />
  );
}

// ---------- Button ----------

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  icon,
  style,
  textColor,
  testID,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** For a button restyled with its own background. */
  textColor?: string;
  testID?: string;
  /** For buttons whose title is a symbol, like "+". */
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const colors: Record<ButtonKind, { bg: string; fg: string; border: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary, border: t.primary },
    secondary: { bg: 'transparent', fg: t.text, border: t.text },
    danger: { bg: 'transparent', fg: t.danger, border: t.danger },
    ghost: { bg: 'transparent', fg: t.text, border: 'transparent' },
  };
  const c = { ...colors[kind], ...(textColor ? { fg: textColor } : {}) };
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: t.touch,
          borderRadius: t.radius,
          backgroundColor: c.bg,
          borderColor: c.border,
          opacity: off ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon}
          {title ? (
            <Txt variant="label" color={c.fg} style={{ fontFamily: fonts.bold }}>
              {title}
            </Txt>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

// ---------- Chip (selectable pill) ----------

export function Chip({
  label,
  selected,
  dim,
  onPress,
  style,
  testID,
}: {
  label: string;
  selected?: boolean;
  /** Greyed out, but still tappable. */
  dim?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: Math.max(40, t.touch - 8),
          backgroundColor: selected ? t.accent : dim ? t.surfaceAlt : t.surface,
          borderColor: selected ? t.accent : t.line,
          opacity: pressed ? 0.75 : dim && !selected ? 0.55 : 1,
        },
        style,
      ]}>
      <Txt variant="label" color={selected ? t.onAccent : t.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

// ---------- Segment (one of a few, side by side) ----------

export function Segment<T extends string>({
  options,
  value,
  onChange,
  fill = false,
}: {
  options: readonly { value: T; label: string; testID?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Equal parts across the whole width, instead of as wide as the labels. */
  fill?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: t.surfaceAlt, borderRadius: t.radius }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={o.testID}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [
              styles.segmentItem,
              fill && { flex: 1 },
              {
                minHeight: t.touch - 8,
                borderRadius: t.radius - 4,
                backgroundColor: selected ? t.accent : 'transparent',
                opacity: pressed ? 0.75 : 1,
              },
            ]}>
            <Txt variant="label" color={selected ? t.onAccent : t.text}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Tiles (one of several, in equal columns) ----------

/** Equal tiles, `columns` in a row. Tapping the selected one clears it. */
export function Tiles<T extends string>({
  options,
  value,
  onChange,
  columns,
  children,
}: {
  options: readonly { value: T; label: string; testID?: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  columns: number;
  /** One more tile at the end, like "More…". */
  children?: ReactNode;
}) {
  const width = `${100 / columns}%` as const;
  return (
    <View style={styles.tiles}>
      {options.map((o) => (
        <View key={o.value} style={[styles.tile, { width }]}>
          <Chip
            label={o.label}
            selected={o.value === value}
            onPress={() => onChange(o.value === value ? null : o.value)}
            style={styles.tileChip}
            testID={o.testID}
          />
        </View>
      ))}
      {children ? <View style={[styles.tile, { width }]}>{children}</View> : null}
    </View>
  );
}

// ---------- Toggle (on or off) ----------

export function Toggle({
  label,
  icon,
  checked,
  onChange,
  testID,
}: {
  label: string;
  icon?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  testID?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      hitSlop={8}
      style={({ pressed }) => [
        styles.toggle,
        { minHeight: Math.max(40, t.touch - 8), opacity: pressed ? 0.7 : 1 },
      ]}>
      {icon}
      <Txt variant="label" style={{ flex: 1 }}>
        {label}
      </Txt>
      <View
        style={[
          styles.track,
          { backgroundColor: checked ? palette.okInk : '#8a9a9b' },
          checked ? { alignItems: 'flex-end' } : null,
        ]}>
        <View style={styles.knob} />
      </View>
    </Pressable>
  );
}

// ---------- Field ----------

/** Below this width form fields take a full row each (phones); above it they sit side by side. */
export const NARROW_FORM = 600;

/** Full width on phones, so fields in a wrapping Row stack instead of squeezing. */
export function useFieldWidth(): ViewStyle | undefined {
  return useWindowDimensions().width < NARROW_FORM ? { width: '100%' } : undefined;
}

export function Field({ label, style, ...input }: TextInputProps & { label: string }) {
  const t = useTheme();
  const width = useFieldWidth();
  const revealFocused = useContext(KeyboardReveal);
  return (
    <View style={[{ gap: space.xs }, width]}>
      <Txt variant="caption" muted>
        {label}
      </Txt>
      <TextInput
        placeholderTextColor={t.textMuted}
        {...input}
        onFocus={(e) => {
          input.onFocus?.(e);
          revealFocused();
        }}
        style={[
          styles.input,
          {
            minHeight: t.touch,
            borderRadius: t.radius,
            borderColor: t.line,
            backgroundColor: t.surface,
            color: t.text,
            fontSize: Math.round(16 * t.fontScale),
          },
          input.multiline ? { paddingVertical: space.md } : null,
          style as StyleProp<TextStyle>,
        ]}
      />
    </View>
  );
}

// ---------- Layout ----------

/** Space kept between the focused field and the keyboard: room for a hint or error under it. */
const KEYBOARD_GAP = 72;

/** Lets a Field ask its Screen to scroll it above the keyboard when it gets focus. */
const KeyboardReveal = createContext<() => void>(() => {});

/**
 * Keeps the focused field above the keyboard. Expo apps on Android are edge-to-edge,
 * so the window no longer shrinks for the keyboard: the screen adds bottom room the
 * size of the keyboard and scrolls the focused field up, measured in window
 * coordinates so headers and tab bars need no offsets.
 */
function useKeyboardAwareScroll() {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const reveal = useCallback(() => {
    const top = keyboardTop.current;
    if (top === null) return;
    // Wait a frame so the added bottom room is laid out before scrolling into it.
    setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      input?.measureInWindow((_x, y, _w, h) => {
        const overlap = y + h + KEYBOARD_GAP - top;
        if (overlap > 0) {
          ref.current?.scrollTo({ y: offset.current + overlap, animated: true });
        }
      });
    }, 60);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      setKeyboardHeight(e.endCoordinates.height);
      reveal();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [reveal]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);

  return { ref, keyboardHeight, reveal, onScroll };
}

export function Screen({
  children,
  scroll = true,
  edges = ['top', 'left', 'right'],
  contentStyle,
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  /** Stays in view under the scrolling content: the form's main button. */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const { ref, keyboardHeight, reveal, onScroll } = useKeyboardAwareScroll();
  const inner = [styles.content, contentStyle];
  return (
    <SafeAreaView
      edges={footer ? edges.filter((e) => e !== 'bottom') : edges}
      style={{ flex: 1, backgroundColor: t.bg }}>
      {scroll ? (
        <KeyboardReveal.Provider value={reveal}>
          <ScrollView
            ref={ref}
            contentContainerStyle={[
              inner,
              keyboardHeight ? { paddingBottom: keyboardHeight } : null,
            ]}
            keyboardShouldPersistTaps="handled"
            // The iPhone number pad has no "Done" key, and the keyboard covers the footer button.
            keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : 'none'}
            scrollEventThrottle={16}
            onScroll={onScroll}>
            {children}
          </ScrollView>
        </KeyboardReveal.Provider>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
      {footer ? (
        <SafeAreaView
          edges={['bottom']}
          style={{ backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line }}>
          <View style={[inner, styles.footer]}>{footer}</View>
        </SafeAreaView>
      ) : null}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.surface, borderColor: t.line, borderRadius: t.radius },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/** Empty list. With `icon` and `title` it becomes a full empty state that explains the screen. */
export function Empty({
  text,
  title,
  icon,
}: {
  text: string;
  title?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
}) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      {icon ? (
        <View
          style={[
            styles.emptyIcon,
            title ? null : styles.emptyIconSmall,
            { backgroundColor: t.accent },
          ]}>
          <Ionicons name={icon} size={title ? 36 : 26} color={t.onAccent} />
        </View>
      ) : null}
      {title ? (
        <Txt variant="title" style={{ textAlign: 'center' }}>
          {title}
        </Txt>
      ) : null}
      <Txt muted style={{ textAlign: 'center', maxWidth: 420 }}>
        {text}
      </Txt>
    </View>
  );
}

export function ErrorText({ text }: { text: string | null | undefined }) {
  const t = useTheme();
  if (!text) return null;
  return (
    <Txt variant="label" color={t.danger}>
      {text}
    </Txt>
  );
}

export function Loading() {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={t.text} size="large" />
    </View>
  );
}

/** The interski.ro wordmark (navy background baked into the SVG). */
export function Logo({ height = 40 }: { height?: number }) {
  return (
    <Image
      source={require('@/assets/brand/interski-logo.svg')}
      style={{ height, aspectRatio: 5 }}
      contentFit="contain"
      accessibilityLabel="InterSki"
    />
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: palette.white },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', margin: -space.xs },
  tile: { padding: space.xs },
  tileChip: { paddingHorizontal: space.xs, alignItems: 'center', borderRadius: 12 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    borderWidth: 2,
  },
  chip: {
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  segment: { flexDirection: 'row', padding: 4, gap: 4 },
  segmentItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  input: {
    borderWidth: 1.5,
    paddingHorizontal: space.lg,
    fontFamily: fonts.regular,
  },
  content: { padding: space.lg, gap: space.lg, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  footer: { paddingVertical: space.md, gap: space.sm },
  card: { padding: space.lg, gap: space.sm, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  empty: { padding: space.xxl, alignItems: 'center', justifyContent: 'center', gap: space.md },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  emptyIconSmall: { width: 56, height: 56, borderRadius: 28, marginBottom: 0 },
});
