'use client';

import Image from 'next/image';
import { useSelector, useDispatch } from 'react-redux';
import { buildImageUrl } from '@/lib/api';
import { openLoginModal } from '@/store/slices/uiSlice';

export default function ProfileView({ host, isOwnProfile = false, onChatClick }) {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);

  const rawImage = host.profileImage || host.image || host.avatar;
  const imageUrl = buildImageUrl(rawImage, '/images/noData.png');
  const name = host.name || host.username || host.hostName || 'Unknown';
  const hostIdDisplay = host._id || host.id;
  const bio = host.bio || host.description || host.about || host.selfIntro || 'Sociable, divertida, amable y sobre todo muy cariñosa.';
  const isOnline = host.isLive ?? host.isOnline;

  const handleVideoOrChat = () => {
    if (!isAuthenticated) {
      dispatch(openLoginModal({ redirectPath: `/profile/${hostIdDisplay}` }));
      return;
    }
    if (typeof onChatClick === 'function') {
      onChatClick(host);
      return;
    }
    window.alert('Video / Chat – coming soon (Agora).');
  };

  const copyId = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(hostIdDisplay).then(() => {
        if (typeof window !== 'undefined') window.alert('Host ID copied: ' + hostIdDisplay);
      });
    }
  };

  const genderIcon = host.gender === 'female' ? '/images/female.png' : host.gender === 'male' ? '/images/male.png' : null;
  const languages = host.language?.[0]?.split(',').map((l) => l.trim()).join(', ') || '';

  return (
    <>
      <div className="relative rounded-[40px] p-1">
        <div className="bg-white/80 border border-white/40 rounded-[32px] p-6 sm:p-10 shadow-[0px_25px_50px_-20px_rgba(91,22,139,0.1)] flex flex-col sm:flex-row gap-6 sm:gap-8 items-center sm:items-start">
          <div className="relative shrink-0">
            <div className="relative w-[138px] h-[138px] sm:w-[200px] sm:h-[200px] rounded-full p-1.5 bg-linear-to-b from-[#7E3FFF] via-[#A56CFF] to-[#FF4FD8]">
              <Image
                src={imageUrl}
                alt={name}
                width={190}
                height={190}
                className="w-full h-full rounded-full object-cover border-4 border-white shadow-lg"
                unoptimized
              />
              {isOnline && (
                <span className="absolute bottom-3 right-3 w-6 h-6 sm:w-8 sm:h-8 bg-[#00D492] border-2 sm:border-4 border-white rounded-full shadow-[0px_10px_15px_-3px_rgba(0,188,125,0.5)]" />
              )}
            </div>
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="inline-flex items-center gap-2 bg-[#F3E8FF80] border border-[#E9D4FF80] text-[#7E3FFF] text-sm px-3 py-2 rounded-2xl mb-4">
              <span className="opacity-60">ID:</span> {hostIdDisplay}
              <button type="button" onClick={copyId} className="ml-1" aria-label="Copy ID">
                <Image src="/images/copy.png" alt="" width={16} height={16} />
              </button>
            </p>
            <h1 className="text-3xl sm:text-[48px] font-normal leading-tight bg-linear-to-b from-[#7E3FFF] to-[#FF4FD8] bg-clip-text text-transparent capitalize mb-4">
              {name}
            </h1>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 sm:gap-3 mb-4">
              <span className="inline-flex items-center gap-2 bg-linear-to-r from-[#fce7f3]/60 to-[#f3e8ff]/60 border border-[#E9D4FF80] text-[#7E3FFF] px-4 py-2.5 rounded-[20px] text-base capitalize">
                <Image src="/images/country.png" alt="" width={16} height={16} />
                {host.country || 'Unknown'}
              </span>
              {genderIcon && (
                <span className="inline-flex items-center gap-2 bg-linear-to-r from-[#dbeafe]/60 to-[#f3e8ff]/60 border border-[#BEDBFF80] text-[#7E3FFF] px-4 py-2.5 rounded-[20px] text-base capitalize">
                  <Image src={genderIcon} alt="" width={16} height={16} />
                  {host.gender || 'N/A'}
                </span>
              )}
              {languages && (
                <span className="inline-flex items-center gap-2 bg-linear-to-r from-[#fce7f3]/60 to-[#ffe4ee]/60 border border-[#F8C7FF80] text-[#7E3FFF] px-4 py-2.5 rounded-[20px] text-base capitalize">
                  <Image src="/images/language.png" alt="" width={16} height={16} />
                  {languages}
                </span>
              )}
            </div>
            <p className="text-[#4A5565] text-base sm:text-lg leading-relaxed mb-6">{bio}</p>
          </div>
          {!isOwnProfile && (
            <div className="flex sm:flex-col gap-4">
              <button
                type="button"
                onClick={handleVideoOrChat}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-linear-to-b from-[#FF4FD8] to-[#A56CFF] flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
                aria-label="Chat"
              >
                <Image src="/images/chatIcon.png" alt="" width={28} height={28} className="brightness-0 invert cursor-pointer" />
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
