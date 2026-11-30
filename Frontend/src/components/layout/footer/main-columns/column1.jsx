import { memo } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../../../Logo'

const column1 = () => {
  return (
          <div className="sm:col-span-2 lg:col-span-4 flex flex-row justify-start items-center gap-[6%] sm:gap-[26%] md:gap-[31%] lg:gap-28 h-16 lg:h-0 lg:pb-8">
              <Link to="/" className="flex items-center shrink-0">
                <div className="overflow-hidden items-center mb-3">
                  <Logo variant="horizontal" className="h-20 mt-2 w-48" />
              </div>             
              </Link>
            <p className="text-base text-white/70 leading-relaxed">
              {"Thoughtful learning for children. "}
              <br className="lg:hidden"/>
              {"Reassuring support for families."}
            </p> 
        </div>
  )
}

export default memo(column1)