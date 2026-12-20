import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Txt } from '@/components/ui';
import { space, useTheme } from '@/theme';

/** One part of a form: a card with an icon and a name. */
export function FormSection({
  icon,
  title,
  children,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  children: ReactNode;
}) {
  const t = useTheme();
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.title}>
        <Ionicons name={icon} size={22} color={t.text} />
        <Txt variant="heading">{title}</Txt>
      </View>
      {children}
    </Card>
  );
}

/** Two short fields next to each other, also on a phone. */
export function Pair({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={styles.pair}>
      <View style={styles.half}>{children[0]}</View>
      <View style={styles.half}>{children[1]}</View>
    </View>
  );
}

/** For Screen's `footer`: what is about to be saved, and the button that does it. */
export function FormFooter({
  title,
  text,
  action,
  onPress,
  loading,
  disabled,
  testID,
}: {
  title: string;
  text?: string;
  action: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <View style={styles.footer}>
      <View style={{ flex: 1 }}>
        <Txt variant="heading" numberOfLines={1}>
          {title}
        </Txt>
        {text ? (
          <Txt variant="caption" muted numberOfLines={2}>
            {text}
          </Txt>
        ) : null}
      </View>
      <Button
        title={action}
        onPress={onPress}
        loading={loading}
        disabled={disabled}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
