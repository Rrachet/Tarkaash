const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

/** Images are from Unsplash (free Unsplash License). Replace with vendor-owned photography before launch. */
export const HOME_IMAGES = {
  hero: [u("1578985545062-69928b1d9587"), u("1680993032090-1ef7ea9b51e5"), u("1505932794465-147d1f1b2c97"), u("1552733407-5d5c46c3bb3b")],
  support: u("1601050690597-df0568f70950"),
  vendorLogin: u("1556910103-1c02745aae4d"),
  aboutHero: u("1667849521403-d8723972f0a0"),
  vision: u("1469854523086-cc02fe5d8800"),
  contact: u("1488646953014-85cb44e25828"),
};

export const LOCALITIES = [
  "Kondapur", "Gachibowli", "Madhapur", "HITEC City", "Banjara Hills", "Jubilee Hills", "Begumpet",
  "Secunderabad", "Ameerpet", "Kukatpally", "Miyapur", "Manikonda",
];

export const FOUNDERS = [
  {
    name: "Dr. Ankita Mishra",
    role: "Co-Founder",
    title: "PhD in Marketing and Strategy",
    photo: "/images/founders/ankita-mishra.jpg", // from client deck; replace with approved high-res photo
    bio: "Ankita has more than ten years of experience in business and academia and a PhD in marketing and strategy. Her work focuses on how customers make choices, and on helping businesses explain clearly what they offer and reach more of the right people.",
    strengths: ["Consumer Behaviour", "Brand & Growth Strategy", "Research to Real Solutions"],
  },
  {
    name: "Shailesh Srivastava",
    role: "Co-Founder",
    title: "Senior Project Manager",
    photo: "/images/founders/shailesh-srivastava.jpg", // from client deck; replace with approved high-res photo
    bio: "Shailesh has 17 years of experience in business consulting and project management. At Tarkkash he runs planning and day-to-day operations and is responsible for building a business model that can last.",
    strengths: ["Strategic Execution", "Operational Planning", "Scalable Business Models"],
  },
];
