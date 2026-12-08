import importlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
verification = importlib.import_module('verification')


class VerificationTests(unittest.TestCase):
    def setUp(self):
        verification.clear_originals()

    def test_allowed_hosts_not_arbitrary_urls(self):
        self.assertTrue(verification.allowed_url('https://jobs.lever.co/company/role'))
        for url in ['http://jobs.lever.co/role', 'https://127.0.0.1/', 'https://lever.co.evil.invalid/', 'https://user:secret@lever.co/role']:
            self.assertFalse(verification.allowed_url(url))
        for url in ['https://jobs.lever.co:wrong/role', 'https://[bad/role', None]:
            self.assertFalse(verification.allowed_url(url))

    def test_http_200_not_sufficient_and_closed_or_blocked(self):
        self.assertEqual(verification.inspect_page('<html>Careers homepage</html>', 'Billing Specialist')[0]['status'], 'unknown')
        self.assertEqual(verification.inspect_page('<html>This job has been closed</html>', 'Billing Specialist')[0]['status'], 'closed')
        self.assertEqual(verification.inspect_page('<html>Verify you are human</html>', 'Billing Specialist')[0]['status'], 'unknown')

    def test_same_job_structured_description_and_expiration(self):
        posting = {'@type': 'JobPosting', 'title': 'Billing Specialist', 'description': 'Synthetic billing role', 'applicantLocationRequirements': {'name': 'Dominican Republic'}}
        page = '<script type="application/ld+json">' + json.dumps(posting) + '</script>'
        result, data = verification.inspect_page(page, 'Billing Specialist')
        self.assertEqual(result['status'], 'accessible')
        self.assertEqual(data['description'], posting['description'])
        self.assertEqual(verification.inspect_page(page, 'Other Job')[0]['status'], 'unknown')
        posting['validThrough'] = '2020-01-01'
        page = '<script type="application/ld+json">' + json.dumps(posting) + '</script>'
        self.assertEqual(verification.inspect_page(page, 'Billing Specialist')[0]['status'], 'closed')

    def test_aggregator_is_not_original_and_ats_link_is_followed(self):
        posting = {'@type': 'JobPosting', 'title': 'Billing Specialist', 'description': 'Synthetic role'}

        def response(url, data):
            result = MagicMock()
            result.__enter__.return_value = result
            result.geturl.return_value = url
            result.headers.get_content_charset.return_value = 'utf8'
            result.read.return_value = ('<script type="application/ld+json">' + json.dumps(data) + '</script>').encode()
            return result

        source = 'https://remotive.com/remote-jobs/synthetic'
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.return_value = response(source, posting)
            result, data = verification.verify({'url': source, 'puesto': 'Billing Specialist'})
            self.assertEqual(result['status'], 'unknown')
            self.assertIsNone(data)
        ats = 'https://jobs.lever.co/synthetic/role'
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.side_effect = [response(source, dict(posting, url=ats)), response(ats, posting)]
            result, data = verification.verify({'url': source, 'puesto': 'Billing Specialist'})
            self.assertEqual(result['status'], 'accessible')
            self.assertEqual(result['url'], ats)
            self.assertEqual(opener.return_value.open.call_count, 2)

    def page(self, url, title='Billing Specialist', body=None):
        response = MagicMock()
        response.__enter__.return_value = response
        response.geturl.return_value = url
        response.headers.get_content_charset.return_value = 'utf8'
        response.read.return_value = (body if body is not None else '<script type="application/ld+json">'+json.dumps({'@type': 'JobPosting', 'title': title, 'description': 'Synthetic job description'})+'</script>').encode()
        return response

    def test_explicit_feed_apply_link_skips_aggregator_and_rechecks_title(self):
        source = 'https://himalayas.app/companies/synthetic/jobs/billing'
        ats = 'https://jobs.lever.co/synthetic/billing'
        job = {'url': source, 'puesto': 'Billing Specialist', 'descripcion': '<a href="'+ats+'"><span>Click here to</span> apply</a>'}
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.return_value = self.page(ats)
            result, _ = verification.verify(job)
            self.assertEqual(result['url'], ats)
            self.assertEqual(result['network_requests'], 1)
            self.assertEqual(opener.return_value.open.call_args.args[0].full_url, ats)
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.side_effect = [self.page(ats, title='Different role'), self.page(source, body='Billing Specialist')]
            self.assertEqual(verification.verify(job)[0]['status'], 'unknown')

    def test_malformed_or_untrusted_apply_links_are_not_followed(self):
        body = '<a href="https://127.0.0.1/">Apply</a><a href="https://lever.co.evil.invalid/">Apply</a><a href="https://jobs.lever.co/synthetic/role">Privacy policy</a>'
        self.assertEqual(verification.original_links(body, 'https://jobspresso.co/job/synthetic'), [])
        body = ''.join('<a href="https://jobs.lever.co/synthetic/'+str(i)+'">Apply</a>' for i in range(10))
        self.assertEqual(len(verification.original_links(body, 'https://jobspresso.co')), 3)

    def test_multiple_original_links_do_not_let_first_wrong_role_hide_match(self):
        source = 'https://jobspresso.co/job/synthetic'
        first, second = 'https://jobs.lever.co/synthetic/wrong', 'https://jobs.lever.co/synthetic/right'
        body = 'Billing Specialist <a href="'+first+'">Apply</a><a href="'+second+'">Apply</a>'
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.side_effect = [self.page(source, body=body), self.page(first, title='Other title'), self.page(second)]
            result, _ = verification.verify({'url': source, 'puesto': 'Billing Specialist'})
            self.assertEqual(result['url'], second)
            self.assertEqual(result['network_requests'], 3)

    def test_blocked_host_pauses_for_run_and_reset_allows_later_check(self):
        job = {'url': 'https://himalayas.app/companies/synthetic/jobs/billing', 'puesto': 'Billing Specialist'}
        error = verification.urllib.error.HTTPError(job['url'], 403, 'Denied', {}, None)
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.side_effect = error
            for _ in range(2):
                self.assertEqual(verification.verify(job)[0]['status'], 'unknown')
            result, _ = verification.verify(job)
            self.assertEqual(result['method'], 'source_backoff')
            self.assertEqual(result['network_requests'], 0)
            self.assertEqual(opener.return_value.open.call_count, 2)
            verification.clear_originals()
            verification.verify(job)
            self.assertEqual(opener.return_value.open.call_count, 3)

    def test_rate_limit_pauses_immediately_and_captcha_is_never_verified(self):
        job = {'url': 'https://remoteok.com/synthetic', 'puesto': 'Billing Specialist'}
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.side_effect = verification.urllib.error.HTTPError(job['url'], 429, 'Slow down', {}, None)
            self.assertEqual(verification.verify(job)[0]['status'], 'unknown')
            self.assertEqual(verification.verify(job)[0]['method'], 'source_backoff')
            self.assertEqual(opener.return_value.open.call_count, 1)
        verification.clear_originals()
        with patch.object(verification.urllib.request, 'build_opener') as opener:
            opener.return_value.open.return_value = self.page(job['url'], body='Verify you are human')
            for _ in range(2):
                self.assertEqual(verification.verify(job)[0]['status'], 'unknown')
            self.assertEqual(verification.verify(job)[0]['method'], 'source_backoff')
            self.assertEqual(opener.return_value.open.call_count, 2)

    def test_matching_posting_without_description_does_not_reuse_feed_claims(self):
        body = '<script type="application/ld+json">'+json.dumps({'@type': 'JobPosting', 'title': 'Billing Specialist'})+'</script>'
        self.assertEqual(verification.inspect_page(body, 'Billing Specialist')[0]['status'], 'unknown')
