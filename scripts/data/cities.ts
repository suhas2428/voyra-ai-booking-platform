export interface CitySeed {
  id: string; name: string; nameTa: string; state: string; aliases: string[]; lat: number; lng: number;
  /** [name, latitude, longitude, ...aliases] - approximate landmark positions */
  places: [string, number, number, ...string[]][];
  /** [name, landmark, minutes after departure] */
  stops: [string, string, number][];
}

export const CITIES: CitySeed[] = [
  {
    id: "chennai", name: "Chennai", nameTa: "சென்னை", state: "Tamil Nadu", aliases: ["madras", "சென்னை", "மெட்ராஸ்"], lat: 13.0827, lng: 80.2707,
    places: [["T Nagar", 13.0418, 80.2341, "thyagaraya nagar", "pondy bazaar", "டி நகர்", "தி நகர்", "டி.நகர்"], ["Guindy", 13.0067, 80.2206, "கிண்டி"], ["Chennai Central", 13.0827, 80.2757, "central station", "சென்னை சென்ட்ரல்", "சென்ட்ரல்"], ["Adyar", 13.0012, 80.2565, "அடையாறு", "அடையார்"], ["Velachery", 12.9815, 80.218, "வேளச்சேரி"], ["Anna Nagar", 13.085, 80.2101, "அண்ணா நகர்", "அண்ணாநகர்"], ["Marina Beach", 13.05, 80.2824, "மெரினா பீச்", "மெரினா", "marina"], ["Airport (Meenambakkam)", 12.9815, 80.1636, "airport", "ஏர்போர்ட்", "மீனம்பாக்கம்", "meenambakkam"], ["Koyambedu", 13.0694, 80.1948, "cmbt", "கோயம்பேடு"]],
    stops: [["Koyambedu", "Near the omni bus stand", 0], ["Guindy", "Kathipara junction", 20], ["Tambaram", "Opposite the railway station", 45], ["Kilambakkam", "Bus terminus, gate 2", 60]],
  },
  {
    id: "coimbatore", name: "Coimbatore", nameTa: "கோயம்புத்தூர்", state: "Tamil Nadu", aliases: ["kovai", "கோவை", "கோயம்புத்தூர்"], lat: 11.0168, lng: 76.9558,
    places: [["Gandhipuram", 11.0176, 76.9674, "காந்திபுரம்"], ["RS Puram", 11.0088, 76.949, "ஆர் எஸ் புரம்", "ஆர்எஸ் புரம்", "r s puram"], ["Peelamedu", 11.0247, 77.0028, "பீளமேடு"], ["Ukkadam", 10.9905, 76.9614, "உக்கடம்"], ["Coimbatore Junction", 10.9967, 76.9667, "railway station", "கோயம்புத்தூர் ஜங்ஷன்", "ரயில் நிலையம்"], ["Saravanampatti", 11.0797, 76.9997, "சரவணம்பட்டி"], ["Singanallur", 10.9989, 77.0297, "சிங்காநல்லூர்"]],
    stops: [["Gandhipuram", "Omni bus stand", 0], ["Lakshmi Mills", "Avinashi Road junction", 15], ["Hope College", "Near the signal", 25]],
  },
  {
    id: "madurai", name: "Madurai", nameTa: "மதுரை", state: "Tamil Nadu", aliases: ["மதுரை", "thoonga nagaram"], lat: 9.9252, lng: 78.1198,
    places: [["Periyar Bus Stand", 9.9157, 78.1112, "periyar", "பெரியார்"], ["Mattuthavani", 9.9446, 78.1562, "மாட்டுத்தாவணி"], ["Meenakshi Temple", 9.9195, 78.1193, "மீனாட்சி கோவில்", "மீனாட்சி அம்மன் கோவில்"], ["Anna Nagar Madurai", 9.9199, 78.1457, "anna nagar", "அண்ணா நகர்", "அண்ணாநகர்"], ["KK Nagar", 9.9341, 78.1445, "கே கே நகர்", "கேகே நகர்", "k k nagar"], ["Thiruparankundram", 9.8817, 78.0735, "திருப்பரங்குன்றம்"]],
    stops: [["Mattuthavani", "Integrated bus terminus", 0], ["Arappalayam", "Near the bus stand", 20], ["Kappalur", "Toll plaza", 35]],
  },
  {
    id: "tiruchirappalli", name: "Tiruchirappalli", nameTa: "திருச்சிராப்பள்ளி", state: "Tamil Nadu", aliases: ["trichy", "tiruchi", "திருச்சி"], lat: 10.7905, lng: 78.7047,
    places: [["Chathiram Bus Stand", 10.8316, 78.6934, "சத்திரம்", "chathiram"], ["Central Bus Stand", 10.7983, 78.6805, "சென்ட்ரல் பஸ் ஸ்டாண்ட்"], ["Srirangam", 10.8627, 78.6935, "ஸ்ரீரங்கம்"], ["Thillai Nagar", 10.8254, 78.6836, "தில்லை நகர்"], ["Trichy Junction", 10.7944, 78.6856, "திருச்சி ஜங்ஷன்"], ["NIT Trichy", 10.7589, 78.8132]],
    stops: [["Central Bus Stand", "Platform side entrance", 0], ["Palpannai", "Roundabout", 15], ["Samayapuram", "Toll plaza", 30]],
  },
  {
    id: "salem", name: "Salem", nameTa: "சேலம்", state: "Tamil Nadu", aliases: ["சேலம்"], lat: 11.6643, lng: 78.146,
    places: [["New Bus Stand", 11.6683, 78.1415, "புது பஸ் ஸ்டாண்ட்"], ["Salem Junction", 11.6748, 78.1119, "சேலம் ஜங்ஷன்"], ["Hasthampatti", 11.6787, 78.1577], ["Fairlands", 11.6728, 78.147], ["Yercaud Foothills", 11.7211, 78.1851], ["Kondalampatti", 11.6308, 78.1266]],
    stops: [["New Bus Stand", "Opposite platform 1", 0], ["Five Roads", "Junction", 10], ["Seelanaickenpatti", "Bypass", 25]],
  },
  {
    id: "tirunelveli", name: "Tirunelveli", nameTa: "திருநெல்வேலி", state: "Tamil Nadu", aliases: ["nellai", "நெல்லை", "திருநெல்வேலி"], lat: 8.7139, lng: 77.7567,
    places: [["Tirunelveli Junction", 8.7311, 77.7108, "திருநெல்வேலி ஜங்ஷன்"], ["Nellaiappar Temple", 8.7274, 77.6894], ["Palayamkottai", 8.7246, 77.7419, "பாளையங்கோட்டை"], ["New Bus Stand Nellai", 8.7026, 77.7253], ["Vannarpettai", 8.7288, 77.7246], ["Melapalayam", 8.7053, 77.7096]],
    stops: [["New Bus Stand", "Vaeinthaankulam", 0], ["Vannarpettai", "Bypass junction", 15], ["KTC Nagar", "Four-way road", 25]],
  },
  {
    id: "bengaluru", name: "Bengaluru", nameTa: "பெங்களூரு", state: "Karnataka", aliases: ["bangalore", "பெங்களூர்", "பெங்களூரு"], lat: 12.9716, lng: 77.5946,
    places: [["Majestic", 12.9767, 77.5713, "மெஜஸ்டிக்"], ["Indiranagar", 12.9784, 77.6408, "இந்திரா நகர்"], ["Koramangala", 12.9352, 77.6245, "கோரமங்களா"], ["MG Road", 12.9756, 77.6066, "எம் ஜி ரோடு", "எம்ஜி ரோடு", "m g road"], ["Electronic City", 12.8452, 77.6602, "எலக்ட்ரானிக் சிட்டி"], ["Jayanagar", 12.925, 77.5938], ["Whitefield", 12.9698, 77.75]],
    stops: [["Majestic", "Near the metro gate", 0], ["Madiwala", "Opposite the market", 30], ["Silk Board", "Flyover end", 40], ["Electronic City", "Toll plaza", 60]],
  },
  {
    id: "kochi", name: "Kochi", nameTa: "கொச்சி", state: "Kerala", aliases: ["cochin", "ernakulam", "கொச்சி"], lat: 9.9312, lng: 76.2673,
    places: [["Ernakulam South", 9.9687, 76.2894], ["Fort Kochi", 9.9658, 76.2421], ["Edappally", 10.0261, 76.3083], ["Kaloor", 9.9973, 76.2929], ["Kakkanad", 10.0159, 76.3419], ["Vyttila", 9.9676, 76.3185], ["Marine Drive", 9.982, 76.2755]],
    stops: [["Vyttila", "Mobility hub", 0], ["Edappally", "Near the metro station", 20], ["Aluva", "Bypass", 40]],
  },
  {
    id: "puducherry", name: "Puducherry", nameTa: "புதுச்சேரி", state: "Puducherry", aliases: ["pondicherry", "pondy", "பாண்டி", "புதுச்சேரி"], lat: 11.9416, lng: 79.8083,
    places: [["White Town", 11.9344, 79.8362], ["Pondy Bus Stand", 11.9357, 79.8099], ["Rock Beach", 11.9314, 79.8367], ["Auroville", 12.0069, 79.8105], ["Lawspet", 11.9634, 79.814], ["Villianur", 11.9136, 79.7586]],
    stops: [["New Bus Stand", "Maraimalai Adigal Salai", 0], ["Indira Gandhi Square", "Signal", 10], ["Kalapet", "ECR junction", 25]],
  },
  {
    id: "hyderabad", name: "Hyderabad", nameTa: "ஐதராபாத்", state: "Telangana", aliases: ["secunderabad", "ஹைதராபாத்", "ஐதராபாத்"], lat: 17.385, lng: 78.4867,
    places: [["Charminar", 17.3616, 78.4747], ["Banjara Hills", 17.4156, 78.4347], ["HITEC City", 17.4435, 78.3772], ["Ameerpet", 17.4375, 78.4483], ["Secunderabad Station", 17.4337, 78.5016], ["Gachibowli", 17.4401, 78.3489], ["LB Nagar", 17.3457, 78.5522]],
    stops: [["Ameerpet", "Metro station", 0], ["Lakdikapul", "Near the metro", 15], ["LB Nagar", "Ring road", 45]],
  },
  {
    id: "mysuru", name: "Mysuru", nameTa: "மைசூரு", state: "Karnataka", aliases: ["mysore", "மைசூர்", "மைசூரு"], lat: 12.2958, lng: 76.6394,
    places: [["Mysuru Palace", 12.3052, 76.6552], ["Suburban Bus Stand", 12.3107, 76.6587], ["Chamundi Hills", 12.2724, 76.6706], ["Vijayanagar", 12.3313, 76.6149], ["Gokulam", 12.3303, 76.6262], ["Mysuru Junction", 12.3164, 76.6454]],
    stops: [["Suburban Bus Stand", "Main entrance", 0], ["Columbia Asia Junction", "Ring road", 15]],
  },
  {
    id: "thiruvananthapuram", name: "Thiruvananthapuram", nameTa: "திருவனந்தபுரம்", state: "Kerala", aliases: ["trivandrum", "tvm", "திருவனந்தபுரம்"], lat: 8.5241, lng: 76.9366,
    places: [["Thampanoor", 8.4875, 76.9525], ["Kovalam", 8.4004, 76.9787], ["Technopark", 8.5581, 76.8816], ["Palayam", 8.5066, 76.9497], ["Pattom", 8.5219, 76.9425], ["East Fort", 8.4828, 76.9476]],
    stops: [["Thampanoor", "Opposite the railway station", 0], ["Kazhakkoottam", "Bypass junction", 30]],
  },
];

