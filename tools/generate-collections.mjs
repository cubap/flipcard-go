import fs from "node:fs/promises"
import { feature } from "topojson-client"
import { geoMercator, geoPath } from "d3-geo"

const statesTopology = JSON.parse(await fs.readFile(new URL("../node_modules/us-atlas/states-10m.json", import.meta.url), "utf8"))
const stateAgricultureFacts = JSON.parse(
  await fs.readFile(new URL("./us-state-agriculture-facts.json", import.meta.url), "utf8")
)

const starPath = (x, y, outerR = 5.8, innerR = 2.6) => {
  const points = []
  const total = 10
  for (let i = 0; i < total; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const radius = i % 2 === 0 ? outerR : innerR
    points.push(`${x + Math.cos(angle) * radius},${y + Math.sin(angle) * radius}`)
  }

  return `M ${points.join(" L ")} Z`
}

const capitalsResponse = await fetch("https://raw.githubusercontent.com/vega/vega/master/docs/data/us-state-capitals.json")
const capitals = await capitalsResponse.json()

const stateFeatures = feature(statesTopology, statesTopology.objects.states).features
const featureByState = new Map(stateFeatures.map((stateFeature) => [stateFeature.properties.name, stateFeature]))

const stateQuizMetadata = {
  Alabama: { region: "South", cities: ["Birmingham", "Mobile", "Huntsville"] },
  Alaska: { region: "West", cities: ["Anchorage", "Fairbanks", "Sitka"] },
  Arizona: { region: "West", cities: ["Tucson", "Mesa", "Flagstaff"] },
  Arkansas: { region: "South", cities: ["Fayetteville", "Fort Smith", "Jonesboro"] },
  California: { region: "West", cities: ["Los Angeles", "San Diego", "San Francisco"] },
  Colorado: { region: "West", cities: ["Colorado Springs", "Fort Collins", "Boulder"] },
  Connecticut: { region: "Northeast", cities: ["Bridgeport", "New Haven", "Stamford"] },
  Delaware: { region: "South", cities: ["Wilmington", "Newark", "Middletown"] },
  Florida: { region: "South", cities: ["Jacksonville", "Miami", "Tampa"] },
  Georgia: { region: "South", cities: ["Savannah", "Augusta", "Columbus"] },
  Hawaii: { region: "West", cities: ["Hilo", "Kailua", "Pearl City"] },
  Idaho: { region: "West", cities: ["Idaho Falls", "Coeur d'Alene", "Pocatello"] },
  Illinois: { region: "Midwest", cities: ["Chicago", "Aurora", "Rockford"] },
  Indiana: { region: "Midwest", cities: ["Fort Wayne", "Evansville", "South Bend"] },
  Iowa: { region: "Midwest", cities: ["Cedar Rapids", "Davenport", "Sioux City"] },
  Kansas: { region: "Midwest", cities: ["Wichita", "Overland Park", "Kansas City"] },
  Kentucky: { region: "South", cities: ["Louisville", "Lexington", "Bowling Green"] },
  Louisiana: { region: "South", cities: ["New Orleans", "Shreveport", "Lafayette"] },
  Maine: { region: "Northeast", cities: ["Portland", "Bangor", "Lewiston"] },
  Maryland: { region: "South", cities: ["Baltimore", "Frederick", "Rockville"] },
  Massachusetts: { region: "Northeast", cities: ["Worcester", "Springfield", "Cambridge"] },
  Michigan: { region: "Midwest", cities: ["Detroit", "Grand Rapids", "Ann Arbor"] },
  Minnesota: { region: "Midwest", cities: ["Minneapolis", "Duluth", "Rochester"] },
  Mississippi: { region: "South", cities: ["Gulfport", "Southaven", "Hattiesburg"] },
  Missouri: { region: "Midwest", cities: ["Kansas City", "St. Louis", "Springfield"] },
  Montana: { region: "West", cities: ["Billings", "Missoula", "Great Falls"] },
  Nebraska: { region: "Midwest", cities: ["Omaha", "Bellevue", "Grand Island"] },
  Nevada: { region: "West", cities: ["Las Vegas", "Henderson", "Reno"] },
  "New Hampshire": { region: "Northeast", cities: ["Manchester", "Nashua", "Derry"] },
  "New Jersey": { region: "Northeast", cities: ["Newark", "Jersey City", "Paterson"] },
  "New Mexico": { region: "West", cities: ["Albuquerque", "Las Cruces", "Rio Rancho"] },
  "New York": { region: "Northeast", cities: ["New York City", "Buffalo", "Rochester"] },
  "North Carolina": { region: "South", cities: ["Charlotte", "Greensboro", "Durham"] },
  "North Dakota": { region: "Midwest", cities: ["Fargo", "Grand Forks", "Minot"] },
  Ohio: { region: "Midwest", cities: ["Cleveland", "Cincinnati", "Toledo"] },
  Oklahoma: { region: "South", cities: ["Tulsa", "Norman", "Broken Arrow"] },
  Oregon: { region: "West", cities: ["Portland", "Eugene", "Bend"] },
  Pennsylvania: { region: "Northeast", cities: ["Philadelphia", "Pittsburgh", "Erie"] },
  "Rhode Island": { region: "Northeast", cities: ["Warwick", "Cranston", "Newport"] },
  "South Carolina": { region: "South", cities: ["Charleston", "Greenville", "Myrtle Beach"] },
  "South Dakota": { region: "Midwest", cities: ["Sioux Falls", "Rapid City", "Aberdeen"] },
  Tennessee: { region: "South", cities: ["Memphis", "Knoxville", "Chattanooga"] },
  Texas: { region: "South", cities: ["Houston", "San Antonio", "Dallas"] },
  Utah: { region: "West", cities: ["Provo", "West Valley City", "St. George"] },
  Vermont: { region: "Northeast", cities: ["Burlington", "Rutland", "Bennington"] },
  Virginia: { region: "South", cities: ["Virginia Beach", "Norfolk", "Alexandria"] },
  Washington: { region: "West", cities: ["Seattle", "Spokane", "Tacoma"] },
  "West Virginia": { region: "South", cities: ["Huntington", "Morgantown", "Parkersburg"] },
  Wisconsin: { region: "Midwest", cities: ["Milwaukee", "Green Bay", "Kenosha"] },
  Wyoming: { region: "West", cities: ["Casper", "Laramie", "Gillette"] }
}

