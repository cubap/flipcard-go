import { loadCollectionById, loadCollectionCatalog } from "./_collections/index.js"

const collectionSelect = document.getElementById("collectionSelect")
const regionFilterLabel = document.getElementById("regionFilterLabel")
const regionSelect = document.getElementById("regionSelect")
const shuffleToggle = document.getElementById("shuffleToggle")
const startPanel = document.getElementById("startPanel")
const startSelectedBtn = document.getElementById("startSelectedBtn")
const resumeBtn = document.getElementById("resumeBtn")
const playArea = document.getElementById("playArea")
const flipCard = document.getElementById("flipCard")
const cardBackImage = document.getElementById("cardBackImage")
const positionLabelFront = document.getElementById("positionLabelFront")
const positionLabelBack = document.getElementById("positionLabelBack")
const frontContent = document.getElementById("frontContent")
const backContent = document.getElementById("backContent")
const hintList = document.getElementById("hintList")
const revealHintBtn = document.getElementById("revealHintBtn")
const flipBtn = document.getElementById("flipBtn")
const nextBtn = document.getElementById("nextBtn")
const prevBtn = document.getElementById("prevBtn")
const resetHintsBtn = document.getElementById("resetHintsBtn")
const actionBar = document.querySelector(".actionbar")
const hotkeys = document.querySelector(".hotkeys")

const STORAGE_KEY = "flash-card-progress-v2"
const DEFAULT_FEATURED_IMAGE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png"
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)")

const state = {
  collectionCatalog: [],
  collectionId: "",
  activeCollection: null,
  orderedCards: [],
  cards: [],
  index: 0,
  revealedHints: 0,
  isFlipped: false,
  isAnimating: false,
  hasStarted: false,
  region: "all",
  cityChoiceCorrect: false,
  cityChoiceFeedback: "",
  currentFunFact: null
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
}

function createCollectionOptions() {
  collectionSelect.innerHTML = ""
  for (const collection of state.collectionCatalog) {
    const option = document.createElement("option")
    option.value = collection.id
    option.textContent = collection.name
    collectionSelect.append(option)
  }
}

function updateRegionFilterVisibility(collectionId = collectionSelect.value) {
  const isStateQuiz = collectionId === "us-capitols"
  regionFilterLabel.classList.toggle("is-hidden", !isStateQuiz)
  regionSelect.disabled = !isStateQuiz
  if (!isStateQuiz) {
    regionSelect.value = "all"
  }
}

function saveProgress() {
  if (!state.activeCollection) {
    return
  }

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      collectionId: state.collectionId,
      region: state.region,
      shuffle: shuffleToggle.checked,
      index: state.index,
      revealedHints: state.revealedHints,
      isFlipped: state.isFlipped
    })
  )
}

function getSavedProgress() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return null
  }

  try {
    const saved = JSON.parse(raw)
    const exists = state.collectionCatalog.some((item) => item.id === saved.collectionId)
    if (!exists) {
      return null
    }

    return saved
  } catch {
    return null
  }
}

function setPlayAreaVisibility(isVisible) {
  playArea.classList.toggle("is-hidden", !isVisible)
  actionBar.classList.toggle("is-hidden", !isVisible)
  hotkeys.classList.toggle("is-hidden", !isVisible)
  startPanel.classList.toggle("is-hidden", isVisible)
}

function hydrateResumeButton(savedProgress) {
  if (!savedProgress) {
    resumeBtn.disabled = true
    resumeBtn.textContent = "No Session To Resume"
    return
  }

  const deck = state.collectionCatalog.find((item) => item.id === savedProgress.collectionId)
  resumeBtn.disabled = false
  resumeBtn.textContent = `Resume ${deck?.name ?? "Saved Collection"}`
}

