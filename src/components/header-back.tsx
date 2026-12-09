import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, type ColorValue } from 'react-native';

import { useI18n } from '@/i18n';

/**
 * Closes the current screen. On the web a page opened by its URL (or reloaded)
 * has nothing to go back to, so it goes to the start screen instead.
 */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Header back arrow for modal screens on the web, where the default one is missing without history. */
export function HeaderBack({ tintColor }: { tintColor?: ColorValue }) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel={t('back')}
      hitSlop={12}
      style={({ pressed }) => ({ paddingHorizontal: 16, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons
        name="arrow-back"
        size={24}
        color={typeof tintColor === 'string' ? tintColor : undefined}
      />
    </Pressable>
  );
}