function cityChoicesFor(stateName, capital) {
  const choices = [capital, ...stateQuizMetadata[stateName].cities]
  let seed = [...stateName].reduce((value, character) => value + character.charCodeAt(0), 0)

  for (let i = choices.length - 1; i > 0; i -= 1) {
    seed = (seed * 9301 + 49297) % 233280
    const j = Math.floor((seed / 233280) * (i + 1))
    ;[choices[i], choices[j]] = [choices[j], choices[i]]
  }

  return choices
}

function formatDollars(millions) {
  return millions >= 1000
    ? `$${(millions / 1000).toFixed(1)} billion`
    : `$${millions.toFixed(1)} million`
}

function funFactsFor(stateName) {
  const facts = stateAgricultureFacts[stateName]
  if (!facts || facts.cashReceipts?.length !== 2 || facts.exports?.length !== 2) {
    throw new Error(`Missing agriculture facts for ${stateName}`)
  }

  const [topCommodity, secondCommodity] = facts.cashReceipts
  const [exportCommodity, exportValue] = facts.exports
  const secondCommodityComparison =
    topCommodity[1] / secondCommodity[1] < 1.1
      ? "nearly matched"
      : `were about ${(topCommodity[1] / secondCommodity[1]).toFixed(1)} times`

  return [
    {
      text: `In 2025, ${stateName}'s biggest individual farm-sales category was ${topCommodity[0]}, at about ${formatDollars(topCommodity[1])}.`,
      sourceUrl:
        "https://www.ers.usda.gov/data-products/farm-income-and-wealth-statistics/data-files-us-and-state-level-farm-income-and-wealth-statistics"
    },
    {
      text: `In 2025, farm sales from ${topCommodity[0]} in ${stateName} ${secondCommodityComparison} sales from ${secondCommodity[0]} (${formatDollars(secondCommodity[1])}).`,
      sourceUrl:
        "https://www.ers.usda.gov/data-products/farm-income-and-wealth-statistics/data-files-us-and-state-level-farm-income-and-wealth-statistics"
    },
    {
      text: `USDA estimated ${stateName}'s 2025 exports of ${exportCommodity} at about ${formatDollars(exportValue)}.`,
      sourceUrl: "https://www.ers.usda.gov/data-products/state-agricultural-trade-data"
    }
  ]
}

