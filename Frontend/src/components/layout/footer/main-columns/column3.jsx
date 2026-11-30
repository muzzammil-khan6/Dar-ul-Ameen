import {memo} from 'react'

 const column3 = () => {
  return (
    <div className="px-8 flex flex-col gap-4">
      <h4 className="text-base font-semibold text-white">
        Explore
      </h4>
      <div className="flex flex-col gap-3">
        <a
          href="/#programs"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          Programs
        </a>
        <a
          href="/#how-it-works"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          How We Teach
        </a>
        <a
          href="/#teachers"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          Our Teachers
        </a>
        <a
          href="/#vision"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          Our Vision
        </a>
      </div>
    </div>
  )
}

export default memo(column3)