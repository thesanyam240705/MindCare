"""Privacy-first specialist matching and nearby mental-health care lookup.

Location strings and coordinates are used strictly in memory for lookup and are
never persisted or logged by MindCare.
"""

from __future__ import annotations

import json
import math
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = "MindCare-Wellness-Prototype/1.0 (academic non-commercial)"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
OVERPASS_URL = "https://overpass-api.de/api/interpreter"

SPECIALIST_ROLES: dict[str, dict[str, Any]] = {
    "counselor": {
        "key": "counselor",
        "title": "Counselor / Counseling Psychologist",
        "credential": "M.A. / M.Sc. Counseling Psychology or Student Wellbeing Cell",
        "best_for": "Academic/workload overwhelm, burnout, time-management stress, and life transitions.",
        "what_they_do": "Provides supportive talk therapy, practical coping strategies, and stress-management skills.",
        "search_term": "counseling psychologist",
    },
    "clinical_psychologist": {
        "key": "clinical_psychologist",
        "title": "Clinical Psychologist",
        "credential": "RCI-registered M.Phil. / Psy.D. Clinical Psychology (India)",
        "best_for": "Persistent anxiety, ongoing low mood, panic, and chronic insomnia (CBT / CBT-I).",
        "what_they_do": "Conducts structured psychological assessments and delivers evidence-based therapy such as CBT.",
        "search_term": "clinical psychologist",
    },
    "psychiatrist": {
        "key": "psychiatrist",
        "title": "Psychiatrist",
        "credential": "MBBS, MD / DPM Psychiatry",
        "best_for": "Symptoms lasting 2+ weeks, severe sleep disruption, panic, or when medical evaluation may help.",
        "what_they_do": "Medical doctor who evaluates physical and mental-health factors, diagnoses conditions, and prescribes medication if needed.",
        "search_term": "psychiatrist",
    },
    "physician_sleep": {
        "key": "physician_sleep",
        "title": "General Physician / Sleep Specialist",
        "credential": "MBBS / MD Internal Medicine or Sleep Clinic",
        "best_for": "Persistent insomnia, daytime exhaustion, or checking physical causes (e.g., thyroid, vitamin levels).",
        "what_they_do": "Rules out underlying medical contributors to fatigue, sleep loss, and brain fog.",
        "search_term": "sleep clinic doctor",
    },
}

CONCERN_MAP: dict[str, dict[str, Any]] = {
    "overwhelm": {
        "label": "Stress & Overwhelm",
        "roles": ["counselor", "clinical_psychologist", "psychiatrist"],
        "questions": [
            "How can I tell whether my stress is temporary overload or something needing structured treatment?",
            "What daily coping strategies work best while workload remains high?",
        ],
    },
    "focus_workload": {
        "label": "Workload, Burnout & Focus",
        "roles": ["counselor", "clinical_psychologist", "physician_sleep"],
        "questions": [
            "Could my difficulty concentrating be driven by burnout, sleep debt, or anxiety?",
            "Should I check basic blood work (like vitamin D, B12, or thyroid) alongside therapy?",
        ],
    },
    "sleep_rest": {
        "label": "Sleep Difficulties & Fatigue",
        "roles": ["physician_sleep", "clinical_psychologist", "psychiatrist"],
        "questions": [
            "Would structured Cognitive Behavioral Therapy for Insomnia (CBT-I) or medical evaluation help my sleep?",
            "How can I break the cycle between poor sleep and daytime stress?",
        ],
    },
    "mood_energy": {
        "label": "Persistent Low Mood",
        "roles": ["psychiatrist", "clinical_psychologist", "counselor"],
        "questions": [
            "Given how long I have felt low or drained, would therapy, lifestyle support, or medication evaluation fit best?",
            "What follow-up timeline should we plan to check whether I am improving?",
        ],
    },
    "anxiety": {
        "label": "Persistent Worry or Panic",
        "roles": ["clinical_psychologist", "psychiatrist", "counselor"],
        "questions": [
            "What evidence-based therapy options (like CBT) do you recommend for ongoing worry or panic?",
            "When is medication considered alongside therapy?",
        ],
    },
    "connection": {
        "label": "Feeling Disconnected / Isolated",
        "roles": ["counselor", "clinical_psychologist"],
        "questions": [
            "How can I rebuild low-pressure social support while managing low energy or stress?",
        ],
    },
}

PUBLIC_CARE_PATHWAYS: list[dict[str, str]] = [
    {
        "title": "Tele-MANAS (Government of India)",
        "cost": "Free · 24/7",
        "description": "Speak with trained mental-health counselors and get connected to local district psychiatrists.",
        "action_label": "Call 14416",
        "url": "tel:14416",
    },
    {
        "title": "eSanjeevani OPD Telepsychiatry",
        "cost": "Free · Online",
        "description": "Government of India online outpatient portal offering doctor and psychiatry consultations in participating states.",
        "action_label": "Open eSanjeevani",
        "url": "https://esanjeevani.mohfw.gov.in/",
    },
    {
        "title": "District Mental Health Programme (DMHP)",
        "cost": "Free / Low-cost · In-person",
        "description": "Visit the psychiatry OPD at your nearest government district hospital or medical college.",
        "action_label": "Search govt psychiatry OPD",
        "url": "https://www.google.com/maps/search/?api=1&query=government+hospital+psychiatry+OPD+near+me",
    },
    {
        "title": "Emergency Response (Immediate Danger)",
        "cost": "Free · 24/7",
        "description": "If you are in immediate danger or may act on thoughts of self-harm, seek urgent in-person help.",
        "action_label": "Call 112",
        "url": "tel:112",
    },
]

