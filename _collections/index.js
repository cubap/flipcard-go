const COLLECTIONS_MANIFEST_PATH = "./_collections/manifest.json"

let cachedCatalog = null

async function loadJson(path) {
  const response = await fetch(path, { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`)
  }

  return response.json()
}

function normalizeCatalogItem(folder, manifest) {
  return {
    id: manifest.id,
    name: manifest.name,
    folder,
    cardsFile: manifest.cardsFile ?? "cards.json",
    featuredImageUrl: manifest.featuredImageUrl ?? "",
    defaultShuffle: manifest.defaultShuffle ?? false,
    defaultSideMode: manifest.defaultSideMode ?? "featured"
  }
}

export async function loadCollectionCatalog() {
  if (cachedCatalog) {
    return cachedCatalog
  }

  const collectionsManifest = await loadJson(COLLECTIONS_MANIFEST_PATH)
  const folderRefs = collectionsManifest.collections ?? []

  const catalogItems = await Promise.all(
    folderRefs.map(async (entry) => {
      const folder = entry.folder
      const folderManifest = await loadJson(`./_collections/${folder}/manifest.json`)
      return normalizeCatalogItem(folder, folderManifest)
    })
  )

  cachedCatalog = catalogItems
  return catalogItems
}

export async function loadCollectionById(collectionId) {
  const catalog = await loadCollectionCatalog()
  const descriptor = catalog.find((item) => item.id === collectionId)
  if (!descriptor) {
    return null
  }

  const cards = await loadJson(`./_collections/${descriptor.folder}/${descriptor.cardsFile}`)
  return {
    id: descriptor.id,
    name: descriptor.name,
    featuredImageUrl: descriptor.featuredImageUrl,
    defaultSideMode: descriptor.defaultSideMode,
    defaultShuffle: descriptor.defaultShuffle,
    cards
  }
}