function normalizeAlaskaFeature(stateFeature) {
  if (stateFeature?.properties?.name !== "Alaska") {
    return stateFeature
  }

  // Some Alaska rings cross the antimeridian with positive longitudes.
  // Shift them into the same longitude space so fitExtent does not treat
  // the geometry as spanning nearly the whole world.
  const clone = JSON.parse(JSON.stringify(stateFeature))

  const normalizeCoords = (coords) => {
    if (!Array.isArray(coords)) {
      return
    }

    if (typeof coords[0] === "number" && typeof coords[1] === "number") {
      if (coords[0] > 0) {
        coords[0] -= 360
      }
      return
    }

    for (const child of coords) {
      normalizeCoords(child)
    }
  }

  normalizeCoords(clone.geometry.coordinates)
  return clone
}

const usCapitolCards = capitals.map((entry) => {
  const stateName = entry.state
  const stateMetadata = stateQuizMetadata[stateName]
  if (!stateMetadata) {
    throw new Error(`Missing quiz metadata for ${stateName}`)
  }
  const stateFeature = normalizeAlaskaFeature(featureByState.get(stateName))

  const projection = geoMercator().fitExtent(
    [
      [12, 10],
      [228, 140]
    ],
    stateFeature
  )

  const pathGenerator = geoPath(projection)
  const outlinePath = pathGenerator(stateFeature)
  const projectedPoint = projection([entry.lon, entry.lat])
  const [x, y] = projectedPoint ?? [120, 75]

  const clueSvg = `<svg viewBox=\"0 0 240 150\" width=\"100%\" height=\"auto\" role=\"img\" aria-label=\"${stateName} outline with star at the capital city\"><path d=\"${outlinePath}\" fill=\"#f1f4ff\" stroke=\"#475381\" stroke-width=\"2\"></path><path d=\"${starPath(x, y)}\" fill=\"#ff8a00\" stroke=\"#8b3f00\" stroke-width=\"1.2\"></path></svg>`

  const latLabel = `${Math.abs(entry.lat).toFixed(1)}°${entry.lat >= 0 ? "N" : "S"}`
  const lonLabel = `${Math.abs(entry.lon).toFixed(1)}°${entry.lon >= 0 ? "E" : "W"}`

  return {
    front: {
      statLabel: "US State Capital",
      statValue: "Map + Star",
      clueHtml: clueSvg,
      region: stateMetadata.region,
      hints: [
        {
          type: "multiple-choice",
          prompt: "Which city is this state's capital?",
          options: cityChoicesFor(stateName, entry.city)
        },
        `State: <strong>${stateName}</strong>.`,
        `Approximate location: <strong>${latLabel}, ${lonLabel}</strong>.`
      ]
    },
    back: {
      answer: entry.city,
      profileHtml: `${entry.city} is the capital of ${stateName}.`,
      funFacts: funFactsFor(stateName),
      sourceUrl: "https://en.wikipedia.org/wiki/List_of_capitals_in_the_United_States"
    }
  }
})

await fs.writeFile(
  new URL("../_collections/us-capitols/cards.json", import.meta.url),
  `${JSON.stringify(usCapitolCards, null, 2)}\n`
)

if (process.argv.includes("--states-only")) {
  process.exit(0)
}

