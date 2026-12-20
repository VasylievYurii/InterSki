import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MyEarnings } from '@/components/my-earnings';
import { Avatar } from '@/components/person-card';
import { Card, Screen, Segment, Txt } from '@/components/ui';
import { LANGUAGES, useI18n } from '@/i18n';
import { currentVersion } from '@/lib/app-update';
import { useAuth } from '@/lib/auth';
import { runningCodeDate } from '@/lib/ota';
import { fullName, roleLabelKey } from '@/lib/types';
import { fonts, palette, space, useTheme } from '@/theme';

/** Per-user settings for every role: language and sign-out; instructors also see today's earnings. */
export default function Settings() {
  const { profile, signOut } = useAuth();
  const { t, lang, locale, setLang } = useI18n();
  const th = useTheme();
  // Phones update themselves: the date tells which version one really runs.
  const updated = runningCodeDate();

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 560 }}>
      {profile ? (
        <View
          style={[
            styles.profile,
            {
              borderRadius: th.radius,
              backgroundColor: th.name === 'outdoor' ? th.surfaceAlt : palette.navy,
            },
          ]}>
          <Avatar
            person={profile}
            tone={profile.role === 'instructor' ? 'instructor' : 'admin'}
            scale={1.3}
          />
          <View style={{ flex: 1, gap: space.xs, alignItems: 'flex-start' }}>
            <Txt variant="heading" color={palette.white}>
              {fullName(profile)}
            </Txt>
            <Txt variant="caption" color={palette.white} style={{ opacity: 0.8 }}>
              {profile.email}
            </Txt>
            <View style={styles.role}>
              <Txt variant="caption" color={palette.lime} style={{ fontFamily: fonts.semibold }}>
                {t(roleLabelKey(profile))}
              </Txt>
            </View>
          </View>
        </View>
      ) : null}

      {profile?.role === 'instructor' ? <MyEarnings profile={profile} /> : null}

      <Card style={styles.list}>
        <Line icon="language-outline" title={t('settings_language')}>
          <Segment
            options={LANGUAGES.map((l) => ({
              value: l.code,
              label: l.label,
              testID: `lang-${l.code}`,
            }))}
            value={lang}
            onChange={setLang}
          />
        </Line>
        <View style={{ height: 1, backgroundColor: th.line }} />
        <Line icon="information-circle-outline" title={t('settings_version')}>
          <View style={{ alignItems: 'flex-end', marginLeft: 'auto' }}>
            <Txt muted>{currentVersion()}</Txt>
            {updated ? (
              <Txt variant="caption" muted>
                {t('app_updated', {
                  date: updated.toLocaleString(locale, {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                })}
              </Txt>
            ) : null}
          </View>
        </Line>
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={signOut}
        testID="sign-out"
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
        <Card style={styles.list}>
          <Line icon="log-out-outline" title={t('signOut')} color={th.danger} />
        </Card>
      </Pressable>
    </Screen>
  );
}

/** One row of a settings list: icon, name, and the value or control on the right. */
function Line({
  icon,
  title,
  color,
  children,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  color?: string;
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={[styles.line, { minHeight: t.touch + space.sm }]}>
      <View style={styles.name}>
        <Ionicons name={icon} size={Math.round(22 * t.fontScale)} color={color ?? t.text} />
        <Txt variant="label" color={color}>
          {title}
        </Txt>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  role: {
    borderWidth: 1.5,
    borderColor: palette.lime,
    borderRadius: 999,
    paddingHorizontal: space.md,
    paddingVertical: 2,
  },
  list: { paddingVertical: 0, gap: 0 },
  // Wraps when big text leaves no room for the control next to the name.
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    rowGap: space.xs,
    paddingVertical: space.sm,
  },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
