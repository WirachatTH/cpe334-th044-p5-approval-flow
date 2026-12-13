# NFR-14 timing run on Cloud Run, 13 December 2026

Run by `Menelaus122` in Google Cloud Shell, project `cpe334-th044-p5`, and finished at 20:36:51 (UTC+7). It is the measurement
of `AC-F10-05` (`TEST-F10-05`); the result is recorded in [`traceability.md`](../traceability.md) section 12.

## How the service was called

The temporary service did not allow public access. The script below reads an identity token with
`gcloud auth print-identity-token` and, in a few lines of Python, adds it as the header `X-Serverless-Authorization`
to every HTTPS request. It then runs `deploy/timing_check.py` of the tag `v1.5.0-final` unchanged. There is no proxy
between Cloud Shell and the service, so the measured times include Cloud Run's check of the token.

## Output of the timing script

```text
Timing run (NFR-14, AC-F10-05)
Service:  https://approval-flow-timing-rdaxzekvca-as.a.run.app
Finished: 2026-12-13 13:36:51 +0000
Requests of the requester before the timed calls: 1000
Calls of each operation: 50; limit for the 95th percentile: 500 ms

operation   median ms   95th ms    max ms  result
list               34        41        48  PASS
detail             34        48       128  PASS
submit             48        61        66  PASS
decision           54        65        73  PASS

RESULT: PASS
```

After it the script deleted the temporary service, job, database, and database user, and Cloud Shell reported each
deletion. The passwords of the database user and of the seeded accounts were random, made for this run, and are not recorded here.

## The Cloud Shell script

```bash
#!/usr/bin/env bash
# NFR-14 timing on a TEMPORARY Cloud Run service with its own database (AC-F10-05). Run in Google Cloud Shell:
#     bash nfr14-v2.sh 2>&1 | tee ~/nfr14-evidence.txt
# No Secret Manager and no IAM change. It creates a database, a database user, a job and a service whose names all
# end in "timing", with random throwaway passwords, and removes exactly those at the end. The service is not public:
# it is called with your own identity token. The demo service and the demo database are not touched.
set -euo pipefail

P=cpe334-th044-p5
R=asia-southeast1
INSTANCE=approval-flow-pg
DB=approval_flow_timing
DBUSER=approval_flow_timing
SA=approval-flow-runner@$P.iam.gserviceaccount.com
IMAGE=$R-docker.pkg.dev/$P/approval-flow/approval-flow@sha256:c56ea060db1724dee74985640ed8cc132a4baae2ffe17a4ba83bfb4a76e7dd13
NAME=approval-flow-timing
JOB=approval-flow-timing-migrate
gcloud config set project "$P" -q >/dev/null

if gcloud sql databases describe "$DB" --instance="$INSTANCE" >/dev/null 2>&1; then
  echo "database $DB is still there from an earlier run. Remove it and start again:"
  echo "  gcloud sql databases delete $DB --instance=$INSTANCE"
  exit 1
fi
cleanup() {
  echo "================ removing the temporary resources"
  gcloud run services delete "$NAME" --region "$R" -q || true
  gcloud run jobs delete "$JOB" --region "$R" -q || true
  for attempt in 1 2 3 4 5 6; do
    sleep 20
    gcloud sql databases delete "$DB" --instance="$INSTANCE" -q && break
    [ "$attempt" = 6 ] && echo "run later: gcloud sql databases delete $DB --instance=$INSTANCE"
  done
  gcloud sql users delete "$DBUSER" --instance="$INSTANCE" -q || echo "run later: gcloud sql users delete $DBUSER --instance=$INSTANCE"
}
trap cleanup EXIT

DBPASS=$(openssl rand -hex 24)
DEMOPASS="Tm-$(openssl rand -hex 12)"
URLDB="postgresql://$DBUSER:$DBPASS@localhost/$DB?host=/cloudsql/$P:$R:$INSTANCE&schema=public&connection_limit=3"

gcloud sql databases create "$DB" --instance="$INSTANCE"
gcloud sql users create "$DBUSER" --instance="$INSTANCE" --password="$DBPASS"

gcloud run jobs deploy "$JOB" --image "$IMAGE" --region "$R" --service-account "$SA" \
  --set-cloudsql-instances "$P:$R:$INSTANCE" \
  --set-env-vars "^|^DATABASE_URL=$URLDB|DEMO_USER_PASSWORD=$DEMOPASS|TZ=Asia/Bangkok" \
  --command sh --args "-c,npx prisma migrate deploy && npx prisma db seed" --max-retries 1 --task-timeout 300s -q
gcloud run jobs execute "$JOB" --region "$R" --wait

gcloud run deploy "$NAME" --image "$IMAGE" --region "$R" --service-account "$SA" \
  --add-cloudsql-instances "$P:$R:$INSTANCE" \
  --set-env-vars "^|^DATABASE_URL=$URLDB|NODE_ENV=production|TZ=Asia/Bangkok|CLIENT_ORIGINS=https://placeholder.invalid" \
  --min-instances 0 --max-instances 1 -q
URL=$(gcloud run services describe "$NAME" --region "$R" --format='value(status.url)')
gcloud run services update "$NAME" --region "$R" --update-env-vars "CLIENT_ORIGINS=$URL" -q

work=$(mktemp -d)
git clone --quiet --depth 1 --branch v1.5.0-final https://github.com/WirachatTH/cpe334-th044-p5-approval-flow "$work/repo"
export ID_TOKEN="$(gcloud auth print-identity-token)" TIMING_PASSWORD="$DEMOPASS" SCRIPT="$work/repo/deploy/timing_check.py"
echo "health through your identity: $(curl -s -m 60 -H "X-Serverless-Authorization: Bearer $ID_TOKEN" "$URL/api/ready")"
python3 - "$URL" <<'PY'
import http.client, os, runpy, sys

original = http.client.HTTPSConnection.request


def request(self, method, url, body=None, headers=None, **options):
    headers = dict(headers or {})
    headers["X-Serverless-Authorization"] = "Bearer " + os.environ["ID_TOKEN"]
    original(self, method, url, body=body, headers=headers, **options)


http.client.HTTPSConnection.request = request
sys.argv = [os.environ["SCRIPT"], sys.argv[1]]
runpy.run_path(os.environ["SCRIPT"], run_name="__main__")
PY
```
