import { View } from 'react-native';

import { Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import type { LessonStatus } from '@/lib/types';
import { useTheme } from '@/theme';

export function StatusBadge({ status }: { status: LessonStatus }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const color = status === 'confirmed' ? t.success : status === 'pending' ? t.warning : t.danger;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        borderWidth: 1.5,
        borderColor: color,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 2,
      }}>
      <Txt variant="caption" color={color} style={{ fontWeight: '700' }}>
        {tr(`status_${status}`)}
      </Txt>
    </View>
  );
}
