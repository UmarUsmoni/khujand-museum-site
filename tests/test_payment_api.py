"""
Opaque-Box E2E Tests for Vercel Serverless Payment API & Sandbox Architecture
Khujand Fortress Museum (Исторический музей Согдийской области)

Endpoints Tested:
- /api/checkout.js
- /api/verify-payment.js
- /api/webhook.js
- /api/send-ticket.js
"""

import os
import sys
import re
import json
import time
import hmac
import hashlib
import secrets
import unittest
import subprocess
from datetime import date, timedelta
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def next_open_day(days=10):
    """A date inside the 90-day booking window that is not the closed last Monday of a month."""
    day = date.today() + timedelta(days=days)
    while day.weekday() == 0 and (day + timedelta(days=7)).month != day.month:
        day += timedelta(days=1)
    return day.isoformat()


BOOKING_DATE = next_open_day()
get_valid_future_date = next_open_day

# The values that stood in the code as a fallback until December 2026. They stay readable in the history of the public
# repository, so nobody may trust them any more. They are put together here, so that no file contains them as a whole.
LEAKED = {
    "TICKET_SIGNING_SECRET": "-".join(("khujand", "fortress", "museum", "secret", "salt", "2026")),
    "WEBHOOK_SECRET": "_".join(("whsec", "khujand", "museum", "mock", "webhook", "key", "9981")),
}
# Keys of this test run only. In env_vars None takes a variable away.
TEST_KEYS = {name: secrets.token_hex(32) for name in LEAKED}

# Shared JavaScript runner to invoke Vercel serverless functions in Node.js
NODE_RUNNER_SCRIPT = r"""
const path = require('node:path');
const fs = require('node:fs');

async function main() {
  const filePath = path.resolve(process.argv[1]);
  if (!fs.existsSync(filePath)) {
    console.log(JSON.stringify({ status: 503, headers: {}, body: { error: 'File not found' } }));
    return;
  }
  const input = JSON.parse(process.argv[2]);

  let mod;
  try {
    mod = await import('file://' + filePath.replace(/\\/g, '/'));
  } catch (err) {
    console.error('Import failed:', err);
    process.exit(1);
  }
  const handler = mod.default || mod.handler || mod;

  let statusCode = 200;
  let responseHeaders = {};
  let responseBody = null;

  const req = {
    method: input.method || 'GET',
    url: input.url || '/',
    headers: input.headers || {},
    query: input.query || {},
    body: input.body !== undefined ? input.body : null
  };

  const res = {
    statusCode: 200,
    status(code) {
      statusCode = code;
      this.statusCode = code;
      return this;
    },
    setHeader(name, val) {
      responseHeaders[String(name).toLowerCase()] = val;
      return this;
    },
    getHeader(name) {
      return responseHeaders[String(name).toLowerCase()];
    },
    json(data) {
      responseHeaders['content-type'] = 'application/json';
      responseBody = data;
      return this;
    },
    send(data) {
      responseBody = data;
      return this;
    },
    end(data) {
      if (data !== undefined && responseBody === null) {
        responseBody = data;
      }
      return this;
    }
  };

  try {
    await handler(req, res);
    if (typeof responseBody === 'string') {
      try {
        responseBody = JSON.parse(responseBody);
      } catch (_) {}
    }
    console.log(JSON.stringify({ status: statusCode, headers: responseHeaders, body: responseBody }));
  } catch (err) {
    console.error('Handler execution error:', err);
    process.exit(2);
  }
}

main();
"""

def invoke_api(endpoint_filename: str, method: str = "POST", body=None, query=None, headers=None, env_vars=None):
    """Invoke a Node.js serverless endpoint and return (status, headers, body)."""
    endpoint_path = str(PROJECT_ROOT / "api" / endpoint_filename)
    payload = {
        "method": method,
        "url": f"/api/{endpoint_filename}",
        "headers": headers or {},
        "query": query or {},
        "body": body
    }

    env = {**os.environ, **TEST_KEYS, **(env_vars or {})}
    env = {name: value for name, value in env.items() if value is not None}

    proc = subprocess.run(
        ["node", "-e", NODE_RUNNER_SCRIPT, endpoint_path, json.dumps(payload, ensure_ascii=False)],
        capture_output=True,
        text=True,
        env=env,
        timeout=15
    )

    if proc.returncode != 0:
        raise RuntimeError(f"Node execution failed with code {proc.returncode}:\n{proc.stderr}")

    out_text = proc.stdout.strip()
    # Find last JSON line from output
    last_line = out_text.splitlines()[-1] if out_text.splitlines() else "{}"
    result = json.loads(last_line)
    return result["status"], result.get("headers", {}), result.get("body", {})


