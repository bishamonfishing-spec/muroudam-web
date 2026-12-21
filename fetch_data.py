import json
import math
import os
import urllib.request
from datetime import datetime, timedelta, timezone

JST = timezone(timedelta(hours=9))
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
DAYS_JP = ["月", "火", "水", "木", "金", "土", "日"]

def fetch_text(url, referer=None):
    req = urllib.request.Request(url, headers=HEADERS)
    if referer:
        req.add_header("Referer", referer)
    with urllib.request.urlopen(req, timeout=15) as res:
        raw = res.read()
        for enc in ("utf-8", "shift_jis", "euc-jp"):
            try:
                return raw.decode(enc)
            except UnicodeDecodeError:
                continue
        return raw.decode("utf-8", errors="ignore")

def calc_tide_and_moon(dt):
    jd = dt.timestamp() / 86400.0 + 2440587.5
    t = (jd - 2451545.0) / 36525.0
    l0 = (280.46646 + 36000.76983 * t) % 360
    m_sun = math.radians((357.52911 + 35999.05029 * t) % 360)
    sun_lon = (l0 + (1.914602 - 0.004817 * t) * math.sin(m_sun) + 0.019993 * math.sin(2 * m_sun)) % 360

    l_prime = (218.3165 + 481267.8813 * t) % 360
    d = math.radians((297.8502 + 445267.1115 * t) % 360)
    m_moon = math.radians((134.9634 + 477198.8676 * t) % 360)
    f = math.radians((93.2721 + 483202.0175 * t) % 360)
    moon_lon = (l_prime + 6.2886 * math.sin(m_moon) + 1.2740 * math.sin(2 * d - m_moon) + 0.6583 * math.sin(2 * d) + 0.2136 * math.sin(2 * m_moon) - 0.1851 * math.sin(m_sun) - 0.1143 * math.sin(2 * f)) % 360

    angle = (moon_lon - sun_lon) % 360
    if angle >= 336 or angle < 24 or (156 <= angle < 204):
        tide = "大潮"
    elif (24 <= angle < 72) or (132 <= angle < 156) or (204 <= angle < 252) or (312 <= angle < 336):
        tide = "中潮"
    elif (72 <= angle < 108) or (252 <= angle < 288):
        tide = "小潮"
    elif (108 <= angle < 120) or (288 <= angle < 300):
        tide = "長潮"
    else:
        tide = "若潮"

    age = (angle / 360.0) * 29.53059
    if age < 3.7 or age >= 25.8:
        m_name = "新月"
    elif age < 11.1:
        m_name = "上弦"
    elif age < 18.5:
        m_name = "満月"
    else:
        m_name = "下弦"
    return tide, f"{m_name}({age:.1f})"

def weather_emoji(code):
    if code is None:
        return "--"
    if code == 0:
        return "☀"
    if code <= 2:
        return "🌤"
    if code == 3:
        return "☁"
    if code <= 48:
        return "🌫"
    if code <= 67:
        return "🌧"
    if code <= 77:
        return "❄"
    if code <= 82:
        return "🌦"
    return "⛈"

def weather_label_long(code):
    if code is None:
        return "--"
    if code == 0:
        return "☀ 快晴"
    if code <= 2:
        return "🌤 晴れ"
    if code == 3:
        return "☁ 曇り"
    if code <= 48:
        return "🌫 霧"
    if code <= 67:
        return "🌧 雨"
    if code <= 77:
        return "❄ 雪"
    if code <= 82:
        return "🌦 にわか雨"
    return "⛈ 雷雨"

