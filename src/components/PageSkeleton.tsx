import React from 'react';

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-8 animate-pulse">
      <div className="space-y-2.5 border-b border-[#EAECF0] pb-6">
        <div className="h-3.5 w-32 rounded-full bg-[#E5E7EB]" />
        <div className="h-8 w-72 rounded-xl bg-[#E5E7EB]" />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="space-y-3">
            <div className="aspect-[4/5] w-full rounded-2xl bg-[#EEF0F4]" />
            <div className="h-3.5 w-20 rounded bg-[#E5E7EB]" />
            <div className="h-4 w-4/5 rounded bg-[#E5E7EB]" />
            <div className="h-4 w-24 rounded bg-[#E5E7EB]" />
          </div>
        ))}
      </div>
    </div>
  );
}
