import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/user.model.js";
import Event from "../models/event.model.js";

/**
 * Helper to create a Date object in Asia/Kolkata (+05:30)
 * relative to today (in IST).
 */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const getIstDayStartUtc = (daysFromToday = 0) => {
    const nowIst = new Date(Date.now() + IST_OFFSET_MS);
    const year = nowIst.getUTCFullYear();
    const month = nowIst.getUTCMonth();
    const day = nowIst.getUTCDate() + daysFromToday;
    return Date.UTC(year, month, day, 0, 0, 0) - IST_OFFSET_MS;
};

const istDate = (daysFromToday, hour = 10, minute = 0) => {
    const base = getIstDayStartUtc(daysFromToday);
    return new Date(base + (hour * 60 + minute) * 60 * 1000);
};

/**
 * 20 realistic demo events across 8 category groups.
 * Prices are stored in integer paise (INR * 100).
 * Every event has a unique title, price, image URL, and date window.
 */
const buildDemoEvents = (adminId) => [
    // --- Technology / Hackathon (4) ---
    {
        title: "Mumbai Tech Summit 2027",
        description:
            "Join engineers, product leaders, and tech founders for a full-day summit exploring AI systems, cloud infrastructure, and modern web architecture. Expect live keynote talks, architecture deep-dives, hands-on demo booths, and curated networking lounges with teams from India's top startups.",
        category: "Tech",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Jio World Convention Centre",
            address: "G Block, Bandra Kurla Complex",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-28, 9, 0),
        registrationEnd: istDate(12, 23, 59),
        startDate: istDate(16, 9, 30),
        endDate: istDate(16, 18, 30),
        ticketPrice: 149900, // ₹1,499
        totalCapacity: 500,
        status: "published",
        createdBy: adminId
    },
    {
        title: "CodeStorm National Hackathon",
        description:
            "A 36-hour national coding marathon bringing together developers, designers, and problem-solvers to build impactful solutions across fintech, sustainability, and AI. Includes mentor office hours, midnight snacks, cloud credits, and ₹5,00,000 in cash prizes for top teams.",
        category: "Hackathons",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "IIT Bombay Lecture Hall Complex",
            address: "Main Gate Road, Powai",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-25, 10, 0),
        registrationEnd: istDate(9, 23, 59),
        startDate: istDate(14, 18, 0),
        endDate: istDate(16, 6, 0),
        ticketPrice: 29900, // ₹299
        totalCapacity: 300,
        status: "published",
        createdBy: adminId
    },
    {
        title: "AI & Innovation Conference",
        description:
            "Discover how generative AI, autonomous agents, and applied machine learning are transforming industries across India. Hear practical case studies from research scientists and CTOs, attend interactive Q&A panels, and connect with innovators building the next wave of AI products.",
        category: "Conferences",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Bengaluru International Exhibition Centre",
            address: "10th Mile, Tumkur Road, Madavara",
            city: "Bengaluru",
            state: "Karnataka",
            country: "India"
        },
        registrationStart: istDate(-22, 9, 0),
        registrationEnd: istDate(15, 23, 59),
        startDate: istDate(20, 9, 0),
        endDate: istDate(21, 17, 30),
        ticketPrice: 199900, // ₹1,999
        totalCapacity: 400,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Cloud & DevOps Meetup Pune",
        description:
            "An evening community meetup focused on Kubernetes at scale, CI/CD reliability, observability, and cost optimization. Featuring two lightning talks, a live incident-response walkthrough, and open networking over coffee and snacks with fellow backend and platform engineers.",
        category: "Tech",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Baner Tech Park Auditorium",
            address: "High Street, Baner",
            city: "Pune",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-18, 12, 0),
        registrationEnd: istDate(5, 23, 59),
        startDate: istDate(8, 17, 30),
        endDate: istDate(8, 21, 0),
        ticketPrice: 19900, // ₹199
        totalCapacity: 150,
        status: "published",
        createdBy: adminId
    },

    // --- Music / Concert (3) ---
    {
        title: "The Mumbai Music Carnival",
        description:
            "A two-day open-air celebration of live music featuring indie bands, electronic DJs, and headline playback artists across three vibrant stages. Enjoy curated street-food alleys, interactive art installations, and an unforgettable waterfront crowd under the stars.",
        category: "Music",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Mahalaxmi Racecourse Lawns",
            address: "Keshavrao Khadye Marg, Mahalaxmi",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-30, 11, 0),
        registrationEnd: istDate(18, 23, 59),
        startDate: istDate(24, 16, 0),
        endDate: istDate(25, 22, 30),
        ticketPrice: 179900, // ₹1,799
        totalCapacity: 1200,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Indie Beats Live",
        description:
            "An intimate live showcase spotlighting India's freshest indie rock, acoustic folk, and alternative pop artists. Set in a warm amphitheatre with crisp studio-grade sound, Indie Beats Live is the perfect weekend evening for music lovers who love discovering new voices.",
        category: "Concerts",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Shilpakala Vedika",
            address: "HITEC City, Madhapur",
            city: "Hyderabad",
            state: "Telangana",
            country: "India"
        },
        registrationStart: istDate(-16, 10, 0),
        registrationEnd: istDate(7, 23, 59),
        startDate: istDate(11, 18, 30),
        endDate: istDate(11, 22, 0),
        ticketPrice: 69900, // ₹699
        totalCapacity: 450,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Acoustic Sunset Sessions",
        description:
            "Unwind with soulful unplugged guitars, percussion, and vocal harmonies as the sun sets over the city skyline. Limited-seating evening with artisanal beverages, cozy lawn seating, and live requests from the audience.",
        category: "Music",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Drome Arena Amphitheatre",
            address: "Viman Nagar, Near Phoenix Marketcity",
            city: "Pune",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-12, 9, 30),
        registrationEnd: istDate(4, 23, 59),
        startDate: istDate(7, 17, 0),
        endDate: istDate(7, 20, 30),
        ticketPrice: 59900, // ₹599
        totalCapacity: 200,
        status: "published",
        createdBy: adminId
    },

    // --- Comedy (2) ---
    {
        title: "Comedy Night Unfiltered",
        description:
            "Prepare for two hours of non-stop laughs as four acclaimed stand-up comedians bring brand-new observational sets, sharp crowd work, and brutally honest takes on adulting, dating, and corporate life.",
        category: "Comedy",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "The Habitat Comedy Club",
            address: "1st Floor, Hotel Unicontinental, Khar West",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-10, 12, 0),
        registrationEnd: istDate(3, 23, 59),
        startDate: istDate(5, 20, 0),
        endDate: istDate(5, 22, 0),
        ticketPrice: 49900, // ₹499
        totalCapacity: 120,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Stand-Up Saturdays Delhi",
        description:
            "Kick off your weekend with a curated lineup of Delhi's funniest rising comics and a surprise headliner. Featuring witty storytelling, Hinglish punchlines, and an electric club vibe right in the heart of Connaught Place.",
        category: "Stand-up",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1527224857830-43a7acc85260?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Studio XO Bar & Stage",
            address: "Inner Circle, Connaught Place",
            city: "Delhi",
            state: "Delhi",
            country: "India"
        },
        registrationStart: istDate(-14, 10, 0),
        registrationEnd: istDate(6, 23, 59),
        startDate: istDate(9, 19, 30),
        endDate: istDate(9, 21, 30),
        ticketPrice: 39900, // ₹399
        totalCapacity: 160,
        status: "published",
        createdBy: adminId
    },

    // --- College Fest (3) ---
    {
        title: "Campus Vibes Fest",
        description:
            "The biggest inter-collegiate cultural extravaganza featuring battle of the bands, street dance face-offs, fashion walks, gaming lounges, and food stalls. Open to students from all colleges looking to celebrate creativity and campus spirit.",
        category: "College Fests",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "DY Patil University Grounds",
            address: "Sector 7, Nerul",
            city: "Navi Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-21, 9, 0),
        registrationEnd: istDate(10, 23, 59),
        startDate: istDate(15, 10, 0),
        endDate: istDate(17, 20, 0),
        ticketPrice: 9900, // ₹99
        totalCapacity: 1000,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Mumbai Youth Festival",
        description:
            "A vibrant two-day festival celebrating youth talent in theatre, slam poetry, photography, indie music, and entrepreneurship. Includes inspiring creator talks, open mic arenas, and evening concert performances.",
        category: "Festivals",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "NCPA Open Courtyard",
            address: "Nariman Point",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-19, 10, 0),
        registrationEnd: istDate(13, 23, 59),
        startDate: istDate(18, 11, 0),
        endDate: istDate(19, 21, 0),
        ticketPrice: 14900, // ₹149
        totalCapacity: 800,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Cultural Fusion 2027",
        description:
            "Experience a colourful blend of classical dance, folk music, contemporary art exhibits, and regional food trails curated by student clubs from across the country. A celebration of diversity, rhythm, and youthful energy.",
        category: "College Fests",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Christ University Main Auditorium",
            address: "Hosur Road, Bhavani Nagar",
            city: "Bengaluru",
            state: "Karnataka",
            country: "India"
        },
        registrationStart: istDate(-17, 9, 0),
        registrationEnd: istDate(11, 23, 59),
        startDate: istDate(17, 10, 0),
        endDate: istDate(18, 20, 30),
        ticketPrice: 24900, // ₹249
        totalCapacity: 600,
        status: "published",
        createdBy: adminId
    },

    // --- Party / Nightlife (2) ---
    {
        title: "Neon Nights Music Party",
        description:
            "Step into an electrifying neon-lit dance floor powered by top electronic and Afro-house DJs, immersive laser visuals, and signature mocktails. Dress in white or neon to glow under the UV lights all night long.",
        category: "Nightlife",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "AntiSOCIAL Rooftop Lounge",
            address: "Mathuradas Mill Compound, Lower Parel",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-9, 18, 0),
        registrationEnd: istDate(8, 23, 59),
        startDate: istDate(12, 21, 0),
        endDate: istDate(13, 2, 0),
        ticketPrice: 119900, // ₹1,199
        totalCapacity: 350,
        status: "published",
        createdBy: adminId
    },
    {
        title: "The Grand New Year Bash",
        description:
            "Ring in the new season with a luxury beachfront celebration featuring international guest DJs, curated gourmet dining counters, fireworks over the waves, and VIP lounge tables.",
        category: "Nightlife",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Hilltop Beach Club",
            address: "Ozran Beach Road, Vagator",
            city: "Goa",
            state: "Goa",
            country: "India"
        },
        registrationStart: istDate(-29, 10, 0),
        registrationEnd: istDate(2, 23, 59),
        startDate: istDate(3, 20, 0),
        endDate: istDate(4, 3, 0),
        ticketPrice: 299900, // ₹2,999
        totalCapacity: 500,
        status: "published",
        createdBy: adminId
    },

    // --- Business / Networking (2) ---
    {
        title: "Entrepreneur Connect Mumbai",
        description:
            "A high-signal networking evening bringing together early-stage founders, angel investors, and operators. Featuring rapid-fire pitch spotlights, candid fireside chats on fundraising, and structured founder-investor roundtables.",
        category: "Startup & Business",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "WeWork Enam Sambhav",
            address: "C-20, G Block, Bandra Kurla Complex",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-20, 9, 0),
        registrationEnd: istDate(14, 23, 59),
        startDate: istDate(19, 18, 0),
        endDate: istDate(19, 21, 30),
        ticketPrice: 89900, // ₹899
        totalCapacity: 180,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Digital Creators Meetup",
        description:
            "Meet YouTubers, podcasters, designers, and brand strategists for an afternoon of honest discussions on content growth, monetization, storytelling, and creative partnerships. Includes live creator Q&A and studio photo corners.",
        category: "Networking",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "91springboard Koramangala",
            address: "4th Block, 80 Feet Road",
            city: "Bengaluru",
            state: "Karnataka",
            country: "India"
        },
        registrationStart: istDate(-11, 10, 0),
        registrationEnd: istDate(16, 23, 59),
        startDate: istDate(22, 14, 0),
        endDate: istDate(22, 18, 0),
        ticketPrice: 44900, // ₹449
        totalCapacity: 140,
        status: "published",
        createdBy: adminId
    },

    // --- Workshop / Education (2) ---
    {
        title: "Full Stack Development Workshop",
        description:
            "A hands-on, guided coding workshop where you'll build and deploy a production-ready MERN stack application from scratch. Covers REST API design, MongoDB indexing, authentication flows, and deployment best practices. Bring your laptop!",
        category: "Workshops",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Inorbit Innovation Hub",
            address: "Sector 30A, Vashi",
            city: "Navi Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-15, 9, 0),
        registrationEnd: istDate(17, 23, 59),
        startDate: istDate(23, 10, 0),
        endDate: istDate(24, 17, 0),
        ticketPrice: 79900, // ₹799
        totalCapacity: 80,
        status: "published",
        createdBy: adminId
    },
    {
        title: "UI/UX Design Masterclass",
        description:
            "Master design systems, user research, wireframing, and interactive prototyping in Figma. Led by senior product designers, this intensive one-day masterclass includes live portfolio critiques and practical design challenges.",
        category: "Workshops",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "T-Hub Design Studio",
            address: "Knowledge City, Raidurg",
            city: "Hyderabad",
            state: "Telangana",
            country: "India"
        },
        registrationStart: istDate(-8, 10, 0),
        registrationEnd: istDate(19, 23, 59),
        startDate: istDate(26, 10, 0),
        endDate: istDate(26, 17, 30),
        ticketPrice: 99900, // ₹999
        totalCapacity: 100,
        status: "published",
        createdBy: adminId
    },

    // --- Sports / Gaming (2) ---
    {
        title: "Intercollege Football Tournament",
        description:
            "A high-energy 7-a-side knockout football tournament featuring top college squads competing for the championship trophy. Certified referees, match commentary, medical support, and spectator stands included.",
        category: "Sports",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Andheri Sports Complex",
            address: "Veera Desai Road, Andheri West",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-24, 8, 0),
        registrationEnd: istDate(20, 23, 59),
        startDate: istDate(27, 7, 30),
        endDate: istDate(28, 18, 0),
        ticketPrice: 34900, // ₹349
        totalCapacity: 400,
        status: "published",
        createdBy: adminId
    },
    {
        title: "E-Sports Arena 2027",
        description:
            "Compete or cheer in a massive LAN esports showdown featuring Valorant, BGMI, and FIFA tournaments on pro-grade setups. Live big-screen casting, cosplay showcase, gaming merch stalls, and exciting prize pools.",
        category: "Gaming & Esports",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Talkatora Indoor Stadium",
            address: "Talkatora Garden, President's Estate",
            city: "Delhi",
            state: "Delhi",
            country: "India"
        },
        registrationStart: istDate(-1, 10, 0),
        registrationEnd: istDate(21, 23, 59),
        startDate: istDate(29, 10, 0),
        endDate: istDate(30, 21, 0),
        ticketPrice: 249900, // ₹2,499
        totalCapacity: 600,
        status: "published",
        createdBy: adminId
    },

    // --- Additional 20 Diverse Demo Events (Total: 40) ---
    {
        title: "Jaipur Literature & Poetry Evening",
        description:
            "An inspiring evening of author readings, spoken word performances, and candid conversations on storytelling and publishing. Meet independent writers, pick up signed copies, and connect with fellow readers.",
        category: "Literature & Books",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Diggi Palace Courtyard",
            address: "Shivaji Marg, C Scheme",
            city: "Jaipur",
            state: "Rajasthan",
            country: "India"
        },
        registrationStart: istDate(-26, 10, 0),
        registrationEnd: istDate(12, 23, 59),
        startDate: istDate(18, 17, 0),
        endDate: istDate(18, 21, 0),
        ticketPrice: 27900, // ₹279
        totalCapacity: 250,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Street Food & Spice Carnival",
        description:
            "Sample over 50 iconic regional dishes from India's best street vendors and indie chefs under one open sky. Complete with live cooking demos, dessert trails, and evening acoustic sets.",
        category: "Food",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "JLN Stadium Lawns",
            address: "Pragati Vihar, Lodhi Road",
            city: "Delhi",
            state: "Delhi",
            country: "India"
        },
        registrationStart: istDate(-23, 11, 0),
        registrationEnd: istDate(10, 23, 59),
        startDate: istDate(16, 12, 0),
        endDate: istDate(17, 22, 0),
        ticketPrice: 17900, // ₹179
        totalCapacity: 900,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Sunrise Yoga & Sound Bath",
        description:
            "Reset your mind and body with a guided outdoor vinyasa session followed by a calming Tibetan singing-bowl sound bath. Mats, herbal tea, and healthy breakfast bowls included.",
        category: "Fitness & Wellness",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Cubbon Park Bandstand",
            address: "Kasturba Road, Sampangi Rama Nagar",
            city: "Bengaluru",
            state: "Karnataka",
            country: "India"
        },
        registrationStart: istDate(-15, 7, 0),
        registrationEnd: istDate(5, 23, 59),
        startDate: istDate(9, 6, 30),
        endDate: istDate(9, 9, 0),
        ticketPrice: 32900, // ₹329
        totalCapacity: 120,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Street Photography Walk Mumbai",
        description:
            "Explore heritage lanes, dawn markets, and dramatic coastal light with a seasoned documentary photographer. Learn composition, framing, and candid storytelling on your DSLR or smartphone.",
        category: "Photography",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Flora Fountain Meeting Point",
            address: "Hutatma Chowk, Fort",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-13, 9, 0),
        registrationEnd: istDate(6, 23, 59),
        startDate: istDate(10, 6, 30),
        endDate: istDate(10, 10, 30),
        ticketPrice: 22900, // ₹229
        totalCapacity: 60,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Contemporary Theatre Night",
        description:
            "Experience an original two-act stage drama exploring ambition, memory, and urban solitude, performed by an award-winning repertory ensemble in an intimate black-box theatre.",
        category: "Theatre",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Prithvi Theatre",
            address: "20 Janki Kutir, Juhu Church Road",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-14, 10, 0),
        registrationEnd: istDate(8, 23, 59),
        startDate: istDate(12, 19, 0),
        endDate: istDate(12, 21, 30),
        ticketPrice: 54900, // ₹549
        totalCapacity: 180,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Indie Short Film Festival",
        description:
            "Screenings of 18 curated independent short films from emerging Indian directors, followed by live Q&A sessions, cinematography panels, and an evening awards ceremony.",
        category: "Cinema & Film",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Siri Fort Auditorium",
            address: "August Kranti Marg, Asian Games Village",
            city: "Delhi",
            state: "Delhi",
            country: "India"
        },
        registrationStart: istDate(-20, 10, 0),
        registrationEnd: istDate(11, 23, 59),
        startDate: istDate(17, 13, 0),
        endDate: istDate(18, 21, 0),
        ticketPrice: 37900, // ₹379
        totalCapacity: 320,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Modern Art & Sculpture Expo",
        description:
            "Discover bold contemporary canvases, mixed-media installations, and ceramic sculptures from 40+ emerging and established artists. Includes guided curator tours and live painting sessions.",
        category: "Arts & Culture",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1531913764164-f85c52e6e654?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Jehangir Art Gallery",
            address: "161B Mahatma Gandhi Road, Kala Ghoda",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-27, 10, 0),
        registrationEnd: istDate(15, 23, 59),
        startDate: istDate(21, 11, 0),
        endDate: istDate(23, 19, 0),
        ticketPrice: 12900, // ₹129
        totalCapacity: 400,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Chennai Marathon 10K",
        description:
            "Run along the scenic coastal breeze with thousands of runners in a timed 10K challenge. Includes race bib, timing chip, hydration stations, finisher medal, and post-run recovery zone.",
        category: "Sports",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Marina Beach Promenade",
            address: "Kamarajar Salai, Triplicane",
            city: "Chennai",
            state: "Tamil Nadu",
            country: "India"
        },
        registrationStart: istDate(-28, 6, 0),
        registrationEnd: istDate(13, 23, 59),
        startDate: istDate(19, 5, 30),
        endDate: istDate(19, 9, 30),
        ticketPrice: 64900, // ₹649
        totalCapacity: 1500,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Open Mic Poetry & Acoustic Night",
        description:
            "Grab the mic or sit back and enjoy raw poetry, short stories, and unplugged originals from local artists. Supportive crowd, warm lighting, and great coffee all evening.",
        category: "Open Mic",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Kala Ghoda Cafe Stage",
            address: "10 Ropewalk Lane, Fort",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-9, 12, 0),
        registrationEnd: istDate(4, 23, 59),
        startDate: istDate(6, 18, 30),
        endDate: istDate(6, 21, 0),
        ticketPrice: 15900, // ₹159
        totalCapacity: 90,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Hip-Hop & Street Dance Battle",
        description:
            "1v1 popping, locking, breaking, and freestyle crews go head-to-head on a live DJ-backed cypher floor. Judged by national choreographers with cash prizes and trophies.",
        category: "Dance & Performing Arts",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1508700929628-666bc8bd84ea?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Phoenix Marketcity Courtyard",
            address: "LBS Marg, Kurla West",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-16, 10, 0),
        registrationEnd: istDate(9, 23, 59),
        startDate: istDate(14, 15, 0),
        endDate: istDate(14, 21, 0),
        ticketPrice: 26900, // ₹269
        totalCapacity: 350,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Runway & Sustainable Fashion Week",
        description:
            "Celebrating slow fashion, handloom textiles, and bold Indian silhouettes from independent designers. Includes three runway showcases, designer pop-up booths, and styling talks.",
        category: "Fashion & Lifestyle",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Taj Lands End Ballroom",
            address: "Bandstand, Bandra West",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-22, 10, 0),
        registrationEnd: istDate(16, 23, 59),
        startDate: istDate(22, 18, 0),
        endDate: istDate(23, 22, 0),
        ticketPrice: 159900, // ₹1,599
        totalCapacity: 400,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Sahyadri Weekend Trek & Camp",
        description:
            "A guided overnight trek through misty ridge trails, complete with campsite tents, bonfire dinner, stargazing session, and sunrise summit breakfast.",
        category: "Travel & Outdoors",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Rajmachi Base Village",
            address: "Lonavala Trek Starting Point",
            city: "Pune",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-18, 8, 0),
        registrationEnd: istDate(10, 23, 59),
        startDate: istDate(15, 16, 0),
        endDate: istDate(16, 11, 0),
        ticketPrice: 129900, // ₹1,299
        totalCapacity: 70,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Astronomy & Stargazing Night",
        description:
            "Peer through high-powered telescopes to spot Saturn's rings, lunar craters, and deep-sky nebulae with amateur astronomers. Includes a beginner sky-mapping workshop.",
        category: "Science & Education",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Bhandardara Open Sky Reserve",
            address: "Arthur Lake Observatory Point",
            city: "Ahmedabad",
            state: "Gujarat",
            country: "India"
        },
        registrationStart: istDate(-12, 10, 0),
        registrationEnd: istDate(14, 23, 59),
        startDate: istDate(20, 19, 30),
        endDate: istDate(21, 1, 0),
        ticketPrice: 74900, // ₹749
        totalCapacity: 100,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Meditation & Mindfulness Retreat",
        description:
            "A peaceful half-day guided retreat focused on breathwork, journaling, and digital detox techniques designed for busy professionals and students.",
        category: "Spirituality & Mindfulness",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Osho Teerth Park Pavilion",
            address: "Koregaon Park",
            city: "Pune",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-17, 9, 0),
        registrationEnd: istDate(7, 23, 59),
        startDate: istDate(11, 8, 0),
        endDate: istDate(11, 13, 0),
        ticketPrice: 42900, // ₹429
        totalCapacity: 90,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Kolkata Heritage & Book Expo",
        description:
            "Celebrate classic printing, vintage maps, independent zines, and rare editions alongside panel talks on Bengali cinema, architecture, and regional literature.",
        category: "Exhibitions",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Science City Exhibition Hall",
            address: "J.B.S. Haldane Avenue",
            city: "Kolkata",
            state: "West Bengal",
            country: "India"
        },
        registrationStart: istDate(-24, 10, 0),
        registrationEnd: istDate(17, 23, 59),
        startDate: istDate(25, 10, 0),
        endDate: istDate(27, 20, 0),
        ticketPrice: 11900, // ₹119
        totalCapacity: 700,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Kids Science & Robotics Fair",
        description:
            "Interactive STEM exhibits, build-your-own mini-robot stations, chemistry magic shows, and family quiz contests tailored for curious minds aged 6 to 14.",
        category: "Kids & Family",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1561557944-6e7860d1a7eb?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Nehru Science Centre",
            address: "Dr. E. Moses Road, Worli",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-19, 9, 0),
        registrationEnd: istDate(12, 23, 59),
        startDate: istDate(17, 10, 0),
        endDate: istDate(17, 17, 0),
        ticketPrice: 21900, // ₹219
        totalCapacity: 300,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Green City Community Clean-Up & Drive",
        description:
            "Join local volunteers for a morning coastal clean-up followed by a sustainability talk, sapling distribution, and community brunch celebrating eco-friendly urban living.",
        category: "Charity & Community",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Versova Beach North Point",
            address: "Off JP Road, Andheri West",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-10, 8, 0),
        registrationEnd: istDate(6, 23, 59),
        startDate: istDate(9, 7, 0),
        endDate: istDate(9, 11, 0),
        ticketPrice: 4900, // ₹49
        totalCapacity: 250,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Product Managers Meetup Chandigarh",
        description:
            "Connect with PMs, designers, and growth leads to unpack real product roadmaps, retention experiments, and AI feature launches in an informal coffee-chat format.",
        category: "Meetups",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Elante WorkHub Lounge",
            address: "Industrial Area Phase I",
            city: "Chandigarh",
            state: "Chandigarh",
            country: "India"
        },
        registrationStart: istDate(-7, 10, 0),
        registrationEnd: istDate(9, 23, 59),
        startDate: istDate(13, 17, 30),
        endDate: istDate(13, 20, 30),
        ticketPrice: 31900, // ₹319
        totalCapacity: 110,
        status: "published",
        createdBy: adminId
    },
    {
        title: "Classical Sitar & Tabla Concert",
        description:
            "An enchanting evening of Hindustani classical ragas performed by maestro instrumentalists inside an acoustically crafted concert hall. Perfect for connoisseurs and newcomers alike.",
        category: "Concerts",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Shanmukhananda Hall",
            address: "Flank Road, Sion East",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India"
        },
        registrationStart: istDate(-21, 10, 0),
        registrationEnd: istDate(18, 23, 59),
        startDate: istDate(24, 18, 30),
        endDate: istDate(24, 21, 30),
        ticketPrice: 84900, // ₹849
        totalCapacity: 500,
        status: "published",
        createdBy: adminId
    },
    {
        title: "FinTech & Web3 Builders Summit",
        description:
            "Explore digital payments, UPI innovation, regulatory sandboxes, and decentralized finance with engineering leads, founders, and policy researchers shaping India's financial stack.",
        category: "Conferences",
        bannerImage: {
            url: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1200&q=80",
            publicId: ""
        },
        images: [],
        location: {
            venue: "Hyderabad International Convention Centre",
            address: "Novotel Complex, Kondapur",
            city: "Hyderabad",
            state: "Telangana",
            country: "India"
        },
        registrationStart: istDate(-25, 9, 0),
        registrationEnd: istDate(19, 23, 59),
        startDate: istDate(28, 9, 30),
        endDate: istDate(29, 18, 0),
        ticketPrice: 169900, // ₹1,699
        totalCapacity: 450,
        status: "published",
        createdBy: adminId
    }
];

