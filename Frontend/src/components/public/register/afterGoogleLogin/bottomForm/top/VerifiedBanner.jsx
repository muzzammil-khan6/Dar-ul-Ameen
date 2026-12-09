import { useSelector } from 'react-redux';
import Picture from './verifiedBanner/Picture';
import Email from './verifiedBanner/Email';
import ChangeAccount from './verifiedBanner/ChangeAccount';
import { memo } from 'react';

const VerifiedBanner = ({ googleAuth }) => {

  const { isError, message } = useSelector((state) => state.auth);

  return (
    <>
    <div className="mb-6 p-3.5 bg-sage/40 border border-border rounded-xl flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
          <Picture googleAuth={ googleAuth } />
          <Email googleAuth={ googleAuth } />
      </div>
      <ChangeAccount/>
    </div>
  
      { isError && <ErrorState message={message} className="mb-4" /> }
  </>
  )
}

export default memo(VerifiedBanner)