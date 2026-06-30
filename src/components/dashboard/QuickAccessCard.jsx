import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from "@/components/ui/card";
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { createPageUrl } from '@/utils';

const colorStyles = {
  red: "bg-red-50 text-red-600 group-hover:bg-red-100",
  blue: "bg-blue-50 text-blue-600 group-hover:bg-blue-100",
  emerald: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100",
  amber: "bg-amber-50 text-amber-600 group-hover:bg-amber-100",
  purple: "bg-purple-50 text-purple-600 group-hover:bg-purple-100",
  slate: "bg-slate-100 text-slate-600 group-hover:bg-slate-200",
  rose: "bg-rose-50 text-rose-600 group-hover:bg-rose-100",
  indigo: "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100",
};

export default function QuickAccessCard({ title, description, icon: Icon, page, color = "blue", badge }) {
  return (
    <Link to={createPageUrl(page)}>
      <Card className="group border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all cursor-pointer h-full">
        <div className="p-5 flex flex-col h-full">
          <div className="flex items-start justify-between mb-3">
            <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center transition-colors", colorStyles[color])}>
              <Icon className="w-5 h-5" />
            </div>
            {badge != null && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                {badge}
              </span>
            )}
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-slate-900 text-sm">{title}</h3>
            {description && (
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{description}</p>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-400 mt-3 group-hover:text-slate-700 transition-colors">
            <span>Ir</span>
            <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </Card>
    </Link>
  );
}