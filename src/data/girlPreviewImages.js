/**
 * Filenames in public/images/girls — used for random profile preview on signup details.
 * URLs are built with encodeURIComponent so non-ASCII names load correctly.
 */
const GIRL_PREVIEW_FILENAMES = [
  'ali-ahmadi-xS0MkzdKN5M-unsplash.jpg',
  'alexandru-zdrobau-BGz8vO3pK8k-unsplash.jpg',
  'andre-sebastian-3_I3GXWldEw-unsplash.jpg',
  'aydin-sefidi-GzSkqLQyTCU-unsplash.jpg',
  'ayo-ogunseinde-6W4F62sN_yI-unsplash.jpg',
  'beautiful-girl-stands-near-walll-with-leaves.jpg',
  'beautiful-girl-stands-park.jpg',
  'behrouz-sasani-h9l1AKYK3Cg-unsplash.jpg',
  'christopher-campbell-wtZgw1nQ3FI-unsplash.jpg',
  'dariush-radmand--7h7z51pdQE-unsplash.jpg',
  'download.jpg',
  'fineas-gavre-CE_1ZBQ__Ns-unsplash.jpg',
  'hamza-nouasria-n7f-4nbUFzw-unsplash.jpg',
  'jc-gellidon-pHpwxToAl1c-unsplash.jpg',
  'mahdi-chaghari-3xTP_gWUlrg-unsplash.jpg',
  'mehran-hadad-QUbiqf52758-unsplash.jpg',
  'michael-dam-mEZ3PoFGs_k-unsplash.jpg',
  'mohammad-delpak--nkMvTo18cc-unsplash.jpg',
  'navid-sohrabi-2bA1NLqPLdk-unsplash.jpg',
  'navid-sohrabi-2Yz4JtqVQ7w-unsplash.jpg',
  'navid-sohrabi-kkLDEIuQ0W0-unsplash.jpg',
  'omid-armin-65JdPsTtL-0-unsplash.jpg',
  'omid-armin-qFKIqEaaw5A-unsplash.jpg',
  'rafaella-mendes-diniz-AoL-mVxprmk-unsplash.jpg',
  'sobhan-joodi-4e65GsNzkf0-unsplash.jpg',
  'sonnie-hiles-gG70fyu3qsg-unsplash.jpg',
  'stefan-stefancik-QXevDflbl8A-unsplash.jpg',
  'valerie-elash-G3wBRsVfulU-unsplash.jpg',
  'wesley-tingey-4WUwF9jVqMU-unsplash.jpg',
  'young-beautiful-girl-posing-black-leather-jacket-park.jpg',
  'zana-pq-EJi2Q2Pck5g-unsplash.jpg',
  'ριղ__καяτικ.jpg',
  'ƇӇƛMƲ🤍.jpg',
];

export function pickRandomGirlPreviewImagePath() {
  const name = GIRL_PREVIEW_FILENAMES[Math.floor(Math.random() * GIRL_PREVIEW_FILENAMES.length)];
  return `/images/girls/${encodeURIComponent(name)}`;
}
