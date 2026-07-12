import React from 'react';
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function StatsCard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  trend,
  color = "blue" 
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
    purple: "bg-purple-50 text-purple-600",
    slate: "bg-slate-100 text-slate-600"
  };

  return (
    <Card className="border border-black/5 shadow-sm hover:shadow-md transition-shadow">
      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[13px] font-medium text-slate-500">{title}</p>
          {Icon && (
            <div className={cn(
              "w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0",
              colors[color]
            )}>
              <Icon className="w-[18px] h-[18px]" />
            </div>
          )}
        </div>
        <p className="text-3xl font-bold text-slate-900 tracking-tight">{value}</p>
        {subtitle && (
          <p className="text-[13px] text-slate-500 mt-0.5">{subtitle}</p>
        )}
        {trend && (
          <p className={cn(
            "text-[13px] font-medium mt-2",
            trend > 0 ? "text-emerald-600" : "text-red-600"
          )}>
            {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}% vs mes anterior
          </p>
        )}
      </div>
    </Card>
  );
}