class TestCheckoutPricingAndCalculation(unittest.TestCase):
    """Test authoritative server-side pricing in /api/checkout.js."""

    def setUp(self):
        self.default_order = {
            "date": BOOKING_DATE,
            "slot": "11:00 - 13:00",
            "tickets": {"adult": 1, "student": 0, "child": 0},
            "addons": {"audio": False, "photo": False},
            "buyer": {"name": "Усмон Каримов", "email": "usmon@example.tj", "phone": "+992921234567"},
            "paymentMethod": "korti-milli",
            "currency": "TJS"
        }

    def test_adult_pricing_only(self):
        """Adult tickets are 5 TJS each: 3 adults = 15 TJS."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 3, "student": 0, "child": 0}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 15)
        self.assertEqual(body.get("currency"), "TJS")
        self.assertTrue(body.get("success"))

    def test_student_and_child_pricing(self):
        """Student is 3 TJS, Child is 2 TJS: 2 students + 3 children = 6 + 6 = 12 TJS."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 0, "student": 2, "child": 3}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 12)

    def test_mixed_tickets_all_categories(self):
        """1 adult (5) + 2 students (6) + 1 child (2) = 13 TJS."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 1, "student": 2, "child": 1}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 13)

    def test_audio_guide_addon_pricing(self):
        """Audio guide is +5 TJS: 1 adult (5) + audio (5) = 10 TJS."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 1, "student": 0, "child": 0}
        order["addons"] = {"audio": True, "photo": False}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 10)

    def test_photo_permit_addon_pricing(self):
        """Photo permit is +10 TJS: 1 adult (5) + photo (10) = 15 TJS."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 1, "student": 0, "child": 0}
        order["addons"] = {"audio": False, "photo": True}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 15)

    def test_all_addons_combined(self):
        """2 adults (10) + audio (5) + photo (10) = 25 TJS."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 2, "student": 0, "child": 0}
        order["addons"] = {"audio": True, "photo": True}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 25)
        self.assertEqual(body.get("amountDirams"), 2500)

    def test_server_side_price_tamper_defense(self):
        """Client-submitted price total is ignored; authoritative calculation prevails."""
        order = dict(self.default_order)
        order["tickets"] = {"adult": 2, "student": 1, "child": 0}  # 2*5 + 3 = 13 TJS
        order["amount"] = 0  # Tampered total
        order["total"] = -100  # Tampered total
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertEqual(body.get("amount"), 13, "Server must enforce authoritative pricing against client tampering")


class TestCheckoutValidationAndNegativeCases(unittest.TestCase):
    """Test boundary validation, negative values, and security defense in /api/checkout.js."""

    def setUp(self):
        self.base_order = {
            "date": BOOKING_DATE,
            "slot": "11:00 - 13:00",
            "tickets": {"adult": 1, "student": 0, "child": 0},
            "buyer": {"name": "Фарогат Исмоилова", "email": "farogat@example.tj", "phone": "+992925556677"},
            "paymentMethod": "alif-pay"
        }

    def test_zero_tickets_rejected(self):
        """Zero tickets selected must return HTTP 400 Bad Request."""
        order = dict(self.base_order)
        order["tickets"] = {"adult": 0, "student": 0, "child": 0}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertFalse(body.get("success"))
        self.assertEqual(body.get("error", {}).get("code"), "ZERO_TICKETS")

    def test_negative_adult_quantity_rejected(self):
        """Negative adult ticket count must return HTTP 400."""
        order = dict(self.base_order)
        order["tickets"] = {"adult": -2, "student": 1, "child": 0}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "INVALID_QUANTITY")

    def test_negative_student_quantity_rejected(self):
        """Negative student ticket count must return HTTP 400."""
        order = dict(self.base_order)
        order["tickets"] = {"adult": 1, "student": -1, "child": 0}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "INVALID_QUANTITY")

    def test_negative_child_quantity_rejected(self):
        """Negative child ticket count must return HTTP 400."""
        order = dict(self.base_order)
        order["tickets"] = {"adult": 1, "student": 0, "child": -3}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "INVALID_QUANTITY")

    def test_exceeds_max_tickets_rejected(self):
        """Orders exceeding 50 tickets must return HTTP 400 EXCEEDS_MAX_TICKETS."""
        order = dict(self.base_order)
        order["tickets"] = {"adult": 51, "student": 0, "child": 0}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "EXCEEDS_MAX_TICKETS")

    def test_missing_buyer_name_rejected(self):
        """Missing buyer name must return HTTP 400."""
        order = dict(self.base_order)
        order["buyer"] = {"name": "", "email": "valid@example.com", "phone": "+992921234567"}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "MISSING_BUYER_INFO")

    def test_missing_buyer_email_rejected(self):
        """Missing buyer email must return HTTP 400."""
        order = dict(self.base_order)
        order["buyer"] = {"name": "Усмон", "email": "", "phone": "+992921234567"}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "MISSING_BUYER_INFO")

    def test_invalid_email_format_rejected(self):
        """Malformed email format must return HTTP 400 INVALID_EMAIL."""
        order = dict(self.base_order)
        order["buyer"] = {"name": "Усмон", "email": "not-an-email", "phone": "+992921234567"}
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "INVALID_EMAIL")

    def test_past_visit_date_rejected(self):
        """Visit date in the past must return HTTP 422 PAST_DATE."""
        order = dict(self.base_order)
        order["date"] = "2020-01-01"
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 422)
        self.assertEqual(body.get("error", {}).get("code"), "PAST_DATE")

    def test_disallowed_http_method_rejected(self):
        """GET request to /api/checkout.js must return HTTP 405 Method Not Allowed."""
        status, headers, body = invoke_api("checkout.js", method="GET")
        self.assertEqual(status, 405)
        self.assertEqual(body.get("error", {}).get("code"), "METHOD_NOT_ALLOWED")
        self.assertIn("post", headers.get("allow", "").lower())


