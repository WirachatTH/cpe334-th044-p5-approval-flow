"""The timing run of NFR-14 (F-10 contract, AC-F10-05). Credentials are never printed.

    TIMING_PASSWORD=<password of the seeded accounts> python3 deploy/timing_check.py SERVICE_URL

SERVICE_URL is a TEMPORARY service, made from the release image, with its own seeded database: the script writes
requests and decisions, so it refuses the demo service. A team member creates that database and service, runs the
script, keeps its output, and removes both.

It signs in as the seeded requester Ploy and reviewer Mint, creates requests through the API until Ploy has at least
1,000, warms the service up, and then times 50 calls each of:

    list      GET  /api/requests/mine
    detail    GET  /api/requests/:id
    submit    POST /api/requests
    decision  POST /api/requests/:id/decision

The 95th percentile of each must be below 500 ms. The exit code is 0 only when all four are. A time is measured at
this computer, on an open connection, from sending the request to reading the whole answer.

Only the Python standard library is used. Offline unit tests: deploy/tests/test_timing_check.py
"""
import argparse
import concurrent.futures
import http.client
import json
import math
import os
import re
import sys
import threading
import time
import urllib.parse

REQUESTER = 'ploy.requester@example.com'
REVIEWER = 'mint.reviewer@example.com'
REVIEWER_NAME = 'Mint Chaiyaporn'

# The addresses of the demo service, also those of its revision tags.
DEMO_HOST = re.compile(r'^(?:[a-z0-9-]+---)?approval-flow-(?:rdaxzekvca-as\.a|\d+\.asia-southeast1)\.run\.app$')


def is_demo(url):
    host = (urllib.parse.urlsplit(url).hostname or '').lower()
    return bool(DEMO_HOST.match(host))


def percentile(values, share):
    """The nearest-rank percentile: the smallest value that at least this share of the values do not exceed."""
    ordered = sorted(values)
    return ordered[max(1, math.ceil(share * len(ordered))) - 1]


class Client:
    """One signed-in user on one open connection."""

    def __init__(self, base, cookie=None):
        parts = urllib.parse.urlsplit(base)
        self.connect = http.client.HTTPSConnection if parts.scheme == 'https' else http.client.HTTPConnection
        self.base = base
        self.host = parts.netloc
        self.cookie = cookie
        self.connection = None

    def call(self, method, path, body=None, expect=200):
        """Returns the parsed answer and the time it took in milliseconds."""
        headers = {'Accept': 'application/json'}
        if self.cookie:
            headers['Cookie'] = self.cookie
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            headers['Content-Type'] = 'application/json'
        # A connection that was idle may have been closed by the server: a read is tried once more on a new one.
        for attempt in (1, 2):
            if self.connection is None:
                self.connection = self.connect(self.host, timeout=60)
                self.connection.connect()
            started = time.perf_counter()
            try:
                self.connection.request(method, path, body=data, headers=headers)
                response = self.connection.getresponse()
                payload = response.read()
                break
            except (http.client.HTTPException, OSError):
                self.connection.close()
                self.connection = None
                if method != 'GET' or attempt == 2:
                    raise
        elapsed = (time.perf_counter() - started) * 1000
        if response.status != expect:
            raise RuntimeError(f'{method} {path} answered {response.status}, expected {expect}')
        cookie = response.getheader('Set-Cookie')
        if cookie and cookie.startswith('af_session='):
            self.cookie = cookie.split(';')[0]
        return (json.loads(payload) if payload else None), elapsed


def sign_in(base, email, password):
    client = Client(base)
    client.call('POST', '/api/auth/login', {'email': email, 'password': password})
    return client


def new_request(reviewer_id, number):
    return {
        'title': f'Timing run request {number:04d}',
        'description': 'Synthetic data of the timing run.',
        'amount': f'{100 + number % 900}.00',
        'assignedReviewerId': reviewer_id,
    }


