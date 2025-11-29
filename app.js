// Basic Leaflet map + Taipei TM2 to WGS84 conversion + UI wiring

// Taipei City datasets use TWD97 / TM2 (EPSG:3826) in meters for X坐標/Y坐標.
// We'll convert to WGS84 (EPSG:4326) using proj4.
// EPSG:3826 definition (TWD97 / TM2 zone 121)
proj4.defs(
  "EPSG:3826",
  "+proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 +datum=TWD97 +units=m +no_defs"
);

function twd97ToWgs84(x, y) {
  try {
    const [lng, lat] = proj4("EPSG:3826", "EPSG:4326", [Number(x), Number(y)]);
    return { lat, lng };
  } catch (e) {
    return null;
  }
}

// Map init
const map = L.map("map").setView([25.0375, 121.5637], 13);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "© OpenStreetMap contributors",
}).addTo(map);

// Legend
const legend = L.control({ position: "bottomleft" });
legend.onAdd = function () {
  const div = L.DomUtil.create("div", "legend");
  div.innerHTML = `
    <div class="legend-row">
      <span class="legend-swatch" id="legend-playground"></span><span>遊戲場</span>
      <span class="legend-swatch" id="legend-fitness"></span><span>健身器材</span>
      <span class="legend-swatch" id="legend-toilet"></span><span>廁所</span>
    </div>
  `;
  return div;
};
legend.addTo(map);

// Layers
const layerGroups = {
  playground: L.layerGroup().addTo(map),
  fitnessFixed: L.layerGroup().addTo(map),
  fitnessMech: L.layerGroup().addTo(map),
  toilets: L.layerGroup().addTo(map),
};

// Marker icons (SVG)
function svgIcon(svg, size = 22) {
  return L.divIcon({
    className: "",
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 3],
  });
}

const ICONS = {
  playground: svgIcon(
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#d81b60"/><path d="M7 16h10M9 16V8m6 8V8M8 9h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  ),
  fitness: svgIcon(
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#1e88e5"/><path d="M8 12h8M12 8v8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  ),
  toilet: svgIcon(
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#6d4c41"/><path d="M9 8h2v8H9zM13 8h2v8h-2z" fill="#fff"/></svg>'
  ),
};

// Set legend swatches once map ready
setTimeout(() => {
  const set = (id, icon) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = icon.options.html;
  };
  set("legend-playground", ICONS.playground);
  // 使用合併後的健身器材圖標
  set("legend-fitness", ICONS.fitness);
  set("legend-toilet", ICONS.toilet);
}, 0);

// UI elements
const coachEl = document.getElementById("coach");
const amenitiesEl = document.getElementById("amenities");
const reportForm = document.getElementById("reportForm");
const reportPark = document.getElementById("reportPark");
const reportFacility = document.getElementById("reportFacility");
const reportDesc = document.getElementById("reportDesc");

// Load datasets (local JSON files)
async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`讀取失敗: ${path}`);
  return res.json();
}

function buildFacilityChips(record) {
  const chips = [];
  for (const [key, value] of Object.entries(record)) {
    if (key.endsWith("數量") && Number(value) > 0) {
      chips.push(`<span class="pill">${key.replace(/數量$/, "")} × ${value}</span>`);
    }
  }
  return chips.join(" ");
}

