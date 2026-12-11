const regionButtons = document.querySelector("#region-buttons");
const resultsHeading = document.querySelector(".results-heading");
const resultsTitle = document.querySelector("#results-title");
const placeCount = document.querySelector("#place-count");
const placeList = document.querySelector("#place-list");
const placeTemplate = document.querySelector("#place-template");
const status = document.querySelector("#status");
const filePicker = document.querySelector("#file-picker");
const placesFile = document.querySelector("#places-file");

function placeCard(place) {
  const card = placeTemplate.content.cloneNode(true);
  card.querySelector(".place-icon").dataset.kind = place.kind;
  card.querySelector(".place-kind").textContent = place.kind;
  card.querySelector(".place-name").textContent = place.name;
  card.querySelector(".place-description").textContent = place.desc;

  const sourceLink = card.querySelector(".place-source");
  try {
    const source = new URL(place.source);
    if (source.protocol === "https:" || source.protocol === "http:") {
      sourceLink.href = source.href;
      sourceLink.setAttribute("aria-label", `${place.name} 공식 안내 (새 탭)`);
    }
  } catch {
    sourceLink.hidden = true;
  }
  sourceLink.hidden = !sourceLink.hasAttribute("href");

  return card;
}

function showRegion(region, places) {
  for (const button of regionButtons.children) {
    button.setAttribute("aria-pressed", String(button.value === region));
  }

  const matches = places.filter((place) => place.region === region);
  resultsTitle.textContent = `${region} 추천 여행지`;
  resultsHeading.hidden = false;
  placeCount.textContent = `${matches.length}곳`;
  placeList.replaceChildren(...matches.map(placeCard));
  placeList.hidden = matches.length === 0;
  status.textContent = `${region}에 등록된 여행지가 아직 없어요.`;
  status.hidden = matches.length > 0;
}

function showDataset({ regions, places }) {
  if (!Array.isArray(regions) || !regions.length || !Array.isArray(places)) {
    throw new Error("Invalid places data");
  }

  const buttons = regions.map((region) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = region;
    button.value = region;
    button.addEventListener("click", () => showRegion(region, places));
    return button;
  });

  regionButtons.replaceChildren(...buttons);
  showRegion(regions[0], places);
  filePicker.hidden = true;
}

async function loadPlaces() {
  if (location.protocol === "file:") {
    status.textContent = "이 폴더의 data/places.json 파일을 열어 주세요.";
    filePicker.hidden = false;
    return;
  }

  try {
    const response = await fetch("data/places.json");
    if (!response.ok) throw new Error("Could not load places data");
    showDataset(await response.json());
  } catch {
    status.textContent = "여행지를 불러오지 못했어요. data/places.json 파일을 열어 주세요.";
    filePicker.hidden = false;
  }
}

document.querySelector("#choose-file").addEventListener("click", () => placesFile.click());
placesFile.addEventListener("change", async () => {
  const [file] = placesFile.files;
  if (!file) return;

  try {
    showDataset(JSON.parse(await file.text()));
    regionButtons.firstElementChild.focus();
  } catch {
    status.textContent = "여행지 파일을 읽지 못했어요. data/places.json을 다시 선택해 주세요.";
  } finally {
    placesFile.value = "";
  }
});

loadPlaces();