def fill(base, requester, reviewer_id, wanted):
    """Creates requests through the API until the requester has at least `wanted`."""
    have = requester.call('GET', '/api/requests/mine?pageSize=1')[0]['total']
    missing = max(0, wanted - have)
    print(f'The requester has {have} requests; creating {missing}.', flush=True)
    local = threading.local()

    def create(number):
        if not hasattr(local, 'client'):
            local.client = Client(base, requester.cookie)
        local.client.call('POST', '/api/requests', new_request(reviewer_id, number), expect=201)

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for done, _ in enumerate(pool.map(create, range(have + 1, have + missing + 1)), start=1):
            if done % 200 == 0:
                print(f'  {done} created', flush=True)
    return requester.call('GET', '/api/requests/mine?pageSize=1')[0]['total']


def run(base, password, wanted, calls, limit):
    ready = Client(base).call('GET', '/api/ready')[0]
    if ready.get('db') != 'connected':
        raise RuntimeError('The service does not reach its database.')
    requester = sign_in(base, REQUESTER, password)
    reviewer = sign_in(base, REVIEWER, password)
    reviewers = requester.call('GET', '/api/reviewers')[0]['reviewers']
    reviewer_id = next(r['id'] for r in reviewers if r['name'] == REVIEWER_NAME)
    total = fill(base, requester, reviewer_id, wanted)

    # Warm up: the first calls of a new instance are not what is measured.
    page = requester.call('GET', '/api/requests/mine?pageSize=100')[0]['requests']
    for item in page[:10]:
        requester.call('GET', '/api/requests/mine')
        requester.call('GET', f'/api/requests/{item["id"]}')
        reviewer.call('GET', '/api/reviews/inbox')

    times = {'list': [], 'detail': [], 'submit': [], 'decision': []}
    for index in range(calls):
        times['list'].append(requester.call('GET', '/api/requests/mine')[1])
        times['detail'].append(requester.call('GET', f'/api/requests/{page[index % len(page)]["id"]}')[1])
    submitted = []
    for index in range(calls):
        answer, elapsed = requester.call('POST', '/api/requests', new_request(reviewer_id, total + index + 1), expect=201)
        times['submit'].append(elapsed)
        submitted.append(answer['request']['id'])
    for request_id in submitted:
        times['decision'].append(reviewer.call('POST', f'/api/requests/{request_id}/decision', {'decision': 'APPROVE'})[1])

    print()
    print('Timing run (NFR-14, AC-F10-05)')
    print(f'Service:  {base}')
    print(f'Finished: {time.strftime("%Y-%m-%d %H:%M:%S %z")}')
    print(f'Requests of the requester before the timed calls: {total}')
    print(f'Calls of each operation: {calls}; limit for the 95th percentile: {limit} ms')
    print()
    print(f'{"operation":<10}{"median ms":>11}{"95th ms":>10}{"max ms":>10}  result')
    passed = True
    for name, values in times.items():
        ninety_fifth = percentile(values, 0.95)
        ok = ninety_fifth < limit
        passed = passed and ok
        print(f'{name:<10}{percentile(values, 0.5):>11.0f}{ninety_fifth:>10.0f}{max(values):>10.0f}  {"PASS" if ok else "FAIL"}')
    print()
    print('RESULT: ' + ('PASS' if passed else 'FAIL'))
    return passed


def main(argv):
    parser = argparse.ArgumentParser(description='The timing run of NFR-14 on a temporary service.')
    parser.add_argument('url', help='the address of the temporary service')
    parser.add_argument('--requests', type=int, default=1000, help='requests the database must hold (default 1000)')
    parser.add_argument('--calls', type=int, default=50, help='timed calls of each operation (default 50)')
    parser.add_argument('--limit-ms', type=int, default=500, help='limit of the 95th percentile (default 500)')
    args = parser.parse_args(argv)
    base = args.url.rstrip('/')

    if is_demo(base):
        raise SystemExit('Refused: this is the demo service. The run writes data; use a temporary service.')
    password = os.getenv('TIMING_PASSWORD')
    if not password:
        raise SystemExit('Set TIMING_PASSWORD to the password of the seeded accounts of the temporary service.')
    return 0 if run(base, password, args.requests, args.calls, args.limit_ms) else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