def wind_dir_name(deg):
    dirs = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"]
    idx = int((deg + 22.5) // 45.0) % 8
    return dirs[idx]

def wind_text(deg, spd):
    if deg is None or spd is None:
        return "--"
    arrows = ["↓", "↙", "←", "↖", "↑", "↗", "→", "↘"]
    idx = int((deg + 22.5) // 45.0) % 8
    return f"{wind_dir_name(deg)}{arrows[idx]}{spd:.1f}m/s"

def get_slot_info(hour_int):
    if hour_int < 11:
        return "00-10", "① AM00:00〜10:59（前日17:00発表基準）"
    elif hour_int < 17:
        return "11-16", "② AM11:00〜PM16:59（当日11:00発表基準）"
    else:
        return "17-23", "③ PM17:00〜23:59（当日17:00発表基準）"

def build_meteorological_report(hourly, cur_idx, daily):
    press_list = hourly.get("pressure_msl", [])
    cur_press = press_list[cur_idx]
    prev3_press = press_list[cur_idx - 3] if cur_idx >= 3 else cur_press
    next6_press = press_list[cur_idx + 6] if (cur_idx + 6 < len(press_list)) else cur_press
    diff_past3h = cur_press - prev3_press
    diff_next6h = next6_press - cur_press

    wind_deg = hourly.get("wind_direction_10m", [])[cur_idx]
    wind_spd = hourly.get("wind_speed_10m", [])[cur_idx]
    dir_name = wind_dir_name(wind_deg)
    temp_now = hourly.get("temperature_2m", [])[cur_idx]
    pop_now = hourly.get("precipitation_probability", [])[cur_idx]
    cloud_list = hourly.get("cloud_cover", [])
    dew_list = hourly.get("dew_point_2m", [])
    cloud_now = cloud_list[cur_idx] if cur_idx < len(cloud_list) else None
    dew_now = dew_list[cur_idx] if cur_idx < len(dew_list) else None

    if cur_press >= 1022 and abs(diff_past3h) < 1.2 and diff_next6h >= -1.5:
        synoptic = f"海面更正気圧は{round(cur_press)}hPaと優勢な高気圧圏内に位置し、気圧傾度が緩やかで安定した気圧配置です。"
    elif diff_past3h <= -2.0 or diff_next6h <= -3.5:
        rate_str = f"今後6時間で{diff_next6h:.1f}hPaの低下が見込まれ" if diff_next6h <= -3.5 else f"直近3時間で{diff_past3h:.1f}hPa下降しており"
        synoptic = f"気圧は{round(cur_press)}hPaで、{rate_str}、気圧の谷や低気圧・前線の接近による上昇気流が強まる局面です。"
    elif diff_past3h >= 2.0 and dir_name in ("西", "北西", "北"):
        synoptic = f"低気圧の東進に伴い直近3時間で+{diff_past3h:.1f}hPaと急上昇（現在{round(cur_press)}hPa）しており、西高東低の冬型気圧配置や大陸高気圧の張り出しへ移行しています。"
    elif cur_press <= 1008:
        synoptic = f"気圧は{round(cur_press)}hPaと低気圧圏内にあり、大気の状態が不安定で雲が広がりやすい気圧配置です。"
    else:
        trend_word = "緩やかな下降傾向" if diff_next6h < -1.0 else ("緩やかな上昇傾向" if diff_next6h > 1.0 else "横ばい圏内")
        sign_str = "+" if diff_next6h >= 0 else ""
        synoptic = f"気圧は{round(cur_press)}hPaで推移しており、目先6時間は{trend_word}（{sign_str}{diff_next6h:.1f}hPa）です。"

    if wind_spd >= 5.5:
        air_mass = f"室生周辺では{dir_name}よりの強い風（{wind_spd:.1f}m/s）が吹き抜けており、寒気移流や気圧傾度の増大が顕著です。"
    elif wind_spd >= 2.5:
        air_mass = f"地上風は{dir_name}の風{wind_spd:.1f}m/sで、山間部の地形に沿った気流が流れています。"
    else:
        air_mass = f"地上風は{dir_name} {wind_spd:.1f}m/sと弱く、局地的な風系が主体で対流は穏やかです。"

    thermo = f"現在の気温は{temp_now:.1f}℃"
    if dew_now is not None:
        spread = temp_now - dew_now
        dry_label = "空気が乾燥" if spread >= 8.0 else ("湿潤な空気" if spread <= 2.5 else "適度な湿度")
        thermo += f"（露点温度{dew_now:.1f}℃・{dry_label}）"
    if cloud_now is not None:
        thermo += f"、全雲量は{cloud_now}%で"
        if cloud_now <= 20:
            thermo += "放射冷却や日射による昼夜の日較差が大きくなりやすい状況です。"
        elif cloud_now >= 80:
            thermo += f"厚い雲に覆われ日較差が抑えられています（降水確率{pop_now}%）。"
        else:
            thermo += f"雲が点在する空模様です（降水確率{pop_now}%）。"
    else:
        thermo += f"、降水確率は{pop_now}%です。"

    weekly_trend = ""
    d_times = daily.get("time", []) if daily else []
    h_times = hourly.get("time", [])
    if len(d_times) >= 2:
        max_p, min_p = -9999, 9999
        max_day, min_day = "", ""
        for d_str in d_times:
            target_noon = f"{d_str}T12:00"
            if target_noon in h_times:
                n_idx = h_times.index(target_noon)
                p = round(press_list[n_idx])
                _, mm, dd = map(int, d_str.split("-"))
                if p > max_p:
                    max_p, max_day = p, f"{mm}/{dd}"
                if p < min_p:
                    min_p, min_day = p, f"{mm}/{dd}"
        if max_p > -9999 and min_p < 9999:
            amp = max_p - min_p
            weekly_trend = f"向こう7日間の気圧振幅は{amp}hPa（ピーク: {max_day}の{max_p}hPa ／ ボトム: {min_day}の{min_p}hPa）と予想され、{min_day}前後に低気圧・気圧の谷の通過に伴う天候変化が見込まれます。"

    return f"{synoptic} {air_mass} {thermo} {weekly_trend}"

now = datetime.now(JST)
tide_str, moon_str = calc_tide_and_moon(now)
slot_key, slot_label = get_slot_info(now.hour)

data = {
    "updatedAt": now.strftime("%m/%d %H:%M"),
    "dateKey": now.strftime("%Y-%m-%d"),
    "hourKey": now.strftime("%H:00"),
    "weatherSlot": slot_key,
    "tide": tide_str,
    "moon": moon_str,
    "pressure": "----hPa",
    "weatherStatus": "平常",
    "weather": "--",
    "temp": "--",
    "pop": "--",
    "rain": "--",
    "wind": "--"
}

analysis_text = ""
daily_forecast_rows = []
jma_weekly_lines = []

# ==============================================================================
# 1. 天候・気温・降水%・降水量・風向き・気圧・7日間予報（Open-Meteo 室生ダム周辺）
# ==============================================================================
try:
    om_url = (
        "https://api.open-meteo.com/v1/forecast?latitude=34.558&longitude=136.018"
        "&hourly=temperature_2m,dew_point_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_direction_10m,wind_speed_10m,pressure_msl"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant"
        "&wind_speed_unit=ms&timezone=Asia%2FTokyo&forecast_days=7"
    )
    om = json.loads(fetch_text(om_url))
    h = om.get("hourly", {})
    daily = om.get("daily", {})
    times = h.get("time", [])
    cur_key = now.strftime("%Y-%m-%dT%H:00")
    if cur_key in times:
        idx = times.index(cur_key)
        p = h.get("pressure_msl", [])[idx]
        wc = h.get("weather_code", [])[idx]
        tp = h.get("temperature_2m", [])[idx]
        pp = h.get("precipitation_probability", [])[idx]
        rn = h.get("precipitation", [])[idx]
        wd = h.get("wind_direction_10m", [])[idx]
        ws = h.get("wind_speed_10m", [])[idx]

        if p is not None:
            data["pressure"] = f"{round(p)}hPa"
        data["weather"] = weather_emoji(wc)
        if tp is not None:
            data["temp"] = f"{tp:.1f}℃"
        if pp is not None:
            data["pop"] = f"{pp}%"
        if rn is not None:
            data["rain"] = f"{rn:.1f}mm"
        data["wind"] = wind_text(wd, ws)

        analysis_text = build_meteorological_report(h, idx, daily)

        d_times = daily.get("time", [])
        prev_noon_p = None
        for d_idx, d_str in enumerate(d_times):
            yy, mm, dd = map(int, d_str.split("-"))
            dt_obj = datetime(yy, mm, dd, tzinfo=JST)
            day_label = f"{mm}/{dd}({DAYS_JP[dt_obj.weekday()]})"
            noon_str = f"{d_str}T12:00"
            noon_p = round(h["pressure_msl"][times.index(noon_str)]) if noon_str in times else None
            p_diff = (noon_p - prev_noon_p) if (noon_p is not None and prev_noon_p is not None) else None
            if noon_p is not None:
                prev_noon_p = noon_p

            w_code = daily["weather_code"][d_idx]
            t_max = f"{daily['temperature_2m_max'][d_idx]:.1f}"
            t_min = f"{daily['temperature_2m_min'][d_idx]:.1f}"
            pop_max = f"{daily['precipitation_probability_max'][d_idx]}%"
            w_max = f"{daily['wind_speed_10m_max'][d_idx]:.1f}"
            w_dir = wind_dir_name(daily["wind_direction_10m_dominant"][d_idx])

            daily_forecast_rows.append({
                "dateLabel": day_label,
                "weatherLabel": weather_label_long(w_code),
                "tempMax": t_max,
                "tempMin": t_min,
                "popMax": pop_max,
                "windText": f"{w_dir} {w_max}m/s",
                "noonPress": noon_p,
                "pressDiff": p_diff
            })
except Exception as e:
    print("open-meteo error:", e)

# ==============================================================================
# 2. 気象状況＆週間天気予報（気象庁 JMA 奈良県: 290000）
# ==============================================================================
try:
    red = ["線状降水帯", "台風", "爆弾低気圧", "急速に発達する低気圧", "暴風", "竜巻", "大気の状態が不安定", "大気が非常に不安定", "雷雲", "雷を伴", "記録的短時間大雨", "非常に激しい雨", "猛烈な雨"]
    orange = ["寒波", "強い寒気", "冬型の気圧配置", "南岸低気圧", "メイストーム", "春一番", "木枯らし", "梅雨前線", "秋雨前線", "夕立", "ゲリラ豪雨", "大雨", "大雪", "突風"]
    yellow = ["放射冷却", "寒の戻り", "低気圧が接近", "低気圧の接近", "気圧の谷", "寒冷前線", "温暖前線", "停滞前線", "前線", "熱帯低気圧", "台風一過", "猛暑日", "酷暑", "強風", "黄砂", "フェーン現象", "移動性高気圧", "積雪"]

    jma_obj = json.loads(fetch_text("https://www.jma.go.jp/bosai/forecast/data/overview_forecast/290000.json"))
    overview = jma_obj.get("text", "").strip()
    r = [k for k in red if k in overview]
    o = [k for k in orange if k in overview]
    y = [k for k in yellow if k in overview]
    if r:
        data["weatherStatus"] = f"⚠ {'・'.join(r[:2])}"
    elif o:
        data["weatherStatus"] = f"▲ {'・'.join(o[:2])}"
    elif y:
        data["weatherStatus"] = f"● {'・'.join(y[:2])}"
    elif "高気圧に覆われ" in overview:
        data["weatherStatus"] = "高気圧（安定）"
    else:
        data["weatherStatus"] = "平常"
except Exception as e:
    print("jma overview error:", e)

try:
    jma_fc = json.loads(fetch_text("https://www.jma.go.jp/bosai/forecast/data/forecast/290000.json"))
    if isinstance(jma_fc, list) and len(jma_fc) >= 2:
        weekly_block = jma_fc[1]
        pub_time = weekly_block.get("reportDatetime", "")[:16].replace("T", " ")
        ts_weather = weekly_block["timeSeries"][0]
        ts_temp = weekly_block["timeSeries"][1]
        t_defines = ts_weather.get("timeDefines", [])
        area_w = ts_weather["areas"][0] if ts_weather.get("areas") else {}
        area_t = ts_temp["areas"][0] if ts_temp.get("areas") else {}

        jma_weekly_lines.append(f"発表日時: {pub_time}（気象庁 奈良地方気象台 週間天気予報）")
        for i, td_str in enumerate(t_defines):
            dt_obj = datetime.fromisoformat(td_str)
            md = f"{dt_obj.month}/{dt_obj.day}({DAYS_JP[dt_obj.weekday()]})"
            pops = area_w.get("pops", [])
            rels = area_w.get("reliabilities", [])
            tmins = area_t.get("tempsMin", [])
            tmaxs = area_t.get("tempsMax", [])
            pop_s = f"降水確率 {pops[i]}%" if (i < len(pops) and pops[i] != "") else "降水確率 --"
            rel_s = f"［信頼度:{rels[i]}］" if (i < len(rels) and rels[i]) else ""
            min_s = f"{tmins[i]}℃" if (i < len(tmins) and tmins[i] != "") else "--"
            max_s = f"{tmaxs[i]}℃" if (i < len(tmaxs) and tmaxs[i] != "") else "--"
            jma_weekly_lines.append(f"・{md}：{pop_s} ／ 最低 {min_s}・最高 {max_s} {rel_s}")
except Exception as e:
    print("jma weekly error:", e)

# ==============================================================================
# 3. 最新 data.json ＆ history.json 保存
# ==============================================================================
with open("data.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

history_path = "history.json"
history = {}
if os.path.exists(history_path):
    try:
        with open(history_path, "r", encoding="utf-8") as f:
            history = json.load(f)
    except Exception:
        history = {}

date_key = data["dateKey"]
hour_key = data["hourKey"]
if date_key not in history:
    history[date_key] = {}

history[date_key][hour_key] = {
    "updatedAt": data["updatedAt"],
    "weatherSlot": slot_key,
    "tide": data["tide"],
    "moon": data["moon"],
    "pressure": data["pressure"],
    "weatherStatus": data["weatherStatus"],
    "weather": data["weather"],
    "temp": data["temp"],
    "pop": data["pop"],
    "rain": data["rain"],
    "wind": data["wind"]
}

if "weatherReports" not in history[date_key]:
    history[date_key]["weatherReports"] = {}

history[date_key]["weatherReports"][slot_key] = {
    "slotLabel": slot_label,
    "capturedAt": data["updatedAt"],
    "analysisText": analysis_text,
    "dailyForecast": daily_forecast_rows,
    "jmaWeekly": jma_weekly_lines
}

with open(history_path, "w", encoding="utf-8") as f:
    json.dump(history, f, ensure_ascii=False, indent=2)

print("Saved:", data)
