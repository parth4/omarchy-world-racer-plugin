// Bundled World Racer official track & country display names.
// Pure data + lookup helpers; works identically in QML JS and Node.js tests.

var COUNTRIES = {
  india: "India",
  japan: "Japan",
  italy: "Italy",
  usa: "USA",
  canada: "Canada",
  germany: "Germany",
  egypt: "Egypt",
  brazil: "Brazil",
  australia: "Australia",
  uk: "UK",
  monaco: "Monaco",
  spain: "Spain",
  special: "Special Worlds",
  community: "Community"
}

// Track display metadata: { name: full title, short: compact bar pill label }.
var TRACKS = {
  // India
  buddh: { name: "Buddh International Circuit", short: "Buddh" },
  indianhwy: { name: "Indian Highway", short: "Indian Hwy" },
  marinedrive: { name: "Mumbai Marine Drive", short: "Marine Drive" },
  sinhagad: { name: "Sinhagad Ghat Sprint · Pune", short: "Sinhagad" },
  himalayan: { name: "Himalayan Ghat · Manali–Rohtang", short: "Himalayan" },
  rajpath: { name: "Delhi Rajpath Sprint", short: "Rajpath" },
  goa: { name: "Goa Coastal Highway", short: "Goa Coast" },
  varanasi: { name: "Varanasi Ghats at Dawn", short: "Varanasi" },
  howrah: { name: "Kolkata Howrah Bridge", short: "Howrah" },
  pangong: { name: "Ladakh Pangong Run", short: "Pangong" },
  charminar: { name: "Hyderabad Charminar to ORR", short: "Charminar" },
  livingroots: { name: "Meghalaya Living Roots", short: "Living Roots" },
  thar: { name: "Rajasthan Desert Run", short: "Thar Desert" },
  backwaters: { name: "Kerala Backwaters", short: "Backwaters" },
  bengaluru: { name: "Bengaluru Tech Corridor", short: "Bengaluru" },
  konkan: { name: "Konkan Railway Coast", short: "Konkan" },

  // Japan
  wangan: { name: "Tokyo Wangan Flyover", short: "Wangan" },
  suzuka: { name: "Suzuka Circuit", short: "Suzuka" },
  tokyonight: { name: "Classic Tokyo Night", short: "Tokyo Night" },

  // Italy
  amalfi: { name: "Amalfi Sunset Corsa", short: "Amalfi" },
  monza: { name: "Autodromo Nazionale Monza", short: "Monza" },

  // USA
  daytona: { name: "Daytona International Speedway", short: "Daytona" },
  laguna: { name: "Laguna Seca", short: "Laguna Seca" },
  bigsur: { name: "Big Sur Coast", short: "Big Sur" },
  pikespeak: { name: "Pikes Peak", short: "Pikes Peak" },
  route66: { name: "Route 66 · Kingman–Oatman", short: "Route 66" },
  c2c_s1: { name: "Coast to Coast 1/7 · SF Bay · California", short: "C2C 1 · SF Bay" },
  c2c_s2: { name: "Coast to Coast 2/7 · Salt Flats · Nevada–Utah", short: "C2C 2 · Flats" },
  c2c_s3: { name: "Coast to Coast 3/7 · Rockies · Utah", short: "C2C 3 · Rockies" },
  c2c_s4: { name: "Coast to Coast 4/7 · Great Plains · Nebraska", short: "C2C 4 · Plains" },
  c2c_s5: { name: "Coast to Coast 5/7 · Mississippi · Iowa–Illinois", short: "C2C 5 · River" },
  c2c_s6: { name: "Coast to Coast 6/7 · Appalachians · Pennsylvania", short: "C2C 6 · Ridge" },
  c2c_s7: { name: "Coast to Coast 7/7 · GW Bridge · New York", short: "C2C 7 · NYC" },

  // Canada
  montreal: { name: "Circuit Gilles Villeneuve", short: "Montréal" },

  // Germany
  schwarzwald: { name: "Schwarzwald Autobahn", short: "Schwarzwald" },
  nordschleife: { name: "Nürburgring Nordschleife", short: "Nordschleife" },
  nurburggp: { name: "Nürburgring GP", short: "Nürburgring" },

  // Egypt
  giza: { name: "Giza Pyramid Run", short: "Giza" },

  // Brazil
  interlagos: { name: "Interlagos", short: "Interlagos" },

  // Australia
  bathurst: { name: "Mount Panorama Bathurst", short: "Bathurst" },

  // UK
  silverstone: { name: "Silverstone", short: "Silverstone" },

  // Monaco & Spain
  monaco: { name: "Circuit de Monaco", short: "Monaco" },
  catalunya: { name: "Circuit de Barcelona-Catalunya", short: "Catalunya" },

  // Special Worlds
  shadowrift: { name: "The Shadow Rift", short: "Shadow Rift" },
  stranger: { name: "Stranger Things", short: "Stranger" },
  youngsheldon: { name: "Young Sheldon · East Texas", short: "East Texas" },
  deathnote: { name: "Death Note", short: "Death Note" },
  weezer: { name: "Weezer", short: "Weezer" },
  bakudeku: { name: "Bakudeku Hero City", short: "Hero City" },
  mii: { name: "Mii Resort", short: "Mii Resort" },
  papertown: { name: "South Park", short: "South Park" },
  neon: { name: "Neon Night", short: "Neon Night" },
  alpine: { name: "Alpine Snow", short: "Alpine Snow" },
  desert: { name: "Desert Canyon", short: "Desert Canyon" },
  funko: { name: "Toy Town", short: "Toy Town" },
  candy: { name: "Candy Land", short: "Candy Land" },
  space: { name: "Space Run", short: "Space Run" },
  tropical: { name: "Tropical Island", short: "Tropical" },
  sakura: { name: "Sakura Hills", short: "Sakura Hills" },
  vaporwave: { name: "Vaporwave", short: "Vaporwave" },
  haunted: { name: "Haunted Hollow", short: "Haunted" }
}

