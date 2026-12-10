import json
from decimal import Decimal as D

import numpy as np

from app.services import explain as ex
from app.services.ml import FEATURES, month_features

EVIDENCE = [{"finding_id": "f1", "title": "Outstanding balance mismatch", "expected": "6600.00",
             "observed": "7000.00", "difference": "400.00", "currency": "PKR"}]


def _out(**item):
    base = {"finding_id": "f1", "explanation": "The balance is 7000.00 but 6600.00 was "
            "expected.", "evidence_summary": "Difference 400.00 PKR.",
            "recommended_checks": ["Check the payment ledger."]}
    base.update(item)
    return json.dumps({"explanations": [base]})


def test_valid_explanation_accepted():
    ok, problems = ex.validate(_out(), EVIDENCE)
    assert len(ok) == 1 and not problems


def test_rejects_unknown_finding_invented_amount_and_verdicts():
    assert ex.validate(_out(finding_id="zzz"), EVIDENCE)[0] == []
    assert ex.validate(_out(explanation="Expected 12345.67 instead."), EVIDENCE)[0] == []
    assert ex.validate(_out(explanation="This looks like fraud."), EVIDENCE)[0] == []
    assert ex.validate(_out(explanation="This is non-compliant with section 23."),
                       EVIDENCE)[0] == []
    assert ex.validate("not json", EVIDENCE)[0] == []


def test_fenced_json_is_accepted():
    assert ex.validate("```json\n" + _out() + "\n```", EVIDENCE)[0]


class _Fail(ex.Provider):
    name, model = "fail", "m"

    def __init__(self, retryable):
        self.retryable, self.calls = retryable, 0

    def generate(self, s, u):
        self.calls += 1
        raise ex.ProviderError("boom", self.retryable)


class _Ok(ex.Provider):
    name, model = "ok", "m"

    def generate(self, s, u):
        return _out(), {"input_tokens": 1, "output_tokens": 1}


def test_fallback_and_bounded_retries(monkeypatch):
    monkeypatch.setattr(ex.time, "sleep", lambda s: None)
    transient, fatal = _Fail(True), _Fail(False)
    monkeypatch.setattr(ex, "providers", lambda: [fatal, transient, _Ok()])
    res = ex.explain(EVIDENCE)
    assert res["status"] == "generated" and res["provider"] == "ok"
    assert fatal.calls == 1 and transient.calls == 2  # no retry on 4xx, one on transient


def test_all_providers_fail_returns_unavailable(monkeypatch):
    monkeypatch.setattr(ex.time, "sleep", lambda s: None)
    monkeypatch.setattr(ex, "providers", lambda: [_Fail(True)])
    res = ex.explain(EVIDENCE)
    assert res["status"] == "unavailable" and res["items"] == {}


def test_month_features_schema_and_missing_values():
    inv = [{"total": D("100"), "subtotal": D("100"), "tax": D("0"), "outstanding": D("100"),
            "customer": "A"},
           {"total": D("300"), "subtotal": D("250"), "tax": D("50"), "outstanding": None,
            "customer": "B"}]
    f = month_features(inv, [{"total": D("40")}])
    assert list(f) == FEATURES
    assert f["credit_ratio"] == 0.1 and f["top_customer_share"] == 0.75
    assert f["tax_ratio"] == 50 / 350 and f["zero_rated_share"] == 0.5


def test_synthetic_generator_is_reproducible():
    from scripts.train_anomaly_model import generate

    a = generate(np.random.default_rng(42), n_businesses=5, months=3)
    b = generate(np.random.default_rng(42), n_businesses=5, months=3)
    assert np.array_equal(a[0], b[0]) and np.array_equal(a[1], b[1])
    assert a[0].shape[1] == len(FEATURES)


def test_urdu_summary_validation():
    from app.services.explain import _validate_summary
    facts = {"headline": "Input tax 12540.00 for DEMO-03"}
    raw = '{"summary":"ان پٹ ٹیکس ۱۲۵۴۰.۰۰ ہے","key_points":[]}'
    ok, problem = _validate_summary(raw, facts, "ur")
    assert ok is not None and problem is None  # Urdu digits are compared as Western digits
    _, problem = _validate_summary('{"summary":"ان پٹ ٹیکس ۹۹۹۹ ہے","key_points":[]}', facts, "ur")
    assert problem.startswith("introduced numbers")
    _, problem = _validate_summary('{"summary":"یہ فراڈ ہے","key_points":[]}', facts, "ur")
    assert problem == "unsupported verdict language"
    _, problem = _validate_summary('{"summary":"کریডিٹ نوٹ","key_points":[]}', facts, "ur")
    assert problem == "text contains letters from another script"  # stray Bengali letter
    _, problem = _validate_summary('{"summary":"کری crédito نوٹس","key_points":[]}', facts, "ur")
    assert problem == "text contains letters from another script"  # leaked Spanish word
    ids = '{"summary":"INV-0019 اور DEMO-03 کی شیٹ","key_points":[]}'
    ok, _ = _validate_summary(ids, {"issue": "INV-0019", "business": "DEMO-03"}, "ur")
    assert ok is not None  # plain Latin identifiers are fine
