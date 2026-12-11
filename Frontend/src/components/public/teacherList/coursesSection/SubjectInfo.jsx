import { BookOpen } from 'lucide-react'
import {memo} from 'react'

const SubjectInfo = ({ teacher, subject }) => {
  return (
    <>
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-sage text-primary border border-border">
        <BookOpen className="w-3.5 h-3.5 text-primary" />
        <span>{subject.name}</span>
      </div>
      {subject.grades?.length > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-xs font-semibold text-muted">
            Grades:
          </span>
          {subject.grades.map((g, gIdx) => (
            <span
              key={gIdx}
              className="px-2 py-0.5 rounded text-[11px] font-medium bg-sage/60 text-charcoal border border-border"
            >
              {g}
            </span>
          ))}
        </div>
      )}
    </div>

    <p className="text-xs text-muted mt-2 line-clamp-2 max-w-xl">
      {teacher.bio ||
        "Experienced educator passionate about structured learning and top academic results."}
    </p>
    </>
  )
}

export default memo(SubjectInfo)