MENTAL_HEALTH_KEYWORDS = re.compile(
    r"psychiatr|psycholog|mental|counsel|therap|behavio|mind|neuro|wellbeing|wellness|rehab|deaddiction",
    re.IGNORECASE,
)


def build_care_guidance(concerns: list[str] | None = None) -> dict[str, Any]:
    """Return specialist recommendations and visit-prep questions for selected concerns."""
    clean_concerns = [c for c in (concerns or []) if c in CONCERN_MAP]
    if not clean_concerns:
        clean_concerns = ["overwhelm", "sleep_rest"]

    role_scores: dict[str, int] = {}
    questions: list[str] = []
    seen_questions: set[str] = set()

    for idx, concern_key in enumerate(clean_concerns):
        info = CONCERN_MAP[concern_key]
        for rank, role_key in enumerate(info["roles"]):
            role_scores[role_key] = role_scores.get(role_key, 0) + max(1, 4 - rank) + max(0, 2 - idx)
        for q in info["questions"]:
            if q not in seen_questions:
                seen_questions.add(q)
                questions.append(q)

    ordered_roles = sorted(role_scores.keys(), key=lambda key: role_scores[key], reverse=True)
    recommended_roles = [SPECIALIST_ROLES[key] for key in ordered_roles]

    return {
        "concerns": [{"key": key, "label": CONCERN_MAP[key]["label"]} for key in clean_concerns],
        "recommended_roles": recommended_roles,
        "visit_questions": questions[:5],
        "public_pathways": PUBLIC_CARE_PATHWAYS,
        "safety_note": (
            "MindCare helps you identify which kind of professional to consult; it does not diagnose "
            "conditions or endorse specific clinics. If you are in immediate crisis, call 112 or 14416."
        ),
    }


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    return round(radius * (2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))), 2)


def _fetch_json(url: str, data: bytes | None = None, timeout: int = 7) -> Any:
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _geocode_query(query: str) -> tuple[float, float, str] | None:
    encoded = urllib.parse.urlencode({"q": query, "format": "jsonv2", "limit": "1"})
    results = _fetch_json(f"{NOMINATIM_URL}?{encoded}", timeout=6)
    if not isinstance(results, list) or not results:
        return None
    top = results[0]
    return float(top["lat"]), float(top["lon"]), str(top.get("display_name") or query)


def _format_address(tags: dict[str, Any]) -> str:
    parts = [
        tags.get("addr:housenumber"),
        tags.get("addr:street"),
        tags.get("addr:suburb") or tags.get("addr:neighbourhood"),
        tags.get("addr:city") or tags.get("addr:town") or tags.get("addr:district"),
        tags.get("addr:postcode"),
    ]
    joined = ", ".join(str(p).strip() for p in parts if p)
    return joined or str(tags.get("addr:full") or "").strip()


def _classify_place(tags: dict[str, Any], name: str) -> tuple[str, bool]:
    healthcare = str(tags.get("healthcare") or "").lower()
    speciality = str(tags.get("healthcare:speciality") or "").lower()
    amenity = str(tags.get("amenity") or "").lower()
    combined = f"{name} {healthcare} {speciality}"

    if "psychiatr" in combined:
        return "Psychiatrist / Psychiatry Clinic", True
    if "psycholog" in combined or "psychotherap" in combined or "counsel" in combined:
        return "Psychologist / Counseling Center", True
    if MENTAL_HEALTH_KEYWORDS.search(combined):
        return "Mental Health & Wellbeing Clinic", True
    if amenity == "hospital" or healthcare == "hospital":
        return "Hospital (Ask for Psychiatry OPD)", False
    return "Medical Clinic / Doctor", False


