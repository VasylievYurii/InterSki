import { useMemo, useState } from 'react';

import { Button, Card, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { createClient } from '@/lib/api';
import { useClients } from '@/lib/hooks';
import { fullName } from '@/lib/types';

export default function Clients() {
  const clients = useClients();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? clients.data.filter((c) => `${c.firstName} ${c.lastName} ${c.phone}`.toLowerCase().includes(q))
      : clients.data;
  }, [search, clients.data]);

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await createClient({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
      });
      setForm({ firstName: '', lastName: '', phone: '' });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Card>
        <Txt variant="heading">Новий клієнт</Txt>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label="Ім'я" value={form.firstName} onChangeText={(v) => setForm({ ...form, firstName: v })} />
          <Field label="Прізвище" value={form.lastName} onChangeText={(v) => setForm({ ...form, lastName: v })} />
          <Field label="Телефон" value={form.phone} keyboardType="phone-pad" onChangeText={(v) => setForm({ ...form, phone: v })} />
        </Row>
        <ErrorText text={error} />
        <Button title="Додати" onPress={add} loading={busy} disabled={!form.firstName.trim() || !form.phone.trim()} />
      </Card>

      <Field label="Пошук" value={search} onChangeText={setSearch} />
      <ErrorText text={clients.error} />
      {list.length === 0 && !clients.loading ? <Empty text="Клієнтів не знайдено" /> : null}
      {list.map((c) => (
        <Card key={c.id}>
          <Txt variant="label">{fullName(c)}</Txt>
          <Txt muted>{c.phone}</Txt>
        </Card>
      ))}
    </Screen>
  );
}