/** [city, city, km, minutes, popular] - each pair runs in both directions. */
export const ROUTE_PAIRS: [string, string, number, number, boolean][] = [
  ["chennai", "madurai", 462, 480, true],
  ["chennai", "coimbatore", 505, 510, true],
  ["chennai", "bengaluru", 346, 375, true],
  ["chennai", "tiruchirappalli", 332, 345, true],
  ["coimbatore", "bengaluru", 365, 420, true],
  ["chennai", "puducherry", 151, 185, true],
  ["chennai", "tirunelveli", 625, 615, true],
  ["chennai", "salem", 345, 365, false],
  ["chennai", "hyderabad", 627, 690, false],
  ["chennai", "kochi", 690, 735, false],
  ["chennai", "thiruvananthapuram", 770, 795, false],
  ["coimbatore", "madurai", 214, 300, false],
  ["coimbatore", "kochi", 190, 270, false],
  ["coimbatore", "salem", 165, 195, false],
  ["coimbatore", "tiruchirappalli", 215, 285, false],
  ["madurai", "bengaluru", 435, 480, false],
  ["madurai", "tirunelveli", 160, 180, false],
  ["madurai", "tiruchirappalli", 135, 155, false],
  ["madurai", "thiruvananthapuram", 300, 390, false],
  ["bengaluru", "mysuru", 145, 190, false],
  ["bengaluru", "hyderabad", 570, 585, false],
  ["bengaluru", "kochi", 550, 630, false],
  ["bengaluru", "puducherry", 310, 400, false],
  ["bengaluru", "salem", 200, 235, false],
  ["tirunelveli", "thiruvananthapuram", 155, 240, false],
];

/** Fictional operators. */
export const OPERATORS: [string, string, number][] = [
  ["nila-travels", "Nila Travels", 4.6],
  ["vaigai-express", "Vaigai Night Lines", 4.4],
  ["kurinji-coaches", "Kurinji Coaches", 4.7],
  ["sembaruthi", "Sembaruthi Roadways", 3.9],
  ["pournami", "Pournami Sleepers", 4.5],
  ["thendral", "Thendral Transport", 4.1],
  ["malar-motors", "Malar Motors", 3.7],
  ["kadal-line", "Kadal Line Buses", 4.2],
];

/** "T Nagar" becomes "t-nagar", used in IDs such as "chennai-t-nagar". */
export const slug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
