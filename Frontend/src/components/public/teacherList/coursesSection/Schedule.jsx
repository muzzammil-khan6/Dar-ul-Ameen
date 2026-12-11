import { Calendar, Clock } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

const Schedule = ({ teacher }) => {

  const { t } = useTranslation();
  
  return (
    <>
    {teacher.schedule?.selectedDays?.length > 0 && (
      <div className="flex items-center gap-1.5 flex-wrap mt-2.5">
        <span className="text-xs font-semibold text-charcoal flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5 text-primary" />
          {t("teachers.teachingDays")}:
        </span>
        <div className="flex flex-wrap gap-1">
          {teacher.schedule.selectedDays.map((day) => (
            <span
              key={day}
              className="px-2 py-0.5 rounded text-[11px] font-medium bg-sage text-primary border border-border"
            >
              {t(`common.days.${day}`, day)}
            </span>
          ))}
        </div>
      </div>
    )}

    {/* Schedule Tags */}
    <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
      <span className="text-charcoal flex items-center gap-1 bg-sage/60 px-2 py-1 rounded-md border border-border">
        <Calendar className="w-3 h-3 text-muted" />
        {teacher.schedule?.daysPerWeek || 3} days/wk
      </span>

      <span className="text-charcoal flex items-center gap-1 bg-sage/60 px-2 py-1 rounded-md border border-border">
        <Clock className="w-3 h-3 text-muted" />
        {teacher.schedule?.duration || 30} min
      </span>
    </div>
    </>
  )
}

export default memo(Schedule)