const seedEvents = async () => {
    try {
        await connectDB();

        const adminUser = await User.findOne({ role: "admin" }).sort({
            createdAt: 1
        });

        if (!adminUser) {
            throw new Error(
                "No existing admin user found in the database. Please create an admin account first."
            );
        }

        console.log(
            `Using existing admin: ${adminUser.name} (${adminUser.email})`
        );

        const events = buildDemoEvents(adminUser._id);
        let inserted = 0;
        let updated = 0;

        for (const eventData of events) {
            const existing = await Event.findOne({
                title: eventData.title,
                createdBy: adminUser._id
            });

            if (existing) {
                await Event.findByIdAndUpdate(
                    existing._id,
                    { $set: eventData },
                    { new: true, runValidators: true }
                );
                updated += 1;
            } else {
                await Event.create({
                    ...eventData,
                    bookedCount: 0
                });
                inserted += 1;
            }
        }

        console.log(
            `Seed complete: ${inserted} inserted, ${updated} updated (total processed: ${events.length}).`
        );

        // Print concise summary for verification
        const userCount = await User.countDocuments();
        const eventCount = await Event.countDocuments({
            createdBy: adminUser._id,
            status: "published"
        });
        console.log(
            `Verification -> Total users in DB: ${userCount} | Published events for admin: ${eventCount}`
        );
    } catch (error) {
        console.error("Seed failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedEvents();
