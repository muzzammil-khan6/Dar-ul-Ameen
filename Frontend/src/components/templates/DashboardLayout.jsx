// Job: Responsive dashboard page template combining Sidebar, Header, and content container
import React, { useState } from "react";
import Sidebar from "../organisms/Sidebar";
import Header from "../organisms/Header";

export default function DashboardLayout({
  children,
  title = "",
  subtitle = "",
  role = "student",
  className = "",
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-ivory font-sans text-charcoal flex">
      {/* Sidebar: w-[260px] shrink-0 sticky top-0 h-screen bg-white border-r border-border z-40 */}
      <Sidebar
        role={role}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Area: ZERO gap between Sidebar and Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          title={title}
          subtitle={subtitle}
          role={role}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />
        <main className={`flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto ${className}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
