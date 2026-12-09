import { memo } from "react"

const Picture = ({ googleAuth }) => {
  return (
    <>
    {
      googleAuth.picture ? (
      <img
        src={googleAuth.picture}
        alt={googleAuth.name || "Google User"}
        className="w-9 h-9 rounded-full object-cover border border-border shrink-0"
      />
    ) : (
      <div className="w-9 h-9 rounded-full bg-sage text-primary flex items-center justify-center font-bold text-xs shrink-0">
        G
      </div>
    )}
    </>
  )
}

export default memo(Picture)