async function setCollection(collectionId, options = {}) {
  const collection = await loadCollectionById(collectionId)
  if (!collection) {
    return
  }

  state.collectionId = collection.id
  state.activeCollection = collection
  updateRegionFilterVisibility(collection.id)

  const resume = options.resume ?? false
  const requestedRegion =
    collection.id === "us-capitols" ? (options.region ?? regionSelect.value) : "all"
  const hasRegion = Array.from(regionSelect.options).some((option) => option.value === requestedRegion)
  state.region = hasRegion ? requestedRegion : "all"
  regionSelect.value = state.region
  const matchingCards = collection.cards.filter(
    (card) => state.region === "all" || card.front.region === state.region
  )
  state.orderedCards = [...matchingCards]
  state.cards = [...matchingCards]
  const savedIndex = options.index ?? 0
  const savedHints = options.revealedHints ?? 0
  const savedFlip = options.isFlipped ?? false
  const savedShuffle = options.shuffle ?? collection.defaultShuffle ?? shuffleToggle.checked

  shuffleToggle.checked = savedShuffle
  if (savedShuffle) {
    shuffleCurrentCards()
  }

  state.index = resume ? Math.min(savedIndex, Math.max(0, state.cards.length - 1)) : 0
  state.revealedHints = resume ? savedHints : 0
  state.isFlipped = resume ? savedFlip : false
  state.cityChoiceCorrect = false
  state.cityChoiceFeedback = ""
  state.currentFunFact = state.isFlipped ? randomFunFact(currentCard()) : null
  state.hasStarted = true
  collectionSelect.value = collection.id

  setPlayAreaVisibility(true)
  saveProgress()
  render()
}

function shuffleCurrentCards() {
  for (let i = state.cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[state.cards[i], state.cards[j]] = [state.cards[j], state.cards[i]]
  }
}

function currentCard() {
  return state.cards[state.index]
}

function randomFunFact(card) {
  const funFacts = card?.back?.funFacts
  if (!Array.isArray(funFacts) || funFacts.length === 0) {
    return null
  }

  return funFacts[Math.floor(Math.random() * funFacts.length)]
}

function prefersReducedMotion() {
  return reducedMotionQuery.matches
}

function waitForAnimationEnd(element, fallbackMs = 450) {
  if (prefersReducedMotion()) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    let done = false

    const finish = () => {
      if (done) {
        return
      }

      done = true
      resolve()
    }

    element.addEventListener("animationend", finish, { once: true })
    setTimeout(finish, fallbackMs)
  })
}

function renderFront(card) {
  frontContent.innerHTML = `
    <div class="stat-box">
      <p>${card.front.statLabel}</p>
      <h2>${card.front.statValue}</h2>
      <p>${card.front.clueHtml}</p>
    </div>
  `
}

function renderHints(card) {
  hintList.innerHTML = ""

  const visibleHints = card.front.hints.slice(0, state.revealedHints)
  for (const hint of visibleHints) {
    const li = document.createElement("li")
    li.className = "reveal-item"
    if (typeof hint === "object" && hint.type === "multiple-choice") {
      const question = document.createElement("p")
      question.textContent = hint.prompt
      li.append(question)

      const options = document.createElement("div")
      options.className = "city-options"
      hint.options.forEach((option, index) => {
        const button = document.createElement("button")
        button.className = "city-option"
        button.type = "button"
        button.dataset.cityChoice = option
        button.textContent = `${String.fromCharCode(65 + index)}. ${option}`
        button.disabled = state.cityChoiceCorrect
        options.append(button)
      })
      li.append(options)

      const feedback = document.createElement("p")
      feedback.className = "choice-feedback"
      feedback.setAttribute("role", "status")
      feedback.textContent = state.cityChoiceFeedback
      li.append(feedback)
    } else {
      li.innerHTML = hint
    }
    hintList.append(li)
  }

  revealHintBtn.disabled = state.revealedHints >= card.front.hints.length
  revealHintBtn.textContent = revealHintBtn.disabled ? "All Hints Revealed" : "Reveal Hint (H)"
}

function renderBack(card) {
  const imageHtml = card.back.imageUrl
    ? `<img src="${card.back.imageUrl}" alt="${escapeHtml(card.back.answer)}" loading="lazy" />`
    : ""
  const profileHtml = card.back.profileHtml ? `<p>${card.back.profileHtml}</p>` : ""
  const funFact = state.currentFunFact
  const funFactHtml = funFact
    ? `
      <aside class="fun-fact">
        <p class="fun-fact-label">A little-known fact</p>
        <p>${escapeHtml(funFact.text)}</p>
        <a href="${escapeHtml(funFact.sourceUrl)}" target="_blank" rel="noopener noreferrer">USDA ERS data</a>
      </aside>
    `
    : ""

  backContent.innerHTML = `
    <section class="profile">
      ${imageHtml}
      <div>
        <h3>${card.back.answer}</h3>
        ${profileHtml}
        <p><a href="${card.back.sourceUrl}" target="_blank" rel="noopener noreferrer">Source profile</a></p>
        ${funFactHtml}
      </div>
    </section>
  `
}

