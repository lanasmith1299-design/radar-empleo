import importlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
verification = importlib.import_module('verification')


class VerificationTests(unittest.TestCase):
    def test_allowed_hosts_not_arbitrary_urls(self):
        self.assertTrue(verification.allowed_url('https://jobs.lever.co/company/role'))
        for url in ['http://jobs.lever.co/role', 'https://127.0.0.1/', 'https://lever.co.evil.invalid/', 'https://user:secret@lever.co/role']:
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
