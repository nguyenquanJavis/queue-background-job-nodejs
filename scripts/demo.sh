#!/bin/bash
# Demo script — runs against the local API server
BASE="http://localhost:3000/api"

echo ""
echo "=============================="
echo "  BullMQ Demo Script"
echo "=============================="

echo ""
echo "--- 1. Send a single email ---"
curl -s -X POST "$BASE/email/send" \
  -H "Content-Type: application/json" \
  -d '{"to":"alice@example.com","subject":"Hello","body":"Welcome!","userId":"u1"}' | jq .

echo ""
echo "--- 2. Send a delayed email (5 seconds) ---"
curl -s -X POST "$BASE/email/send" \
  -H "Content-Type: application/json" \
  -d '{"to":"bob@example.com","subject":"Delayed","body":"This is delayed","delay":5000}' | jq .

echo ""
echo "--- 3. Batch send 5 emails ---"
curl -s -X POST "$BASE/email/batch" \
  -H "Content-Type: application/json" \
  -d '{"emails":[
    {"to":"u1@ex.com","subject":"S1"},
    {"to":"u2@ex.com","subject":"S2"},
    {"to":"u3@ex.com","subject":"S3"},
    {"to":"u4@ex.com","subject":"S4"},
    {"to":"u5@ex.com","subject":"S5"}
  ]}' | jq .

echo ""
echo "--- 4. Trigger an email that will ALWAYS fail (→ DLQ after retries) ---"
curl -s -X POST "$BASE/email/send" \
  -H "Content-Type: application/json" \
  -d '{"to":"fail@example.com","subject":"This will fail"}' | jq .

echo ""
echo "--- 5. Upload image for background processing ---"
curl -s -X POST "$BASE/image/upload" \
  -H "Content-Type: application/json" \
  -d '{"fileName":"profile.png","fileSizeBytes":4000000,"operations":["resize","compress","watermark","thumbnail"],"uploadedBy":"user-42"}' | jq .

echo ""
echo "--- 6. Send notifications (push / sms / in-app) ---"
curl -s -X POST "$BASE/notification/send" \
  -H "Content-Type: application/json" \
  -d '{"userId":"u-1","title":"New message","message":"You have mail","channel":"push"}' | jq .

curl -s -X POST "$BASE/notification/send" \
  -H "Content-Type: application/json" \
  -d '{"userId":"u-2","title":"OTP Code","message":"Your code is 123456","channel":"sms"}' | jq .

echo ""
echo "--- 7. Blast 30 notifications (rate-limit demo) ---"
curl -s -X POST "$BASE/notification/blast" \
  -H "Content-Type: application/json" \
  -d '{"count":30}' | jq .

echo ""
echo "--- 8. Generate a report (delayed 10s) ---"
curl -s -X POST "$BASE/report/generate" \
  -H "Content-Type: application/json" \
  -d '{"reportType":"weekly-stats","targetEmail":"admin@example.com","delay":10000}' | jq .

echo ""
echo "--- 9. Queue stats ---"
curl -s "$BASE/stats" | jq .

echo ""
echo "Open Bull Board: http://localhost:3000/admin/queues"
echo ""
