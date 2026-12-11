import React from 'react'
import { useTranslation } from 'react-i18next'
import Card from '../../../common/Card';
import { Star } from 'lucide-react';
import { useSelector } from 'react-redux';

const Reviews = () => {

  const { t } = useTranslation();

  const { currentTeacher } = useSelector(
    (state) => state.publicTeachers,
  );
  const reviews = currentTeacher?.reviews || [];
  
  return (
    <Card className="p-6">
      <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
        <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
        {t("teacherProfile.studentReviews")} ({reviews.length})
      </h3>
  
      {reviews.length === 0 ? (
        <p className="text-xs text-slate-500 italic py-4">
          {t("teacherProfile.noReviews")}
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div
              key={r._id}
              className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/40"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <img
                    src={
                      r.student?.picture ||
                      "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png"
                    }
                    alt=""
                    className="w-6 h-6 rounded-full object-cover"
                  />
                  <span className="text-xs font-bold text-slate-900">
                    {r.student?.fullName || "Student"}
                  </span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, idx) => (
                    <Star
                      key={idx}
                      className={`w-3 h-3 ${
                        idx < r.rating
                          ? "text-amber-500 fill-amber-500"
                          : "text-slate-200"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-1">{r.comment}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export default Reviews