function renderCardBackImage() {
  const featuredUrl = state.activeCollection?.featuredImageUrl || DEFAULT_FEATURED_IMAGE
  cardBackImage.src = featuredUrl
  cardBackImage.alt = `${state.activeCollection?.name ?? "Collection"} card back image`
}

function render() {
  const card = currentCard()
  if (!card) {
    frontContent.innerHTML = "<p>No cards found in this collection.</p>"
    backContent.innerHTML = ""
    hintList.innerHTML = ""
    positionLabelFront.textContent = "0 / 0"
    positionLabelBack.textContent = "0 / 0"
    renderCardBackImage()
    return
  }

  flipCard.classList.toggle("is-flipped", state.isFlipped)
  const cardPositionLabel = `${state.index + 1} / ${state.cards.length}`
  positionLabelFront.textContent = cardPositionLabel
  positionLabelBack.textContent = cardPositionLabel

  renderFront(card)
  renderHints(card)
  renderBack(card)
  renderCardBackImage()
}

async function animateCardSwap(direction, updateCardFn) {
  if (state.isAnimating) {
    return
  }

  if (prefersReducedMotion()) {
    updateCardFn()
    return
  }

  state.isAnimating = true
  const outClass = direction === "next" ? "is-swiping-next-out" : "is-swiping-prev-out"
  const inClass = direction === "next" ? "is-swiping-next-in" : "is-swiping-prev-in"

  // If the answer side is showing, start flipping back while the card exits.
  if (state.isFlipped) {
    state.isFlipped = false
    state.cityChoiceCorrect = false
    state.cityChoiceFeedback = ""
    state.currentFunFact = null
    flipCard.classList.remove("is-flipped")
  }

  flipCard.classList.add(outClass)
  await waitForAnimationEnd(flipCard, 330)
  flipCard.classList.remove(outClass)

  updateCardFn()

  flipCard.classList.add(inClass)
  await waitForAnimationEnd(flipCard, 450)
  flipCard.classList.remove(inClass)
  state.isAnimating = false
}

async function nextCard() {
  if (!state.cards.length) {
    return
  }

  await animateCardSwap("next", () => {
    state.index = (state.index + 1) % state.cards.length
    state.revealedHints = 0
    state.isFlipped = false
    state.cityChoiceCorrect = false
    state.cityChoiceFeedback = ""
    state.currentFunFact = null
    saveProgress()
    render()
  })
}

async function prevCard() {
  if (!state.cards.length) {
    return
  }

  await animateCardSwap("prev", () => {
    state.index = (state.index - 1 + state.cards.length) % state.cards.length
    state.revealedHints = 0
    state.isFlipped = false
    state.cityChoiceCorrect = false
    state.cityChoiceFeedback = ""
    state.currentFunFact = null
    saveProgress()
    render()
  })
}

function revealHintByStep() {
  const card = currentCard()
  if (!card || state.revealedHints >= card.front.hints.length) {
    return
  }

  state.revealedHints += 1
  saveProgress()
  renderHints(card)
}

function revealHintByIndex(hintIndex) {
  const card = currentCard()
  if (!card) {
    return
  }

  const normalizedHintIndex = Math.max(1, Math.min(hintIndex, card.front.hints.length))
  state.revealedHints = normalizedHintIndex
  saveProgress()
  renderHints(card)
}

async function toggleFlip() {
  if (state.isAnimating) {
    return
  }

  if (prefersReducedMotion()) {
    state.isFlipped = !state.isFlipped
    state.currentFunFact = state.isFlipped ? randomFunFact(currentCard()) : null
    renderBack(currentCard())
    saveProgress()
    flipCard.classList.toggle("is-flipped", state.isFlipped)
    return
  }

  state.isAnimating = true
  const flipClass = state.isFlipped ? "is-flip-animating-back" : "is-flip-animating"
  flipCard.classList.add(flipClass)
  state.isFlipped = !state.isFlipped
  state.currentFunFact = state.isFlipped ? randomFunFact(currentCard()) : null
  renderBack(currentCard())
  saveProgress()
  flipCard.classList.toggle("is-flipped", state.isFlipped)

  await waitForAnimationEnd(flipCard, 620)
  flipCard.classList.remove(flipClass)
  state.isAnimating = false
}

function resetHints() {
  state.revealedHints = 0
  state.cityChoiceCorrect = false
  state.cityChoiceFeedback = ""
  saveProgress()
  renderHints(currentCard())
}

collectionSelect.addEventListener("change", async (event) => {
  if (!state.hasStarted) {
    state.collectionId = event.target.value
    updateRegionFilterVisibility(state.collectionId)
    return
  }

  await setCollection(event.target.value)
})

