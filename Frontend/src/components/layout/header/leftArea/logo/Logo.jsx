import React, { memo } from 'react'
import { Link } from 'react-router-dom'

const Logo = () => {
  return (
    <Link to="/" className="flex items-center shrink-0">
      <div className="overflow-hiddenitems-center mb-3">
        <img
          src={"https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/logo-full-transparent_IzYCm2xNh7.png"}
          alt={"Dar-ul-Ameen"}
          draggable={false}
          className="object-cover object-center select-none h-16 mt-4 w-28"
        />
      </div>
    </Link>
  )
}

export default memo(Logo)
