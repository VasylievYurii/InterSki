import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useAvailableUpdate } from '@/lib/app-update';
import { restartIntoUpdate } from '@/lib/ota';
import { space, useTheme } from '@/theme';

const BUTTON = {
  web: 'update_reload',
  ota: 'update_restart',
  native: 'update_install',
} as const;

/**
 * Floats over the top of every screen when a newer version is out: reload on the web, restart
 * into the downloaded update or open the download / store page on a phone. "Later" hides it until the app restarts.
 */
export function UpdateBanner({ signedIn }: { signedIn: boolean }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const update = useAvailableUpdate(signedIn);
  const [dismissed, setDismissed] = useState<string | null>(null);

  const key = update ? (update.kind === 'native' ? update.version : update.kind) : null;
  if (!update || !key || dismissed === key) return null;

  const act = () => {
    if (update.kind === 'web') window.location.reload();
    else if (update.kind === 'ota') void restartIntoUpdate();
    else if (update.url) Linking.openURL(update.url);
  };
  const canAct = update.kind !== 'native' || !!update.url;

  return (
    <View
      accessibilityRole="alert"
      style={{
        position: 'absolute',
        top: insets.top + space.sm,
        left: space.md,
        right: space.md,
        alignSelf: 'center',
        maxWidth: 560,
        padding: space.md,
        gap: space.sm,
        borderRadius: t.radius,
        backgroundColor: t.accent,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 8,
      }}>
      <Txt variant="label" color={t.onAccent}>
        {tr(update.kind === 'ota' ? 'update_ready' : 'update_available')}
      </Txt>
      {update.kind === 'native' ? (
        <Txt variant="caption" color={t.onAccent}>
          {tr('update_version', { version: update.version })}
        </Txt>
      ) : null}
      {update.kind === 'ota' ? (
        <Txt variant="caption" color={t.onAccent}>
          {tr('update_readyHint')}
        </Txt>
      ) : null}
      <Row style={{ flexWrap: 'nowrap' }}>
        {canAct ? (
          <Button
            title={tr(BUTTON[update.kind])}
            onPress={act}
            style={{ flex: 1, backgroundColor: t.onAccent, borderColor: t.onAccent }}
            textColor={t.accent}
          />
        ) : null}
        <Button
          title={tr('update_later')}
          kind="ghost"
          textColor={t.onAccent}
          style={{ flex: canAct ? undefined : 1 }}
          onPress={() => setDismissed(key)}
        />
      </Row>
    </View>
  );
}
