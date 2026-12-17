import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ClientProfileInfo } from '@/components/client-profile';
import { ContactPhone } from '@/components/contact-phone';
import { loadByDay, MonthCalendar } from '@/components/month-calendar';
import { StatusBadge } from '@/components/status-badge';
import { MyEarnings } from '@/components/my-earnings';
import { Button, Card, Chip, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { slotStarts } from '@/lib/availability';
import {
  useInstructorLessons,
  useMonthSchedule,
  useScheduleSettings,
  useStaff,
} from '@/lib/hooks';
import { whatsappOf } from '@/lib/phone';
import {
  datesBetween,
  fmtDayLong,
  fmtHours,
  fmtRange,
  fmtTime,
  monthRange,
  todayISO,
} from '@/lib/time';
import { fullName, type Lesson } from '@/lib/types';
import { monthOf, workOn, worksAt, workText } from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

/**
 * `/instructor?id=…`: staff looks at one instructor. Calendar: their month; tap a lesson
 * to edit it, or a free hour to book that instructor. Earnings: what they earned.
 */
export default function InstructorCalendar() {
  const { t, locale } = useI18n();
  const th = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const staff = useStaff();
  const settings = useScheduleSettings();
  const instructor = staff.data.find((u) => u.id === id);
  const [tab, setTab] = useState<'calendar' | 'earnings'>('calendar');
  const [date, setDate] = useState(todayISO());
  const month = monthRange(date);
  const lessons = useInstructorLessons(id, month.from, month.to);

  const active = useMemo(
    () => lessons.data.filter((l) => l.status !== 'cancelled'),
    [lessons.data],
  );
  const load = useMemo(() => loadByDay(active), [active]);
  const monthMin = active.reduce((sum, l) => sum + l.durationMin, 0);
  const dayLessons = active.filter((l) => l.date === date);
  const isPast = date < todayISO();
  const { schedule, error: scheduleError } = useMonthSchedule(id, monthOf(date));
  const work = workOn(schedule, date);
  const workDays = datesBetween(month.from, month.to).filter(
    (d) => (workOn(schedule, d) ?? 'off') !== 'off',
  ).length;

  if (!instructor) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ErrorText text={staff.error} />
        {staff.loading ? null : (
          <Empty
            icon="person-remove-outline"
            title={t('instr_notFound')}
            text={t('notFound_hint')}
          />
        )}
      </Screen>
    );
  }

  // Free hours between the lessons; a lesson covering several slots shows once.
  const shown = new Set<string>();
  type TimelineRow = { key: string; lesson?: Lesson; free?: number; off?: number };
  const rows = slotStarts(settings).flatMap((s): TimelineRow[] => {
    const covering = dayLessons.find((l) => s >= l.startMin && s < l.startMin + l.durationMin);
    if (covering) {
      if (shown.has(covering.id)) return [];
      shown.add(covering.id);
      return [{ key: covering.id, lesson: covering }];
    }
    if (!worksAt(work, s, settings.slotMin)) return [{ key: String(s), off: s }];
    return [{ key: String(s), free: s }];
  });

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: fullName(instructor) }} />
      <View style={{ alignItems: 'flex-start', gap: 2 }}>
        {instructor.phone ? (
          <ContactPhone phone={instructor.phone} whatsapp={whatsappOf(instructor)} kind="link" />
        ) : null}
        {instructor.active ? null : (
          <Txt variant="caption" color={th.danger}>
            {t('team_disabled')}
          </Txt>
        )}
      </View>
      <Row>
        <Chip
          label={t('instr_tabCalendar')}
          selected={tab === 'calendar'}
          onPress={() => setTab('calendar')}
        />
        <Chip
          label={t('instr_tabEarnings')}
          selected={tab === 'earnings'}
          onPress={() => setTab('earnings')}
        />
      </Row>

      {tab === 'earnings' ? <MyEarnings profile={instructor} forStaff /> : null}
      {tab === 'calendar' ? (
        <>
          <Txt muted>{t('instr_month', { n: active.length, hours: fmtHours(monthMin) })}</Txt>

          <MonthCalendar
            value={date}
            onChange={setDate}
            load={load}
            capacityMin={settings.dayEndMin - settings.dayStartMin}
            work={(d) => workOn(schedule, d)}
          />
          {schedule ? (
            <View>
              <Txt variant="label">{t('work_monthDays', { n: workDays })}</Txt>
              <Txt variant="caption" muted>
                {t('work_legend')}
              </Txt>
            </View>
          ) : schedule === null && !scheduleError ? (
            <Txt variant="label" color={th.warning}>
              {t('work_notSet')}
            </Txt>
          ) : null}
          {instructor.active && schedule !== undefined && month.to >= todayISO() ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button
                title={t(schedule ? 'work_edit' : 'work_fillIn')}
                kind="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/work-days',
                    params: { instructor: instructor.id, date },
                  })
                }
              />
            </View>
          ) : null}
          <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
            {fmtDayLong(date, locale)}
          </Txt>
          {work ? <Txt>{t('work_dayIs', { value: workText(work, t) })}</Txt> : null}
          <ErrorText text={lessons.error ?? scheduleError} />

          {rows.map((r) =>
            r.lesson ? (
              <LessonCard key={r.key} lesson={r.lesson} />
            ) : r.off !== undefined ? (
              <Txt key={r.key} variant="label" muted style={{ paddingHorizontal: space.md }}>
                {t('work_slotOff', { time: fmtTime(r.off) })}
              </Txt>
            ) : (
              <Pressable
                key={r.key}
                disabled={isPast || !instructor.active}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/book',
                    params: { date, start: String(r.free), instructor: instructor.id },
                  })
                }
                style={({ pressed }) => ({
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: th.line,
                  borderRadius: th.radius,
                  padding: space.md,
                  opacity: pressed ? 0.7 : 1,
                })}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt variant="label" muted>
                    {t('instr_free', { time: fmtTime(r.free ?? 0) })}
                  </Txt>
                  {isPast || !instructor.active ? null : (
                    <Txt variant="caption" muted>
                      {t('instr_tapToBook')}
                    </Txt>
                  )}
                </Row>
              </Pressable>
            ),
          )}
        </>
      ) : null}
    </Screen>
  );
}

function LessonCard({ lesson: l }: { lesson: Lesson }) {
  const { t } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('edit_title')}
      onPress={() => router.push({ pathname: '/book', params: { id: l.id } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="heading">{fmtRange(l.startMin, l.durationMin)}</Txt>
          <StatusBadge status={l.status} />
        </Row>
        <Txt variant="label">
          {l.clientName || t('noClient')}
          {l.participants > 1 ? ` · ${t('people', { n: l.participants })}` : ''}
        </Txt>
        <Txt muted>
          {t(l.discipline)} · {l.price} lei
          {l.seriesCount
            ? ` · ${t('series_short', { i: l.seriesIndex ?? 1, n: l.seriesCount })}`
            : ''}
        </Txt>
        <ClientProfileInfo
          level={l.clientLevel}
          ageGroup={l.clientAge}
          lang={l.clientLang}
          phone={l.clientPhone}
          notes={l.clientNotes}
          showMissingLang
        />
      </Card>
    </Pressable>
  );
}