const thomasCharacters = [
  {
    name: "Thomas",
    clue: "A cheerful blue tank engine who loves helping friends and taking on new jobs.",
    hints: ["Tank engine.", "Number 1.", "Often the lead character of the series."],
    funFact: "Thomas is the central character of the Railway Series and TV adaptations.",
    page: "https://ttte.fandom.com/wiki/Thomas"
  },
  {
    name: "Edward",
    clue: "A wise, kind older engine often seen mentoring younger engines on Sodor.",
    hints: ["Number 2.", "Known for patience.", "Blue tender engine."],
    funFact: "Edward is frequently portrayed as the most dependable counselor among the engines.",
    page: "https://ttte.fandom.com/wiki/Edward"
  },
  {
    name: "Henry",
    clue: "A large green engine who values hard work and eventually overcomes earlier health issues.",
    hints: ["Number 3.", "Green tender engine.", "One of the original main engines."],
    funFact: "Henry's redesign storyline is one of the best-known arcs in classic Thomas episodes.",
    page: "https://ttte.fandom.com/wiki/Henry"
  },
  {
    name: "Gordon",
    clue: "A proud express engine who pulls major passenger trains and values speed.",
    hints: ["Number 4.", "Blue tender engine.", "Pulls the Express."],
    funFact: "Gordon is often depicted as the strongest express engine on the North Western Railway.",
    page: "https://ttte.fandom.com/wiki/Gordon"
  },
  {
    name: "James",
    clue: "A red engine who is stylish, confident, and often concerned with keeping clean.",
    hints: ["Number 5.", "Red tender engine.", "Can be vain but brave."],
    funFact: "James is known for balancing confidence with a dramatic personality in many episodes.",
    page: "https://ttte.fandom.com/wiki/James"
  },
  {
    name: "Percy",
    clue: "A small green engine with a friendly attitude and adventurous spirit.",
    hints: ["Number 6.", "Tank engine.", "Close friend of Thomas."],
    funFact: "Percy is often given mail and branch-line duties across Sodor.",
    page: "https://ttte.fandom.com/wiki/Percy"
  },
  {
    name: "Toby",
    clue: "A tram engine with sideplates and a practical, old-fashioned working style.",
    hints: ["Number 7.", "Brown tram engine.", "Works with Henrietta."],
    funFact: "Toby is based on a Great Eastern Railway tram engine design.",
    page: "https://ttte.fandom.com/wiki/Toby"
  },
  {
    name: "Duck",
    clue: "A Great Western engine proud of proper work methods and railway tradition.",
    hints: ["Number 8 in TV continuity.", "Green pannier tank.", "Calls everyone 'dear old chap'."],
    funFact: "Duck's Great Western identity is a defining part of his character and dialogue.",
    page: "https://ttte.fandom.com/wiki/Duck"
  },
  {
    name: "Donald",
    clue: "One half of a Scottish twin pair, practical and loyal on goods work.",
    hints: ["Scottish accent.", "Twin brother also on Sodor.", "Works closely with Douglas."],
    funFact: "Donald and Douglas are among the most recognizable twin engines in the franchise.",
    page: "https://ttte.fandom.com/wiki/Donald"
  },
  {
    name: "Douglas",
    clue: "The other Scottish twin, often protective and deeply committed to friends.",
    hints: ["Twin engine.", "Sibling of Donald.", "Known for strong loyalty."],
    funFact: "Douglas's rescue stories made him a fan-favorite supporting character.",
    page: "https://ttte.fandom.com/wiki/Douglas"
  },
  {
    name: "Oliver",
    clue: "A determined engine rescued from scrap who later joins Sodor service.",
    hints: ["Great Western engine.", "Escaped being cut up.", "Works with Toad brake van."],
    funFact: "Oliver's escape arc is one of the most memorable dramatic sequences in the series.",
    page: "https://ttte.fandom.com/wiki/Oliver"
  },
  {
    name: "Emily",
    clue: "A polished green engine known for confidence, leadership, and kindness.",
    hints: ["Large tender engine.", "Emerald green livery.", "Often appears in later TV-era casts."],
    funFact: "Emily became one of the flagship female engines in the TV series.",
    page: "https://ttte.fandom.com/wiki/Emily"
  },
  {
    name: "Mavis",
    clue: "A diesel shunter who can be stubborn but grows into a dependable worker.",
    hints: ["Diesel engine.", "Works near quarries.", "Learns teamwork over time."],
    funFact: "Mavis is one of the earliest recurring female diesel characters.",
    page: "https://ttte.fandom.com/wiki/Mavis"
  },
  {
    name: "Diesel",
    clue: "A black diesel engine with a scheming streak and complex rivalries.",
    hints: ["Diesel class character.", "Often clashes with steam engines.", "Name is also his role."],
    funFact: "Diesel has served as a recurring antagonist in multiple eras of Thomas stories.",
    page: "https://ttte.fandom.com/wiki/Diesel"
  },
  {
    name: "Bill",
    clue: "A mischievous yellow tank engine who loves practical jokes.",
    hints: ["One of two identical engines.", "Works at the clay pits.", "Often paired with Ben."],
    funFact: "Bill and Ben are famous for twin comedy routines in classic episodes.",
    page: "https://ttte.fandom.com/wiki/Bill"
  },
  {
    name: "Ben",
    clue: "The second yellow twin known for cheeky humor and synchronized antics.",
    hints: ["Twin engine.", "Partners with Bill.", "Yellow industrial style."],
    funFact: "Ben complements Bill as part of one of Sodor's best-known twin duos.",
    page: "https://ttte.fandom.com/wiki/Ben"
  },
  {
    name: "Annie",
    clue: "A passenger coach that usually rides directly behind Thomas.",
    hints: ["Coach, not engine.", "Often paired with Clarabel.", "Works with branch line services."],
    funFact: "Annie is one of Thomas's two signature coaches across most series eras.",
    page: "https://ttte.fandom.com/wiki/Annie"
  },
  {
    name: "Clarabel",
    clue: "A reliable coach often linked to Thomas and known for carrying passengers and guard space.",
    hints: ["Coach character.", "Partner of Annie.", "Frequently seen in branch line scenes."],
    funFact: "Clarabel's brake compartment role is regularly highlighted in story logistics.",
    page: "https://ttte.fandom.com/wiki/Clarabel"
  },
  {
    name: "Harold",
    clue: "A friendly helicopter who assists with emergencies and aerial transport.",
    hints: ["Not a rail vehicle.", "White helicopter.", "Helps in rescue scenes."],
    funFact: "Harold broadened the series beyond rails by adding recurring air support stories.",
    page: "https://ttte.fandom.com/wiki/Harold"
  },
  {
    name: "Spencer",
    clue: "A sleek silver express engine associated with aristocratic service.",
    hints: ["Silver streamlined design.", "Often appears with the Duke and Duchess.", "Rival energy with Gordon."],
    funFact: "Spencer's design is inspired by real streamlined express locomotives.",
    page: "https://ttte.fandom.com/wiki/Spencer"
  }
]