class TestSandboxCardProcessingAndGatewayEmulation(unittest.TestCase):
    """Test sandbox card emulation, decline triggers, and zero-key fallback."""

    def setUp(self):
        self.base_order = {
            "date": BOOKING_DATE,
            "slot": "11:00 - 13:00",
            "tickets": {"adult": 1, "student": 0, "child": 0},
            "buyer": {"name": "Комрон Солиев", "email": "komron@example.tj", "phone": "+992927778899"},
            "paymentMethod": "stripe"
        }

    def test_visa_sandbox_success(self):
        """Card 4242 4242 4242 4242 succeeds with status PAID and booking code KS-2026- in explicit sandbox mode."""
        order = dict(self.base_order)
        order["cardNumber"] = "4242 4242 4242 4242"
        status, _, body = invoke_api("checkout.js", method="POST", body=order, env_vars={"FORCE_SANDBOX": "true"})
        self.assertEqual(status, 200)
        self.assertEqual(body.get("status"), "PAID")
        self.assertTrue(body.get("bookingCode", "").startswith("KS-2026-"))
        self.assertTrue(body.get("isSandbox"))

    def test_korti_milli_sandbox_success(self):
        """National card Korti Milli starting with 9771 succeeds with status PAID in explicit sandbox mode."""
        order = dict(self.base_order)
        order["paymentMethod"] = "korti-milli"
        order["cardNumber"] = "9771 0000 0000 1234"
        status, _, body = invoke_api("checkout.js", method="POST", body=order, env_vars={"FORCE_SANDBOX": "true"})
        self.assertEqual(status, 200)
        self.assertEqual(body.get("status"), "PAID")
        self.assertTrue(body.get("bookingCode", "").startswith("KS-2026-"))

    def test_mastercard_sandbox_success(self):
        """MasterCard test card 5555 5555 5555 4444 succeeds with status PAID in explicit sandbox mode."""
        order = dict(self.base_order)
        order["paymentMethod"] = "mastercard"
        order["cardNumber"] = "5555 5555 5555 4444"
        status, _, body = invoke_api("checkout.js", method="POST", body=order, env_vars={"FORCE_SANDBOX": "true"})
        self.assertEqual(status, 200)
        self.assertEqual(body.get("status"), "PAID")

    def test_sandbox_decline_card_insufficient_funds(self):
        """Card ending with 0002 returns HTTP 402 card_declined / insufficient_funds."""
        order = dict(self.base_order)
        order["cardNumber"] = "4000 0000 0000 0002"
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 402)
        self.assertEqual(body.get("status"), "DECLINED")
        self.assertEqual(body.get("error", {}).get("code"), "card_declined")
        self.assertEqual(body.get("error", {}).get("decline_code"), "insufficient_funds")

    def test_sandbox_decline_card_expired(self):
        """Card ending with 0005 returns HTTP 402 expired_card."""
        order = dict(self.base_order)
        order["cardNumber"] = "4000 0000 0000 0005"
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 402)
        self.assertEqual(body.get("status"), "DECLINED")
        self.assertEqual(body.get("error", {}).get("code"), "expired_card")

    def test_invalid_luhn_card_rejected(self):
        """Arbitrary card failing Luhn algorithm must return HTTP 400 INVALID_CARD_NUMBER."""
        order = dict(self.base_order)
        order["cardNumber"] = "4111 1111 1111 1112"  # Invalid Luhn checksum
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "INVALID_CARD_NUMBER")

    def test_alif_qr_payload_generation(self):
        """Alif Pay payment method generates dynamic alifpay:// QR payload."""
        order = dict(self.base_order)
        order["paymentMethod"] = "alif-pay"
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("qrPayload", "").startswith("alifpay://pay"))

    def test_dc_qr_payload_generation(self):
        """Dushanbe City payment method generates dynamic dc:// QR payload."""
        order = dict(self.base_order)
        order["paymentMethod"] = "dushanbe-city"
        status, _, body = invoke_api("checkout.js", method="POST", body=order)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("qrPayload", "").startswith("dc://pay"))

    def test_zero_key_sandbox_fallback_safety(self):
        """Under unpopulated or sandbox .env, system operates in safe mode without leaking secret keys."""
        order = dict(self.base_order)
        order["paymentMethod"] = "stripe"
        status, _, body = invoke_api("checkout.js", method="POST", body=order, env_vars={"FORCE_SANDBOX": "true"})
        self.assertEqual(status, 200)
        self.assertTrue(body.get("isSandbox"))
        # Security invariant: Secret keys never leak to client
        raw_body_str = json.dumps(body)
        self.assertNotIn("sk_live", raw_body_str)
        self.assertNotIn("STRIPE_SECRET_KEY", raw_body_str)
        self.assertNotIn("ALIF_API_KEY", raw_body_str)


