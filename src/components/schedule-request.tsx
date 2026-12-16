import { View } from 'react-native';

import { formatStamp } from '@/components/lesson-audit';
import { Card, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import {
  fmtDays,
  groupChanges,
  workText,
  type ScheduleEvent,
  type ScheduleRequest,
} from '@/lib/work-schedule';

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
          <Txt variant="caption" muted>
            {t('work_was', { value: workText(g.before, t) })}
          </Txt>
        </View>
      ))}
    </View>
  );
}

export function ScheduleReasonText({ request: r }: { request: ScheduleRequest }) {
  const { t } = useI18n();
  return (
    <>
      <Txt>{t(`work_reason_${r.reason}`)}</Txt>
      {r.note ? <Txt muted>“{r.note}”</Txt> : null}
    </>
  );
}

/** A schedule request or its answer in Requests → History and in the instructor's Messages. */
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
