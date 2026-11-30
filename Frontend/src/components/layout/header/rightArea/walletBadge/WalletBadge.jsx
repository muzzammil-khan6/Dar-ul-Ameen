import { Wallet } from 'lucide-react'
import { memo } from 'react'
import PriceText from '../../../../atoms/PriceText'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'

const WalletBadge = () => {


  const { user, activeRole } = useSelector((state) => state.auth || {});
  const currentRole =
    activeRole || (Array.isArray(user?.role) ? user.role[0] : user?.role);
  
  const studentWallet = useSelector((state) => state.student?.wallet);
  const teacherWallet = useSelector((state) => state.teacher?.wallet);

  const walletBalance =
    currentRole === "teacher"
      ? Number(teacherWallet?.balance) || 0
      : Number(studentWallet?.balance) || 0;

  return (
    <Link
      to={currentRole === "teacher" ? "/teacher/wallet" : "/student/wallet"}
      className="flex items-center gap-2 px-3 py-1.5 bg-sage hover:bg-sage/80 border border-borounded-full transition-colors text-primary"
      title="Open Wallet"
    >
      <Wallet className="w-3.5 h-3.5 text-primary" />
      <PriceText amount={ walletBalance} size="sm" className="text-primary font-bold" />
    </Link>
  )
}

export default memo(WalletBadge)