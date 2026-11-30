import { memo } from 'react'
import { useSelector } from 'react-redux';

const ProfilePic = ({ profileOpen, setProfileOpen }) => {

  const { user} = useSelector((state) => state.auth || {});

  return (
    <button
        type="button"
        onClick={() => setProfileOpen((prev) => !prev)}
        className="flex items-center gap-2 p-1 rounded-full hover:bg-sage transition-colcursor-pointer"
        aria-expanded={profileOpen}
        aria-label="User profile menu"
      >
      <img
      src={user?.picture || DEFAULT_AVATAR}
      alt={""}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        e.target.onerror = null;
        e.target.src = DEFAULT_AVATAR;
      }}
      className="rounded-full object-cover border border-slate-200 shrink-0 w-8 h-8"
    />
      </button>
  )
}

export default memo(ProfilePic)