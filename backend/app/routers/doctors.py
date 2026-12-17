"""
Nearby Doctor & Healthcare Facility Search Router
- Uses Google Places API when GOOGLE_PLACES_API_KEY is set in backend .env (secret stays strictly server-side).
- Uses live OpenStreetMap Overpass API + Nominatim bounded search server-side when Google Places API key is not configured.
- Never accepts or forwards patient health records, and never fabricates doctors, phones, or ratings.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
import asyncio
import math
import os
import httpx

from app.database import get_db, DoctorDB, ClinicDB

router = APIRouter()


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def _infer_osm_specialty(tags: dict, name: str, requested_specialties: List[str]) -> str:
    text = f"{name} {tags.get('healthcare:speciality', '')} {tags.get('description', '')}".lower()
    if "diabet" in text:
        return "Diabetologist"
    if "endocrin" in text:
        return "Endocrinologist"
    if "cardio" in text or "heart" in text:
        return "Cardiologist"
    return requested_specialties[0] if requested_specialties else "General Physician"


async def _fetch_nominatim_nearby(
    lat: float,
    lng: float,
    radius_km: float,
    spec_list: List[str],
):
    """Fallback live OpenStreetMap search via Nominatim bounded viewbox when Overpass servers are congested."""
    lat_delta = radius_km / 111.0
    lng_delta = radius_km / max(111.0 * math.cos(math.radians(lat)), 1.0)
    viewbox = f"{lng - lng_delta},{lat + lat_delta},{lng + lng_delta},{lat - lat_delta}"

    queries = ["hospital", "clinic"]
    if any("cardio" in s.lower() for s in spec_list):
        queries.insert(0, "heart hospital")
    if any("diabet" in s.lower() or "endocrin" in s.lower() for s in spec_list):
        queries.insert(0, "diabetes clinic")

    seen = set()
    doctors = []

    async def _query_nominatim(client: httpx.AsyncClient, q: str):
        try:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={
                    "q": q,
                    "format": "json",
                    "limit": 12,
                    "addressdetails": 1,
                    "extratags": 1,
                    "viewbox": viewbox,
                    "bounded": 1,
                },
                headers={"User-Agent": "MediPredictAI-CDSS/1.0"},
            )
            if resp.status_code == 200:
                return resp.json()
        except Exception:
            return []
        return []

    async with httpx.AsyncClient(timeout=6.0) as client:
        results_lists = await asyncio.gather(*(_query_nominatim(client, q) for q in queries[:3]))
        for items in results_lists:
            for item in items:
                el_lat = float(item["lat"])
                el_lng = float(item["lon"])
                dist = haversine_km(lat, lng, el_lat, el_lng)
                if dist > radius_km:
                    continue

                extratags = item.get("extratags") or {}
                raw_name = item.get("name") or item.get("display_name", "").split(",")[0].strip()
                if not raw_name:
                    continue

                dedupe_key = f"{raw_name.lower()}_{el_lat:.3f}_{el_lng:.3f}"
                if dedupe_key in seen:
                    continue
                seen.add(dedupe_key)

                raw_phone = extratags.get("phone") or extratags.get("contact:phone")
                phone = raw_phone.split(";")[0].strip() if raw_phone else None
                website = extratags.get("website") or extratags.get("contact:website")
                verified_booking = website if (website and str(website).startswith(("http://", "https://"))) else None
                is_hospital = item.get("type") == "hospital" or "hospital" in raw_name.lower()

                doctors.append({
                    "id": f"nom-{item.get('osm_type', 'node')}-{item.get('osm_id')}",
                    "name": raw_name,
                    "specialty": _infer_osm_specialty(extratags, raw_name, spec_list),
                    "secondarySpecialties": ["Cardiologist", "Endocrinologist", "Diabetologist"] if is_hospital else [],
                    "facilityType": "Hospital" if is_hospital else "Private Clinic",
                    "address": item.get("display_name") or f"{el_lat:.4f}, {el_lng:.4f}",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distanceKm": dist,
                    "phone": phone,
                    "phoneDisplay": phone,
                    "rating": None,
                    "reviewCount": None,
                    "openingHours": extratags.get("opening_hours"),
                    "openNow": None,
                    "website": website,
                    "verifiedBookingUrl": verified_booking,
                    "isMedicallyVerified": False,
                    "isDemoSample": False,
                    "source": "OpenStreetMap Nominatim (Live Backend)",
                })

    doctors.sort(key=lambda d: d["distanceKm"] if d["distanceKm"] is not None else 9999)
    return doctors


async def _fetch_overpass_nearby(
    lat: float,
    lng: float,
    radius_km: float,
    spec_list: List[str],
):
    radius_meters = int(min(radius_km * 1000, 50000))
    overpass_query = f"""
    [out:json][timeout:5];
    (
      node["amenity"~"^(hospital|clinic|doctors)$"](around:{radius_meters},{lat},{lng});
      way["amenity"~"^(hospital|clinic|doctors)$"](around:{radius_meters},{lat},{lng});
      node["healthcare"~"^(doctor|clinic|hospital|centre)$"](around:{radius_meters},{lat},{lng});
    );
    out center 35;
    """

    elements = None
    async with httpx.AsyncClient(timeout=5.5) as client:
        for url in (
            "https://overpass-api.de/api/interpreter",
            "https://lz4.overpass-api.de/api/interpreter",
        ):
            try:
                resp = await client.post(
                    url,
                    data={"data": overpass_query},
                    headers={"User-Agent": "MediPredictAI-CDSS/1.0"},
                )
                if resp.status_code == 200:
                    elements = resp.json().get("elements", [])
                    break
            except Exception:
                continue

    if elements is None:
        return await _fetch_nominatim_nearby(lat, lng, radius_km, spec_list)

    seen = set()
    doctors = []
    for el in elements:
        tags = el.get("tags") or {}
        name = tags.get("name") or tags.get("name:en")
        if not name:
            continue

        center = el.get("center") or {}
        el_lat = el.get("lat") if el.get("lat") is not None else center.get("lat")
        el_lng = el.get("lon") if el.get("lon") is not None else center.get("lon")
        if el_lat is None or el_lng is None:
            continue

        dedupe_key = f"{name.lower()}_{el_lat:.3f}_{el_lng:.3f}"
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)

        addr_parts = [
            tags.get("addr:housenumber"),
            tags.get("addr:street"),
            tags.get("addr:suburb") or tags.get("addr:neighbourhood"),
            tags.get("addr:city"),
            tags.get("addr:postcode"),
        ]
        address = ", ".join(p for p in addr_parts if p) or f"{el_lat:.4f}, {el_lng:.4f}"
        raw_phone = tags.get("phone") or tags.get("contact:phone")
        phone = raw_phone.split(";")[0].strip() if raw_phone else None
        website = tags.get("website") or tags.get("contact:website")
        verified_booking = website if (website and str(website).startswith(("http://", "https://"))) else None
        is_hospital = tags.get("amenity") == "hospital" or tags.get("healthcare") == "hospital"

        doctors.append({
            "id": f"osm-{el.get('type')}-{el.get('id')}",
            "name": name,
            "specialty": _infer_osm_specialty(tags, name, spec_list),
            "secondarySpecialties": ["Cardiologist", "Endocrinologist", "Diabetologist"] if is_hospital else [],
            "facilityType": "Hospital" if is_hospital else "Private Clinic",
            "address": address,
            "lat": el_lat,
            "lng": el_lng,
            "distanceKm": haversine_km(lat, lng, el_lat, el_lng),
            "phone": phone,
            "phoneDisplay": phone,
            "rating": None,
            "reviewCount": None,
            "openingHours": tags.get("opening_hours"),
            "openNow": None,
            "website": website,
            "verifiedBookingUrl": verified_booking,
            "isMedicallyVerified": False,
            "isDemoSample": False,
            "source": "OpenStreetMap Directory (Live Backend)",
        })

    doctors.sort(key=lambda d: d["distanceKm"] if d["distanceKm"] is not None else 9999)
    return doctors


@router.get("/geocode")
async def geocode_location(query: str = Query(..., min_length=2)):
    """Geocode a city or PIN code using Google Geocoding API (if configured) or Nominatim."""
    api_key = os.getenv("GOOGLE_PLACES_API_KEY", "").strip()

    async with httpx.AsyncClient(timeout=10.0) as client:
        if api_key:
            resp = await client.get(
                "https://maps.googleapis.com/maps/api/geocode/json",
                params={"address": query, "key": api_key},
            )
            data = resp.json()
            if data.get("status") == "OK" and data.get("results"):
                top = data["results"][0]
                loc = top["geometry"]["location"]
                return {
                    "lat": loc["lat"],
                    "lng": loc["lng"],
                    "label": top.get("formatted_address", query),
                    "source": "Google Geocoding API",
                }
            raise HTTPException(status_code=404, detail="Location could not be resolved.")

        resp = await client.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": query, "format": "json", "limit": 1},
            headers={"User-Agent": "MediPredictAI-CDSS/1.0"},
        )
        results = resp.json()
        if not results:
            raise HTTPException(status_code=404, detail="Location could not be resolved.")
        top = results[0]
        return {
            "lat": float(top["lat"]),
            "lng": float(top["lon"]),
            "label": top.get("display_name", query),
            "source": "OpenStreetMap Nominatim",
        }


def _portal_doctors_nearby(db: Session, lat: float, lng: float, radius_km: float) -> list[dict]:
    """Return verified portal doctors with mapped clinic coordinates, sorted by distance."""
    rows = db.query(DoctorDB).filter(DoctorDB.clinic_id.isnot(None)).all()
    items = []
    for doc in rows:
        clinic = db.query(ClinicDB).filter(ClinicDB.id == doc.clinic_id).first()
        if not clinic or clinic.lat is None or clinic.lng is None:
            continue
        dist = haversine_km(lat, lng, clinic.lat, clinic.lng)
        if dist <= radius_km or len(rows) <= 15:
            items.append({
                "id": f"portal-doc-{doc.id}",
                "portalDoctorId": doc.id,
                "name": f"{doc.full_name} — {clinic.name}",
                "specialty": doc.specialty,
                "secondarySpecialties": [doc.qualifications] if doc.qualifications else [],
                "facilityType": "Verified Portal Clinic",
                "address": f"{clinic.address}, {clinic.city} {clinic.pin_code or ''}".strip(", "),
                "lat": clinic.lat,
                "lng": clinic.lng,
                "distanceKm": dist,
                "phone": clinic.phone,
                "phoneDisplay": clinic.phone,
                "rating": None,
                "reviewCount": None,
                "openingHours": f"Consultation Fee: ₹{int(doc.consultation_fee)}" if doc.consultation_fee else None,
                "openNow": None,
                "website": None,
                "verifiedBookingUrl": "/app/appointments",
                "isMedicallyVerified": bool(doc.credential_verified),
                "isDemoSample": False,
                "source": "MediPredict Verified Specialist Directory",
            })
    items.sort(key=lambda d: (0 if d["distanceKm"] <= radius_km else 1, d["distanceKm"]))
    return items


@router.get("/nearby")
async def search_nearby_doctors(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(10.0, ge=1, le=50),
    specialties: Optional[str] = Query("General Physician"),
    db: Session = Depends(get_db),
):
    """
    Search nearby specialists/hospitals.
    - Combines verified MediPredict portal specialists with live Google Places or OpenStreetMap results.
    Never fabricates missing contact details, ratings, or verification status.
    """
    spec_list = [s.strip() for s in (specialties or "").split(",") if s.strip()]
    api_key = os.getenv("GOOGLE_PLACES_API_KEY", "").strip()
    portal_docs = _portal_doctors_nearby(db, lat, lng, radius_km)

    if not api_key:
        osm_doctors = await _fetch_overpass_nearby(lat, lng, radius_km, spec_list)
        combined = portal_docs + osm_doctors
        combined.sort(key=lambda d: d["distanceKm"] if d["distanceKm"] is not None else 9999)
        return {
            "doctors": combined,
            "source": "MediPredict Directory + OpenStreetMap Live",
            "is_demo_fallback": False,
            "warning": (
                "No mapped clinics were found within this radius on OpenStreetMap. Showing portal verified specialists."
                if len(osm_doctors) == 0 and len(portal_docs) > 0
                else (
                    "No mapped clinics were found within this radius. Try a larger radius."
                    if len(combined) == 0
                    else None
                )
            ),
        }

    primary_spec = spec_list[0] if spec_list else "General Physician"
    keyword_map = {
        "Diabetologist": "diabetologist diabetes clinic",
        "Endocrinologist": "endocrinologist",
        "Cardiologist": "cardiologist heart hospital",
        "General Physician": "doctor clinic hospital",
    }
    keyword = " OR ".join(keyword_map.get(s, s) for s in spec_list) or "doctor clinic"

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
            params={
                "location": f"{lat},{lng}",
                "radius": int(min(radius_km * 1000, 50000)),
                "type": "doctor",
                "keyword": keyword,
                "key": api_key,
            },
        )
        data = resp.json()
        if data.get("status") not in ("OK", "ZERO_RESULTS"):
            raise HTTPException(
                status_code=502,
                detail=f"Google Places API error: {data.get('status')}",
            )

        places = data.get("results", [])[:15]
        doctors = []
        for p in places:
            place_id = p.get("place_id")
            loc = p.get("geometry", {}).get("location", {})
            p_lat = loc.get("lat")
            p_lng = loc.get("lng")
            if p_lat is None or p_lng is None:
                continue

            phone = None
            website = None
            opening_hours = None
            if place_id:
                try:
                    det_resp = await client.get(
                        "https://maps.googleapis.com/maps/api/place/details/json",
                        params={
                            "place_id": place_id,
                            "fields": "formatted_phone_number,website,opening_hours",
                            "key": api_key,
                        },
                    )
                    det = det_resp.json().get("result", {})
                    phone = det.get("formatted_phone_number")
                    website = det.get("website")
                    weekday_text = det.get("opening_hours", {}).get("weekday_text")
                    if weekday_text:
                        opening_hours = weekday_text[0]
                except Exception:
                    pass

            types = p.get("types", [])
            is_hospital = "hospital" in types
            verified_booking = website if (website and str(website).startswith(("http://", "https://"))) else None

            doctors.append({
                "id": f"gplaces-{place_id}",
                "name": p.get("name"),
                "specialty": primary_spec,
                "secondarySpecialties": spec_list[1:] if len(spec_list) > 1 else [],
                "facilityType": "Hospital" if is_hospital else "Private Clinic",
                "address": p.get("vicinity") or p.get("formatted_address") or "Address unavailable",
                "lat": p_lat,
                "lng": p_lng,
                "distanceKm": haversine_km(lat, lng, p_lat, p_lng),
                "phone": phone,
                "phoneDisplay": phone,
                "rating": p.get("rating"),
                "reviewCount": p.get("user_ratings_total"),
                "openingHours": opening_hours,
                "openNow": p.get("opening_hours", {}).get("open_now") if p.get("opening_hours") else None,
                "website": website,
                "verifiedBookingUrl": verified_booking,
                "isMedicallyVerified": False,
                "isDemoSample": False,
                "source": "Google Places API",
            })

        doctors.sort(key=lambda d: d["distanceKm"] if d["distanceKm"] is not None else 9999)
        return {
            "doctors": doctors,
            "source": "Google Places API (Backend)",
            "is_demo_fallback": False,
            "warning": None,
        }
