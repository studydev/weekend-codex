const regionButtons = document.querySelector("#region-buttons");
const indoorFilter = document.querySelector("#indoor-only");
const resultsHeading = document.querySelector(".results-heading");
const resultsLayout = document.querySelector("#results-layout");
const resultsTitle = document.querySelector("#results-title");
const placeCount = document.querySelector("#place-count");
const placeList = document.querySelector("#place-list");
const placeTemplate = document.querySelector("#place-template");
const status = document.querySelector("#status");
const filePicker = document.querySelector("#file-picker");
const placesFile = document.querySelector("#places-file");
const mapContainer = document.querySelector("#places-map");
const mapStatus = document.querySelector("#map-status");

let map;
let markers;

function showPlacePhoto(card, place) {
  if (typeof place.image !== "string") return;

  const isIllustration = /^images\/[a-z0-9-]+\.svg$/i.test(place.image);
  if (!isIllustration && !place.image.startsWith("https://")) return;

  const media = card.querySelector(".place-media");
  const photo = card.querySelector(".place-photo");
  photo.alt = isIllustration ? `${place.name} 임시 그림` : `${place.name} 사진`;
  photo.addEventListener("error", () => { media.hidden = true; }, { once: true });
  media.hidden = false;
  photo.src = place.image;

  const credit = place.imageCredit;
  if (typeof credit?.source === "string" && credit.source.startsWith("https://") &&
      typeof credit.licenseUrl === "string" && credit.licenseUrl.startsWith("https://")) {
    const sourceLink = card.querySelector(".photo-source");
    sourceLink.href = credit.source;
    sourceLink.textContent = `사진 제공 ${credit.author}`;

    const licenseLink = card.querySelector(".photo-license");
    licenseLink.href = credit.licenseUrl;
    licenseLink.textContent = credit.license;
    card.querySelector(".place-photo-credit").hidden = false;
  }
}

function placeCard(place) {
  const card = placeTemplate.content.firstElementChild.cloneNode(true);
  showPlacePhoto(card, place);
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

function hasCoordinates({ lat, lng }) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lng) && Math.abs(lng) <= 180;
}

function createMap(leaflet) {
  map = leaflet.map(mapContainer, { scrollWheelZoom: false, zoomControl: false });
  leaflet.control.zoom({ zoomInTitle: "확대", zoomOutTitle: "축소" }).addTo(map);

  const tiles = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
  tiles.on("load", () => {
    mapStatus.hidden = mapContainer.hidden || !!mapContainer.querySelector(".leaflet-tile-loaded");
    if (!mapStatus.hidden) mapStatus.textContent = "지도 배경을 불러오지 못했어요.";
  });
  tiles.addTo(map);
  markers = leaflet.featureGroup().addTo(map);
}

function addMapMarker(leaflet, place, card, icon) {
  const label = document.createElement("strong");
  label.textContent = place.name;

  const marker = leaflet.marker([place.lat, place.lng], { icon, title: place.name })
    .bindPopup(label)
    .addTo(markers);
  const markerElement = marker.getElement();
  markerElement.setAttribute("aria-label", place.name);

  const mapButton = card.querySelector(".place-map-button");
  mapButton.hidden = false;
  mapButton.setAttribute("aria-label", `${place.name} 지도에서 보기`);
  mapButton.setAttribute("aria-controls", "places-map");
  mapButton.addEventListener("click", () => {
    marker.openPopup();
    mapContainer.scrollIntoView({ block: "nearest" });
  });

  marker.on("popupopen", () => {
    card.classList.add("is-selected");
    markerElement.classList.add("is-selected");
    marker.setZIndexOffset(1000);
  });
  marker.on("popupclose", () => {
    card.classList.remove("is-selected");
    markerElement.classList.remove("is-selected");
    marker.setZIndexOffset(0);
  });
}

function showMap(places, cards) {
  markers?.clearLayers();
  const leaflet = window.L;
  const locations = places.map((place, index) => ({ place, card: cards[index] }))
    .filter(({ place }) => hasCoordinates(place));
  const hasLocations = locations.length > 0;
  const canShowMap = hasLocations && !!leaflet;
  mapContainer.hidden = !canShowMap;
  mapStatus.hidden = canShowMap;

  if (!canShowMap) {
    mapStatus.textContent = hasLocations ? "지도를 불러오지 못했어요." : "지도에 표시할 장소가 아직 없어요.";
    return;
  }

  if (!map) createMap(leaflet);
  map.invalidateSize({ pan: false });
  map.fitBounds(locations.map(({ place }) => [place.lat, place.lng]), {
    paddingTopLeft: [28, 84],
    paddingBottomRight: [28, 28],
    maxZoom: 14,
    animate: false,
  });

  const icon = leaflet.divIcon({
    className: "map-marker",
    html: '<span aria-hidden="true"></span>',
    iconSize: [28, 32],
    iconAnchor: [14, 29],
    popupAnchor: [0, -26],
  });
  for (const { place, card } of locations) {
    addMapMarker(leaflet, place, card, icon);
  }
}

function showRegion(region, places, indoorOnly) {
  indoorFilter.setAttribute("aria-pressed", String(indoorOnly));
  for (const button of regionButtons.children) {
    button.setAttribute("aria-pressed", String(button.value === region));
  }

  const matches = places.filter((place) =>
    place.region === region && (!indoorOnly || place.indoor === true)
  );
  resultsTitle.textContent = `${region} 추천 여행지`;
  resultsHeading.hidden = false;
  placeCount.textContent = `${matches.length}곳`;
  const cards = matches.map(placeCard);
  placeList.replaceChildren(...cards);
  resultsLayout.hidden = matches.length === 0;
  showMap(matches, cards);
  status.textContent = indoorOnly
    ? `${region}에 등록된 실내 여행지가 아직 없어요.`
    : `${region}에 등록된 여행지가 아직 없어요.`;
  status.hidden = matches.length > 0;
}

function showDataset({ regions, places }) {
  if (!Array.isArray(regions) || !regions.length || !Array.isArray(places)) {
    throw new Error("Invalid places data");
  }

  let selectedRegion = regions[0];
  let indoorOnly = false;
  const render = () => showRegion(selectedRegion, places, indoorOnly);

  indoorFilter.onclick = () => {
    indoorOnly = !indoorOnly;
    render();
  };

  const buttons = regions.map((region) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = region;
    button.value = region;
    button.addEventListener("click", () => {
      selectedRegion = region;
      render();
    });
    return button;
  });

  regionButtons.replaceChildren(...buttons);
  render();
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