// Official atlas order from World Racer's WORLD_ATLAS (used for tie-breaking
// when two tracks share the exact same audit timestamp, matching officialRoadQuality).
var ATLAS_ORDER = [
  "india:buddh",
  "india:indianhwy",
  "india:marinedrive",
  "india:sinhagad",
  "india:himalayan",
  "india:rajpath",
  "india:goa",
  "india:varanasi",
  "india:howrah",
  "india:pangong",
  "india:charminar",
  "india:livingroots",
  "india:thar",
  "india:backwaters",
  "india:bengaluru",
  "india:konkan",
  "japan:wangan",
  "japan:suzuka",
  "japan:tokyonight",
  "italy:amalfi",
  "italy:monza",
  "usa:daytona",
  "usa:laguna",
  "usa:bigsur",
  "usa:pikespeak",
  "usa:route66",
  "usa:c2c_s1",
  "usa:c2c_s2",
  "usa:c2c_s3",
  "usa:c2c_s4",
  "usa:c2c_s5",
  "usa:c2c_s6",
  "usa:c2c_s7",
  "canada:montreal",
  "germany:schwarzwald",
  "germany:nordschleife",
  "germany:nurburggp",
  "egypt:giza",
  "brazil:interlagos",
  "australia:bathurst",
  "uk:silverstone",
  "monaco:monaco",
  "spain:catalunya"
]

function prettifyId(id) {
  var cleaned = String(id || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^\s+|\s+$/g, "")
  if (!cleaned) return ""
  var words = cleaned.split(" ")
  for (var i = 0; i < words.length; i++) {
    var w = words[i]
    if (w.length > 0) words[i] = w.charAt(0).toUpperCase() + w.slice(1)
  }
  return words.join(" ")
}

function trackEntry(countryId, trackId) {
  var c = String(countryId || "").toLowerCase()
  var t = String(trackId || "").toLowerCase()
  if (Object.prototype.hasOwnProperty.call(TRACKS, c + ":" + t)) return TRACKS[c + ":" + t]
  if (Object.prototype.hasOwnProperty.call(TRACKS, t)) return TRACKS[t]
  return null
}

function trackName(countryId, trackId) {
  var entry = trackEntry(countryId, trackId)
  if (entry && entry.name) return entry.name
  return prettifyId(trackId)
}

function trackShortName(countryId, trackId) {
  var entry = trackEntry(countryId, trackId)
  if (entry && entry.short) return entry.short
  return prettifyId(trackId)
}

function countryName(countryId) {
  var c = String(countryId || "").toLowerCase()
  if (Object.prototype.hasOwnProperty.call(COUNTRIES, c)) return COUNTRIES[c]
  return prettifyId(c)
}

function atlasRank(key) {
  var idx = ATLAS_ORDER.indexOf(String(key || "").toLowerCase())
  return idx >= 0 ? idx : 1000000
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    COUNTRIES: COUNTRIES,
    TRACKS: TRACKS,
    ATLAS_ORDER: ATLAS_ORDER,
    prettifyId: prettifyId,
    trackEntry: trackEntry,
    trackName: trackName,
    trackShortName: trackShortName,
    countryName: countryName,
    atlasRank: atlasRank
  }
}
