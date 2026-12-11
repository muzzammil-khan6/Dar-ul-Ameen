import { memo } from 'react';
import { Link } from 'react-router-dom'

const TeacherPhoto = ({ teacher, subject }) => {

  const detailUrl = `/teachers/${teacher._id}?subject=${encodeURIComponent(subject.name)}${subject.grades?.[0] ? `&grade=${encodeURIComponent(subject.grades[0])}` : ""}`;

  return (
    <Link to={detailUrl} className="shrink-0 group">
      <img
        src={
          teacher.picture ||
          "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png"
        }
        alt={teacher.fullName}
        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-slate-200 shrink-0 group-hover:opacity-90 transition-opacity"
      />
    </Link>
  )
}

export default memo(TeacherPhoto)