class TestVerifyPaymentAPI(unittest.TestCase):
    """Test /api/verify-payment.js for order status and cryptographic HMAC verification."""

    def test_verify_payment_for_cached_order(self):
        """Settled PAID order created via checkout can be verified with its bookingNumber and signature."""
        # 1. Create order in explicit sandbox mode
        checkout_order = {
            "date": BOOKING_DATE,
            "slot": "09:00 - 11:00",
            "tickets": {"adult": 2, "student": 0, "child": 0},
            "buyer": {"name": "Ситора Рахимова", "email": "sitora@example.tj", "phone": "+992923334455"},
            "paymentMethod": "korti-milli"
        }
        status, _, checkout_body = invoke_api(
            "checkout.js", method="POST", body=checkout_order, env_vars={"FORCE_SANDBOX": "true"}
        )
        self.assertEqual(status, 200)
        booking_number = checkout_body.get("bookingNumber")
        sig = checkout_body.get("signature")

        # 2. Verify order
        status, _, verify_body = invoke_api(
            "verify-payment.js",
            method="GET",
            query={"bookingNumber": booking_number, "signature": sig}
        )
        self.assertEqual(status, 200)
        self.assertTrue(verify_body.get("valid"))
        self.assertEqual(verify_body.get("status"), "PAID")
        self.assertIn("ticket", verify_body)
        self.assertEqual(verify_body.get("ticket", {}).get("bookingNumber"), booking_number)

    def test_verify_payment_tampered_signature_rejected(self):
        """Valid bookingNumber with tampered signature must return HTTP 400 INVALID_SIGNATURE."""
        # 1. Create PAID order in explicit sandbox mode
        checkout_order = {
            "date": BOOKING_DATE,
            "slot": "09:00 - 11:00",
            "tickets": {"adult": 1, "student": 0, "child": 0},
            "buyer": {"name": "Хуршед", "email": "kh@example.tj", "phone": "+992921112233"}
        }
        status, _, checkout_body = invoke_api(
            "checkout.js", method="POST", body=checkout_order, env_vars={"FORCE_SANDBOX": "true"}
        )
        self.assertEqual(status, 200)
        booking_number = checkout_body.get("bookingNumber")

        # 2. Verify with forged signature
        status, _, verify_body = invoke_api(
            "verify-payment.js",
            method="GET",
            query={"bookingNumber": booking_number, "signature": "BAD_FORGED_SIG"}
        )
        self.assertEqual(status, 400)
        self.assertFalse(verify_body.get("valid"))
        self.assertEqual(verify_body.get("error", {}).get("code"), "INVALID_SIGNATURE")

    def test_verify_payment_missing_params(self):
        """Verification request missing bookingNumber/orderId returns HTTP 400."""
        status, _, body = invoke_api("verify-payment.js", method="GET", query={})
        self.assertEqual(status, 400)
        self.assertEqual(body.get("error", {}).get("code"), "MISSING_PARAMETERS")

    def test_verify_payment_nonexistent_order_not_found(self):
        """Unknown bookingNumber returns HTTP 404 ORDER_NOT_FOUND."""
        status, _, body = invoke_api(
            "verify-payment.js",
            method="GET",
            query={"bookingNumber": "KS-2026-0000"}
        )
        self.assertEqual(status, 404)
        self.assertEqual(body.get("error", {}).get("code"), "ORDER_NOT_FOUND")

    def test_verify_payment_disallowed_method(self):
        """PUT /api/verify-payment.js returns HTTP 405 Method Not Allowed."""
        status, _, body = invoke_api("verify-payment.js", method="PUT")
        self.assertEqual(status, 405)


class TestWebhookAPI(unittest.TestCase):
    """Test /api/webhook.js for HMAC-SHA256 signature verification and replay prevention."""

    SECRET = TEST_KEYS["WEBHOOK_SECRET"]

    def compute_signature(self, payload_dict: dict, secret: str = SECRET) -> str:
        raw_body = json.dumps(payload_dict, separators=(',', ':'))
        return hmac.new(secret.encode("utf-8"), raw_body.encode("utf-8"), hashlib.sha256).hexdigest()

    def test_webhook_valid_hmac_signature_approved(self):
        """Valid HMAC-SHA256 signature returns HTTP 200 with received: true."""
        event_payload = {
            "event": "payment.succeeded",
            "orderId": "ord_test_webhook_123",
            "bookingCode": "KS-2026-7788",
            "amount": 10
        }
        sig = self.compute_signature(event_payload)
        headers = {
            "x-webhook-signature": sig,
            "x-webhook-timestamp": str(int(time.time() * 1000))
        }
        status, _, body = invoke_api("webhook.js", method="POST", body=event_payload, headers=headers)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("received"))
        self.assertEqual(body.get("status"), "PROCESSED")

    def test_webhook_invalid_hmac_signature_rejected(self):
        """Tampered or invalid signature returns HTTP 400 INVALID_SIGNATURE."""
        event_payload = {"event": "payment.succeeded", "orderId": "ord_fake"}
        headers = {
            "x-webhook-signature": "bogus_hex_signature_1234567890abcdef",
            "x-webhook-timestamp": str(int(time.time() * 1000))
        }
        status, _, body = invoke_api("webhook.js", method="POST", body=event_payload, headers=headers)
        self.assertEqual(status, 400)
        self.assertFalse(body.get("received"))
        self.assertEqual(body.get("code"), "INVALID_SIGNATURE")

    def test_webhook_replay_attack_protection_beyond_300s(self):
        """Payload timestamp older than 300 seconds is rejected with TIMESTAMP_EXPIRED."""
        event_payload = {"event": "payment.succeeded", "orderId": "ord_replay"}
        sig = self.compute_signature(event_payload)
        expired_timestamp = int((time.time() - 360) * 1000)  # 360 seconds ago (>300s)
        headers = {
            "x-webhook-signature": sig,
            "x-webhook-timestamp": str(expired_timestamp)
        }
        status, _, body = invoke_api("webhook.js", method="POST", body=event_payload, headers=headers)
        self.assertEqual(status, 400)
        self.assertEqual(body.get("code"), "TIMESTAMP_EXPIRED")

    def test_webhook_replay_tolerance_within_300s_accepted(self):
        """Payload timestamp within 300 seconds (e.g. 60s ago) is accepted."""
        event_payload = {"event": "payment.succeeded", "orderId": "ord_valid_time"}
        sig = self.compute_signature(event_payload)
        recent_timestamp = int((time.time() - 60) * 1000)  # 60s ago
        headers = {
            "x-webhook-signature": sig,
            "x-webhook-timestamp": str(recent_timestamp)
        }
        status, _, body = invoke_api("webhook.js", method="POST", body=event_payload, headers=headers)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("received"))

    def test_webhook_idempotency_duplicate_calls(self):
        """Re-submitting the same webhook event is idempotent and acknowledges receipt."""
        event_payload = {"event": "payment.succeeded", "orderId": "ord_idempotent_999"}
        sig = self.compute_signature(event_payload)
        headers = {
            "x-webhook-signature": sig,
            "x-webhook-timestamp": str(int(time.time() * 1000))
        }
        status1, _, body1 = invoke_api("webhook.js", method="POST", body=event_payload, headers=headers)
        status2, _, body2 = invoke_api("webhook.js", method="POST", body=event_payload, headers=headers)
        self.assertEqual(status1, 200)
        self.assertEqual(status2, 200)
        self.assertTrue(body2.get("idempotent"))

    def test_webhook_disallowed_method_rejected(self):
        """GET /api/webhook.js returns HTTP 405 Method Not Allowed."""
        status, _, body = invoke_api("webhook.js", method="GET")
        self.assertEqual(status, 405)


