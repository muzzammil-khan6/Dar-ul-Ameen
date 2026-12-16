import React from 'react'

const ComingSoon = () => {
  return (
    <div className="bg-ivory text-charcoal min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
      {/* Subtle Ambient Glows */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-sage rounded-full blur-3xl opacity-80 pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-amber/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <main className="relative z-10 max-w-xl w-full text-center space-y-8">
        {/* Status Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sage border border-border text-primary text-xs font-semibold tracking-wide uppercase">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amberDark" />
          </span>
          Work in Progress
        </div>

        {/* Heading & Description */}
        <div className="space-y-4">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-charcoal">
            Something Awesome is{" "}
            <span className="text-primary">Coming Soon</span>
          </h1>
          <p className="text-muted text-base sm:text-lg leading-relaxed max-w-md mx-auto">
            We are working on this page to ensure you have the best possible experience. We’ll be live very soon!
          </p>
        </div>


        {/* Footer / Back Link */}
        <div className="pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <span>&copy; 2026 All Rights Reserved.</span>
          <a
            href="/"
            className="text-primary hover:text-primaryDark font-medium transition"
          >
            &larr; Go back to Home
          </a>
        </div>
      </main>
    </div>
  )
}

export default ComingSoon