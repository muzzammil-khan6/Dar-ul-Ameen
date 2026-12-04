import { memo }  from 'react'

const column4 = () => {
  return (
    <div className="px-8 flex flex-col gap-4">
      <h4 className="text-base font-semibold text-white">
        Learning
      </h4>
      <div className="flex flex-col gap-3">
        <a
          href="/#programs"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          Quran Foundations
        </a>
        <a
          href="/#programs"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          Quran Reading
        </a>
        <a
          href="/#programs"
          className="text-base text-white/70 hover:text-amber hover:underline hover:decoration-ambunderline-offset-4 transition-colors text-left"
        >
          Tajweed Foundations
        </a>
      </div>
    </div>
  )
}

export default memo(column4)