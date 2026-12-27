export const LOCATION_DATA = {
  India: {
    "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati"],
    Assam: ["Guwahati", "Silchar", "Dibrugarh"],
    Bihar: ["Patna", "Gaya", "Muzaffarpur"],
    Chandigarh: ["Chandigarh"],
    Chhattisgarh: ["Raipur", "Bilaspur", "Bhilai"],
    Delhi: ["New Delhi", "Delhi"],
    Goa: ["Panaji", "Margao", "Calangute", "Mapusa"],
    Gujarat: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Gandhinagar"],
    Haryana: ["Gurugram", "Faridabad", "Panchkula", "Karnal"],
    "Himachal Pradesh": ["Shimla", "Manali", "Dharamshala"],
    "Jammu and Kashmir": ["Srinagar", "Jammu"],
    Jharkhand: ["Ranchi", "Jamshedpur", "Dhanbad"],
    Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi"],
    Kerala: ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur"],
    "Madhya Pradesh": ["Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain"],
    Maharashtra: ["Mumbai", "Pune", "Nagpur", "Thane", "Navi Mumbai", "Nashik"],
    Odisha: ["Bhubaneswar", "Cuttack", "Puri"],
    Puducherry: ["Puducherry"],
    Punjab: ["Mohali", "Ludhiana", "Amritsar", "Jalandhar", "Patiala"],
    Rajasthan: ["Jaipur", "Udaipur", "Jodhpur", "Kota", "Ajmer"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
    Telangana: ["Hyderabad", "Warangal", "Nizamabad"],
    "Uttar Pradesh": ["Noida", "Greater Noida", "Lucknow", "Kanpur", "Varanasi", "Agra", "Prayagraj"],
    Uttarakhand: ["Dehradun", "Rishikesh", "Haridwar", "Nainital"],
    "West Bengal": ["Kolkata", "Siliguri", "Durgapur", "Howrah"],
  },
  "United Arab Emirates": {
    Dubai: ["Dubai"],
    "Abu Dhabi": ["Abu Dhabi", "Al Ain"],
    Sharjah: ["Sharjah"],
  },
  Singapore: {
    Singapore: ["Singapore"],
  },
  "United Kingdom": {
    England: ["London", "Manchester", "Birmingham", "Bristol", "Leeds"],
    Scotland: ["Edinburgh", "Glasgow"],
  },
  "United States": {
    California: ["San Francisco", "Los Angeles", "San Diego", "San Jose"],
    "New York": ["New York", "Brooklyn", "Buffalo"],
    Texas: ["Austin", "Dallas", "Houston"],
    Washington: ["Seattle", "Bellevue"],
    Illinois: ["Chicago"],
  },
  Canada: {
    Ontario: ["Toronto", "Ottawa"],
    "British Columbia": ["Vancouver", "Victoria"],
  },
  Australia: {
    "New South Wales": ["Sydney", "Newcastle"],
    Victoria: ["Melbourne"],
  },
};

export const COUNTRIES = Object.keys(LOCATION_DATA);

export function getStatesForCountry(country) {
  const match = COUNTRIES.find((c) => c.toLowerCase() === String(country || "").trim().toLowerCase());
  return match ? Object.keys(LOCATION_DATA[match]) : [];
}

export function getCitiesForState(country, state) {
  const cMatch = COUNTRIES.find((c) => c.toLowerCase() === String(country || "").trim().toLowerCase());
  if (!cMatch) return [];
  const states = Object.keys(LOCATION_DATA[cMatch]);
  const sMatch = states.find((s) => s.toLowerCase() === String(state || "").trim().toLowerCase());
  return sMatch ? LOCATION_DATA[cMatch][sMatch] : [];
}
