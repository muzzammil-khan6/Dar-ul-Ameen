import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../../../../common/Button';

const BookButton = ({ setModalOpen, isLoading, chosenSeat, availableSeats }) => {

  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-end gap-2 pt-2">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setModalOpen(false)}
      >
        {t("common.cancel")}
      </Button>
      <Button
        type="submit"
        variant="primary"
        size="sm"
        loading={isLoading}
        disabled={!chosenSeat || availableSeats.length === 0}
        className="bg-emerald-600 hover:bg-emerald-700 text-white"
      >
        {t("teacherProfile.confirmBooking")}
      </Button>
    </div>
  )
}

export default memo(BookButton)