class TestNoFallbackKeys(unittest.TestCase):
    """The repository is public: a key written in the code is known to everybody. Without its own key a function refuses."""

    def ticket(self, key):
        """The address of a ticket that is not stored on the server, signed with the given key."""
        number, amount = "KS-2026-4321x", "5.00"
        signature = hmac.new(key.encode(), f"{number}|{amount}|{BOOKING_DATE}".encode(), hashlib.sha256).hexdigest()
        return {"bookingNumber": number, "amount": amount, "date": BOOKING_DATE, "signature": signature[:16].upper()}

    def verify(self, key, setting):
        return invoke_api("verify-payment.js", method="GET", query=self.ticket(key), env_vars={"TICKET_SIGNING_SECRET": setting})

    def notify(self, key, setting):
        event = {"event": "payment.succeeded", "orderId": "ord_no_fallback"}
        signature = hmac.new(key.encode(), json.dumps(event, separators=(",", ":")).encode(), hashlib.sha256).hexdigest()
        return invoke_api("webhook.js", method="POST", body=event, headers={"x-webhook-signature": signature}, env_vars={"WEBHOOK_SECRET": setting})

    def buy(self, **env_vars):
        order = {
            "date": BOOKING_DATE, "slot": "09:00 - 11:00", "tickets": {"adult": 1},
            "buyer": {"name": "Тест", "email": "test@example.tj", "phone": "+992921234567"},
        }
        return invoke_api("checkout.js", method="POST", body=order, env_vars=env_vars)

    def test_own_key_confirms_a_ticket(self):
        own = TEST_KEYS["TICKET_SIGNING_SECRET"]
        status, _, body = self.verify(own, own)
        self.assertEqual((status, body.get("valid")), (200, True))

    def test_ticket_cannot_be_checked_without_a_key(self):
        """A ticket signed with the value that everybody can read must not be confirmed."""
        for setting in (None, "", "  ", LEAKED["TICKET_SIGNING_SECRET"]):
            with self.subTest(setting=setting and "the leaked value" if setting and setting.strip() else repr(setting)):
                status, _, body = self.verify(LEAKED["TICKET_SIGNING_SECRET"], setting)
                self.assertEqual((status, body.get("valid")), (503, False))
                self.assertEqual(body.get("error", {}).get("code"), "SIGNING_NOT_CONFIGURED")

    def test_webhook_is_switched_off_without_a_key(self):
        for setting in (None, "", "  ", LEAKED["WEBHOOK_SECRET"]):
            with self.subTest(setting=setting and "the leaked value" if setting and setting.strip() else repr(setting)):
                status, _, body = self.notify(LEAKED["WEBHOOK_SECRET"], setting)
                self.assertEqual((status, body.get("received")), (503, False))
                self.assertEqual(body.get("code"), "WEBHOOK_NOT_CONFIGURED")

    def test_demo_ticket_needs_no_key(self):
        """The demo of the site works without settings: the ticket gets a random code, which only the stored order confirms."""
        status, _, order = self.buy(TICKET_SIGNING_SECRET=None, FORCE_SANDBOX="true")
        self.assertEqual((status, order.get("status"), order.get("isSandbox")), (200, "PAID", True))
        code, number = order["signature"], order["bookingNumber"]
        self.assertRegex(code, r"^[0-9A-F]{16}$")
        self.assertTrue(order["qrData"].endswith(code))
        for text in (f"{number}|5.00|{BOOKING_DATE}", number):
            known = hmac.new(LEAKED["TICKET_SIGNING_SECRET"].encode(), text.encode(), hashlib.sha256).hexdigest()[:16].upper()
            self.assertNotEqual(code, known, "everybody could compute the code of this ticket")
        for given, expected in ((code, (200, True)), ("0" * 16, (400, False))):
            status, _, body = invoke_api("verify-payment.js", method="GET", query={"bookingNumber": number, "signature": given}, env_vars={"TICKET_SIGNING_SECRET": None})
            self.assertEqual((status, body.get("valid")), expected)

    def test_real_payments_refuse_without_a_key(self):
        live = {"ALIF_API_KEY": "live-key-of-this-test", "FORCE_SANDBOX": None, "PAYMENT_MODE": None}
        status, _, body = self.buy(**live, TICKET_SIGNING_SECRET=None)
        self.assertEqual((status, body.get("success"), body.get("error", {}).get("code")), (503, False, "SIGNING_NOT_CONFIGURED"))
        status, _, body = self.buy(**live)
        self.assertEqual((status, body.get("isSandbox")), (200, False))

    def test_words_of_the_language_are_not_orders(self):
        """Every JavaScript object knows names like "constructor": none of them is an order that was sold."""
        self.assertEqual(self.buy()[0], 200)  # from now on the server has a file with orders
        for name in ("constructor", "__proto__", "toString"):
            for field in ("bookingNumber", "orderId"):
                for key in (None, TEST_KEYS["TICKET_SIGNING_SECRET"]):
                    with self.subTest(name=name, field=field, key=bool(key)):
                        status, _, body = invoke_api("verify-payment.js", method="GET", query={field: name}, env_vars={"TICKET_SIGNING_SECRET": key})
                        self.assertEqual((status, body.get("valid")), (404, False))

    def test_text_of_a_ticket_is_not_a_booking_number(self):
        """The code of a cheap ticket must not confirm another sum and another day."""
        own = TEST_KEYS["TICKET_SIGNING_SECRET"]
        ticket = self.ticket(own)
        text = "|".join((ticket["bookingNumber"], ticket["amount"], ticket["date"]))
        query = {"bookingNumber": text, "signature": ticket["signature"], "amount": "999", "date": "2030-01-01"}
        status, _, body = invoke_api("verify-payment.js", method="GET", query=query, env_vars={"TICKET_SIGNING_SECRET": own})
        self.assertEqual((status, body.get("valid")), (400, False))

    def test_notification_cannot_change_all_objects(self):
        """A notification about an order named "__proto__" must not mark every object of the server as paid."""
        self.assertEqual(self.buy()[0], 200)
        script = r"""
            const crypto = require('crypto'), body = '{"orderId":"__proto__"}';
            const signature = crypto.createHmac('sha256', process.env.WEBHOOK_SECRET).update(body).digest('hex');
            const res = { status(code) { this.code = code; return this; }, json() {}, setHeader() {} };
            require(process.argv[1])({ method: 'POST', headers: { 'x-webhook-signature': signature }, body }, res)
              .then(() => console.log(JSON.stringify([res.code, ({}).status || null])));
        """
        run = subprocess.run(["node", "-e", script, str(PROJECT_ROOT / "api" / "webhook.js")], capture_output=True, text=True, env={**os.environ, **TEST_KEYS}, timeout=15)
        self.assertEqual(json.loads(run.stdout or "null"), [200, None], run.stderr)

    def test_code_has_no_fallback_for_a_key(self):
        """Functions read keys only through secret() and put nothing in the place of a missing one."""
        forbidden = {
            "a fallback after secret()": r"\bsecret\([^)]*\)\s*(?:\|\||\?\?)",
            "a secret read without secret()": r"process\.env(?:\.|\[\s*['\"`])\w*_SECRET\b",
            "a fallback for a key": r"process\.env(?:\.|\[\s*['\"`])\w*(?:SECRET|KEY|TOKEN|PASS)\w*(?:['\"`]\s*\])?\s*(?:\|\||\?\?)\s*(?!\()\S+",
            "a key written in the code": r"createHmac\(\s*['\"`]\w+['\"`]\s*,\s*['\"`]",
        }
        for path in sorted((PROJECT_ROOT / "api").rglob("*.*js")):
            for what, pattern in forbidden.items():
                self.assertIsNone(re.search(pattern, path.read_text(encoding="utf-8")), f"{path.name}: {what}")

    def test_example_of_the_settings_has_no_values_for_keys(self):
        for line in (PROJECT_ROOT / ".env.example").read_text(encoding="utf-8").splitlines():
            found = re.match(r"\s*(?:export\s+)?(\w*(?:SECRET|KEY|TOKEN|PASS)\w*)\s*=\s*(.*)", line)
            if found:
                self.assertEqual(found.group(2), "", f".env.example: {found.group(1)} must stay empty")

    def test_no_file_contains_the_leaked_values(self):
        kinds = {".js", ".mjs", ".py", ".md", ".html", ".json", ".css", ".txt", ".xml", ".bat", ".example"}
        for path in PROJECT_ROOT.rglob("*"):
            inside = path.relative_to(PROJECT_ROOT)
            if path.suffix not in kinds or any(part.startswith(".") and part != ".env.example" for part in inside.parts) or not path.is_file():
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            for name, value in LEAKED.items():
                self.assertFalse(value in text, f"{inside} contains the old value of {name}")


