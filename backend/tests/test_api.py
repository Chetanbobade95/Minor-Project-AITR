"""
Backend Integration & Unit Test Suite (pytest).
Uses an isolated temporary SQLite database so production/local medipredict.db is untouched.
"""

import os
import tempfile
import pytest
from fastapi.testclient import TestClient

# Configure isolated test DB and test credentials BEFORE importing app
_tmp_dir = tempfile.mkdtemp(prefix="medipredict_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp_dir, 'test.db')}"
os.environ["AUTH_SECRET_KEY"] = "test_secret_key_for_pytest_suite_only"
os.environ["SEED_ADMIN_USERNAME"] = "testadmin"
os.environ["SEED_ADMIN_PASSWORD"] = "TestAdmin#2026"
os.environ["SEED_DOCTOR_USERNAME"] = "testdoctor"
os.environ["SEED_DOCTOR_PASSWORD"] = "TestDoctor#2026"
os.environ["DEMO_MODE"] = "false"

from main import app  # noqa: E402
from app.services.ml_service import ml_service  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, username: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_models_loaded(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["models_loaded"]["diabetes"] is True
    assert body["models_loaded"]["cardiovascular"] is True
    assert body["shap_ready"]["diabetes"] is True
    assert body["shap_ready"]["cardiovascular"] is True
    assert body["mode"] == "ml_active"


def test_auth_required_and_rbac(client: TestClient):
    # Unauthenticated requests must be rejected
    assert client.get("/api/patients").status_code == 401
    assert client.get("/api/analytics").status_code == 401
    assert client.get("/api/alerts").status_code == 401

    # Invalid password rejected
    bad = client.post("/api/auth/login", json={"username": "testadmin", "password": "wrong"})
    assert bad.status_code == 401

    # Doctor login works & /me works
    doc_token = _login(client, "testdoctor", "TestDoctor#2026")
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {doc_token}"})
    assert me.status_code == 200
    assert me.json()["role"] == "Doctor"

    # Doctor cannot view audit logs or model-performance (Admin-only)
    assert client.get("/api/auth/audit-logs", headers={"Authorization": f"Bearer {doc_token}"}).status_code == 403
    assert client.get("/api/model-performance", headers={"Authorization": f"Bearer {doc_token}"}).status_code == 403
    assert client.get("/api/auth/admin/overview", headers={"Authorization": f"Bearer {doc_token}"}).status_code == 403


def test_patient_self_registration_and_ownership_isolation(client: TestClient):
    admin_token = _login(client, "testadmin", "TestAdmin#2026")
    doc_token = _login(client, "testdoctor", "TestDoctor#2026")
    admin_h = {"Authorization": f"Bearer {admin_token}"}
    doc_h = {"Authorization": f"Bearer {doc_token}"}

    # Patient self-registration ignores any injected role & always provisions Patient role
    reg_a = client.post(
        "/api/auth/register",
        json={
            "username": "patient_anita",
            "full_name": "Anita Deshmukh",
            "password": "AnitaPass#2026",
            "role": "Admin",
            "age": 48,
            "gender": "Female",
            "contact": "+91 9811111111",
            "preferred_language": "hi",
        },
    )
    assert reg_a.status_code == 201, reg_a.text
    a_body = reg_a.json()
    assert a_body["user"]["role"] == "Patient"
    assert client.post(
        "/api/auth/users",
        headers={"Authorization": f"Bearer {a_body['access_token']}"},
        json={"username": "rogue_doc", "full_name": "Rogue", "role": "Doctor", "password": "Password#123"},
    ).status_code == 403
    assert a_body["user"]["preferred_language"] == "hi"
    a_pid = a_body["user"]["patient_id"]
    a_h = {"Authorization": f"Bearer {a_body['access_token']}"}

    # Doctor creates Patient B
    reg_b = client.post(
        "/api/patients",
        headers=doc_h,
        json={"id": "PT999", "name": "Other Patient", "age": 60, "gender": "Male", "height": 170, "weight": 80},
    )
    assert reg_b.status_code == 201

    # Patient A can access own profile, update it, run prediction with "I don't know" secondary fields, and download own report PDF
    me_profile = client.get("/api/patients/me", headers=a_h)
    assert me_profile.status_code == 200
    assert me_profile.json()["id"] == a_pid

    upd_me = client.put(
        "/api/patients/me",
        headers=a_h,
        json={"name": "Anita Deshmukh", "age": 49, "gender": "Female", "height_cm": 160, "weight_kg": 68, "preferred_language": "en"},
    )
    assert upd_me.status_code == 200
    assert upd_me.json()["bmi"] == 26.6

    # Patient A prediction with "I don't know" (None) for secondary fields
    pred_a = client.post(
        "/api/predict/diabetes",
        headers=a_h,
        json={"glucose": 135, "bmi": 26.6, "age": 49},
    )
    assert pred_a.status_code == 200, pred_a.text
    assert "Insulin" in pred_a.json()["imputed_fields"]

    # Patient A list_patients returns ONLY self (1 item)
    list_a = client.get("/api/patients", headers=a_h).json()
    assert list_a["total"] == 1
    assert list_a["items"][0]["id"] == a_pid

    # Patient A CANNOT access Patient B, Doctor analytics, SHAP, exports, or Admin overview
    assert client.get("/api/patients/PT999", headers=a_h).status_code == 403
    assert client.get("/api/reports/PT999", headers=a_h).status_code == 403
    assert client.get("/api/predict/history?patient_id=PT999", headers=a_h).status_code == 403
    assert client.get("/api/analytics", headers=a_h).status_code == 403
    assert client.get(f"/api/predict/explain/{a_pid}", headers=a_h).status_code == 403
    assert client.get("/api/exports/patients.csv", headers=a_h).status_code == 403
    assert client.get("/api/model-performance", headers=a_h).status_code == 403
    assert client.get("/api/auth/admin/overview", headers=a_h).status_code == 403

    # Admin overview works for Admin
    ov = client.get("/api/auth/admin/overview", headers=admin_h)
    assert ov.status_code == 200
    assert ov.json()["counts"]["users_by_role"]["Patient"] >= 1


def test_patient_crud_validation_and_duplicate_detection(client: TestClient):
    admin_token = _login(client, "testadmin", "TestAdmin#2026")
    doc_token = _login(client, "testdoctor", "TestDoctor#2026")
    admin_h = {"Authorization": f"Bearer {admin_token}"}
    doc_h = {"Authorization": f"Bearer {doc_token}"}

    # Invalid unit / physiological check (height in meters + diastolic >= systolic)
    invalid_res = client.post(
        "/api/patients",
        headers=doc_h,
        json={"name": "Unit Test", "age": 45, "gender": "Male", "height": 1.75, "weight": 75, "bpSystolic": 110, "bpDiastolic": 120},
    )
    assert invalid_res.status_code == 422

    # Register valid patient
    create_res = client.post(
        "/api/patients",
        headers=doc_h,
        json={
            "id": "PT100",
            "name": "Aarav Verma",
            "age": 55,
            "gender": "Male",
            "height": 174,
            "weight": 84,
            "bpSystolic": 162,
            "bpDiastolic": 96,
            "smokingStatus": "Former",
            "familyDiabetes": "Yes",
        },
    )
    assert create_res.status_code == 201, create_res.text
    created = create_res.json()
    assert created["id"] == "PT100"
    assert created["bmi"] == 27.7
    assert created["data_completeness"] > 70

    # Duplicate patient detection (same name + age, different ID)
    dup_res = client.post(
        "/api/patients",
        headers=doc_h,
        json={"id": "PT101", "name": "Aarav Verma", "age": 55, "gender": "Male", "height": 174, "weight": 84},
    )
    assert dup_res.status_code == 409

    # Edit patient
    upd_res = client.put(
        "/api/patients/PT100",
        headers=doc_h,
        json={"name": "Aarav Verma", "age": 56, "gender": "Male", "height": 174, "weight": 80, "bpSystolic": 140, "bpDiastolic": 88},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["age"] == 56
    assert upd_res.json()["bmi"] == 26.4

    # Search pagination
    list_res = client.get("/api/patients?search=Aarav", headers=doc_h)
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    # Doctor cannot delete patient; Admin can delete
    assert client.delete("/api/patients/PT100", headers=doc_h).status_code == 403
    del_res = client.delete("/api/patients/PT100", headers=admin_h)
    assert del_res.status_code == 200
    assert client.get("/api/patients/PT100", headers=doc_h).status_code == 404


def test_predictions_shap_alerts_reports_pdf_and_exports(client: TestClient):
    doc_token = _login(client, "testdoctor", "TestDoctor#2026")
    h = {"Authorization": f"Bearer {doc_token}"}

    # Capture baseline counts before PT200
    pre_an = client.get("/api/analytics", headers=h).json()
    pre_patients = pre_an["totalPatients"]
    pre_preds = pre_an["totalPredictions"]

    # Register patient PT200
    r = client.post(
        "/api/patients",
        headers=h,
        json={"id": "PT200", "name": "Kavita Rao", "age": 59, "gender": "Female", "height": 158, "weight": 82, "bpSystolic": 166, "bpDiastolic": 100},
    )
    assert r.status_code == 201

    # Predict Diabetes
    d_res = client.post(
        "/api/predict/diabetes",
        headers=h,
        json={
            "patient_id": "PT200",
            "pregnancies": 3,
            "glucose": 192,
            "blood_pressure": 88,
            "skin_thickness": 32,
            "insulin": 160,
            "bmi": 32.8,
            "diabetes_pedigree_function": 0.72,
            "age": 59,
        },
    )
    assert d_res.status_code == 200, d_res.text
    d_body = d_res.json()
    assert d_body["is_ml_model"] is True
    assert d_body["shap_available"] is True
    assert len(d_body["factors"]) == 8
    assert all(f["shap_value"] is not None for f in d_body["factors"])

    # Predict Cardiovascular
    c_res = client.post(
        "/api/predict/cardiovascular",
        headers=h,
        json={
            "patient_id": "PT200",
            "age": 59,
            "gender": "Female",
            "height_cm": 158,
            "weight_kg": 82,
            "systolic_bp": 166,
            "diastolic_bp": 100,
            "cholesterol": 3,
            "glucose": 2,
            "smoking": False,
            "alcohol": False,
            "active": False,
        },
    )
    assert c_res.status_code == 200, c_res.text
    c_body = c_res.json()
    assert c_body["is_ml_model"] is True
    assert c_body["shap_available"] is True
    assert len(c_body["factors"]) == 13

    # Explainability endpoint
    exp = client.get("/api/predict/explain/PT200", headers=h)
    assert exp.status_code == 200
    assert exp.json()["diabetes"]["available"] is True
    assert exp.json()["cardiovascular"]["available"] is True

    # Alerts & duplicate prevention on re-predict
    alerts_before = client.get("/api/alerts?patient_id=PT200", headers=h).json()
    assert len(alerts_before) >= 1
    client.post(
        "/api/predict/diabetes",
        headers=h,
        json={"patient_id": "PT200", "pregnancies": 3, "glucose": 195, "blood_pressure": 88, "skin_thickness": 32, "insulin": 160, "bmi": 32.8, "diabetes_pedigree_function": 0.72, "age": 59},
    )
    alerts_after = client.get("/api/alerts?patient_id=PT200", headers=h).json()
    assert len(alerts_after) == len(alerts_before)  # Deduplicated!

    # Mark alert read
    aid = alerts_after[0]["id"]
    read_res = client.patch(f"/api/alerts/{aid}/read", headers=h)
    assert read_res.status_code == 200
    assert read_res.json()["read"] is True

    # Follow-up reminder
    fu_res = client.post(
        "/api/alerts/follow-ups",
        headers=h,
        json={"patient_id": "PT200", "title": "HbA1c Lab Review", "due_date": "2026-12-20", "priority": "Urgent"},
    )
    assert fu_res.status_code == 201

    # Analytics reflects real DB counts (no fake 2847!)
    an_res = client.get("/api/analytics", headers=h)
    assert an_res.status_code == 200
    assert an_res.json()["totalPatients"] == pre_patients + 1
    assert an_res.json()["totalPredictions"] == pre_preds + 3

    # Model performance returns genuine held-out metrics (Admin-only)
    admin_token = _login(client, "testadmin", "TestAdmin#2026")
    mp_res = client.get("/api/model-performance", headers={"Authorization": f"Bearer {admin_token}"})
    assert mp_res.status_code == 200
    assert mp_res.json()["diabetes"]["available"] is True
    assert mp_res.json()["cardiovascular"]["available"] is True
    assert mp_res.json()["diabetes"]["roc_auc"] > 0.75

    # Report JSON + PDF download
    rpt = client.get("/api/reports/PT200", headers=h)
    assert rpt.status_code == 200
    assert rpt.json()["patient"]["name"] == "Kavita Rao"
    pdf_res = client.get("/api/reports/PT200/pdf", headers=h)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content[:4] == b"%PDF"

    # CSV exports
    csv_p = client.get("/api/exports/patients.csv", headers=h)
    assert csv_p.status_code == 200
    assert "Kavita Rao" in csv_p.text


def test_missing_model_handling(client: TestClient):
    doc_token = _login(client, "testdoctor", "TestDoctor#2026")
    h = {"Authorization": f"Bearer {doc_token}"}

    saved_pipe = ml_service.diabetes_pipeline
    try:
        ml_service.diabetes_pipeline = None
        res = client.post(
            "/api/predict/diabetes",
            headers=h,
            json={"pregnancies": 0, "glucose": 120, "blood_pressure": 70, "skin_thickness": 20, "insulin": 80, "bmi": 25.0, "diabetes_pedigree_function": 0.4, "age": 40},
        )
        assert res.status_code == 503
        assert "not available" in res.json()["detail"].lower()
    finally:
        ml_service.diabetes_pipeline = saved_pipe


def test_adhoc_predictions_allowed_without_patient_id(client: TestClient):
    doc_token = _login(client, "testdoctor", "TestDoctor#2026")
    h = {"Authorization": f"Bearer {doc_token}"}

    d_res = client.post(
        "/api/predict/diabetes",
        headers=h,
        json={
            "patient_id": None,
            "pregnancies": 1,
            "glucose": 118,
            "blood_pressure": 74,
            "skin_thickness": 24,
            "insulin": 90,
            "bmi": 26.2,
            "diabetes_pedigree_function": 0.42,
            "age": 38,
        },
    )
    assert d_res.status_code == 200, d_res.text
    assert d_res.json()["patient_id"] is None
    assert d_res.json()["prediction_id"] is not None

    c_res = client.post(
        "/api/predict/cardiovascular",
        headers=h,
        json={
            "patient_id": None,
            "age": 48,
            "gender": "Male",
            "height_cm": 172,
            "weight_kg": 76,
            "systolic_bp": 128,
            "diastolic_bp": 82,
            "cholesterol": 1,
            "glucose": 1,
            "smoking": False,
            "alcohol": False,
            "active": True,
        },
    )
    assert c_res.status_code == 200, c_res.text
    assert c_res.json()["patient_id"] is None
    assert c_res.json()["prediction_id"] is not None


def test_health_tracker_measurements_reminders_and_ownership(client: TestClient):
    # Register two separate self-service patients to verify strict tracker & reminder isolation
    r1 = client.post(
        "/api/auth/register",
        json={
            "username": "tracker_p1",
            "full_name": "Neha Joshi",
            "password": "Patient@Pass1",
            "age": 34,
            "gender": "Female",
            "preferred_language": "en",
        },
    )
    assert r1.status_code == 201, r1.text
    p1_token = r1.json()["access_token"]
    p1_id = r1.json()["user"]["patient_id"]
    h1 = {"Authorization": f"Bearer {p1_token}"}

    r2 = client.post(
        "/api/auth/register",
        json={
            "username": "tracker_p2",
            "full_name": "Karan Mehta",
            "password": "Patient@Pass2",
            "age": 41,
            "gender": "Male",
            "preferred_language": "hi",
        },
    )
    assert r2.status_code == 201, r2.text
    p2_token = r2.json()["access_token"]
    h2 = {"Authorization": f"Bearer {p2_token}"}

    # Validation checks: sugar without context, incomplete BP, systolic <= diastolic, empty
    bad_sugar = client.post(
        "/api/health-tracker/measurements",
        headers=h1,
        json={"blood_sugar": 108},
    )
    assert bad_sugar.status_code == 422

    bad_bp = client.post(
        "/api/health-tracker/measurements",
        headers=h1,
        json={"systolic_bp": 80, "diastolic_bp": 110},
    )
    assert bad_bp.status_code == 422

    # Valid fasting sugar + BP + weight/height creates record with computed BMI
    created = client.post(
        "/api/health-tracker/measurements",
        headers=h1,
        json={
            "blood_sugar": 98.0,
            "sugar_context": "fasting",
            "systolic_bp": 122,
            "diastolic_bp": 78,
            "weight_kg": 62.0,
            "height_cm": 160.0,
            "notes": "Morning baseline",
        },
    )
    assert created.status_code == 201, created.text
    mid = created.json()["id"]
    assert created.json()["patient_id"] == p1_id
    assert created.json()["bmi"] == 24.2
    assert created.json()["sugar_context"] == "fasting"

    # Patient 2 cannot read or edit Patient 1's measurement
    assert client.get(f"/api/health-tracker/measurements?patient_id={p1_id}", headers=h2).status_code == 403
    assert client.put(
        f"/api/health-tracker/measurements/{mid}",
        headers=h2,
        json={"weight_kg": 70.0},
    ).status_code == 403

    # Update Patient 1's measurement
    upd = client.put(
        f"/api/health-tracker/measurements/{mid}",
        headers=h1,
        json={
            "blood_sugar": 134.0,
            "sugar_context": "post_meal",
            "systolic_bp": 124,
            "diastolic_bp": 80,
            "weight_kg": 61.5,
            "height_cm": 160.0,
        },
    )
    assert upd.status_code == 200
    assert upd.json()["sugar_context"] == "post_meal"

    # Report payload includes recent_measurements
    rpt = client.get(f"/api/reports/{p1_id}", headers=h1)
    assert rpt.status_code == 200
    assert len(rpt.json().get("recent_measurements", [])) >= 1

    # Reminders CRUD & ownership isolation
    rem = client.post(
        "/api/health-tracker/reminders",
        headers=h1,
        json={
            "title": "Check fasting glucose",
            "reminder_type": "blood_sugar",
            "due_date": "2026-12-15",
            "due_time": "07:30",
            "frequency": "weekly",
        },
    )
    assert rem.status_code == 201, rem.text
    rid = rem.json()["id"]
    assert client.delete(f"/api/health-tracker/reminders/{rid}", headers=h2).status_code == 403

    comp = client.put(f"/api/health-tracker/reminders/{rid}", headers=h1, json={"is_completed": True})
    assert comp.status_code == 200
    assert comp.json()["is_completed"] is True

    assert client.delete(f"/api/health-tracker/reminders/{rid}", headers=h1).status_code == 200
    assert client.delete(f"/api/health-tracker/measurements/{mid}", headers=h1).status_code == 200
