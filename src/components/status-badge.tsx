import { View } from 'react-native';

import { Txt } from '@/components/ui';
import type { LessonStatus } from '@/lib/types';
import { useTheme } from '@/theme';

const LABELS: Record<LessonStatus, string> = {
  confirmed: 'Підтверджено',
  pending: 'Очікує підтвердження',
  cancelled: 'Скасовано',
};

export function StatusBadge({ status }: { status: LessonStatus }) {
  const t = useTheme();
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
        {LABELS[status]}
      </Txt>
    </View>
  );
}