function setCoachContent(parkName, facilityLabel) {
  const title = facilityLabel ? `${parkName}・${facilityLabel}` : parkName;
  
  // 根據器材類型提供特定的教學影片和說明
  let videoEmbed = '';
  let specificTips = '';
  let extraBtn = ''; // 新增變數用來存儲額外按鈕
  
  if (facilityLabel) {
    if (facilityLabel.includes('單槓') || facilityLabel.includes('雙槓')) {
      videoEmbed = `<iframe width="100%" height="180" src="https://www.youtube.com/embed/wSFlrMrCVBM" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      specificTips = `
        <li>握槓時保持手腕穩定，避免過度旋轉</li>
        <li>引體向上時，肩膀下沉，背部發力</li>
        <li>初學者可先練習懸垂，逐漸增加時間</li>
      `;
    } else if (facilityLabel.includes('伸展') || facilityLabel.includes('拉伸')) {
      videoEmbed = `<iframe width="100%" height="180" src="https://www.youtube.com/embed/sTANio_2E0Q" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      specificTips = `
        <li>拉伸時保持緩慢呼吸，不要屏息</li>
        <li>感覺輕微拉緊即可，不要過度拉伸</li>
        <li>每個動作維持20-30秒，不要反彈</li>
      `;
    } else if (facilityLabel.includes('腹肌') || facilityLabel.includes('仰臥')) {
      videoEmbed = `<iframe width="100%" height="180" src="https://www.youtube.com/embed/RUNrHkbP4Pc" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      specificTips = `
        <li>保持下背部貼合器材，避免拱起</li>
        <li>動作過程中收緊核心肌群</li>
        <li>控制動作速度，避免使用慣性</li>
      `;
    } else if (facilityLabel.includes('漫步')) { 
      // --- 新增：針對漫步機的邏輯 ---
      videoEmbed = `<iframe width="100%" height="180" src="https://www.youtube.com/embed/vd1G0BMOdgg" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      specificTips = `
        <li>雙手握緊扶手，保持身體平衡</li>
        <li>雙腳踏穩踏板，模擬走路動作擺動</li>
        <li>擺動幅度不宜過大，避免拉傷</li>
      `;
      // 這裡加入 "公園智動守護" 按鈕 HTML
      // 您可以在 onclick 中加入實際要執行的功能
      extraBtn = `<button class="coach-btn guardian-btn" onclick="alert('公園智動守護系統已啟動！正在偵測異常跌倒...')">🛡️ 公園智動守護</button>`;
    } else {
      // 一般器材的通用影片
      videoEmbed = `<iframe width="100%" height="180" src="https://www.youtube.com/embed/vd1G0BMOdgg" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    }
  } else {
    // 默認影片
    videoEmbed = `<iframe width="100%" height="180" src="https://www.youtube.com/embed/vd1G0BMOdgg" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  
  coachEl.innerHTML = `
    <h3>${title}</h3>
    <p>教學重點：姿勢、安全、呼吸與次數</p>
    <ul>
      <li>起始：熱身 3–5 分鐘，關節活動。</li>
      <li>動作：控制速度，保持呼吸，避免代償。</li>
      ${specificTips}
      <li>組數：初學者 2–3 組，每組 8–12 次。</li>
      <li>結束：伸展 3–5 分鐘，放鬆肌群。</li>
    </ul>
    <div class="coach-links" style="display: flex; gap: 8px; flex-wrap: wrap;">
      ${extraBtn} <a href="https://www.youtube.com/results?search_query=%E5%85%AC%E5%9C%92+${encodeURIComponent(
        facilityLabel || "運動器材"
      )}+%E6%95%99%E5%AD%B8" target="_blank" class="coach-btn">觀看教學影片</a>
    </div>
  `;
}

function setAmenitiesContent(parkName) {
  // 尋找該公園的廁所資訊
  const parkToilets = [];
  layerGroups.toilets.eachLayer(layer => {
    const popupContent = layer.getPopup().getContent();
    if (popupContent && popupContent.includes(parkName)) {
      const latLng = layer.getLatLng();
      const popupText = layer._popup._content;
      // 從彈出視窗內容中提取廁所資訊
      const nameMatch = popupText.match(/<strong>(.*?)<\/strong>/);
      const toiletName = nameMatch ? nameMatch[1] : '公廁';
      const ratingMatch = popupText.match(/等級：(.*?)(?:<|$)/);
      const rating = ratingMatch ? ratingMatch[1] : '未標示';
      
      parkToilets.push({
        name: toiletName,
        rating: rating,
        lat: latLng.lat,
        lng: latLng.lng
      });
    }
  });

  let toiletsHtml = '';
  if (parkToilets.length > 0) {
    toiletsHtml = parkToilets.map(toilet => `
      <div class="amenity-item">
        <div class="amenity-icon">🚻</div>
        <div class="amenity-info">
          <div><strong>${toilet.name}</strong></div>
          <div>等級：${toilet.rating}</div>
          <button class="mini-action" onclick="map.setView([${toilet.lat}, ${toilet.lng}], 18)">定位</button>
        </div>
      </div>
    `).join('');
  } else {
    toiletsHtml = `<p>未找到相關廁所資訊</p>`;
  }

  amenitiesEl.innerHTML = `
    <p><strong>${parkName}</strong> 的便利設施：</p>
    <div class="amenities-list">
      ${toiletsHtml}
    </div>
    <div class="amenity-legend">
      <div class="amenity-icon-small">🚻</div> 廁所
      <div class="amenity-icon-small">🚰</div> 飲水機
      <div class="amenity-icon-small">🅿️</div> 停車場
    </div>
  `;
}

function onMarkerClick(parkName, facilityLabel) {
  reportPark.value = parkName || "";
  reportFacility.value = facilityLabel || "";
  setCoachContent(parkName, facilityLabel);
  setAmenitiesContent(parkName);
}

function popupHtml(parkName, district, chips) {
  return `
    <div>
      <div><strong>${parkName}</strong>（${district}）</div>
      <div style="margin-top:6px">${chips}</div>
      <div style="margin-top:8px">
        <button class="mini-action" data-park="${parkName}">AI 教學</button>
      </div>
    </div>
  `;
}

function addMarker(layer, lat, lng, color, parkName, district, chips, firstFacilityLabel) {
  const marker = createCircleMarker([lat, lng], color);
  marker.bindPopup(popupHtml(parkName, district, chips));
  marker.on("click", () => onMarkerClick(parkName, firstFacilityLabel));
  marker.addTo(layer);
}

function recordToLatLng(rec) {
  const x = rec["X坐標"] || rec["x"] || rec["X"];
  const y = rec["Y坐標"] || rec["y"] || rec["Y"];
  const p = twd97ToWgs84(x, y);
  return p ? [p.lat, p.lng] : null;
}

async function init() {
  // Drawer UI elements
  const menuBtn = document.getElementById("menuBtn");
  const drawer = document.getElementById("drawer");
  const closeDrawer = document.getElementById("closeDrawer");
  const drawerMask = document.getElementById("drawerMask");
  const drawerTogglePlayground = document.getElementById("drawerTogglePlayground");
  const drawerToggleFitness = document.getElementById("drawerToggleFitness");
  const drawerToggleToilet = document.getElementById("drawerToggleToilet");
  
  // 器材篩選按鈕元素
  const filterBtn = document.getElementById("filterBtn");
  const filterPopup = document.getElementById("equipmentFilterPopup");
  const closeFilterPopup = document.getElementById("closeFilterPopup");
  
  function openDrawer() { drawer.classList.add('open'); drawerMask.classList.add('show'); }
  function closeDrawerFn() { drawer.classList.remove('open'); drawerMask.classList.remove('show'); }
  
  // 開關器材篩選彈出視窗
  function toggleFilterPopup() {
    filterPopup.classList.toggle('open');
  }
  function closeFilterPopupFn() {
    filterPopup.classList.remove('open');
  }
  
  menuBtn.addEventListener('click', openDrawer);
  closeDrawer.addEventListener('click', closeDrawerFn);
  drawerMask.addEventListener('click', closeDrawerFn);
  
  // 器材篩選按鈕事件監聽
  filterBtn.addEventListener('click', toggleFilterPopup);
  closeFilterPopup.addEventListener('click', closeFilterPopupFn);
  
  // 點擊其他地方關閉篩選彈出視窗
  document.addEventListener('click', (e) => {
    if (!filterPopup.contains(e.target) && e.target !== filterBtn) {
      closeFilterPopupFn();
    }
  });
  // Layer toggles in drawer
  drawerTogglePlayground.addEventListener("change", () =>
    drawerTogglePlayground.checked ? layerGroups.playground.addTo(map) : map.removeLayer(layerGroups.playground)
  );
  drawerToggleFitness.addEventListener("change", () => {
    if (drawerToggleFitness.checked) {
      layerGroups.fitnessFixed.addTo(map);
      layerGroups.fitnessMech.addTo(map);
    } else {
      map.removeLayer(layerGroups.fitnessFixed);
      map.removeLayer(layerGroups.fitnessMech);
    }
  });
  drawerToggleToilet.addEventListener("change", () =>
    drawerToggleToilet.checked ? layerGroups.toilets.addTo(map) : map.removeLayer(layerGroups.toilets)
  );

  // Geolocation to nearby parks
  const locateBtn = document.getElementById("locateBtn");
  const searchForm = document.getElementById("searchForm");
  const parkSearch = document.getElementById("parkSearch");
  const suggestions = document.getElementById("searchSuggestions");
  locateBtn.addEventListener("click", () => {
    map.locate({ setView: true, maxZoom: 16 });
  });
  map.on("locationfound", (e) => {
    L.marker(e.latlng).addTo(map).bindPopup("你在這裡").openPopup();
  });
  map.on("locationerror", () => {
    alert("定位失敗，請確認瀏覽器權限");
  });

  // Search parks by name
  const parkMarkers = [];
  function refreshSuggestions(prefix) {
    const p = (prefix || "").trim().toLowerCase();
    if (!p) {
      suggestions.style.display = "none";
      suggestions.innerHTML = "";
      return;
    }
    const hits = [];
    const seen = new Set();
    for (const { marker, parkName } of parkMarkers) {
      const n = String(parkName || "");
      const lowered = n.toLowerCase();
      if (!lowered.startsWith(p)) continue;
      if (seen.has(lowered)) continue;
      seen.add(lowered);
      hits.push({ marker, parkName: n, label: n });
    }
    if (!hits.length) {
      suggestions.style.display = "none";
      suggestions.innerHTML = "";
      return;
    }
    suggestions.innerHTML = hits
      .slice(0, 50)
      .map((h) => `<div class="item" data-name="${h.parkName}">${h.label}</div>`) 
      .join("");
    suggestions.style.display = "block";
  }

  parkSearch.addEventListener("input", (e) => {
    refreshSuggestions(e.target.value);
  });
  document.addEventListener("click", (e) => {
    if (!searchForm.contains(e.target)) {
      suggestions.style.display = "none";
    }
  });
  suggestions.addEventListener("click", (e) => {
    const item = e.target.closest('.item');
    if (!item) return;
    const name = item.getAttribute('data-name');
    const hit = parkMarkers.find((pm) => String(pm.parkName) === name);
    if (hit) {
      const latlng = hit.marker.getLatLng();
      map.setView(latlng, 17);
      hit.marker.openPopup();
      suggestions.style.display = "none";
      parkSearch.value = name;
    }
  });
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = (parkSearch.value || "").trim();
    if (!q) return;
    // Find first marker whose parkName starts with query (case-insensitive)
    const hit = parkMarkers.find((pm) => String(pm.parkName).toLowerCase().startsWith(q.toLowerCase()));
    if (hit) {
      const latlng = hit.marker.getLatLng();
      map.setView(latlng, 17);
      hit.marker.openPopup();
    } else {
      alert("找不到對應的公園，請嘗試其他關鍵字");
    }
  });

  // Load and render datasets
  const [arcade, fixed, mech, toilets] = await Promise.all([
    loadJson("TaipeiParkFacility_Arcade.json"),
    loadJson("TaipeiParkFacility_Fitness_Fixed.json"),
    loadJson("TaipeiParkFacility_Fitness_Mech.json"),
    loadJson("臺北市公廁點位資訊.json"),
  ]);

  // 遊戲場（兒童遊戲設施）
  if (Array.isArray(arcade)) {
    for (const rec of arcade) {
      const latlng = recordToLatLng(rec);
      if (!latlng) continue;
      const [lat, lng] = latlng;
      const parkName = rec["公園名稱"] || rec["名稱"] || "公園";
      const district = rec["行政區"] || "";
      const chips = buildFacilityChips(rec);
      const firstLabel = chips ? chips.replace(/<[^>]+>/g, "").split("×")[0].trim() : "兒童遊戲設施";
      const marker = L.marker([lat, lng], { icon: ICONS.playground });
      marker.bindPopup(popupHtml(parkName, district, chips));
      marker.on("click", () => onMarkerClick(parkName, firstLabel));
      marker.addTo(layerGroups.playground);
      parkMarkers.push({ marker, parkName });
    }
  }

  // 固定式器材
  if (Array.isArray(fixed)) {
    for (const rec of fixed) {
      const latlng = recordToLatLng(rec);
      if (!latlng) continue;
      const [lat, lng] = latlng;
      const parkName = rec["公園名稱"] || rec["名稱"] || "公園";
      const district = rec["行政區"] || "";
      const chips = buildFacilityChips(rec);
      const firstLabel = chips ? chips.replace(/<[^>]+>/g, "").split("×")[0].trim() : "固定式器材";
      const marker = L.marker([lat, lng], { icon: ICONS.fitness });
      marker.bindPopup(popupHtml(parkName, district, chips));
      marker.on("click", () => onMarkerClick(parkName, firstLabel));
      marker.addTo(layerGroups.fitnessFixed);
      parkMarkers.push({ marker, parkName });
    }
  }

  // 機械式器材
  if (Array.isArray(mech)) {
    for (const rec of mech) {
      const latlng = recordToLatLng(rec);
      if (!latlng) continue;
      const [lat, lng] = latlng;
      const parkName = rec["公園名稱"] || rec["名稱"] || "公園";
      const district = rec["行政區"] || "";
      const chips = buildFacilityChips(rec);
      const firstLabel = chips ? chips.replace(/<[^>]+>/g, "").split("×")[0].trim() : "機械式器材";
      const marker = L.marker([lat, lng], { icon: ICONS.fitness });
      marker.bindPopup(popupHtml(parkName, district, chips));
      marker.on("click", () => onMarkerClick(parkName, firstLabel));
      marker.addTo(layerGroups.fitnessMech);
      parkMarkers.push({ marker, parkName });
    }
  }

  // Build equipment chips from keys ending with 「數量」 across both datasets
  const equipmentFiltersEl = document.getElementById("equipmentFilters");
  const equipmentSet = new Set();
  function collectKeys(arr) {
    if (!Array.isArray(arr)) return;
    for (const rec of arr) {
      for (const [k, v] of Object.entries(rec)) {
        if (k.endsWith("數量")) equipmentSet.add(k.replace(/數量$/, ""));
      }
    }
  }
  collectKeys(fixed);
  collectKeys(mech);
  const equipmentList = Array.from(equipmentSet).sort();
  let selectedEquip = new Set(equipmentList); // default: all
  function renderChips() {
    equipmentFiltersEl.innerHTML = equipmentList
      .map((name) => `<span class="chip ${selectedEquip.has(name) ? "active" : ""}" data-name="${name}">${name}</span>`)
      .join(" ");
  }
  renderChips();
  equipmentFiltersEl.addEventListener("click", (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const name = chip.getAttribute('data-name');
    if (selectedEquip.size === equipmentList.length) {
      // first click from ALL state switches to single selection for granular control
      selectedEquip = new Set([name]);
    } else if (selectedEquip.has(name)) {
      selectedEquip.delete(name);
      if (selectedEquip.size === 0) {
        // empty means back to ALL
        selectedEquip = new Set(equipmentList);
      }
    } else {
      selectedEquip.add(name);
    }
    renderChips();
    applyEquipmentFilter();
  });

  function recordHasAnySelected(rec) {
    for (const [k, v] of Object.entries(rec)) {
      if (k.endsWith("數量") && Number(v) > 0) {
        const label = k.replace(/數量$/, "");
        if (selectedEquip.has(label)) return true;
      }
    }
    return false;
  }
  function applyEquipmentFilter() {
    // filter only equipment layers; toilets unaffected
    layerGroups.fitnessFixed.eachLayer((m) => m.remove());
    layerGroups.fitnessMech.eachLayer((m) => m.remove());
    if (Array.isArray(fixed)) {
      for (const rec of fixed) {
        if (!recordHasAnySelected(rec)) continue;
        const latlng = recordToLatLng(rec);
        if (!latlng) continue;
        const [lat, lng] = latlng;
        const parkName = rec["公園名稱"] || rec["名稱"] || "公園";
        const district = rec["行政區"] || "";
        const chips = buildFacilityChips(rec);
        const firstLabel = chips ? chips.replace(/<[^>]+>/g, "").split("×")[0].trim() : "固定式器材";
        const marker = L.marker([lat, lng], { icon: ICONS.fitness });
        marker.bindPopup(popupHtml(parkName, district, chips));
        marker.on("click", () => onMarkerClick(parkName, firstLabel));
        marker.addTo(layerGroups.fitnessFixed);
      }
    }
    if (Array.isArray(mech)) {
      for (const rec of mech) {
        if (!recordHasAnySelected(rec)) continue;
        const latlng = recordToLatLng(rec);
        if (!latlng) continue;
        const [lat, lng] = latlng;
        const parkName = rec["公園名稱"] || rec["名稱"] || "公園";
        const district = rec["行政區"] || "";
        const chips = buildFacilityChips(rec);
        const firstLabel = chips ? chips.replace(/<[^>]+>/g, "").split("×")[0].trim() : "機械式器材";
        const marker = L.marker([lat, lng], { icon: ICONS.fitness });
        marker.bindPopup(popupHtml(parkName, district, chips));
        marker.on("click", () => onMarkerClick(parkName, firstLabel));
        marker.addTo(layerGroups.fitnessMech);
      }
    }
  }

  // 公廁點位（使用緯度/經度，無需投影轉換）
  if (Array.isArray(toilets)) {
    const toiletIcon = L.divIcon({
      className: "",
      html: ICONS.toilet.options.html,
      iconSize: ICONS.toilet.options.iconSize,
      iconAnchor: ICONS.toilet.options.iconAnchor,
      popupAnchor: ICONS.toilet.options.popupAnchor,
    });
    for (const rec of toilets) {
      const category = String(rec["公廁類別"] || "");
      const nameStr = String(rec["公廁名稱"] || "");
      const addrStr = String(rec["公廁地址"] || "");
      // 僅顯示位於「公園」場域之公廁（以欄位文字判斷）
      if (!/公園/.test(category) && !/公園/.test(nameStr) && !/公園/.test(addrStr)) {
        continue;
      }
      const lat = Number(rec["緯度"]);
      const lng = Number(rec["經度"]);
      if (!isFinite(lat) || !isFinite(lng)) continue;
      const name = rec["公廁名稱"] || "公廁";
      const addr = rec["公廁地址"] || "";
      const district = rec["行政區"] || "";
      const rating =
        Number(rec["特優級"]) > 0
          ? "特優級"
          : Number(rec["優等級"]) > 0
          ? "優等級"
          : Number(rec["普通級"]) > 0
          ? "普通級"
          : Number(rec["改善級"]) > 0
          ? "改善級"
          : "";
      const accessible = Number(rec["無障礙廁座數"]) > 0 ? "、無障礙" : "";
      const family = Number(rec["親子廁座數"]) > 0 ? "、親子" : "";
      const popup = `
        <div>
          <div><strong>${name}</strong>（${district}）</div>
          <div style="margin-top:4px;">地址：${addr}</div>
          <div style="margin-top:4px;">等級：${rating || "未標示"}${accessible}${family}</div>
        </div>
      `;
      L.marker([lat, lng], { icon: toiletIcon }).addTo(layerGroups.toilets).bindPopup(popup);
    }
  }

  // Delegate popup mini button to open coach
  map.on("popupopen", (e) => {
    const existing = e.popup.getElement();
    let root;
    if (existing) {
      root = existing.querySelector('[data-popup-root]');
    }
    if (!root) {
      root = document.createElement('div');
      root.setAttribute('data-popup-root', '');
      root.innerHTML = e.popup.getContent();
      e.popup.setContent(root);
    }
    const btn = root.querySelector(".mini-action");
    if (btn && !btn._bound) {
      btn.addEventListener("click", () => {
        const park = btn.getAttribute("data-park") || "公園";
        setCoachContent(park, "運動器材");
      });
      btn._bound = true;
    }
  });

  // Report form submit (mock)
  reportForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const payload = {
      park: reportPark.value.trim(),
      facility: reportFacility.value.trim(),
      desc: reportDesc.value.trim(),
      ts: new Date().toISOString(),
    };
    console.log("Report submitted (mock)", payload);
    alert("已送出回報（雛型）。後續可串接 1999 市民熱線/市府 API。");
    reportDesc.value = "";
  });
}

init().catch((err) => {
  console.error(err);
  alert("初始化失敗：" + err.message);
});


