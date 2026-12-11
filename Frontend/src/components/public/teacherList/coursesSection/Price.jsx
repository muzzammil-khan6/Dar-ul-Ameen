import { memo } from 'react'

const Price = ({ subject, rate }) => {
  return (
    <div className="sm:text-right">
      <span className="text-[11px] text-muted block uppercase font-medium">
        Monthly Package ({subject.name})
      </span>
      <span className="text-xl font-extrabold text-primary">
        {rate} PKR
      </span>
      <span className="text-xs text-muted block">
        / month
      </span>
    </div>
  )
}

export default memo(Price)