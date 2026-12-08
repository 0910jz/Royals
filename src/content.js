export const nav = [
  ['Home', '/'], ['Society', '/society'], ['News', '/news'], ['About', '/about'],
];

export const discord = 'https://discord.gg/asunsWyUh7';
export const email = 'royalscommunity5@gmail.com';
export const socials = [
  ['Discord', discord],
  ['Facebook', 'https://www.facebook.com/profile.php?id=61594714802382'],
  ['TikTok', 'https://www.tiktok.com/@royalscommunity.official'],
];

export const newsCategories = ['Teams', 'Inside NULL', 'Collections', 'Community'];

const tiktokPhoto = 'https://www.tiktok.com/@royalscommunity.official/photo/';

export const defaultHome = {
  hero: {
    subtitle: 'Welcome to', title: 'Royals Society', image: '/photos/home-TeamCampaignImage.png',
    alt: 'Royals Society members gathered together', left: 'EST. 2026 / ROYALS COMMUNITY', right: 'ROYALS ON TOP',
  },
  persona: {
    title: 'Royals: Persona', description: 'Meet the faces of Royals Community, the elegant, the one above most.',
    button: 'View members', link: '/society#members',
  },
  news: {
    title: 'What’s new?', button: 'All news', link: '/news',
    items: [
      { title: 'Meet Xia, XY, and Zai.', image: '/photos/home-EditorialPhotograph.png', category: 'Community', link: `${tiktokPhoto}7687635308380310791` },
      { title: 'Reign of Champions', image: '/photos/home-EditorialPhotograph1.png', category: 'Competition', link: `${tiktokPhoto}7696854669452135698` },
      { title: 'Royals girlies joins the trend', image: '/photos/home-EditorialPhotograph2.png', category: 'Community', link: `${tiktokPhoto}7697247652068461844` },
    ],
  },
  society: { subtitle: 'What is', title: 'Royals', image: '/photos/home-Royals2.png', button: 'Know more', link: '/about' },
  gear: {
    title: 'Wear your allegiance.', description: 'Built for matchday. Made for every day. The first NULL uniform is here.',
    items: [
      { reference: 'NL_001', title: 'Royals Jersey V1 / 2026', price: '$85' },
      { reference: 'NL_002', title: 'System hoodie', price: '$110' },
      { reference: 'NL_003', title: 'Nullpoint tee', price: '$45' },
    ],
  },
  dominance: {
    title: 'Moments of dominance', image: '/photos/home-Image10.png', alt: 'Kaizo’s five-second ace gameplay',
    label: '[ ROYALS HIGHLIGHT ]', name: 'Kaizo', description: '5 second ace by Kaizo using KRM Glorious Blaze',
  },
};

export const featured = {
  id: 'five-players',
  title: 'Five players. One frequency.',
  image: '/photos/news-EditorialPhotograph.png',
  category: 'VALORANT / Roster update',
  description: 'The next chapter starts with a shared language. Get to know the five competitors behind our 2026 VALORANT roster, and the system bringing them together.',
};

export const news = [
  { id: 'practice', title: 'The work you don’t see.', image: '/photos/news-EditorialPhotograph1.png', category: 'Inside NULL', date: '2026-09-16' },
  { id: 'uniform', title: 'Uniform for the unordinary.', image: '/photos/news-EditorialPhotograph2.png', category: 'Collections', date: '2026-09-12' },
  { id: 'reset', title: 'Every round is a reset.', image: '/photos/news-EditorialPhotograph3.png', category: 'Teams', date: '2026-09-10' },
  { id: 'performance', title: 'A place to put the hours in.', description: 'A first look inside our new performance space.', category: 'Inside NULL', date: '2026-09-06' },
  { id: 'design-notes', title: 'Collection 001: the design notes.', description: 'Every stitch, every line, every decision.', category: 'Collections', date: '2026-08-29' },
  { id: 'community-night', title: 'The first NULL community night.', description: 'One lobby. All of us. Here’s what went down.', category: 'Community', date: '2026-08-20' },
];

export const management = [
  ['SWEAIYN', 'about-Image9', 0, 'Swain “Sweaiyn” Florence', 'Founder'],
  ['SERENITY', 'about-Image4', 0], ['SIOBE', 'about-Image5', 0],
  ['GAB', 'about-Image6', 0], ['CHI', 'about-Image8', 0],
];

export const vision = [
  ['Unity', 'To unite people from different backgrounds and countries through friendship, teamwork, and a shared passion for gaming.'],
  ['Excellence', 'To inspire members to develop their skills, showcase their talents, and achieve recognition in the gaming industry.'],
  ['Opportunity', 'To create a platform where gamers, streamers, and content creators can grow, collaborate, and unlock new opportunities together.'],
];
