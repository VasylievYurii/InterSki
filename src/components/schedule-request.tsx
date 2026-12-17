import { router } from 'expo-router';
import { View } from 'react-native';

import { formatStamp } from '@/components/lesson-audit';
import { Card, Chip, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { fmtRange } from '@/lib/time';
import { lessonName, type Lesson } from '@/lib/types';
import {
  fmtDays,
  groupChanges,
  workText,
  type ScheduleEvent,
  type ScheduleRequest,
} from '@/lib/work-schedule';
import { useTheme } from '@/theme';

/** Which days a request changes, to what, and what they were. */
export function ScheduleChanges({
  request,
}: {
  request: Pick<ScheduleRequest, 'changes' | 'before'>;
}) {
  const { t, locale } = useI18n();
  return (
    <View style={{ gap: 4 }}>
      {groupChanges(request).map((g) => (
        <View key={g.from}>
          <Txt variant="label">
            {fmtDays(g.from, g.to, locale)}: {workText(g.work, t)}
          </Txt>
          {g.before ? (
            <Txt variant="caption" muted>
              {t('work_was', { value: workText(g.before, t) })}
            </Txt>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function ScheduleReasonText({ request: r }: { request: ScheduleRequest }) {
  const { t } = useI18n();
  return (
    <>
      {r.reason ? <Txt>{t(`work_reason_${r.reason}`)}</Txt> : null}
      {r.note ? <Txt muted>“{r.note}”</Txt> : null}
    </>
  );
}

/** Lessons left outside new working hours: staff taps one to give it to someone else. */
export function BookedOutside({ lessons }: { lessons: Lesson[] }) {
  const { t, locale } = useI18n();
  const th = useTheme();
  if (!lessons.length) return null;
  return (
    <>
      <Txt variant="label" color={th.danger}>
        {t('work_booked', { n: lessons.length })}
      </Txt>
      <Row>
        {lessons.map((l) => (
          <Chip
            key={l.id}
            label={`${fmtDays(l.date, l.date, locale)}, ${fmtRange(l.startMin, l.durationMin)} · ${lessonName(l) || t('noClient')}`}
            onPress={() => router.push({ pathname: '/book', params: { id: l.id } })}
          />
        ))}
      </Row>
    </>
  );
}

/** A schedule request, its answer or staff's own edit in Requests → History and in the instructor's Messages. */
export function ScheduleEventCard({ event: e }: { event: ScheduleEvent }) {
  const { t, locale } = useI18n();
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="label">{t('events_schedule')}</Txt>
        <Txt variant="caption" muted>
          {formatStamp({ toMillis: () => e.at }, locale)}
        </Txt>
      </Row>
      <Txt>
        {e.byName || t('audit_unknown')} · {t(`work_hist_${e.action}`)}
      </Txt>
      <ScheduleChanges request={e.request} />
      <ScheduleReasonText request={e.request} />
      {e.byStaff ? (
        <Txt variant="caption" muted>
          {e.request.instructorName}
        </Txt>
      ) : null}
    </Card>
  );
}
