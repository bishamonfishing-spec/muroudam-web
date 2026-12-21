document.addEventListener("DOMContentLoaded", () => {
  const days = ["日", "月", "火", "水", "木", "金", "土"];

  function updateClock() {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = now.getMonth() + 1;
    const dd = now.getDate();
    const day = days[now.getDay()];
    const h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const ampm = h < 12 ? "午前" : "午後";
    const h12 = h % 12 === 0 ? (h === 0 ? 0 : 12) : h % 12;
    const el = document.getElementById("clock");
    if (el) {
      el.textContent = `${yy}年${mm}月${dd}日(${day}) ${ampm}${h12}:${m}`;
    }
  }

  function calcAstroInfo() {
    const now = new Date();
    const getPhaseAngle = (d) => {
      const jd = d.getTime() / 86400000 + 2440587.5;
      const t = (jd - 2451545.0) / 36525.0;
      const l0 = (280.46646 + 36000.76983 * t) % 360;
      const mSun = ((357.52911 + 35999.05029 * t) % 360) * Math.PI / 180;
      const sunLon = (l0 + (1.914602 - 0.004817 * t) * Math.sin(mSun) + 0.019993 * Math.sin(2 * mSun)) % 360;
      const lp = (218.3165 + 481267.8813 * t) % 360;
      const dRad = ((297.8502 + 445267.1115 * t) % 360) * Math.PI / 180;
      const mMoon = ((134.9634 + 477198.8676 * t) % 360) * Math.PI / 180;
      const fRad = ((93.2721 + 483202.0175 * t) % 360) * Math.PI / 180;
      const moonLon = (lp + 6.2886 * Math.sin(mMoon) + 1.2740 * Math.sin(2 * dRad - mMoon) + 0.6583 * Math.sin(2 * dRad) + 0.2136 * Math.sin(2 * mMoon) - 0.1851 * Math.sin(mSun) - 0.1143 * Math.sin(2 * fRad)) % 360;
      return ((moonLon - sunLon) % 360 + 360) % 360;
    };

    const isOshio = (ang) => ang >= 336 || ang < 24 || (ang >= 156 && ang < 204);
    const curAng = getPhaseAngle(now);

    let nextOshioStr = "";
    let nextFullStr = "";
    let nextNewStr = "";

    for (let i = 1; i <= 30; i++) {
      const future = new Date(now.getTime() + i * 86400000);
      const ang = getPhaseAngle(future);
      const md = `${future.getMonth() + 1}/${future.getDate()}(${days[future.getDay()]})`;
      if (!nextOshioStr && !isOshio(curAng) && isOshio(ang)) {
        nextOshioStr = ` (大潮あと${i}日: ${md})`;
      }
      if (!nextFullStr && Math.abs(ang - 180) < 12) {
        nextFullStr = `満月あと${i}日:${future.getMonth() + 1}/${future.getDate()}`;
      }
      if (!nextNewStr && (ang < 12 || ang > 348)) {
        nextNewStr = `新月あと${i}日:${future.getMonth() + 1}/${future.getDate()}`;
      }
    }

    // data.json未生成時でも即座に表示できるようクライアント側でも基本計算
    let baseTide = "";
    if (curAng >= 336 || curAng < 24 || (curAng >= 156 && curAng < 204)) baseTide = "大潮";
    else if ((curAng >= 24 && curAng < 72) || (curAng >= 132 && curAng < 156) || (curAng >= 204 && curAng < 252) || (curAng >= 312 && curAng < 336)) baseTide = "中潮";
    else if ((curAng >= 72 && curAng < 108) || (curAng >= 252 && curAng < 288)) baseTide = "小潮";
    else if ((curAng >= 108 && curAng < 120) || (curAng >= 288 && curAng < 300)) baseTide = "長潮";
    else baseTide = "若潮";

    const age = (curAng / 360.0) * 29.53059;
    let mName = "下弦";
    if (age < 3.7 || age >= 25.8) mName = "新月";
    else if (age < 11.1) mName = "上弦";
    else if (age < 18.5) mName = "満月";
    const baseMoon = `${mName}(${age.toFixed(1)})`;

    const tideEl = document.getElementById("tide-text");
    const moonEl = document.getElementById("moon-text");
    const tStr = (tideEl && tideEl.dataset.baseTide) ? tideEl.dataset.baseTide : baseTide;
    const mStr = (moonEl && moonEl.dataset.baseMoon) ? moonEl.dataset.baseMoon : baseMoon;

    if (tideEl) {
      tideEl.textContent = `潮: ${tStr}${nextOshioStr}`;
    }
    if (moonEl) {
      const mLabel = mStr.split("(")[0];
      const extras = [nextFullStr, nextNewStr].filter(Boolean).join(" / ");
      moonEl.textContent = extras ? `月: ${mLabel} (${extras})` : `月: ${mStr}`;
    }
  }

  function weatherEmoji(code) {
    if (code === 0) return "☀ 快晴";
    if (code <= 2) return "🌤 晴れ";
    if (code === 3) return "☁ 曇り";
    if (code <= 48) return "🌫 霧";
    if (code <= 67) return "🌧 雨";
    if (code <= 77) return "❄ 雪";
    if (code <= 82) return "🌦 にわか雨";
    return "⛈ 雷雨";
  }

  function weatherShortIcon(code) {
    if (code === 0) return "☀";
    if (code <= 2) return "🌤";
    if (code === 3) return "☁";
    if (code <= 48) return "🌫";
    if (code <= 67) return "🌧";
    if (code <= 77) return "❄";
    if (code <= 82) return "🌦";
    return "⛈";
  }

  function windDirName(deg) {
    const dirs = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"];
    return dirs[Math.floor((deg + 22.5) / 45) % 8];
  }

  function windText(deg, spd) {
    const arrows = ["↓", "↙", "←", "↖", "↑", "↗", "→", "↘"];
    const idx = Math.floor((deg + 22.5) / 45) % 8;
    return `${windDirName(deg)}${arrows[idx]}${spd.toFixed(1)}m/s`;
  }

  // ===== 気象状況解析（気圧配置・傾度・気流・週間気圧トレンド） =====
  function buildMeteorologicalReport(hourly, curIdx, daily) {
    const curPress = hourly.pressure_msl[curIdx];
    const prev3Press = curIdx >= 3 ? hourly.pressure_msl[curIdx - 3] : curPress;
    const next6Press = (curIdx + 6 < hourly.pressure_msl.length) ? hourly.pressure_msl[curIdx + 6] : curPress;
    const diffPast3h = curPress - prev3Press;
    const diffNext6h = next6Press - curPress;

    const windDeg = hourly.wind_direction_10m[curIdx];
    const windSpd = hourly.wind_speed_10m[curIdx];
    const dirName = windDirName(windDeg);
    const tempNow = hourly.temperature_2m[curIdx];
    const popNow = hourly.precipitation_probability[curIdx];
    const cloudNow = hourly.cloud_cover ? hourly.cloud_cover[curIdx] : null;
    const dewNow = hourly.dew_point_2m ? hourly.dew_point_2m[curIdx] : null;

    let synopticText = "";
    if (curPress >= 1022 && Math.abs(diffPast3h) < 1.2 && diffNext6h >= -1.5) {
      synopticText = `海面更正気圧は${Math.round(curPress)}hPaと優勢な高気圧圏内に位置し、気圧傾度が緩やかで安定した気圧配置です。`;
    } else if (diffPast3h <= -2.0 || diffNext6h <= -3.5) {
      const rateStr = diffNext6h <= -3.5 ? `今後6時間で${diffNext6h.toFixed(1)}hPaの低下が見込まれ` : `直近3時間で${diffPast3h.toFixed(1)}hPa下降しており`;
      synopticText = `気圧は${Math.round(curPress)}hPaで、${rateStr}、気圧の谷や低気圧・前線の接近による上昇気流が強まる局面です。`;
    } else if (diffPast3h >= 2.0 && (dirName === "西" || dirName === "北西" || dirName === "北")) {
      synopticText = `低気圧の東進に伴い直近3時間で+${diffPast3h.toFixed(1)}hPaと急上昇（現在${Math.round(curPress)}hPa）しており、西高東低の冬型気圧配置や大陸高気圧の張り出しへ移行しています。`;
    } else if (curPress <= 1008) {
      synopticText = `気圧は${Math.round(curPress)}hPaと低気圧圏内にあり、大気の状態が不安定で雲が広がりやすい気圧配置です。`;
    } else {
      const trendWord = diffNext6h < -1.0 ? "緩やかな下降傾向" : (diffNext6h > 1.0 ? "緩やかな上昇傾向" : "横ばい圏内");
      synopticText = `気圧は${Math.round(curPress)}hPaで推移しており、目先6時間は${trendWord}（${diffNext6h >= 0 ? "+" : ""}${diffNext6h.toFixed(1)}hPa）です。`;
    }

    let airMassText = "";
    if (windSpd >= 5.5) {
      airMassText = `室生周辺では${dirName}よりの強い風（${windSpd.toFixed(1)}m/s）が吹き抜けており、寒気移流や気圧傾度の増大が顕著です。`;
    } else if (windSpd >= 2.5) {
      airMassText = `地上風は${dirName}の風${windSpd.toFixed(1)}m/sで、山間部の地形に沿った気流が流れています。`;
    } else {
      airMassText = `地上風は${dirName} ${windSpd.toFixed(1)}m/sと弱く、局地的な風系が主体で対流は穏やかです。`;
    }

    let thermoText = `現在の気温は${tempNow.toFixed(1)}℃`;
    if (dewNow !== null) {
      const spread = tempNow - dewNow;
      const dryLabel = spread >= 8.0 ? "空気が乾燥" : (spread <= 2.5 ? "湿潤な空気" : "適度な湿度");
      thermoText += `（露点温度${dewNow.toFixed(1)}℃・${dryLabel}）`;
    }
    if (cloudNow !== null) {
      thermoText += `、全雲量は${cloudNow}%で`;
      if (cloudNow <= 20) {
        thermoText += `放射冷却や日射による昼夜の日較差が大きくなりやすい状況です。`;
      } else if (cloudNow >= 80) {
        thermoText += `厚い雲に覆われ日較差が抑えられています（降水確率${popNow}%）。`;
      } else {
        thermoText += `雲が点在する空模様です（降水確率${popNow}%）。`;
      }
    } else {
      thermoText += `、降水確率は${popNow}%です。`;
    }

    let weeklyTrendText = "";
    if (daily && daily.time && daily.time.length >= 2) {
      let maxP = -Infinity, minP = Infinity;
      let maxPDay = "", minPDay = "";
      for (let i = 0; i < daily.time.length; i++) {
        const dStr = daily.time[i];
        const noonIdx = hourly.time.indexOf(`${dStr}T12:00`);
        if (noonIdx >= 0) {
          const p = Math.round(hourly.pressure_msl[noonIdx]);
          const [, mm, dd] = dStr.split("-").map(Number);
          if (p > maxP) { maxP = p; maxPDay = `${mm}/${dd}`; }
          if (p < minP) { minP = p; minPDay = `${mm}/${dd}`; }
        }
      }
      if (maxP > -Infinity && minP < Infinity) {
        const amp = maxP - minP;
        weeklyTrendText = `向こう7日間の気圧振幅は${amp}hPa（ピーク: ${maxPDay}の${maxP}hPa ／ ボトム: ${minPDay}の${minP}hPa）と予想され、${minPDay}前後に低気圧・気圧の谷の通過に伴う天候変化が見込まれます。`;
      }
    }

    return `${synopticText} ${airMassText} ${thermoText} ${weeklyTrendText}`;
  }

  let isFetchingData = false;

  async function loadWidgetData() {
    if (isFetchingData) return;
    isFetchingData = true;

    try {
      const res = await fetch("./data.json?t=" + Date.now(), { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const set = (id, val) => {
          const el = document.getElementById(id);
          if (el && val !== undefined && val !== null) el.textContent = val;
        };

        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        set("btn-refresh", `${hhmm} 更新`);

        const tideEl = document.getElementById("tide-text");
        if (tideEl && d.tide) {
          tideEl.dataset.baseTide = d.tide;
        }
        const moonEl = document.getElementById("moon-text");
        if (moonEl && d.moon) {
          moonEl.dataset.baseMoon = d.moon;
        }
        calcAstroInfo();

        if (d.pressure) set("pressure-text", `気圧: ${d.pressure}`);
        if (d.weatherStatus) set("weather-status", d.weatherStatus);
      } else {
        calcAstroInfo();
      }
    } catch (e) {
      calcAstroInfo();
    }

    // Open-Meteo 7日間数値予報＆時間別予報（室生ダム周辺座標: 34.558, 136.018）
    try {
      const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=34.558&longitude=136.018&hourly=temperature_2m,dew_point_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_direction_10m,wind_speed_10m,pressure_msl&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant&wind_speed_unit=ms&timezone=Asia%2FTokyo&forecast_days=7&_=${Date.now()}`;
      const omRes = await fetch(omUrl, { cache: "no-store" });
      if (omRes.ok) {
        const om = await omRes.json();
        const h = om.hourly;
        const daily = om.daily;
        const tbody = document.getElementById("weather-tbody");
        const now = new Date();
        const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}T${String(now.getHours()).padStart(2, "0")}:00`;

        if (tbody && h && h.time) {
          let rowsHtml = "";
          let curIdx = h.time.indexOf(curPrefix);
          if (curIdx < 0) curIdx = 0;

          const curPress = h.pressure_msl ? h.pressure_msl[curIdx] : 1013;
          if (curIdx >= 3 && h.pressure_msl) {
            const pressDiff3h = h.pressure_msl[curIdx] - h.pressure_msl[curIdx - 3];
            const sign = pressDiff3h >= 0 ? `↑ +${pressDiff3h.toFixed(1)}` : `↓ ${pressDiff3h.toFixed(1)}`;
            const pEl = document.getElementById("pressure-text");
            if (pEl) {
              pEl.textContent = `気圧: ${Math.round(curPress)}hPa (${sign})`;
            }
          }

          const impactEl = document.getElementById("weather-impact");
          if (impactEl) {
            impactEl.textContent = buildMeteorologicalReport(h, curIdx, daily);
          }

          const startIdx = Math.max(0, curIdx - 3);
          const endIdx = Math.min(h.time.length, curIdx + 12);
          for (let i = startIdx; i < endIdx; i++) {
            const dt = new Date(h.time[i]);
            const label = `${dt.getMonth() + 1}/${dt.getDate()} ${days[dt.getDay()]} ${String(dt.getHours()).padStart(2, "0")}時`;
            const isCur = i === curIdx ? ' class="current-hour"' : "";
            rowsHtml += `<tr${isCur}>
              <td>${label}</td>
              <td>${weatherShortIcon(h.weather_code[i])}</td>
              <td>${h.temperature_2m[i].toFixed(1)}℃</td>
              <td>${h.precipitation_probability[i]}%</td>
              <td>${h.precipitation[i].toFixed(1)}mm</td>
              <td>${windText(h.wind_direction_10m[i], h.wind_speed_10m[i])}</td>
            </tr>`;
          }
          tbody.innerHTML = rowsHtml;
        }

        const fcEl = document.getElementById("weather-forecast");
        if (fcEl && daily && daily.time) {
          let prevNoonPress = null;
          let fcTable = `<div style="overflow-x:auto; margin-top:6px;">
            <table style="width:100%; border-collapse:collapse; font-size:12px; text-align:center; white-space:nowrap;">
              <thead>
                <tr style="border-bottom:1px solid #4b5563; color:#d1d5db;">
                  <th style="padding:5px 4px;">日付</th>
                  <th style="padding:5px 4px;">天気</th>
                  <th style="padding:5px 4px;">最高 / 最低</th>
                  <th style="padding:5px 4px;">降水確率</th>
                  <th style="padding:5px 4px;">最大風速</th>
                  <th style="padding:5px 4px;">日中気圧 (前日比)</th>
                </tr>
              </thead>
              <tbody>`;

          for (let dIdx = 0; dIdx < daily.time.length; dIdx++) {
            const dStr = daily.time[dIdx];
            const [yy, mm, dd] = dStr.split("-").map(Number);
            const dt = new Date(yy, mm - 1, dd);
            const dayLabel = `${mm}/${dd}(${days[dt.getDay()]})`;

            const noonIdx = h.time.indexOf(`${dStr}T12:00`);
            const noonPress = (noonIdx >= 0 && h.pressure_msl) ? Math.round(h.pressure_msl[noonIdx]) : null;
            let pressCell = "--";
            if (noonPress !== null) {
              if (prevNoonPress !== null) {
                const diff = noonPress - prevNoonPress;
                const diffColor = diff <= -4 ? "#ef4444" : (diff >= 4 ? "#38bdf8" : "#9ca3af");
                const diffStr = diff >= 0 ? `+${diff}` : `${diff}`;
                pressCell = `${noonPress}hPa <span style="color:${diffColor}; font-weight:700;">(${diffStr})</span>`;
              } else {
                pressCell = `${noonPress}hPa`;
              }
              prevNoonPress = noonPress;
            }

            const wCode = daily.weather_code[dIdx];
            const tMax = daily.temperature_2m_max[dIdx].toFixed(1);
            const tMin = daily.temperature_2m_min[dIdx].toFixed(1);
            const popMax = daily.precipitation_probability_max[dIdx];
            const wMax = daily.wind_speed_10m_max[dIdx].toFixed(1);
            const wDir = windDirName(daily.wind_direction_10m_dominant[dIdx]);

            fcTable += `<tr style="border-bottom:1px solid #2e302b;">
              <td style="padding:6px 4px; font-weight:700;">${dayLabel}</td>
              <td style="padding:6px 4px;">${weatherEmoji(wCode)}</td>
              <td style="padding:6px 4px;"><span style="color:#f87171;">${tMax}℃</span> / <span style="color:#60a5fa;">${tMin}℃</span></td>
              <td style="padding:6px 4px;">${popMax}%</td>
              <td style="padding:6px 4px;">${wDir} ${wMax}m/s</td>
              <td style="padding:6px 4px;">${pressCell}</td>
            </tr>`;
          }

          fcTable += `</tbody></table></div>`;
          fcEl.innerHTML = fcTable;
        }
      }
    } catch (e) {
      console.error("Open-Meteo error:", e);
    }

    // 気象庁 公式週間天気予報JSON（奈良県: 290000）
    try {
      const jmaForecastRes = await fetch(`https://www.jma.go.jp/bosai/forecast/data/forecast/290000.json?t=${Date.now()}`, { cache: "no-store" });
      if (jmaForecastRes.ok) {
        const jmaList = await jmaForecastRes.json();
        const reasonEl = document.getElementById("weather-reason");
        if (reasonEl && Array.isArray(jmaList) && jmaList.length >= 2) {
          const weeklyBlock = jmaList[1];
          const pubTime = weeklyBlock.reportDatetime ? weeklyBlock.reportDatetime.slice(0, 16).replace("T", " ") : "";
          const tsWeather = weeklyBlock.timeSeries[0];
          const tsTemp = weeklyBlock.timeSeries[1];
          const timeDefines = tsWeather.timeDefines || [];
          const areaW = tsWeather.areas[0] || {};
          const areaT = tsTemp.areas[0] || {};

          let summaryLines = [`発表日時: ${pubTime}（気象庁 奈良地方気象台 週間天気予報）`];
          for (let i = 0; i < timeDefines.length; i++) {
            const dt = new Date(timeDefines[i]);
            const md = `${dt.getMonth() + 1}/${dt.getDate()}(${days[dt.getDay()]})`;
            const pop = areaW.pops && areaW.pops[i] !== "" ? `降水確率 ${areaW.pops[i]}%` : "降水確率 --";
            const rel = areaW.reliabilities && areaW.reliabilities[i] ? `［信頼度:${areaW.reliabilities[i]}］` : "";
            const minT = areaT.tempsMin && areaT.tempsMin[i] !== "" ? `${areaT.tempsMin[i]}℃` : "--";
            const maxT = areaT.tempsMax && areaT.tempsMax[i] !== "" ? `${areaT.tempsMax[i]}℃` : "--";
            summaryLines.push(`・${md}：${pop} ／ 最低 ${minT}・最高 ${maxT} ${rel}`);
          }
          reasonEl.innerHTML = summaryLines.join("<br>");
        }
      }
    } catch (e) {
      console.error("JMA weekly forecast error:", e);
    } finally {
      isFetchingData = false;
    }
  }

  const wToggle = document.getElementById("weather-box-toggle");
  const wPanel = document.getElementById("weather-detail-panel");
  if (wToggle && wPanel) {
    wToggle.addEventListener("click", () => {
      wPanel.style.display = wPanel.style.display === "none" ? "block" : "none";
    });
  }

  const refreshBtn = document.getElementById("btn-refresh");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", loadWidgetData);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      updateClock();
      loadWidgetData();
    }
  });

  updateClock();
  setInterval(updateClock, 10000);

  loadWidgetData();
  setInterval(loadWidgetData, 10 * 60 * 1000);
});
