import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { LessonCard } from '@/components/lesson-card';
import { loadByDay, MonthCalendar } from '@/components/month-calendar';
import { MyEarnings } from '@/components/my-earnings';
import { Avatar } from '@/components/person-card';
import { PersonHero } from '@/components/person-hero';
import {
  Button,
  Card,
  Empty,
  ErrorText,
  Loading,
  Row,
  Screen,
  Segment,
  Txt,
} from '@/components/ui';
import { useI18n } from '@/i18n';
import { slotStarts } from '@/lib/availability';
import { useInstructorLessons, useMonthSchedule, useScheduleSettings, useStaff } from '@/lib/hooks';
import { whatsappOf } from '@/lib/phone';
import {
  LAST_DAY,
  datesBetween,
  fmtDayLong,
  fmtHours,
  fmtTime,
  monthRange,
  todayISO,
} from '@/lib/time';
import { DEFAULT_TEACH_LANGS, fullName, type Lesson } from '@/lib/types';
import { monthOf, workOn, worksAt, workText } from '@/lib/work-schedule';
import { palette, space, useTheme } from '@/theme';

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
  const upcoming = useInstructorLessons(id, todayISO(), LAST_DAY).data;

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
        {staff.partial ? (
          <Loading />
        ) : (
          <Empty
            icon="person-remove-outline"
            title={t('instr_notFound')}
            text={t('notFound_hint')}
          />
        )}
      </Screen>
    );
  }

  const whatsapp = whatsappOf(instructor);
  const langs = instructor.teachLangs?.length ? instructor.teachLangs : DEFAULT_TEACH_LANGS;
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
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 720 }}>
      <PersonHero
        avatar={<Avatar person={instructor} tone="admin" scale={1.25} />}
        name={fullName(instructor)}
        lines={[
          instructor.phone,
          whatsapp && whatsapp !== instructor.phone ? t('wa_short', { phone: whatsapp }) : null,
          instructor.role === 'instructor' ? langs.map((l) => t(`teach_${l}`)).join(', ') : null,
        ]}
        phone={instructor.phone ?? ''}
        whatsapp={whatsapp}>
        {instructor.active ? null : (
          <Txt variant="label" color={palette.amber}>
            {t('team_disabled')}
          </Txt>
        )}
      </PersonHero>
      <Segment
        fill
        options={[
          { value: 'calendar', label: t('instr_tabCalendar'), testID: 'tab-calendar' },
          { value: 'earnings', label: t('instr_tabEarnings'), testID: 'tab-earnings' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'earnings' ? <MyEarnings profile={instructor} forStaff /> : null}
      {tab === 'calendar' ? (
        <>
          {schedule === undefined || scheduleError ? null : (
            <Card
              style={[
                { flexDirection: 'row', alignItems: 'center', gap: space.md },
                schedule ? null : { borderColor: th.warning, borderWidth: 2 },
              ]}>
              <Ionicons
                name={schedule ? 'calendar-outline' : 'alert-circle'}
                size={24}
                color={schedule ? th.text : th.warning}
              />
              <View style={{ flex: 1 }}>
                <Txt variant="label">
                  {schedule ? t('work_monthDays', { n: workDays }) : t('work_notSet')}
                </Txt>
                {schedule ? (
                  <Txt variant="caption" muted>
                    {t('work_legend')}
                  </Txt>
                ) : null}
              </View>
              {instructor.active && month.to >= todayISO() ? (
                <Button
                  title={t(schedule ? 'change' : 'work_chooseShort')}
                  kind={schedule ? 'secondary' : 'primary'}
                  style={{ paddingHorizontal: space.lg }}
                  testID="edit-work-days"
                  onPress={() =>
                    router.push({
                      pathname: '/work-days',
                      params: { instructor: instructor.id, date },
                    })
                  }
                />
              ) : null}
            </Card>
          )}

          <Txt variant="label" muted>
            {t('instr_month', { n: active.length, hours: fmtHours(monthMin) })}
          </Txt>
          <MonthCalendar
            value={date}
            onChange={setDate}
            load={load}
            capacityMin={settings.dayEndMin - settings.dayStartMin}
            work={(d) => workOn(schedule, d)}
          />
          <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
            {fmtDayLong(date, locale)}
          </Txt>
          {work ? <Txt>{t('work_dayIs', { value: workText(work, t) })}</Txt> : null}
          <ErrorText text={lessons.error ?? scheduleError} />

          {rows.map((r) =>
            r.lesson ? (
              <LessonCard key={r.key} lesson={r.lesson} upcoming={upcoming} />
            ) : r.off !== undefined ? (
              <Txt key={r.key} variant="label" muted style={{ paddingHorizontal: space.md }}>
                {t('work_slotOff', { time: fmtTime(r.off) })}
              </Txt>
            ) : (
              <Pressable
                key={r.key}
                disabled={isPast || !instructor.active}
                accessibilityRole="button"
                accessibilityHint={t('instr_tapToBook')}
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
                  <Txt variant="label">{t('instr_free', { time: fmtTime(r.free ?? 0) })}</Txt>
                  {isPast || !instructor.active ? null : (
                    <Ionicons name="add-circle" size={26} color={th.text} />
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
