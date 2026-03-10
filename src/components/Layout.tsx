import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, PenTool, Settings, Activity } from 'lucide-react';
import clsx from 'clsx';

const NavItem = ({ to, icon: Icon, label }: { to: string; icon: any; label: string }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      clsx(
        'flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors',
        isActive
          ? 'bg-blue-600 text-white'
          : 'text-gray-400 hover:bg-gray-800 hover:text-white'
      )
    }
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </NavLink>
);

export const Layout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex h-screen bg-[#1a1a1a] text-white">
      {/* Sidebar */}
      <aside className="w-64 bg-[#242424] border-r border-gray-800 flex flex-col">
        <div className="p-6 border-b border-gray-800">
          <div className="flex items-center space-x-2 text-blue-500">
            <Activity size={28} />
            <span className="text-xl font-bold text-white">GeBIZ Intel</span>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <NavItem to="/" icon={LayoutDashboard} label="Opportunities" />
          <NavItem to="/tools" icon={PenTool} label="Company Tools" />
          <NavItem to="/settings" icon={Settings} label="Settings" />
        </nav>
        
        <div className="p-4 border-t border-gray-800 text-xs text-gray-500">
          v1.0.0 • Local LLM Mode
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="w-full h-full p-4">
          {children}
        </div>
      </main>
    </div>
  );
};