class TestSendTicketAPI(unittest.TestCase):
    """Test /api/send-ticket.js for email receipt dispatch and fallback mock delivery."""

    def test_send_ticket_mock_success(self):
        """Valid ticket dispatch request returns HTTP 200 with sent: true and mock adapter."""
        payload = {
            "orderId": "ord_mock_123",
            "bookingNumber": "KS-2026-9999",
            "email": "buyer@example.tj",
            "buyerName": "Шерзод Шарипов",
            "date": BOOKING_DATE,
            "slot": "09:00 - 11:00",
            "amount": 10.0
        }
        status, _, body = invoke_api("send-ticket.js", method="POST", body=payload)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("sent"))
        self.assertEqual(body.get("recipient"), "buyer@example.tj")
        self.assertTrue(body.get("messageId", "").startswith("msg_mock_"))

    def test_send_ticket_invalid_email_rejected(self):
        """Malformed recipient email returns HTTP 400 INVALID_EMAIL."""
        payload = {
            "bookingNumber": "KS-2026-9999",
            "email": "invalid-email-address",
            "buyerName": "Тест"
        }
        status, _, body = invoke_api("send-ticket.js", method="POST", body=payload)
        self.assertEqual(status, 400)
        self.assertFalse(body.get("sent"))
        self.assertEqual(body.get("error", {}).get("code"), "INVALID_EMAIL")

    def test_send_ticket_disallowed_method(self):
        """GET /api/send-ticket.js returns HTTP 405 Method Not Allowed."""
        status, _, body = invoke_api("send-ticket.js", method="GET")
        self.assertEqual(status, 405)


