 'use client';
 
 export default function HostProfileSkeleton() {
   return (
     <div className="min-h-screen pb-24 lg:pb-0 overflow-x-hidden">
       <div className="max-w-[1240px] mx-auto px-4 lg:px-6 py-4 md:py-6 pt-[88px] sm:pt-[96px] animate-pulse">
         <div className="h-5 w-24 rounded bg-white/10 mb-4 md:mb-6" />
         <div className="grid lg:grid-cols-3 gap-4 md:gap-6">
           <div className="lg:col-span-1">
             <div className="glass rounded-2xl overflow-hidden border border-card-border sticky">
               <div className="relative aspect-3/4 bg-white/10" />
             </div>
           </div>
           <div className="lg:col-span-2 space-y-4 md:space-y-6">
             <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
               <div className="h-7 w-56 rounded bg-white/10 mb-3" />
               <div className="h-4 w-40 rounded bg-white/10" />
             </div>
             <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
               <div className="h-5 w-24 rounded bg-white/10 mb-3" />
               <div className="space-y-2">
                 <div className="h-3 w-full rounded bg-white/10" />
                 <div className="h-3 w-11/12 rounded bg-white/10" />
                 <div className="h-3 w-10/12 rounded bg-white/10" />
               </div>
             </div>
             <div className="glass rounded-2xl p-4 md:p-6 border border-card-border">
               <div className="h-5 w-24 rounded bg-white/10 mb-3" />
               <div className="grid grid-cols-3 gap-2 md:gap-3">
                 {Array.from({ length: 6 }).map((_, i) => (
                   <div key={i} className="aspect-square rounded-lg md:rounded-2xl bg-white/10" />
                 ))}
               </div>
             </div>
           </div>
         </div>
       </div>
     </div>
   );
 }
