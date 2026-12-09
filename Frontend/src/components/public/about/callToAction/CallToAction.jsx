import React from 'react'
import Button from '../../common/Button'
import { Link } from 'react-router-dom'

const CallToAction = () => {
  return (
    <section className="py-16 bg-primary text-white relative overflow-hidden">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-6">
        <h2 className="text-3xl sm:text-4xl font-bold text-white">
          Begin Your Sacred Learning Path Today
        </h2>
        <p className="text-sm text-white/80 max-w-xl mx-auto leading-relaxed">
          Book your free trial class with a verified tutor or apply to teach on our global platform.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <Link to="/teachers">
            <button
              type="button"
              className="w-full sm:w-auto px-5 py-2.5 text-base bg-amber hover:bg-amberDark text-charcoal font-bold focus:ring-amber shadow-xs"
            >
              Find a Tutor
            </button>
          </Link>
          <Link to="/register">
            <button
              type="button"
              className="w-full sm:w-auto px-5 py-2.5 text-base border border-border focus:ring-slate-400 shadow-2xs bg-white/10 hover:bg-white/20 text-white border-white/25"
            >
              Become a Tutor
            </button>
          </Link>
        </div>
      </div>
    </section>
  )
}

export default CallToAction