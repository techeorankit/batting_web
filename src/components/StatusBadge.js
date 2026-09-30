import React from 'react'

const StatusBadge = ({ status }) => {

  const statusColors = {
    Online: 'bg-accent-success',
    Offline: 'bg-accent-error',
    Busy: 'bg-[#f0ad00]',
    Live: 'bg-accent-success',
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Online':
        return <div className={`absolute md:top-3 md:left-3 top-1.5 left-1.5 rounded-xl md:px-3 px-2.5 py-1 flex items-center gap-1.5 ${statusColors[status]}`} key={status}>
          <div className="md:w-1.5 md:h-1.5 w-1 h-1 rounded-full bg-white animate-pulse" />
          <span className="md:text-xs text-[10px] font-semibold tracking-wide text-white">{status}</span>
        </div>
      case 'Offline':
        return <div className={`absolute md:top-3 md:left-3 top-1.5 left-1.5 rounded-xl md:px-3 px-2.5 py-1 flex items-center gap-1.5 ${statusColors[status]}`} key={status}>
          <div className="md:w-1.5 md:h-1.5 w-1 h-1 rounded-full bg-white animate-pulse" />
          <span className="md:text-xs text-[10px] font-semibold tracking-wide text-white">{status}</span>
        </div>
      case 'Busy':
        return <div className={`absolute md:top-3 md:left-3 top-1.5 left-1.5 rounded-xl md:px-3 px-2.5 py-1 flex items-center gap-1.5 ${statusColors[status]}`} key={status}>
          <div className="md:w-1.5 md:h-1.5 w-1 h-1 rounded-full bg-white animate-pulse" />
          <span className="md:text-xs text-[10px] font-semibold tracking-wide text-white">{status}</span>
        </div>
      case 'Live':
        return <div className={`absolute md:top-3 md:left-3 top-1.5 left-1.5 rounded-xl md:px-3 px-2.5 py-1 flex items-center gap-1.5 ${statusColors[status]}`} key={status}>
          <div className="md:w-1.5 md:h-1.5 w-1 h-1 rounded-full bg-white animate-pulse" />
          <span className="md:text-xs text-[10px] font-semibold tracking-wide text-white">{status}</span>
        </div>
      default:
        return null;
    }
  };

  return getStatusBadge(status);
}


export default StatusBadge;