const thomasTitleOverrides = {
  Donald: "Donald and Douglas",
  Douglas: "Donald and Douglas",
  Bill: "Bill and Ben",
  Ben: "Bill and Ben",
  Annie: "Annie and Clarabel",
  Clarabel: "Annie and Clarabel"
}

async function getThomasMedia(characterName) {
  const lookupTitle = thomasTitleOverrides[characterName] ?? characterName
  const apiUrl = new URL("https://ttte.fandom.com/api.php")
  apiUrl.search = new URLSearchParams({
    action: "query",
    titles: lookupTitle,
    prop: "pageimages|info",
    piprop: "original",
    inprop: "url",
    format: "json"
  }).toString()

  const response = await fetch(apiUrl)
  if (!response.ok) {
    return null
  }

  const data = await response.json()
  const page = data.query?.pages ? Object.values(data.query.pages)[0] : null
  if (!page) {
    return null
  }

  return {
    imageUrl: page.original?.source ?? null,
    sourceUrl: page.fullurl ?? null
  }
}

const thomasCards = await Promise.all(
  thomasCharacters.map(async (entry) => {
    const media = await getThomasMedia(entry.name)

    return {
      front: {
        statLabel: "Sodor Friend Clue",
        statValue: "Who Is This Character?",
        clueHtml: entry.clue,
        hints: entry.hints
      },
      back: {
        answer: entry.name,
        profileHtml: entry.funFact,
        sourceUrl: media?.sourceUrl ?? entry.page,
        imageUrl:
          media?.imageUrl ??
          `https://dummyimage.com/720x420/2f5d9f/f4f8ff.png&text=${encodeURIComponent(entry.name)}`
      }
    }
  })
)

await fs.writeFile(
  new URL("../_collections/thomas-friends/cards.json", import.meta.url),
  `${JSON.stringify(thomasCards, null, 2)}\n`
)