def _query_overpass(lat: float, lon: float, radius_m: int, care_type: str) -> list[dict[str, Any]]:
    overpass_ql = f"""
    [out:json][timeout:8];
    (
      nwr(around:{radius_m},{lat},{lon})["healthcare"~"psychiatrist|psychotherapist|psychologist|counselling|mental_health"];
      nwr(around:{radius_m},{lat},{lon})["healthcare:speciality"~"psychiatry|psychology|mental",i];
      nwr(around:{radius_m},{lat},{lon})["amenity"~"clinic|hospital|doctors"]["name"~"psych|mental|mind|counsel|neuro|hospital|clinic",i];
    );
    out center 40;
    """
    payload = urllib.parse.urlencode({"data": overpass_ql}).encode("utf-8")
    raw = _fetch_json(OVERPASS_URL, data=payload, timeout=8)
    elements = raw.get("elements", []) if isinstance(raw, dict) else []

    places: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for elem in elements:
        tags = elem.get("tags") or {}
        name = str(tags.get("name") or "").strip()
        if not name:
            continue

        el_lat = elem.get("lat") or (elem.get("center") or {}).get("lat")
        el_lon = elem.get("lon") or (elem.get("center") or {}).get("lon")
        if el_lat is None or el_lon is None:
            continue

        el_lat_f = float(el_lat)
        el_lon_f = float(el_lon)
        category, is_specialist = _classify_place(tags, name)

        if care_type == "psychiatrist" and "psychiatr" not in category.lower() and not is_specialist:
            continue
        if care_type == "psychologist" and "psycholog" not in category.lower() and "counsel" not in category.lower() and not is_specialist:
            continue

        dedup_key = f"{name.lower()}:{round(el_lat_f, 3)}:{round(el_lon_f, 3)}"
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        distance_km = _haversine_km(lat, lon, el_lat_f, el_lon_f)
        phone = str(tags.get("phone") or tags.get("contact:phone") or "").strip()
        website = str(tags.get("website") or tags.get("contact:website") or "").strip()
        opening_hours = str(tags.get("opening_hours") or "").strip()
        address = _format_address(tags)

        maps_query = urllib.parse.quote_plus(f"{name} {address}".strip() or f"{el_lat_f},{el_lon_f}")
        places.append({
            "id": f"{elem.get('type', 'node')}-{elem.get('id', dedup_key)}",
            "name": name,
            "category": category,
            "is_mental_health_specific": is_specialist,
            "distance_km": distance_km,
            "address": address,
            "phone": phone,
            "website": website,
            "opening_hours": opening_hours,
            "lat": el_lat_f,
            "lon": el_lon_f,
            "directions_url": f"https://www.google.com/maps/search/?api=1&query={maps_query}",
        })

    # Prioritize mental-health-specific facilities first, then sort by distance.
    places.sort(key=lambda item: (not item["is_mental_health_specific"], item["distance_km"]))
    return places[:12]


def _build_external_search_links(location_label: str, lat: float | None, lon: float | None) -> list[dict[str, str]]:
    if location_label:
        suffix = f"near {location_label}"
    elif lat is not None and lon is not None:
        suffix = f"near {lat:.4f},{lon:.4f}"
    else:
        suffix = "near me"

    queries = [
        ("Psychiatrists nearby", f"psychiatrist {suffix}"),
        ("Clinical psychologists nearby", f"clinical psychologist {suffix}"),
        ("Counseling centers nearby", f"mental health counselor {suffix}"),
        ("Govt / Medical college psychiatry OPD", f"government hospital psychiatry {suffix}"),
    ]
    return [
        {
            "title": title,
            "url": f"https://www.google.com/maps/search/?api=1&query={urllib.parse.quote_plus(q)}",
        }
        for title, q in queries
    ]


def search_nearby_care(
    query: str | None = None,
    lat: float | None = None,
    lon: float | None = None,
    care_type: str = "all",
    concerns: list[str] | None = None,
    radius_m: int = 10000,
) -> dict[str, Any]:
    """Return specialist guidance, public pathways, map deep links, and nearby clinics."""
    clean_query = (query or "").strip()
    clean_care_type = (care_type or "all").strip().lower()
    if clean_care_type not in ("all", "psychiatrist", "psychologist", "clinic"):
        clean_care_type = "all"

    clamped_radius = max(1000, min(25000, int(radius_m)))

    resolved_lat: float | None = None
    resolved_lon: float | None = None
    resolved_label = clean_query

    if lat is not None and lon is not None:
        resolved_lat = float(lat)
        resolved_lon = float(lon)
        if not (-90.0 <= resolved_lat <= 90.0 and -180.0 <= resolved_lon <= 180.0):
            raise ValueError("Coordinates are out of valid latitude/longitude bounds.")
        if not resolved_label:
            resolved_label = f"{resolved_lat:.3f}, {resolved_lon:.3f}"
    elif clean_query:
        try:
            geocoded = _geocode_query(clean_query)
            if geocoded:
                resolved_lat, resolved_lon, resolved_label = geocoded
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError):
            resolved_lat = None
            resolved_lon = None
    else:
        raise ValueError("Enter a city, area, or pin code, or share your current coordinates.")

    places: list[dict[str, Any]] = []
    directory_status = "ok"

    if resolved_lat is not None and resolved_lon is not None:
        try:
            places = _query_overpass(resolved_lat, resolved_lon, clamped_radius, clean_care_type)
            if not places:
                directory_status = "no_osm_matches"
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError):
            directory_status = "directory_unavailable"
    else:
        directory_status = "geocode_unavailable"

    guidance = build_care_guidance(concerns)
    return {
        "location": {
            "label": resolved_label,
            "lat": resolved_lat,
            "lon": resolved_lon,
            "radius_km": round(clamped_radius / 1000, 1),
        },
        "directory_status": directory_status,
        "places": places,
        "external_search_links": _build_external_search_links(clean_query or resolved_label, resolved_lat, resolved_lon),
        **guidance,
    }