class TestGatewaySettlementEnforcement(unittest.TestCase):
    """Regression tests requiring gateway settlement before issuing paid tickets."""

    WEBHOOK_SECRET = TEST_KEYS["WEBHOOK_SECRET"]

    def setUp(self):
        self.valid_date = get_valid_future_date()
        self.live_env = {
            "NODE_ENV": "production",
            "PAYMENT_MODE": "live",
            "FORCE_SANDBOX": "false",
            "ALIF_API_KEY": "alif_live_prod_key_987654"
        }

    def sign_webhook(self, payload_dict: dict, secret: str = WEBHOOK_SECRET) -> dict:
        raw_body = json.dumps(payload_dict, separators=(',', ':'))
        sig = hmac.new(secret.encode("utf-8"), raw_body.encode("utf-8"), hashlib.sha256).hexdigest()
        return {
            "x-webhook-signature": sig,
            "x-webhook-timestamp": str(int(time.time() * 1000))
        }

    def test_live_mode_checkout_without_card_details_rejected(self):
        """Live/production card checkout without cardDetails is rejected and never issues a PAID ticket."""
        payload = {
            "tickets": {"adult": 1, "student": 0, "child": 0},
            "visitDate": self.valid_date,
            "buyer": {"name": "AuditTest", "email": "audit@example.invalid", "phone": "+992920000000"},
            "paymentMethod": "card"
        }
        status, _, body = invoke_api("checkout.js", method="POST", body=payload, env_vars=self.live_env)
        self.assertEqual(status, 400)
        self.assertFalse(body.get("success"))
        self.assertNotEqual(body.get("status"), "PAID")
        self.assertIsNone(body.get("signature"))
        self.assertEqual(body.get("error", {}).get("code"), "MISSING_CARD_DETAILS")

    def test_live_mode_rejects_test_card_prefixes(self):
        """Test card prefixes (4242, 5555, 9771) are rejected in live or production mode."""
        for test_card in ["4242 4242 4242 4242", "5555 5555 5555 4444", "9771 0000 0000 1234"]:
            payload = {
                "tickets": {"adult": 1, "student": 0, "child": 0},
                "visitDate": self.valid_date,
                "buyer": {"name": "AuditTest", "email": "audit@example.invalid", "phone": "+992920000000"},
                "paymentMethod": "card",
                "cardDetails": {"number": test_card}
            }
            status, _, body = invoke_api("checkout.js", method="POST", body=payload, env_vars=self.live_env)
            self.assertEqual(status, 400, f"Test card {test_card} must be rejected in live mode")
            self.assertEqual(body.get("error", {}).get("code"), "TEST_CARD_NOT_ALLOWED")

    def test_live_mode_creates_pending_order_and_withholds_ticket_signature(self):
        """Live/production checkout returns PENDING without paidAt, signature, qrData, or ticketQrPayload."""
        payload = {
            "tickets": {"adult": 2, "student": 0, "child": 0},
            "visitDate": self.valid_date,
            "buyer": {"name": "AuditTest", "email": "audit@example.invalid", "phone": "+992920000000"},
            "paymentMethod": "alif-pay"
        }
        status, _, body = invoke_api("checkout.js", method="POST", body=payload, env_vars=self.live_env)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))
        self.assertEqual(body.get("status"), "PENDING")
        self.assertFalse(body.get("isSandbox"))
        self.assertNotIn("paidAt", body)
        self.assertNotIn("signature", body)
        self.assertNotIn("qrData", body)
        self.assertNotIn("ticketQrPayload", body)
        self.assertTrue(body.get("paymentUrl", "").startswith("/pages/checkout-redirect.html?orderId="))

    def test_force_sandbox_ignored_in_production_and_live_mode(self):
        """FORCE_SANDBOX=true must not allow instant PAID completion when NODE_ENV=production or live keys exist."""
        payload = {
            "tickets": {"adult": 1, "student": 0, "child": 0},
            "visitDate": self.valid_date,
            "buyer": {"name": "ProdTest", "email": "prod@example.tj", "phone": "+992920000001"},
            "paymentMethod": "alif-pay"
        }
        for env in [
            {"NODE_ENV": "production", "FORCE_SANDBOX": "true"},
            {"ALIF_API_KEY": "alif_live_real_key_123", "FORCE_SANDBOX": "true"}
        ]:
            status, _, body = invoke_api("checkout.js", method="POST", body=payload, env_vars=env)
            self.assertEqual(status, 200)
            self.assertEqual(body.get("status"), "PENDING")
            self.assertNotIn("signature", body)
            self.assertNotIn("paidAt", body)

    def test_verify_payment_rejects_pending_order(self):
        """Unsettled PENDING order must return valid=False and omit ticket QR fields in /api/verify-payment."""
        payload = {
            "tickets": {"adult": 1, "student": 1, "child": 0},
            "visitDate": self.valid_date,
            "buyer": {"name": "PendingUser", "email": "pending@example.tj", "phone": "+992920000002"},
            "paymentMethod": "alif-pay"
        }
        c_status, _, c_body = invoke_api("checkout.js", method="POST", body=payload, env_vars=self.live_env)
        self.assertEqual(c_status, 200)
        self.assertEqual(c_body.get("status"), "PENDING")

        for query in [
            {"bookingNumber": c_body["bookingNumber"]},
            {"orderId": c_body["orderId"]},
            {"sessionToken": c_body["sessionToken"]}
        ]:
            v_status, _, v_body = invoke_api("verify-payment.js", method="GET", query=query)
            self.assertIn(v_status, [200, 402])
            self.assertFalse(v_body.get("valid"))
            self.assertEqual(v_body.get("status"), "PENDING")
            self.assertNotIn("ticket", v_body)
            self.assertNotIn("paidAt", v_body)

    def test_pending_to_paid_transition_via_signed_webhook(self):
        """Signed webhook with matching amount transitions PENDING -> PAID, signs ticket, updates all aliases, and is idempotent."""
        # 1. Create PENDING order (1 adult = 5 TJS + 1 student = 3 TJS => 8 TJS)
        checkout_payload = {
            "tickets": {"adult": 1, "student": 1, "child": 0},
            "visitDate": self.valid_date,
            "buyer": {"name": "WebhookUser", "email": "webhook@example.tj", "phone": "+992920000003"},
            "paymentMethod": "alif-pay"
        }
        c_status, _, c_body = invoke_api("checkout.js", method="POST", body=checkout_payload, env_vars=self.live_env)
        self.assertEqual(c_status, 200)
        self.assertEqual(c_body.get("status"), "PENDING")
        order_id = c_body["orderId"]
        booking_number = c_body["bookingNumber"]
        booking_code = c_body["bookingCode"]
        session_token = c_body["sessionToken"]

        # 2. Webhook with mismatched amount must be rejected and leave order PENDING
        bad_amount_event = {
            "event": "payment.succeeded",
            "orderId": order_id,
            "bookingCode": booking_code,
            "amount": 1
        }
        w_bad_status, _, w_bad_body = invoke_api(
            "webhook.js",
            method="POST",
            body=bad_amount_event,
            headers=self.sign_webhook(bad_amount_event)
        )
        self.assertEqual(w_bad_status, 400)
        self.assertEqual(w_bad_body.get("code"), "AMOUNT_MISMATCH")

        v_still_pending_status, _, v_still_pending = invoke_api(
            "verify-payment.js", method="GET", query={"bookingNumber": booking_number}
        )
        self.assertIn(v_still_pending_status, [200, 402])
        self.assertFalse(v_still_pending.get("valid"))
        self.assertEqual(v_still_pending.get("status"), "PENDING")

        # 3. Signed webhook with matching amount settles the order
        good_event = {
            "event": "payment.succeeded",
            "orderId": order_id,
            "amount": 8
        }
        w_status, _, w_body = invoke_api(
            "webhook.js",
            method="POST",
            body=good_event,
            headers=self.sign_webhook(good_event)
        )
        self.assertEqual(w_status, 200)
        self.assertTrue(w_body.get("received"))

        # 4. Verify settled status across ALL indexed cache aliases
        first_paid_at = None
        first_sig = None
        for query in [
            {"orderId": order_id},
            {"bookingNumber": booking_number},
            {"bookingCode": booking_code},
            {"sessionToken": session_token}
        ]:
            v_status, _, v_body = invoke_api("verify-payment.js", method="GET", query=query)
            self.assertEqual(v_status, 200)
            self.assertTrue(v_body.get("valid"))
            self.assertEqual(v_body.get("status"), "PAID")
            sig = v_body.get("ticket", {}).get("qrSignature")
            qr_content = v_body.get("ticket", {}).get("qrContent", "")
            self.assertTrue(sig and len(sig) == 16)
            self.assertIn(booking_number, qr_content)
            self.assertIn(sig, qr_content)
            if first_paid_at is None:
                first_paid_at = v_body.get("paidAt")
                first_sig = sig
            else:
                self.assertEqual(v_body.get("paidAt"), first_paid_at)
                self.assertEqual(sig, first_sig)

        # 5. Duplicate webhook delivery is idempotent and must not mutate paidAt or signature
        time.sleep(0.05)
        w_dup_status, _, w_dup_body = invoke_api(
            "webhook.js",
            method="POST",
            body=good_event,
            headers=self.sign_webhook(good_event)
        )
        self.assertEqual(w_dup_status, 200)
        self.assertTrue(w_dup_body.get("idempotent"))

        _, _, v_after_dup = invoke_api(
            "verify-payment.js", method="GET", query={"bookingNumber": booking_number, "signature": first_sig}
        )
        self.assertTrue(v_after_dup.get("valid"))
        self.assertEqual(v_after_dup.get("paidAt"), first_paid_at)
        self.assertEqual(v_after_dup.get("ticket", {}).get("qrSignature"), first_sig)


if __name__ == "__main__":
    unittest.main()
