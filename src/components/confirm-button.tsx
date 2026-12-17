import { useState } from 'react';

import { useI18n } from '@/i18n';

import { Button, Card, Txt } from './ui';

/** A red button that asks once more before it acts. The question opens in its place. */
export function ConfirmButton({
  title,
  question,
  yes,
  onConfirm,
  loading,
  disabled,
  testID,
}: {
  title: string;
  question: string;
  yes: string;
  onConfirm: () => void;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button
        title={title}
        kind="danger"
        onPress={() => setAsking(true)}
        loading={loading}
        disabled={disabled}
        testID={testID}
      />
    );
  }
  return (
    <Card>
      <Txt variant="label">{question}</Txt>
      <Button
        title={yes}
        kind="danger"
        onPress={onConfirm}
        loading={loading}
        disabled={disabled}
        testID={testID ? `${testID}-yes` : undefined}
      />
      <Button
        title={t('confirm_no')}
        kind="secondary"
        onPress={() => setAsking(false)}
        disabled={loading}
        testID={testID ? `${testID}-no` : undefined}
      />
    </Card>
  );
}
