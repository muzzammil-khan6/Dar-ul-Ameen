import { memo } from "react"
import { Link } from "react-router-dom"

const BottomLegalBar = () => {
  return (
        <div className="mt-8 px-8 pt-7 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 text-sm text-white/70">
          <p className="flex-1">
            © 2026 Darulameen. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link
              to="/about"
              className="text-white/70 hover:text-amber hover:underline hover:decoration-amber underline-offset-4 transition-colors"
            >
              Privacy
            </Link>
            <Link
              to="/about"
              className="text-white/70 hover:text-amber hover:underline hover:decoration-amber underline-offset-4 transition-colors"
            >
              Terms
            </Link>
          </div>
        </div>
 
  )
}

export default memo(BottomLegalBar)