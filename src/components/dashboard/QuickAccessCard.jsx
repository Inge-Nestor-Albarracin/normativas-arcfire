import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from "@/components/ui/card";
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { createPageUrl } from '@/utils';

const colorStyles = {
  red: "bg-red-50 text-red-600",
  blue: "bg-blue-50 text-blue-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  purple: "bg-purple-50 text-purple-600",
  slate: "bg-slate-100 text-slate-600",
  rose: "bg-rose-50 text-rose-600",
  indigo: "bg-indigo-50 text-indigo-600",
};

export default function QuickAccessCard({ title, description, icon: Icon, page, color = "blue", badge }) {
  return (
    <Link to={createPageUrl(page)}>
      <Card className="group border border-black/5 shadow-sm hover:shadow-md transition-all cursor-pointer h-full active:scale-[0.98]">
        <div className="p-5 flex flex-col h-full">
          <div className="flex items-start justify-between mb-3">
            <div className={cn("w-10 h-10 rounded-[10px] flex items-center justify-center", colorStyles[color])}>
              <Icon className="w-5 h-5" />
            </div>
            {badge != null && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500 text-white">
                {badge}
              </span>
            )}
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-slate-900 text-[14px]">{title}</h3>
            {description && (
              <p className="text-[12px] text-slate-500 mt-0.5 line-clamp-2">{description}</p>
            )}
          </div>
          <div className="flex items-center gap-0.5 text-[12px] text-slate-400 mt-3 group-hover:text-slate-700 transition-colors">
            <span>Ir</span>
            <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </Card>
    </Link>
  );
}