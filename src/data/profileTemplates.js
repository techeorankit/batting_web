// Profile templates for random generation
// Mix of realistic and creative profiles

export const profileTemplates = [
  // Realistic profiles
  {
    age: 25,
    country: "United States",
    countryFlag: "🇺🇸",
    bio: "Creative content creator passionate about sharing authentic moments and connecting with amazing people.",
  },
  {
    age: 28,
    country: "United Kingdom",
    countryFlag: "🇬🇧",
    bio: "Tech enthusiast and digital storyteller. Love exploring new ideas and building meaningful connections.",
  },
  {
    age: 22,
    country: "Canada",
    countryFlag: "🇨🇦",
    bio: "Adventure seeker and nature lover. Always up for discovering new places and meeting interesting people.",
  },
  {
    age: 30,
    country: "Australia",
    countryFlag: "🇦🇺",
    bio: "Professional photographer and travel blogger. Capturing life's beautiful moments one frame at a time.",
  },
  {
    age: 26,
    country: "Germany",
    countryFlag: "🇩🇪",
    bio: "Software developer by day, creative explorer by night. Passionate about innovation and technology.",
  },
  {
    age: 24,
    country: "France",
    countryFlag: "🇫🇷",
    bio: "Art lover and culture enthusiast. Sharing my journey through life with creativity and authenticity.",
  },
  {
    age: 27,
    country: "Japan",
    countryFlag: "🇯🇵",
    bio: "Designer and minimalist lifestyle advocate. Finding beauty in simplicity and everyday moments.",
  },
  {
    age: 29,
    country: "India",
    countryFlag: "🇮🇳",
    bio: "Entrepreneur and food enthusiast. Building connections and sharing stories from around the world.",
  },
  {
    age: 23,
    country: "Brazil",
    countryFlag: "🇧🇷",
    bio: "Music producer and dance lover. Bringing rhythm and energy to everything I do.",
  },
  {
    age: 31,
    country: "Spain",
    countryFlag: "🇪🇸",
    bio: "Writer and language teacher. Passionate about communication, culture, and human connections.",
  },
  // Creative profiles
  {
    age: 20,
    country: "South Korea",
    countryFlag: "🇰🇷",
    bio: "K-pop fanatic and digital artist. Creating colorful content and spreading positive vibes! ✨",
  },
  {
    age: 32,
    country: "Italy",
    countryFlag: "🇮🇹",
    bio: "Chef and wine connoisseur. Life is too short for boring food and dull conversations. Let's make it delicious!",
  },
  {
    age: 21,
    country: "Netherlands",
    countryFlag: "🇳🇱",
    bio: "Cyclist and sustainability advocate. Pedaling towards a greener future, one ride at a time! 🌱",
  },
  {
    age: 33,
    country: "Sweden",
    countryFlag: "🇸🇪",
    bio: "Gaming streamer and coffee addict. Living life one level at a time, always caffeinated and ready to play!",
  },
  {
    age: 19,
    country: "Mexico",
    countryFlag: "🇲🇽",
    bio: "Fitness coach and wellness warrior. Transforming lives through movement, motivation, and positive energy! 💪",
  },
];

/** Random bio string from profile templates (no hard-coded intro lines). */
export function pickRandomProfileBio() {
  const t = profileTemplates[Math.floor(Math.random() * profileTemplates.length)];
  return t.bio;
}

// Popular countries list for default generation
export const popularCountries = [
  { name: "United States", emoji: "🇺🇸" },
  { name: "United Kingdom", emoji: "🇬🇧" },
  { name: "Canada", emoji: "🇨🇦" },
  { name: "Australia", emoji: "🇦🇺" },
  { name: "Germany", emoji: "🇩🇪" },
  { name: "France", emoji: "🇫🇷" },
  { name: "Japan", emoji: "🇯🇵" },
  { name: "India", emoji: "🇮🇳" },
  { name: "Brazil", emoji: "🇧🇷" },
  { name: "Mexico", emoji: "🇲🇽" },
  { name: "Spain", emoji: "🇪🇸" },
  { name: "Italy", emoji: "🇮🇹" },
  { name: "South Korea", emoji: "🇰🇷" },
  { name: "Netherlands", emoji: "🇳🇱" },
  { name: "Sweden", emoji: "🇸🇪" },
  { name: "Norway", emoji: "🇳🇴" },
  { name: "Denmark", emoji: "🇩🇰" },
  { name: "Switzerland", emoji: "🇨🇭" },
  { name: "Singapore", emoji: "🇸🇬" },
  { name: "New Zealand", emoji: "🇳🇿" },
];
