import { memo } from 'react'
import { Link } from 'react-router-dom'

const column5 = () => {
  return (
    <div className="px-8 flex flex-col gap-4">
      <h4 className="text-base font-semibold text-white">
        Help
      </h4>
      <div className="flex flex-col gap-3">
        <a
          href="/#faqs"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-amber underline-offset-4 transition-colors text-left"
        >
          Contact
        </a>
        <a
          href="/#faqs"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-amber underline-offset-4 transition-colors text-left"
        >
          FAQs
        </a>
        <Link
          to="/login"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-amber underline-offset-4 transition-colors text-left"
        >
          Log In
        </Link>
      </div>
    </div>
  )
}

export default memo(column5)