regionSelect.addEventListener("change", () => {
  if (state.activeCollection?.id !== "us-capitols") {
    return
  }

  state.region = regionSelect.value
  state.orderedCards = state.activeCollection.cards.filter(
    (card) => state.region === "all" || card.front.region === state.region
  )
  state.cards = [...state.orderedCards]
  if (shuffleToggle.checked) {
    shuffleCurrentCards()
  }
  state.index = 0
  state.revealedHints = 0
  state.isFlipped = false
  state.cityChoiceCorrect = false
  state.cityChoiceFeedback = ""
  state.currentFunFact = null
  saveProgress()
  render()
})

hintList.addEventListener("click", (event) => {
  const choiceButton = event.target.closest("[data-city-choice]")
  const card = currentCard()
  if (!choiceButton || !card || state.cityChoiceCorrect) {
    return
  }

  state.cityChoiceCorrect = choiceButton.dataset.cityChoice === card.back.answer
  state.cityChoiceFeedback = state.cityChoiceCorrect ? "Correct!" : "Not quite. Try another city."
  renderHints(card)
})

shuffleToggle.addEventListener("change", (event) => {
  if (!state.activeCollection) {
    return
  }

  const shuffleEnabled = event.target.checked
  state.cards = [...state.orderedCards]

  if (shuffleEnabled) {
    shuffleCurrentCards()
  }

  state.index = 0
  state.revealedHints = 0
  state.isFlipped = false
  state.cityChoiceCorrect = false
  state.cityChoiceFeedback = ""
  state.currentFunFact = null
  saveProgress()
  render()
})

startSelectedBtn.addEventListener("click", async () => {
  await setCollection(collectionSelect.value)
})

resumeBtn.addEventListener("click", async () => {
  const saved = getSavedProgress()
  if (!saved) {
    return
  }

  await setCollection(saved.collectionId, {
    resume: true,
    region: saved.region,
    index: saved.index,
    revealedHints: saved.revealedHints,
    isFlipped: saved.isFlipped,
    shuffle: saved.shuffle
  })
})

flipBtn.addEventListener("click", toggleFlip)
flipCard.addEventListener("click", (event) => {
  const interactive = event.target.closest("a, button")
  if (interactive) {
    return
  }

  toggleFlip()
})
flipCard.addEventListener("keydown", (event) => {
  if (event.key !== " " && event.key !== "Enter") {
    return
  }

  event.preventDefault()
  event.stopPropagation()
  toggleFlip()
})

nextBtn.addEventListener("click", nextCard)
prevBtn.addEventListener("click", prevCard)
revealHintBtn.addEventListener("click", revealHintByStep)
resetHintsBtn.addEventListener("click", resetHints)

window.addEventListener("keydown", (event) => {
  if (!state.hasStarted) {
    return
  }

  const activeTag = document.activeElement?.tagName?.toLowerCase()
  if (activeTag === "input" || activeTag === "select" || activeTag === "textarea") {
    return
  }

  if (event.key === " ") {
    event.preventDefault()
    toggleFlip()
    return
  }

  const key = event.key.toLowerCase()
  if (key === "d") {
    nextCard()
    return
  }

  if (key === "a") {
    prevCard()
    return
  }

  if (key === "h") {
    revealHintByStep()
    return
  }

  if (key === "r") {
    resetHints()
    return
  }

  if (key === "s") {
    shuffleToggle.checked = !shuffleToggle.checked
    shuffleToggle.dispatchEvent(new Event("change"))
    return
  }

  if (["1", "2", "3"].includes(key)) {
    revealHintByIndex(Number(key))
  }
})

async function init() {
  setPlayAreaVisibility(false)

  try {
    state.collectionCatalog = await loadCollectionCatalog()
  } catch {
    startPanel.querySelector("p").textContent =
      "Unable to load collection manifests. Serve the project from a local web server and verify _collections/manifest.json."
    startSelectedBtn.disabled = true
    resumeBtn.disabled = true
    return
  }

  if (!state.collectionCatalog.length) {
    startPanel.querySelector("p").textContent = "No collections were found in _collections/manifest.json."
    startSelectedBtn.disabled = true
    resumeBtn.disabled = true
    return
  }

  state.collectionId = state.collectionCatalog[0].id
  createCollectionOptions()
  collectionSelect.value = state.collectionId
  updateRegionFilterVisibility(state.collectionId)
  hydrateResumeButton(getSavedProgress())
}

init()
